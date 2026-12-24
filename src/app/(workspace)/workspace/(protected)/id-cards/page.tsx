"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Check, Plus, Trash2, Upload } from "lucide-react";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import {
  ASSIGNABLE_ID_CARD_ROLES,
  ID_CARD_STAGES,
  type IdCardMerchCategory,
  type IdCardMerchItem,
  type IdCardPortalRole,
  type IdCardSettings,
} from "@/lib/id-cards/types";

interface ExecOption {
  user_id: string;
  full_name: string;
  email: string;
  position_title: string;
  office_name: string;
  role: string;
}

interface RoleAssignmentRow {
  id: string;
  user_id: string;
  portal_role: IdCardPortalRole;
  assigned_at: string;
}

export default function WorkspaceIdCardsAdminPage() {
  const { activeWorkspace } = useWorkspace();
  const [tab, setTab] = useState<"roles" | "merch" | "settings">("roles");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [executives, setExecutives] = useState<ExecOption[]>([]);
  const [assignments, setAssignments] = useState<RoleAssignmentRow[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [selectedUserByRole, setSelectedUserByRole] = useState<Record<string, string>>({});

  const [settings, setSettings] = useState<IdCardSettings>({
    currency: "EGP",
    normal_card_fee: 100,
    honorary_card_fee: 150,
    instapay_handle: "nsue@instapay",
    instapay_account_name: "Nigerian Students' Union in Egypt",
    instapay_phone: "",
    instapay_note: "",
    pin_bundle_enabled: true,
    pin_bundle_price: null,
    applications_open: true,
  });
  const [merch, setMerch] = useState<IdCardMerchItem[]>([]);
  const [savingSettings, setSavingSettings] = useState(false);

  const [newCat, setNewCat] = useState<IdCardMerchCategory>("tshirt");
  const [newName, setNewName] = useState("");
  const [newVariant, setNewVariant] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPrice, setNewPrice] = useState("350");
  const [newSizes, setNewSizes] = useState("S, M, L, XL, XXL");
  const [newImage, setNewImage] = useState<File | null>(null);
  const [addingMerch, setAddingMerch] = useState(false);
  const [templates, setTemplates] = useState<Array<{ name: string; uploaded: boolean }>>([]);
  const [uploadingTpl, setUploadingTpl] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadAll = useCallback(async () => {
    if (!activeWorkspace?.id) return;
    setLoading(true);
    setError(null);
    try {
      const qs = `?workspaceId=${encodeURIComponent(activeWorkspace.id)}`;
      const [rolesRes, merchRes, tplRes] = await Promise.all([
        fetch(`/api/workspace/id-cards/roles${qs}`),
        fetch(`/api/workspace/id-cards/merch${qs}`),
        fetch(`/api/workspace/id-cards/templates${qs}`),
      ]);
      const rolesJson = await rolesRes.json();
      const merchJson = await merchRes.json();
      const tplJson = tplRes.ok ? await tplRes.json() : { templates: [] };
      setTemplates(tplJson.templates ?? []);

      if (!rolesRes.ok) throw new Error(rolesJson.error || "Could not load roles");
      if (!merchRes.ok) throw new Error(merchJson.error || "Could not load merch");

      setExecutives(rolesJson.executives ?? []);
      setAssignments(rolesJson.assignments ?? []);
      setCounts(rolesJson.counts ?? {});
      if (merchJson.settings) {
        setSettings({
          ...merchJson.settings,
          normal_card_fee: Number(merchJson.settings.normal_card_fee ?? 100),
          honorary_card_fee: Number(merchJson.settings.honorary_card_fee ?? 150),
          pin_bundle_price:
            merchJson.settings.pin_bundle_price !== null &&
            merchJson.settings.pin_bundle_price !== undefined
              ? Number(merchJson.settings.pin_bundle_price)
              : null,
        });
      }
      setMerch(merchJson.merch ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ID Card portal settings");
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace?.id]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleAssignRole = async (portalRole: IdCardPortalRole) => {
    const userId = selectedUserByRole[portalRole];
    if (!userId || !activeWorkspace?.id) return;
    setError(null);
    try {
      const res = await fetch("/api/workspace/id-cards/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: activeWorkspace.id, userId, portalRole }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Assignment failed");
      setSelectedUserByRole((prev) => ({ ...prev, [portalRole]: "" }));
      showNotice("Role assigned");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not assign role");
    }
  };

  const handleRemoveRole = async (assignmentId: string) => {
    if (!activeWorkspace?.id) return;
    setError(null);
    try {
      const res = await fetch(
        `/api/workspace/id-cards/roles?id=${encodeURIComponent(assignmentId)}&workspaceId=${encodeURIComponent(activeWorkspace.id)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not remove assignment");
      showNotice("Role removed");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove role");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace?.id) return;
    setSavingSettings(true);
    setError(null);
    try {
      const res = await fetch("/api/workspace/id-cards/merch", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: activeWorkspace.id, kind: "settings", settings }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save settings");
      showNotice("Settings saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdateMerchField = async (id: string, patch: Record<string, unknown>) => {
    if (!activeWorkspace?.id) return;
    setError(null);
    try {
      const res = await fetch("/api/workspace/id-cards/merch", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: activeWorkspace.id, id, ...patch }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not update item");
      setMerch((prev) => prev.map((m) => (m.id === id ? json.item : m)));
      showNotice("Item updated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  };

  const handleDeleteMerch = async (id: string) => {
    if (!activeWorkspace?.id) return;
    if (!window.confirm("Remove this merch item?")) return;
    setError(null);
    try {
      const res = await fetch(
        `/api/workspace/id-cards/merch?id=${encodeURIComponent(id)}&workspaceId=${encodeURIComponent(activeWorkspace.id)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not delete item");
      setMerch((prev) => prev.filter((m) => m.id !== id));
      showNotice("Item deleted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const handleAddMerch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace?.id || !newImage || !newName.trim()) {
      setError("Item name and mockup image are required.");
      return;
    }
    setAddingMerch(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.set("workspaceId", activeWorkspace.id);
      fd.set("category", newCat);
      fd.set("name", newName.trim());
      fd.set("variantLabel", newVariant.trim());
      fd.set("description", newDesc.trim());
      fd.set("price", newPrice);
      fd.set("sizes", newCat === "tshirt" ? newSizes : "");
      fd.set("imageFile", newImage);

      const res = await fetch("/api/workspace/id-cards/merch", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add item");
      setNewName("");
      setNewVariant("");
      setNewDesc("");
      setNewImage(null);
      setMerch((prev) => [...prev, json.item]);
      showNotice("Merch item added");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add merch item");
    } finally {
      setAddingMerch(false);
    }
  };

  const execById = new Map(executives.map((ex) => [ex.user_id, ex]));

  return (
    <div data-design-system="workspace-light" className="min-h-dvh bg-white text-[#2c2c2b]">
      {toast ? (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-[8px] bg-[#2c2c2b] px-4 py-2 text-[13px] font-medium text-white shadow-lg">
          <Check size={14} />
          <span>{toast}</span>
        </div>
      ) : null}

      <header className="sticky top-0 z-20 border-b border-[#e6e5e3] bg-white">
        <div className="mx-auto max-w-[1040px] px-5 h-[56px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 text-[13px] text-[#7d7a75] hover:text-[#2c2c2b]"
            >
              <ArrowLeft size={14} />
              <span>Workspace</span>
            </Link>
            <span className="text-[#d4d3cf]">/</span>
            <h1 className="text-[14px] font-semibold text-[#2c2c2b]">ID Card Portal</h1>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/idcard/apply"
              target="_blank"
              className="inline-flex items-center gap-1 h-[30px] px-3 rounded-[6px] border border-[#e6e5e3] text-[12.5px] font-medium text-[#2c2c2b] hover:bg-[#f4f3f3]"
            >
              <span>Public form</span>
              <ArrowUpRight size={13} />
            </Link>
            <Link
              href="/idcard"
              target="_blank"
              className="inline-flex items-center gap-1 h-[30px] px-3 rounded-[6px] bg-[#008751] text-white text-[12.5px] font-medium hover:bg-[#006b3f]"
            >
              <span>Open portal</span>
              <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1040px] px-5 py-7 space-y-6">
        {error ? <p className="text-[13px] text-[#cf5148]">{error}</p> : null}

        {/* Quiet queue strip */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-4 border-b border-[#e6e5e3] pb-5">
          {ID_CARD_STAGES.slice(0, 6).map((st) => (
            <Link key={st.stage} href={`/idcard?stage=${st.stage}`} className="group">
              <div className="text-[12px] text-[#7d7a75] group-hover:text-[#2c2c2b]">
                {st.shortLabel}
              </div>
              <div className="mt-0.5 text-[22px] font-semibold tabular-nums text-[#2c2c2b]">
                {counts[st.stage] ?? 0}
              </div>
            </Link>
          ))}
        </div>

        {/* Underline Tabs */}
        <div className="flex gap-6 border-b border-[#e6e5e3]">
          {[
            { id: "roles" as const, label: "Team roles" },
            { id: "merch" as const, label: "Merch catalog" },
            { id: "settings" as const, label: "Pricing & InstaPay" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`pb-2.5 -mb-px text-[13.5px] border-b-2 transition-colors cursor-pointer ${
                tab === t.id
                  ? "border-[#008751] text-[#2c2c2b] font-semibold"
                  : "border-transparent text-[#7d7a75] hover:text-[#2c2c2b]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-12 text-center text-[13.5px] text-[#7d7a75]">Loading...</div>
        ) : tab === "roles" ? (
          <section className="space-y-2 divide-y divide-[#f0efed]">
            <p className="pb-3 text-[13px] text-[#7d7a75]">
              Appointed executives sign in at <span className="text-[#2c2c2b]">idcard.nsue.org/login</span>{" "}
              with their existing workspace email and password.
            </p>
            {ASSIGNABLE_ID_CARD_ROLES.map((def) => {
              const assignedHere = assignments.filter((a) => a.portal_role === def.role);
              const selectedUid = selectedUserByRole[def.role] ?? "";
              return (
                <div
                  key={def.role}
                  className="py-5 grid gap-4 md:grid-cols-[240px_1fr] items-start"
                >
                  <div>
                    <h2 className="text-[14px] font-semibold text-[#2c2c2b]">{def.label}</h2>
                    <p className="mt-0.5 text-[12.5px] text-[#7d7a75] leading-relaxed">
                      {def.description}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {assignedHere.map((a) => {
                      const ex = execById.get(a.user_id);
                      return (
                        <div
                          key={a.id}
                          className="flex items-center justify-between gap-3 rounded-[6px] bg-[#f9f8f7] px-3 py-2 text-[13px]"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-[#2c2c2b]">
                              {ex?.full_name ?? "Executive"}
                            </span>
                            <span className="ml-2 text-[#7d7a75]">
                              {ex?.position_title ?? ""}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleRemoveRole(a.id)}
                            className="text-[#a19e99] hover:text-[#cf5148] cursor-pointer"
                            aria-label="Remove role"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      );
                    })}

                    <div className="flex items-center gap-2">
                      <select
                        value={selectedUid}
                        onChange={(e) =>
                          setSelectedUserByRole((prev) => ({
                            ...prev,
                            [def.role]: e.target.value,
                          }))
                        }
                        className="flex-1 h-[34px] rounded-[6px] border border-[#e6e5e3] bg-white px-2.5 text-[13px] outline-none focus:border-[#008751]"
                      >
                        <option value="">Select executive...</option>
                        {executives.map((ex) => (
                          <option key={ex.user_id} value={ex.user_id}>
                            {ex.full_name} — {ex.position_title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!selectedUid}
                        onClick={() => void handleAssignRole(def.role)}
                        className="inline-flex h-[34px] items-center gap-1 rounded-[6px] bg-[#008751] px-3 text-[12.5px] font-medium text-white hover:bg-[#006b3f] disabled:opacity-40 cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>Appoint</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        ) : tab === "merch" ? (
          <section className="space-y-8">
            <div className="divide-y divide-[#f0efed] border-b border-[#e6e5e3]">
              {merch.map((item) => (
                <div
                  key={item.id}
                  className={`py-3 flex flex-wrap items-center justify-between gap-4 ${
                    item.is_active === false ? "opacity-50" : ""
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={item.image_url}
                      alt={item.name}
                      className="h-12 w-12 rounded-[6px] border border-[#e6e5e3] bg-[#f9f8f7] object-contain p-1"
                    />
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium text-[#2c2c2b] truncate">
                        {item.name} — {item.variant_label}
                      </div>
                      <div className="text-[12px] text-[#7d7a75] capitalize">{item.category}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      defaultValue={item.price}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isFinite(val) && val !== Number(item.price)) {
                          void handleUpdateMerchField(item.id, { price: val });
                        }
                      }}
                      className="w-24 h-[32px] rounded-[6px] border border-[#e6e5e3] px-2.5 text-[13px] tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void handleUpdateMerchField(item.id, {
                          is_active: item.is_active === false,
                        })
                      }
                      className="text-[12.5px] text-[#7d7a75] hover:text-[#2c2c2b] cursor-pointer"
                    >
                      {item.is_active === false ? "Enable" : "Hide"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteMerch(item.id)}
                      className="text-[#a19e99] hover:text-[#cf5148] cursor-pointer"
                      aria-label="Delete item"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddMerch} className="space-y-4 max-w-[680px]">
              <h2 className="text-[15px] font-semibold text-[#2c2c2b]">Add merch item</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as IdCardMerchCategory)}
                  className="h-[36px] rounded-[6px] border border-[#e6e5e3] px-3 text-[13px]"
                >
                  <option value="tshirt">Polo / T-Shirt</option>
                  <option value="pin">Lapel Pin</option>
                  <option value="cap">Cap</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Item name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="h-[36px] rounded-[6px] border border-[#e6e5e3] px-3 text-[13px]"
                />
                <input
                  type="text"
                  placeholder="Variant (e.g. Navy)"
                  value={newVariant}
                  onChange={(e) => setNewVariant(e.target.value)}
                  className="h-[36px] rounded-[6px] border border-[#e6e5e3] px-3 text-[13px]"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  placeholder={`Price (${settings.currency})`}
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="h-[36px] rounded-[6px] border border-[#e6e5e3] px-3 text-[13px]"
                />
                {newCat === "tshirt" ? (
                  <input
                    type="text"
                    value={newSizes}
                    onChange={(e) => setNewSizes(e.target.value)}
                    placeholder="S, M, L, XL, XXL"
                    className="h-[36px] rounded-[6px] border border-[#e6e5e3] px-3 text-[13px]"
                  />
                ) : null}
                <label className="flex h-[36px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#e6e5e3] bg-[#f9f8f7] px-3 text-[13px] text-[#5f5e59]">
                  <Upload size={14} />
                  <span className="truncate">{newImage ? newImage.name : "Upload mockup"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => setNewImage(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={addingMerch}
                className="h-[36px] px-4 rounded-[6px] bg-[#008751] text-white text-[13px] font-medium hover:bg-[#006b3f] disabled:opacity-50 cursor-pointer"
              >
                {addingMerch ? "Uploading..." : "Add item"}
              </button>
            </form>
          </section>
        ) : (
          <form onSubmit={handleSaveSettings} className="space-y-5 max-w-[600px]">
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="space-y-1 text-[12px] text-[#7d7a75]">
                <span>Currency</span>
                <select
                  value={settings.currency}
                  onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
                  className="w-full h-[36px] rounded-[6px] border border-[#e6e5e3] px-2.5 text-[13px] text-[#2c2c2b]"
                >
                  <option value="EGP">EGP</option>
                  <option value="NGN">NGN</option>
                </select>
              </label>
              <label className="space-y-1 text-[12px] text-[#7d7a75]">
                <span>Normal card fee</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={settings.normal_card_fee}
                  onChange={(e) =>
                    setSettings({ ...settings, normal_card_fee: Number(e.target.value) })
                  }
                  className="w-full h-[36px] rounded-[6px] border border-[#e6e5e3] px-3 text-[13px] text-[#2c2c2b]"
                />
              </label>
              <label className="space-y-1 text-[12px] text-[#7d7a75]">
                <span>Honorary card fee</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={settings.honorary_card_fee}
                  onChange={(e) =>
                    setSettings({ ...settings, honorary_card_fee: Number(e.target.value) })
                  }
                  className="w-full h-[36px] rounded-[6px] border border-[#e6e5e3] px-3 text-[13px] text-[#2c2c2b]"
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 border-t border-[#f0efed] pt-4">
              <label className="space-y-1 text-[12px] text-[#7d7a75]">
                <span>InstaPay handle</span>
                <input
                  type="text"
                  value={settings.instapay_handle}
                  onChange={(e) => setSettings({ ...settings, instapay_handle: e.target.value })}
                  className="w-full h-[36px] rounded-[6px] border border-[#e6e5e3] px-3 text-[13px] text-[#2c2c2b]"
                />
              </label>
              <label className="space-y-1 text-[12px] text-[#7d7a75]">
                <span>InstaPay phone (optional)</span>
                <input
                  type="text"
                  value={settings.instapay_phone}
                  onChange={(e) => setSettings({ ...settings, instapay_phone: e.target.value })}
                  className="w-full h-[36px] rounded-[6px] border border-[#e6e5e3] px-3 text-[13px] text-[#2c2c2b]"
                />
              </label>
              <label className="space-y-1 text-[12px] text-[#7d7a75] sm:col-span-2">
                <span>Account name</span>
                <input
                  type="text"
                  value={settings.instapay_account_name}
                  onChange={(e) =>
                    setSettings({ ...settings, instapay_account_name: e.target.value })
                  }
                  className="w-full h-[36px] rounded-[6px] border border-[#e6e5e3] px-3 text-[13px] text-[#2c2c2b]"
                />
              </label>
              <label className="space-y-1 text-[12px] text-[#7d7a75] sm:col-span-2">
                <span>Payment note</span>
                <textarea
                  rows={2}
                  value={settings.instapay_note}
                  onChange={(e) => setSettings({ ...settings, instapay_note: e.target.value })}
                  className="w-full rounded-[6px] border border-[#e6e5e3] p-2.5 text-[13px] text-[#2c2c2b]"
                />
              </label>
            </div>

            <div className="border-t border-[#f0efed] pt-4 space-y-2.5 text-[13px]">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={settings.pin_bundle_enabled}
                  onChange={(e) =>
                    setSettings({ ...settings, pin_bundle_enabled: e.target.checked })
                  }
                  className="accent-[#008751]"
                />
                <span>Enable all-3-pins bundle price</span>
              </label>
              {settings.pin_bundle_enabled ? (
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder={`Bundle price (${settings.currency})`}
                  value={settings.pin_bundle_price ?? ""}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pin_bundle_price:
                        e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                  className="w-44 h-[34px] rounded-[6px] border border-[#e6e5e3] px-3 text-[13px]"
                />
              ) : null}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={settings.applications_open}
                  onChange={(e) =>
                    setSettings({ ...settings, applications_open: e.target.checked })
                  }
                  className="accent-[#008751]"
                />
                <span>Accept new applications</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="h-[38px] px-5 rounded-[6px] bg-[#008751] text-white text-[13.5px] font-medium hover:bg-[#006b3f] disabled:opacity-50 cursor-pointer"
            >
              {savingSettings ? "Saving..." : "Save changes"}
            </button>

            <div className="border-t border-[#e6e5e3] pt-6 space-y-3">
              <div>
                <h3 className="text-[14px] font-semibold text-[#2c2c2b]">
                  Private print templates
                </h3>
                <p className="text-[12.5px] text-[#7d7a75]">
                  Stored privately in Supabase (<span className="font-mono">nsue-id-templates</span>) — accessible only to Print Coordinator and Admin. Upload the 4 clean PNGs from <span className="font-mono">private-assets/id-cards/clean-bases/</span>.
                </p>
              </div>
              <div className="divide-y divide-[#f0efed] border border-[#e6e5e3] rounded-[8px]">
                {(templates.length > 0
                  ? templates
                  : [
                      { name: "member-front.png", uploaded: false },
                      { name: "honorary-front.png", uploaded: false },
                      { name: "member-back.png", uploaded: false },
                      { name: "honorary-back.png", uploaded: false },
                    ]
                ).map((t) => (
                  <div key={t.name} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-[13px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[#2c2c2b] truncate">{t.name}</span>
                      <span className={`text-[11.5px] ${t.uploaded ? "text-[#006837]" : "text-[#a19e99]"}`}>
                        {t.uploaded ? "Uploaded" : "Missing"}
                      </span>
                    </div>
                    <label className="cursor-pointer h-[28px] px-3 rounded-[6px] border border-[#e6e5e3] bg-white hover:bg-[#f4f3f3] text-[12px] font-medium text-[#2c2c2b] inline-flex items-center gap-1.5">
                      <Upload size={12} />
                      <span>{uploadingTpl === t.name ? "Uploading..." : t.uploaded ? "Replace" : "Upload"}</span>
                      <input
                        type="file"
                        accept="image/png"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file || !activeWorkspace?.id) return;
                          setUploadingTpl(t.name);
                          try {
                            const fd = new FormData();
                            fd.set("workspaceId", activeWorkspace.id);
                            fd.set("name", t.name);
                            fd.set("file", file);
                            const res = await fetch("/api/workspace/id-cards/templates", {
                              method: "POST",
                              body: fd,
                            });
                            const json = await res.json();
                            if (!res.ok) throw new Error(json.error || "Upload failed");
                            setTemplates((prev) =>
                              prev.map((x) => (x.name === t.name ? { ...x, uploaded: true } : x))
                            );
                            showNotice(`Uploaded ${t.name}`);
                          } catch (err) {
                            setError(err instanceof Error ? err.message : "Template upload failed");
                          } finally {
                            setUploadingTpl(null);
                          }
                        }}
                      />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
