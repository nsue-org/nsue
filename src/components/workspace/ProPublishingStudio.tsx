"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Archive,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  Megaphone,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { getButtonClasses, useToast } from "@/components/ui";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import {
  getPostSlug,
  slugifyTitle,
  type PublicBannerSettings,
  type PublicPostRecord,
} from "@/lib/public/site-data";

type PostKind = "news" | "blog" | "event" | "help";

interface EventRegistrationRow {
  id: string;
  post_id: string;
  full_name: string;
  email: string;
  university: string | null;
  phone: string | null;
  created_at: string;
}

export function ProPublishingStudio({
  workspaceId,
  authorName = "PRO",
}: {
  workspaceId: string;
  authorName?: string;
}) {
  const { showToast } = useToast();
  const [kind, setKind] = useState<PostKind>("news");
  const [posts, setPosts] = useState<PublicPostRecord[]>([]);
  const [registrations, setRegistrations] = useState<EventRegistrationRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Ribbon settings state
  const [bannerEnabled, setBannerEnabled] = useState(true);
  const [bannerBadge, setBannerBadge] = useState("New");
  const [bannerText, setBannerText] = useState("");
  const [bannerLinkLabel, setBannerLinkLabel] = useState("View Events");
  const [bannerLinkHref, setBannerLinkHref] = useState("/events");
  const [savingBanner, setSavingBanner] = useState(false);

  // Post Composer / Editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [category, setCategory] = useState("Union Update");
  const [body, setBody] = useState("");
  const [mediaType, setMediaType] = useState<"image" | "illustration" | "youtube">("image");
  const [imageUrl, setImageUrl] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [location, setLocation] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaUrl, setCtaUrl] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured() || !workspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const [postRes, siteRes, regRes] = await Promise.all([
        supabase
          .from("public_posts")
          .select("*")
          .eq("workspace_id", workspaceId)
          .eq("kind", kind)
          .order("published_at", { ascending: false }),
        supabase
          .from("public_site_settings")
          .select("*")
          .eq("workspace_id", workspaceId)
          .maybeSingle(),
        kind === "event"
          ? supabase
              .from("event_registrations")
              .select("*")
              .eq("workspace_id", workspaceId)
              .order("created_at", { ascending: false })
              .limit(100)
          : Promise.resolve({ data: [] as EventRegistrationRow[] }),
      ]);

      setPosts((postRes.data ?? []) as PublicPostRecord[]);
      if (siteRes.data) {
        const s = siteRes.data as PublicBannerSettings;
        setBannerEnabled(Boolean(s.banner_enabled));
        setBannerBadge(s.banner_badge || "New");
        setBannerText(s.banner_text || "");
        setBannerLinkLabel(s.banner_link_label || "View Events");
        setBannerLinkHref(s.banner_link_href || "/events");
      }
      setRegistrations((regRes.data ?? []) as EventRegistrationRow[]);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, kind]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setTagline("");
    setCategory("Union Update");
    setBody("");
    setMediaType("image");
    setImageUrl("");
    setExternalUrl("");
    setEventDate("");
    setLocation("");
    setCtaLabel("");
    setCtaUrl("");
    setScheduledFor("");
    setSeoTitle("");
    setSeoDescription("");
    setIsFeatured(false);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isSupabaseConfigured()) return;
    setUploadingImg(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${workspaceId}/${Date.now()}-${safeName}`;
      const { error } = await supabase.storage
        .from("nsue-public-media")
        .upload(path, file, { upsert: true });
      if (error) throw error;
      const { data: pub } = supabase.storage
        .from("nsue-public-media")
        .getPublicUrl(path);
      setImageUrl(pub.publicUrl);
      showToast("Cover image uploaded to nsue-public-media.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveRibbon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured() || !workspaceId || savingBanner) return;
    setSavingBanner(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from("public_site_settings").upsert(
        {
          workspace_id: workspaceId,
          banner_enabled: bannerEnabled,
          banner_badge: bannerBadge.trim() || "New",
          banner_text: bannerText.trim(),
          banner_link_label: bannerLinkLabel.trim() || "Learn more",
          banner_link_href: bannerLinkHref.trim() || "/events",
        },
        { onConflict: "workspace_id" }
      );
      if (error) throw error;
      showToast("Website announcement ribbon updated.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save ribbon");
    } finally {
      setSavingBanner(false);
    }
  };

  const handleSavePost = async (publishNow: boolean) => {
    if (!title.trim() || !isSupabaseConfigured() || saving) return;
    setSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const payload = {
        workspace_id: workspaceId,
        kind,
        title: title.trim(),
        tagline: tagline.trim(),
        category: category.trim() || "General",
        body: body.trim(),
        media_type: mediaType,
        image_url: imageUrl.trim() || null,
        external_url: externalUrl.trim() || null,
        author_name: authorName,
        event_date: kind === "event" && eventDate ? eventDate : null,
        location: kind === "event" && location ? location.trim() : null,
        cta_label: kind === "event" && ctaLabel.trim() ? ctaLabel.trim() : null,
        cta_url: kind === "event" && ctaUrl.trim() ? ctaUrl.trim() : null,
        is_featured: isFeatured,
        is_published: publishNow,
        is_archived: false,
        scheduled_for: scheduledFor ? new Date(scheduledFor).toISOString() : null,
        seo_title: seoTitle.trim() || null,
        seo_description: seoDescription.trim() || null,
        published_at: new Date().toISOString(),
      };

      if (editingId) {
        const { error } = await supabase
          .from("public_posts")
          .update(payload)
          .eq("id", editingId);
        if (error) throw error;
        showToast(publishNow ? "Post updated & published" : "Post saved as draft");
      } else {
        const { error } = await supabase.from("public_posts").insert({
          ...payload,
          slug: `${slugifyTitle(title)}-${Date.now().toString(36).slice(-4)}`,
        });
        if (error) throw error;
        showToast(publishNow ? "Published to NSUE public site" : "Saved as website draft");
      }
      resetForm();
      await loadData();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
            ? String((err as { message: unknown }).message)
            : "Failed to save post";
      showToast(msg);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (p: PublicPostRecord) => {
    setEditingId(p.id);
    setTitle(p.title);
    setTagline(p.tagline || "");
    setCategory(p.category || "Union Update");
    setBody(p.body || "");
    setMediaType((p.media_type as "image" | "illustration" | "youtube") || "image");
    setImageUrl(p.image_url || "");
    setExternalUrl(p.external_url || "");
    setEventDate(p.event_date || "");
    setLocation(p.location || "");
    setCtaLabel(p.cta_label || "");
    setCtaUrl(p.cta_url || "");
    setIsFeatured(Boolean(p.is_featured));
    setScheduledFor(p.scheduled_for ? p.scheduled_for.slice(0, 16) : "");
    setSeoTitle(p.seo_title || "");
    setSeoDescription(p.seo_description || "");
  };

  const toggleArchive = async (p: PublicPostRecord) => {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase
      .from("public_posts")
      .update({ is_archived: !p.is_archived })
      .eq("id", p.id);
    if (error) {
      showToast(error.message);
      return;
    }
    showToast(p.is_archived ? "Post restored" : "Post archived");
    await loadData();
  };

  const togglePublish = async (p: PublicPostRecord) => {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase
      .from("public_posts")
      .update({ is_published: !p.is_published })
      .eq("id", p.id);
    if (error) {
      showToast(error.message);
      return;
    }
    showToast(p.is_published ? "Moved to drafts" : "Published live");
    await loadData();
  };

  const handleDelete = async (id: string) => {
    if (!isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.from("public_posts").delete().eq("id", id);
    if (error) {
      showToast(error.message);
      return;
    }
    setPosts((prev) => prev.filter((p) => p.id !== id));
    if (editingId === id) resetForm();
    showToast("Post removed");
  };

  return (
    <div className="space-y-6">
      {/* Top Announcement Ribbon Settings */}
      <section className="rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[14px] font-medium">
            <Sparkles size={15} className="text-[var(--ds-text-active)]" />
            <span>Website Top Announcement Ribbon</span>
          </div>
          <label className="inline-flex items-center gap-2 text-[12px] cursor-pointer">
            <input
              type="checkbox"
              checked={bannerEnabled}
              onChange={(e) => setBannerEnabled(e.target.checked)}
            />
            <span>Show ribbon</span>
          </label>
        </div>
        <form onSubmit={handleSaveRibbon} className="p-4 grid grid-cols-1 sm:grid-cols-6 gap-2.5">
          <input
            type="text"
            value={bannerBadge}
            onChange={(e) => setBannerBadge(e.target.value)}
            placeholder="Badge (e.g., New)"
            className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
          />
          <input
            type="text"
            value={bannerText}
            onChange={(e) => setBannerText(e.target.value)}
            placeholder="Banner message..."
            className="sm:col-span-2 h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
          />
          <input
            type="text"
            value={bannerLinkLabel}
            onChange={(e) => setBannerLinkLabel(e.target.value)}
            placeholder="Button text"
            className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
          />
          <input
            type="text"
            value={bannerLinkHref}
            onChange={(e) => setBannerLinkHref(e.target.value)}
            placeholder="/events"
            className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
          />
          <button
            type="submit"
            disabled={savingBanner}
            className={getButtonClasses({ variant: "secondary", size: "sm" })}
            style={{ borderRadius: "var(--ds-btn-radius)" }}
          >
            {savingBanner ? "Saving..." : "Save ribbon"}
          </button>
        </form>
      </section>

      {/* Main Website Posts & Events Studio */}
      <section className="rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Megaphone size={17} className="text-[var(--ds-text-active)]" />
            <h3
              className="m-0 text-[16px] font-medium text-[var(--ds-text-primary)]"
              style={{ fontFamily: "var(--ds-font-display)" }}
            >
              Website Posts &amp; Events
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "news", label: "News" },
                { id: "blog", label: "Blog" },
                { id: "event", label: "Events" },
                { id: "help", label: "Help" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setKind(t.id);
                  resetForm();
                }}
                className={`h-[30px] px-3 rounded-full text-[12px] font-medium cursor-pointer border transition-colors ${
                  kind === t.id
                    ? "bg-[var(--ds-btn-secondary-bg)] text-[var(--ds-text-active)] border-[#008751]/30"
                    : "bg-transparent text-[var(--ds-text-muted)] border-transparent hover:bg-[var(--ds-bg-hover)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-[13px] font-medium text-[var(--ds-text-primary)]">
                {editingId ? `Editing ${kind} post` : `Write a new ${kind} post`}
              </div>
              {editingId ? (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[12px] text-[var(--ds-text-muted)] hover:underline bg-transparent border-0 cursor-pointer"
                >
                  Cancel edit
                </button>
              ) : null}
            </div>

            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Headline..."
              className="w-full h-[38px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[14px]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Short summary..."
                className="w-full h-[38px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
              />
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Category"
                className="w-full h-[38px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={mediaType}
                onChange={(e) =>
                  setMediaType(e.target.value as "image" | "illustration" | "youtube")
                }
                className="h-[38px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
              >
                <option value="image">Media: Photo / Image</option>
                <option value="illustration">Media: Illustration</option>
                <option value="youtube">Media: YouTube Video</option>
              </select>
              <label className="inline-flex items-center justify-center gap-1.5 h-[38px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] hover:bg-[var(--ds-bg-secondary)] text-[12px] font-medium cursor-pointer">
                <Upload size={14} />
                <span>{uploadingImg ? "Uploading..." : "Upload Cover Photo"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Cover image URL (auto-filled on upload)"
                className="w-full h-[38px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px]"
              />
              <input
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="External / YouTube URL (optional)"
                className="w-full h-[38px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px]"
              />
            </div>

            {kind === "event" ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full h-[38px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                  />
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Venue / Campus..."
                    className="w-full h-[38px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    placeholder="Button text (e.g. Register, Join, Schedule, Buy)"
                    className="w-full h-[38px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                  />
                  <input
                    type="text"
                    value={ctaUrl}
                    onChange={(e) => setCtaUrl(e.target.value)}
                    placeholder="Button link URL (optional, e.g. https://... or /contact)"
                    className="w-full h-[38px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                  />
                </div>
                <p className="m-0 text-[11px] text-[var(--ds-text-muted)] px-1">
                  Button text defaults to &ldquo;Register&rdquo;. Leave Button link blank to open the built-in registration form.
                </p>
              </div>
            ) : null}

            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the full update or announcement..."
              className="w-full p-3 rounded-[12px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px] resize-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 text-[12px]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                <span>Featured post</span>
              </label>
              <div className="flex items-center gap-2">
                <span className="text-[var(--ds-text-muted)]">Publish at (optional):</span>
                <input
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                  title="Leave blank to publish immediately. Only set this if you want to delay when the post becomes visible on the website."
                  className="h-[30px] px-2 rounded-[6px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px]"
                />
              </div>
            </div>

            <details className="rounded-[12px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/30 px-3 py-2 text-[12px]">
              <summary className="cursor-pointer font-medium text-[var(--ds-text-muted)] select-none">
                SEO &amp; Google preview (optional)
              </summary>
              <div className="mt-2.5 space-y-2">
                <input
                  type="text"
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder="Custom Google title (defaults to post title)"
                  className="w-full h-[34px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px]"
                />
                <textarea
                  rows={2}
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  placeholder="Custom Google search description (max ~160 chars, defaults to tagline/body)"
                  className="w-full p-2.5 rounded-[10px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px] resize-none"
                />
              </div>
            </details>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving || !title.trim()}
                onClick={() => void handleSavePost(true)}
                className={getButtonClasses({ variant: "primary", size: "md" })}
                style={{ borderRadius: "var(--ds-btn-radius)" }}
              >
                <Plus size={15} />
                <span>{saving ? "Saving..." : editingId ? "Update & Publish" : "Publish to website"}</span>
              </button>
              <button
                type="button"
                disabled={saving || !title.trim()}
                onClick={() => void handleSavePost(false)}
                className={getButtonClasses({ variant: "secondary", size: "md" })}
                style={{ borderRadius: "var(--ds-btn-radius)" }}
              >
                Save as draft
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-[13px] font-medium text-[var(--ds-text-primary)]">
              {kind} entries ({posts.length})
            </div>
            {loading ? (
              <div className="text-[13px] text-[var(--ds-text-muted)]">
                Loading posts...
              </div>
            ) : posts.length === 0 ? (
              <div className="p-4 rounded-[12px] border border-dashed border-[var(--ds-border-hairline)] text-[13px] text-[var(--ds-text-muted)]">
                No {kind} entries yet.
              </div>
            ) : (
              <ul className="m-0 p-0 list-none divide-y divide-[var(--ds-border-hairline)] max-h-[420px] overflow-y-auto border border-[var(--ds-border-hairline)] rounded-[12px]">
                {posts.map((p) => (
                  <li
                    key={p.id}
                    className="p-3 flex items-center justify-between gap-2 text-[13px]"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--ds-text-primary)] truncate">
                        {p.title}
                      </div>
                      <div className="text-[11px] text-[var(--ds-text-muted)] flex flex-wrap gap-1.5 mt-0.5">
                        <span>{p.category}</span>
                        <span>· {new Date(p.published_at).toLocaleDateString()}</span>
                        <span
                          className={`px-1.5 rounded-full ${
                            p.is_archived
                              ? "bg-[#f2f7f4] text-[#78736f]"
                              : p.is_published
                              ? "bg-[#d0f4d8] text-[#0f6220]"
                              : "bg-[#ffe4af] text-[#a16c00]"
                          }`}
                        >
                          {p.is_archived ? "Archived" : p.is_published ? "Live" : "Draft"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {p.is_published && !p.is_archived ? (
                        <a
                          href={`${
                            p.kind === "event"
                              ? "/events"
                              : p.kind === "blog"
                                ? "/blog"
                                : p.kind === "help"
                                  ? "/help"
                                  : "/news"
                          }/${getPostSlug(p)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open live page"
                          className="w-7 h-7 rounded-full inline-flex items-center justify-center border-0 bg-transparent text-[var(--ds-text-muted)] hover:bg-[var(--ds-bg-secondary)]"
                        >
                          <ExternalLink size={13} />
                        </a>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => startEdit(p)}
                        title="Edit post"
                        className="w-7 h-7 rounded-full inline-flex items-center justify-center border-0 bg-transparent text-[var(--ds-text-muted)] hover:bg-[var(--ds-bg-secondary)] cursor-pointer"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void togglePublish(p)}
                        title={p.is_published ? "Move to drafts" : "Publish live"}
                        className="w-7 h-7 rounded-full inline-flex items-center justify-center border-0 bg-transparent text-[var(--ds-text-muted)] hover:bg-[var(--ds-bg-secondary)] cursor-pointer"
                      >
                        <Eye size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleArchive(p)}
                        title={p.is_archived ? "Restore" : "Archive"}
                        className="w-7 h-7 rounded-full inline-flex items-center justify-center border-0 bg-transparent text-[var(--ds-text-muted)] hover:bg-[var(--ds-bg-secondary)] cursor-pointer"
                      >
                        <Archive size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(p.id)}
                        aria-label={`Delete ${p.title}`}
                        className="w-7 h-7 rounded-full inline-flex items-center justify-center border-0 bg-transparent text-[#b01601] hover:bg-[#fdd3cd]/40 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Event Registrations Viewer (when Events tab is active) */}
      {kind === "event" ? (
        <section className="rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] overflow-hidden">
          <div className="px-5 py-3 border-b border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/50 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[14px] font-medium">
              <Users size={15} className="text-[var(--ds-text-active)]" />
              <span>Student Event Registrations ({registrations.length})</span>
            </div>
            {registrations.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  const emails = Array.from(new Set(registrations.map((r) => r.email))).join(", ");
                  void navigator.clipboard.writeText(emails);
                  showToast("Copied registrant emails");
                }}
                className={getButtonClasses({ variant: "outline", size: "sm" })}
                style={{ borderRadius: "var(--ds-btn-radius)" }}
              >
                <Copy size={13} />
                <span>Copy emails</span>
              </button>
            ) : null}
          </div>
          {registrations.length === 0 ? (
            <div className="p-5 text-[13px] text-[var(--ds-text-muted)]">
              No student event registrations submitted yet.
            </div>
          ) : (
            <div className="divide-y divide-[var(--ds-border-hairline)] max-h-[260px] overflow-y-auto">
              {registrations.map((reg) => {
                const evTitle = posts.find((p) => p.id === reg.post_id)?.title || "Event";
                return (
                  <div
                    key={reg.id}
                    className="px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]"
                  >
                    <div>
                      <strong>{reg.full_name}</strong> ({reg.email})
                      {reg.university ? ` · ${reg.university}` : ""}
                      {reg.phone ? ` · ${reg.phone}` : ""}
                    </div>
                    <span className="text-[var(--ds-text-muted)]">
                      {evTitle} · {new Date(reg.created_at).toLocaleDateString()}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
