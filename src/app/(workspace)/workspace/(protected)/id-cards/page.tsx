"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CreditCard,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import {
  ASSIGNABLE_ID_CARD_ROLES,
  ID_CARD_STAGES,
  formatMoney,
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
  const { activeWorkspace, currentExecutive } = useWorkspace();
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
    instapay_note:
      "Send the exact total via InstaPay, take a screenshot of your confirmation, then return here to upload it. Your progress is saved automatically.",
    pin_bundle_enabled: true,
    pin_bundle_price: null,
    applications_open: true,
  });
  const [merch, setMerch] = useState<IdCardMerchItem[]>([]);
  const [savingSettings, setSavingSettings] = useState(false);

  // Add new merch item state (e.g. T-shirts)
  const [newCat, setNewCat] = useState<IdCardMerchCategory>("tshirt");
  const [newName, setNewName] = useState("");
  const [newVariant, setNewVariant] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPrice, setNewPrice] = useState("250");
  const [newBadge, setNewBadge] = useState("");
  const [newSizes, setNewSizes] = useState("S, M, L, XL, XXL");
  const [newImage, setNewImage] = useState<File | null>(null);
  const [addingMerch, setAddingMerch] = useState(false);

  const isGs = currentExecutive?.role === "general_secretary";

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const loadAll = useCallback(async () => {
    if (!activeWorkspace?.id) return;
    setLoading(true);
    setError(null);
    try {
      const qs = `?workspaceId=${encodeURIComponent(activeWorkspace.id)}`;
      const [rolesRes, merchRes] = await Promise.all([
        fetch(`/api/workspace/id-cards/roles${qs}`),
        fetch(`/api/workspace/id-cards/merch${qs}`),
      ]);
      const rolesJson = await rolesRes.json();
      const merchJson = await merchRes.json();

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
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          userId,
          portalRole,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Assignment failed");
      setSelectedUserByRole((prev) => ({ ...prev, [portalRole]: "" }));
      showNotice("Executive assigned to ID card role.");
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
      showNotice("Assignment removed.");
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
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          kind: "settings",
          settings,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save settings");
      showNotice("ID card pricing & InstaPay settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdateMerchField = async (
    id: string,
    patch: Record<string, unknown>
  ) => {
    if (!activeWorkspace?.id) return;
    setError(null);
    try {
      const res = await fetch("/api/workspace/id-cards/merch", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          id,
          ...patch,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not update item");
      setMerch((prev) => prev.map((m) => (m.id === id ? json.item : m)));
      showNotice("Merch item updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  };

  const handleDeleteMerch = async (id: string) => {
    if (!activeWorkspace?.id) return;
    if (!window.confirm("Remove this merch item from the catalog?")) return;
    setError(null);
    try {
      const res = await fetch(
        `/api/workspace/id-cards/merch?id=${encodeURIComponent(id)}&workspaceId=${encodeURIComponent(activeWorkspace.id)}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not delete item");
      setMerch((prev) => prev.filter((m) => m.id !== id));
      showNotice("Merch item deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const handleAddMerch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace?.id || !newImage || !newName.trim()) {
      setError("Please provide an item name and mockup image.");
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
      fd.set("badge", newBadge.trim());
      fd.set("sizes", newCat === "tshirt" ? newSizes : "");
      fd.set("imageFile", newImage);

      const res = await fetch("/api/workspace/id-cards/merch", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add item");
      setNewName("");
      setNewVariant("");
      setNewDesc("");
      setNewBadge("");
      setNewImage(null);
      setMerch((prev) => [...prev, json.item]);
      showNotice("New merch mockup added! It is now live on the application form.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add merch item");
    } finally {
      setAddingMerch(false);
    }
  };

  const execById = new Map(executives.map((ex) => [ex.user_id, ex]));

  return (
    <div
      data-design-system="notion-neue"
      className="min-h-screen bg-[#f7f8f7] text-[#17201b]"
    >
      <header className="sticky top-0 z-20 border-b border-[#e4e8e5] bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-[1160px] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dce2de] px-3 py-1.5 text-[13px] font-medium text-[#2c3530] hover:bg-[#f2f5f3]"
            >
              <ArrowLeft size={14} />
              <span>Workspace</span>
            </Link>
            <div>
              <h1 className="text-[18px] font-bold tracking-tight text-[#0d1f16]">
                ID Card Portal Manager
              </h1>
              <p className="text-[12px] text-[#5e6b64]">
                Appoint executives, manage merch mockups, and configure InstaPay pricing
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/idcard/apply"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dce2de] bg-white px-3.5 py-2 text-[13px] font-medium text-[#2c3530] hover:bg-[#f2f5f3]"
            >
              <span>Public Form</span>
              <ArrowUpRight size={14} />
            </Link>
            <Link
              href="/idcard"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#008751] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#006b3f]"
            >
              <span>Open Portal</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1160px] px-5 py-7 space-y-6">
        {!isGs && !loading && error ? (
          <div className="rounded-2xl border border-[#f5c6c2] bg-[#fce8e6] p-5 text-[14px] text-[#a51c19]">
            {error}
          </div>
        ) : null}

        {toast ? (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[#0d1f16] px-4 py-2.5 text-[13px] font-medium text-white shadow-lg">
            <Check size={15} className="text-[#4ade80]" />
            <span>{toast}</span>
          </div>
        ) : null}

        {error && (isGs || !loading) ? (
          <div className="rounded-xl border border-[#f5c6c2] bg-[#fce8e6] px-4 py-3 text-[13px] text-[#a51c19]">
            {error}
          </div>
        ) : null}

        {/* Live Stage Snapshot */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {ID_CARD_STAGES.slice(0, 6).map((st) => (
            <Link
              key={st.stage}
              href={`/idcard?stage=${st.stage}`}
              className="rounded-2xl border border-[#e4e8e5] bg-white p-4 hover:border-[#008751]/40 transition-colors"
            >
              <div className="text-[11px] font-medium uppercase tracking-wide text-[#66736c]">
                {st.shortLabel}
              </div>
              <div className="mt-1 text-[26px] font-bold text-[#0d1f16]">
                {counts[st.stage] ?? 0}
              </div>
            </Link>
          ))}
        </section>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-[#e4e8e5] pb-3">
          {[
            { id: "roles" as const, label: "Team Appointments", icon: Users },
            { id: "merch" as const, label: "Merch & Mockups", icon: ShoppingBag },
            { id: "settings" as const, label: "Pricing & InstaPay", icon: CreditCard },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#0d1f16] text-white"
                    : "bg-white border border-[#dce2de] text-[#3a4540] hover:bg-[#f2f5f3]"
                }`}
              >
                <Icon size={15} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#e4e8e5] bg-white p-10 text-center text-[14px] text-[#66736c]">
            Loading ID Card Portal configuration...
          </div>
        ) : tab === "roles" ? (
          <section className="space-y-4">
            <div className="rounded-2xl border border-[#d6e9df] bg-[#eef7f2] px-5 py-4 text-[13px] text-[#145334]">
              <strong>Shared login:</strong> Any executive you appoint below logs in at{" "}
              <span className="font-semibold">idcard.nsue.org/login</span> using the exact same
              email and password they already use for <span className="font-semibold">/workspace</span>.
              As General Secretary, you automatically have full Admin access to every stage.
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {ASSIGNABLE_ID_CARD_ROLES.map((def) => {
                const assignedHere = assignments.filter((a) => a.portal_role === def.role);
                const selectedUid = selectedUserByRole[def.role] ?? "";
                return (
                  <div
                    key={def.role}
                    className="rounded-2xl border border-[#e4e8e5] bg-white p-5 space-y-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-[15px] font-bold text-[#0d1f16]">{def.label}</h2>
                        <span className="rounded-full bg-[#f0f4f2] px-2.5 py-0.5 text-[11px] font-semibold text-[#47544d]">
                          {assignedHere.length} assigned
                        </span>
                      </div>
                      <p className="mt-1 text-[12.5px] text-[#5e6b64]">{def.description}</p>
                    </div>

                    <div className="space-y-2">
                      {assignedHere.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[#dce2de] px-3.5 py-3 text-[12.5px] text-[#78857f]">
                          No executive appointed yet.
                        </div>
                      ) : (
                        assignedHere.map((a) => {
                          const ex = execById.get(a.user_id);
                          return (
                            <div
                              key={a.id}
                              className="flex items-center justify-between gap-3 rounded-xl bg-[#f6f8f7] px-3.5 py-2.5"
                            >
                              <div className="min-w-0">
                                <div className="truncate text-[13px] font-semibold text-[#0d1f16]">
                                  {ex?.full_name ?? "Executive"}
                                </div>
                                <div className="truncate text-[11.5px] text-[#5e6b64]">
                                  {ex?.position_title ?? "Member"} • {ex?.email ?? a.user_id}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleRemoveRole(a.id)}
                                className="rounded-lg p-1.5 text-[#b42318] hover:bg-[#fee4e2] cursor-pointer"
                                title="Remove assignment"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <select
                        value={selectedUid}
                        onChange={(e) =>
                          setSelectedUserByRole((prev) => ({
                            ...prev,
                            [def.role]: e.target.value,
                          }))
                        }
                        className="flex-1 h-9 rounded-xl border border-[#d6ddd8] bg-white px-3 text-[12.5px] text-[#17201b] outline-none focus:border-[#008751]"
                      >
                        <option value="">Choose an executive...</option>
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
                        className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#008751] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#006b3f] disabled:opacity-40 cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>Appoint</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : tab === "merch" ? (
          <section className="space-y-6">
            {/* Existing items */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {merch.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-2xl border bg-white overflow-hidden flex flex-col ${
                    item.is_active === false ? "opacity-60 border-[#e4e8e5]" : "border-[#dce2de]"
                  }`}
                >
                  <div className="relative aspect-[4/3] bg-[#f4f6f5] flex items-center justify-center p-4">
                    <img
                      src={item.image_url}
                      alt={item.name}
                      className="max-h-full max-w-full object-contain"
                    />
                    <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#0d1f16] border border-[#e4e8e5]">
                      {item.category}
                    </span>
                    {item.badge ? (
                      <span className="absolute top-3 right-3 rounded-full bg-[#008751] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </div>
                  <div className="p-4 space-y-3 flex-1 flex flex-col">
                    <div>
                      <h3 className="text-[14px] font-bold text-[#0d1f16]">{item.name}</h3>
                      <p className="text-[12px] text-[#5e6b64]">{item.variant_label}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-[11.5px] font-medium text-[#5e6b64]">
                        Price ({settings.currency})
                      </label>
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
                        className="w-24 h-8 rounded-lg border border-[#d6ddd8] px-2.5 text-[12.5px] font-semibold"
                      />
                    </div>
                    <div className="mt-auto pt-2 flex items-center justify-between gap-2 border-t border-[#eef1ef]">
                      <button
                        type="button"
                        onClick={() =>
                          void handleUpdateMerchField(item.id, {
                            is_active: item.is_active === false,
                          })
                        }
                        className={`rounded-full px-3 py-1 text-[11.5px] font-semibold cursor-pointer ${
                          item.is_active === false
                            ? "bg-[#e6f4ea] text-[#137333]"
                            : "bg-[#f2f4f3] text-[#49554f]"
                        }`}
                      >
                        {item.is_active === false ? "Enable" : "Visible"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteMerch(item.id)}
                        className="rounded-lg p-1.5 text-[#b42318] hover:bg-[#fee4e2] cursor-pointer"
                        title="Delete merch item"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Add New Merch Mockup (T-Shirts, extra pins, caps) */}
            <form
              onSubmit={handleAddMerch}
              className="rounded-2xl border border-[#dce2de] bg-white p-6 space-y-4"
            >
              <div>
                <h2 className="text-[16px] font-bold text-[#0d1f16]">
                  Add New Merch Item / T-Shirt Mockup
                </h2>
                <p className="text-[12.5px] text-[#5e6b64]">
                  As soon as you add a T-shirt mockup here, the T-Shirt step automatically
                  appears on the live student application form.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#3a4540]">Category</label>
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value as IdCardMerchCategory)}
                    className="w-full h-10 rounded-xl border border-[#d6ddd8] px-3 text-[13px]"
                  >
                    <option value="tshirt">Union T-Shirt</option>
                    <option value="pin">Lapel / Cloth Pin</option>
                    <option value="cap">Baseball / Face Cap</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#3a4540]">Item Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. NSUE Heritage Tee"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#d6ddd8] px-3 text-[13px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#3a4540]">Variant Label</label>
                  <input
                    type="text"
                    placeholder="e.g. Emerald Green"
                    value={newVariant}
                    onChange={(e) => setNewVariant(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#d6ddd8] px-3 text-[13px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#3a4540]">
                    Price ({settings.currency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#d6ddd8] px-3 text-[13px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#3a4540]">Badge (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. New Drop"
                    value={newBadge}
                    onChange={(e) => setNewBadge(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#d6ddd8] px-3 text-[13px]"
                  />
                </div>
                {newCat === "tshirt" ? (
                  <div className="space-y-1">
                    <label className="text-[12px] font-semibold text-[#3a4540]">Sizes</label>
                    <input
                      type="text"
                      value={newSizes}
                      onChange={(e) => setNewSizes(e.target.value)}
                      className="w-full h-10 rounded-xl border border-[#d6ddd8] px-3 text-[13px]"
                    />
                  </div>
                ) : null}
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#3a4540]">Short Description</label>
                  <input
                    type="text"
                    placeholder="Heavyweight cotton tee with embroidered NSUE crest."
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#d6ddd8] px-3 text-[13px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#3a4540]">Mockup Image</label>
                  <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#008751]/60 bg-[#f4faf6] px-3 text-[12.5px] font-medium text-[#0f5132]">
                    <Upload size={14} />
                    <span className="truncate">
                      {newImage ? newImage.name : "Upload JPG, PNG, or WebP mockup"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => setNewImage(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>
              </div>
              <button
                type="submit"
                disabled={addingMerch}
                className="inline-flex items-center gap-2 rounded-full bg-[#008751] px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-[#006b3f] disabled:opacity-50 cursor-pointer"
              >
                <Plus size={15} />
                <span>{addingMerch ? "Uploading..." : "Add to Merch Catalog"}</span>
              </button>
            </form>
          </section>
        ) : (
          <form
            onSubmit={handleSaveSettings}
            className="rounded-2xl border border-[#dce2de] bg-white p-6 space-y-5 max-w-[780px]"
          >
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="text-[12px] font-semibold text-[#3a4540]">Currency</label>
                <select
                  value={settings.currency}
                  onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
                  className="w-full h-10 rounded-xl border border-[#d6ddd8] px-3 text-[13px]"
                >
                  <option value="EGP">EGP (Egyptian Pound)</option>
                  <option value="NGN">NGN (Nigerian Naira)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-semibold text-[#3a4540]">
                  Normal Card Fee ({settings.currency})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={settings.normal_card_fee}
                  onChange={(e) =>
                    setSettings({ ...settings, normal_card_fee: Number(e.target.value) })
                  }
                  className="w-full h-10 rounded-xl border border-[#d6ddd8] px-3 text-[13px]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-semibold text-[#3a4540]">
                  Honorary Card Fee ({settings.currency})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={settings.honorary_card_fee}
                  onChange={(e) =>
                    setSettings({ ...settings, honorary_card_fee: Number(e.target.value) })
                  }
                  className="w-full h-10 rounded-xl border border-[#d6ddd8] px-3 text-[13px]"
                />
              </div>
            </div>

            <div className="border-t border-[#eef1ef] pt-4 space-y-4">
              <h3 className="text-[14px] font-bold text-[#0d1f16]">InstaPay Payment Details</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#3a4540]">InstaPay Handle / IPA</label>
                  <input
                    type="text"
                    value={settings.instapay_handle}
                    onChange={(e) => setSettings({ ...settings, instapay_handle: e.target.value })}
                    placeholder="nsue@instapay"
                    className="w-full h-10 rounded-xl border border-[#d6ddd8] px-3 text-[13px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#3a4540]">InstaPay Phone (optional)</label>
                  <input
                    type="text"
                    value={settings.instapay_phone}
                    onChange={(e) => setSettings({ ...settings, instapay_phone: e.target.value })}
                    placeholder="01XXXXXXXXX"
                    className="w-full h-10 rounded-xl border border-[#d6ddd8] px-3 text-[13px]"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[12px] font-semibold text-[#3a4540]">Account Display Name</label>
                  <input
                    type="text"
                    value={settings.instapay_account_name}
                    onChange={(e) =>
                      setSettings({ ...settings, instapay_account_name: e.target.value })
                    }
                    className="w-full h-10 rounded-xl border border-[#d6ddd8] px-3 text-[13px]"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[12px] font-semibold text-[#3a4540]">Student Instructions</label>
                  <textarea
                    rows={2}
                    value={settings.instapay_note}
                    onChange={(e) => setSettings({ ...settings, instapay_note: e.target.value })}
                    className="w-full rounded-xl border border-[#d6ddd8] p-3 text-[13px]"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-[#eef1ef] pt-4 space-y-3">
              <label className="flex items-center gap-2.5 text-[13px] font-semibold text-[#0d1f16]">
                <input
                  type="checkbox"
                  checked={settings.pin_bundle_enabled}
                  onChange={(e) =>
                    setSettings({ ...settings, pin_bundle_enabled: e.target.checked })
                  }
                />
                <span>Enable &ldquo;All 3 Pins&rdquo; Collector&apos;s Bundle discount</span>
              </label>
              {settings.pin_bundle_enabled ? (
                <div className="flex items-center gap-3">
                  <label className="text-[12.5px] text-[#5e6b64]">
                    Bundle price for all 3 pins ({settings.currency}):
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="e.g. 60"
                    value={settings.pin_bundle_price ?? ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        pin_bundle_price:
                          e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                    className="w-28 h-9 rounded-xl border border-[#d6ddd8] px-3 text-[13px]"
                  />
                </div>
              ) : null}

              <label className="flex items-center gap-2.5 text-[13px] font-semibold text-[#0d1f16] pt-2">
                <input
                  type="checkbox"
                  checked={settings.applications_open}
                  onChange={(e) =>
                    setSettings({ ...settings, applications_open: e.target.checked })
                  }
                />
                <span>Accepting new ID card applications</span>
              </label>
            </div>

            <div className="pt-2 flex items-center justify-between gap-3">
              <span className="text-[12px] text-[#5e6b64]">
                Preview: Normal {formatMoney(settings.normal_card_fee, settings.currency)} •
                Honorary {formatMoney(settings.honorary_card_fee, settings.currency)}
              </span>
              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-full bg-[#008751] px-6 py-2.5 text-[13px] font-semibold text-white hover:bg-[#006b3f] disabled:opacity-50 cursor-pointer"
              >
                {savingSettings ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
