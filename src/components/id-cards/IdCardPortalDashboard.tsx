"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  LogOut,
  MessageCircle,
  PackageCheck,
  Printer,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  CORRECTION_PRESETS,
  ID_CARD_STAGES,
  buildWhatsAppUrl,
  daysWaiting,
  formatMoney,
  getRoleLabel,
  getStageMeta,
  type IdCardApplicationRecord,
  type IdCardEventRecord,
  type IdCardPortalRole,
  type IdCardWorkflowStage,
} from "@/lib/id-cards/types";

interface CallerSummary {
  userId: string;
  fullName: string;
  email: string;
  positionTitle: string;
  isAdmin: boolean;
  roles: IdCardPortalRole[];
}

interface BatchSummary {
  id: string;
  batch_code: string;
  card_count: number;
  normal_count: number;
  honorary_count: number;
  status: string;
  created_at: string;
  printed_at: string | null;
}

const DEFAULT_STAGE_BY_ROLE: Partial<Record<IdCardPortalRole, IdCardWorkflowStage>> = {
  intake: "intake_review",
  verifier: "eligibility_review",
  finance: "payment_review",
  printer: "print_queue",
  delivery: "ready_for_delivery",
  admin: "intake_review",
};

export function IdCardPortalDashboard({
  initialStage,
}: {
  initialStage?: string;
}) {
  const router = useRouter();
  const [caller, setCaller] = useState<CallerSummary | null>(null);
  const [activeStage, setActiveStage] = useState<string>(initialStage || "intake_review");
  const [stageInitialized, setStageInitialized] = useState(Boolean(initialStage));
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [oldestAt, setOldestAt] = useState<Record<string, string | null>>({});
  const [applications, setApplications] = useState<IdCardApplicationRecord[]>([]);
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState("");
  const [merchOnly, setMerchOnly] = useState(false);

  // Review drawer state
  const [selectedApp, setSelectedApp] = useState<IdCardApplicationRecord | null>(null);
  const [events, setEvents] = useState<IdCardEventRecord[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [acting, setActing] = useState(false);

  // Correction modal state
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [corrReason, setCorrReason] = useState(CORRECTION_PRESETS[0].label);
  const [corrFields, setCorrFields] = useState<string[]>(CORRECTION_PRESETS[0].fields);
  const [corrNote, setCorrNote] = useState("");

  // Reject modal state
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  // Batch print selection
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [creatingBatch, setCreatingBatch] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const fetchQueue = useCallback(
    async (stageToFetch: string) => {
      setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams();
        qs.set("stage", stageToFetch);
        if (search.trim()) qs.set("q", search.trim());
        if (tierFilter) qs.set("tier", tierFilter);
        if (merchOnly) qs.set("merchOnly", "1");

        const res = await fetch(`/api/id-cards/queue?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Could not load applications");

        const c = json.caller as CallerSummary;
        setCaller(c);
        setCounts(json.counts ?? {});
        setOldestAt(json.oldestAt ?? {});
        setApplications(json.applications ?? []);
        setBatches(json.batches ?? []);

        if (!stageInitialized && c.roles.length > 0) {
          const preferred =
            c.roles.find((r) => r !== "admin" && DEFAULT_STAGE_BY_ROLE[r]) ??
            c.roles[0];
          const nextStage = DEFAULT_STAGE_BY_ROLE[preferred] ?? "intake_review";
          setStageInitialized(true);
          if (nextStage !== stageToFetch) {
            setActiveStage(nextStage);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load queue");
      } finally {
        setLoading(false);
      }
    },
    [search, tierFilter, merchOnly, stageInitialized]
  );

  useEffect(() => {
    void fetchQueue(activeStage);
  }, [activeStage, fetchQueue]);

  const canActOnStage = useCallback(
    (stage: IdCardWorkflowStage) => {
      if (!caller) return false;
      if (caller.isAdmin) return true;
      const ownerRole = getStageMeta(stage).ownerRole;
      return Boolean(ownerRole && caller.roles.includes(ownerRole));
    },
    [caller]
  );

  const openDetail = async (app: IdCardApplicationRecord) => {
    setSelectedApp(app);
    setEvents([]);
    setSignedUrls({});
    setLoadingDetail(true);
    try {
      const evPromise = fetch(`/api/id-cards/queue?detailId=${encodeURIComponent(app.id)}`).then(
        (r) => r.json()
      );
      const fileKinds: Array<{ key: string; path: string | null }> = [
        { key: "profile_photo", path: app.profile_photo_path },
        { key: "eligibility_doc", path: app.eligibility_doc_path },
        { key: "payment_proof", path: app.proof_storage_path },
      ];
      const filePromises = fileKinds
        .filter((f) => Boolean(f.path))
        .map(async (f) => {
          const res = await fetch(
            `/api/id-cards/${encodeURIComponent(app.id)}/file?kind=${f.key}`
          );
          const json = await res.json();
          return res.ok && json.url ? { key: f.key, url: json.url as string } : null;
        });

      const [evJson, ...fileResults] = await Promise.all([evPromise, ...filePromises]);
      setEvents(evJson.events ?? []);
      const urlMap: Record<string, string> = {};
      for (const fr of fileResults) {
        if (fr) urlMap[fr.key] = fr.url;
      }
      setSignedUrls(urlMap);
    } catch {
      // Keep drawer usable even if one preview fails
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleTransition = async (payload: {
    action: "approve_forward" | "request_correction" | "reject";
    reason?: string;
    note?: string;
    fields?: string[];
  }) => {
    if (!selectedApp) return;
    setActing(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/id-cards/${encodeURIComponent(selectedApp.id)}/transition`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Action failed");

      setCorrectionOpen(false);
      setRejectOpen(false);
      setCorrNote("");
      setRejectReason("");
      setSelectedApp(null);

      showToast(
        payload.action === "approve_forward"
          ? `Moved to ${getStageMeta(json.workflow_stage).label}.`
          : payload.action === "request_correction"
          ? "Correction requested — applicant can now re-upload."
          : "Application marked rejected."
      );
      await fetchQueue(activeStage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update application");
    } finally {
      setActing(false);
    }
  };

  const handleCreateBatch = async () => {
    if (selectedBatchIds.length === 0) return;
    setCreatingBatch(true);
    setError(null);
    try {
      const res = await fetch("/api/id-cards/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", applicationIds: selectedBatchIds }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Batch creation failed");
      setSelectedBatchIds([]);
      showToast(`Created batch ${json.batch.batch_code}! Ready to download PDF.`);
      await fetchQueue(activeStage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create print batch");
    } finally {
      setCreatingBatch(false);
    }
  };

  const handleMarkBatchPrinted = async (batchId: string) => {
    setError(null);
    try {
      const res = await fetch("/api/id-cards/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_printed", batchId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not mark batch printed");
      showToast(`${json.movedCount} card(s) sent to Delivery queue!`);
      await fetchQueue(activeStage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark batch printed");
    }
  };

  const handleSignOut = async () => {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.push("/idcard/login");
    router.refresh();
  };

  const visibleTabs = useMemo(() => {
    if (!caller) return ID_CARD_STAGES;
    return ID_CARD_STAGES;
  }, [caller]);

  const makeWhatsAppForApp = (app: IdCardApplicationRecord) => {
    const name = app.name_english || app.full_name;
    let msg = `Hello ${name}, this is NSUE regarding your ID card application (${app.reference_code}).`;
    if (app.workflow_stage === "needs_correction" && app.correction_reason) {
      msg = `Hello ${name}, we reviewed your NSUE ID card application (${app.reference_code}) and need a quick update: ${app.correction_reason}.${app.correction_note ? ` Note: ${app.correction_note}` : ""} Please visit idcard.nsue.org/status with your email & reference code to re-upload.`;
    } else if (
      app.workflow_stage === "payment_review" &&
      app.payment_status === "Awaiting Payment"
    ) {
      msg = `Hello ${name}, your NSUE ID card application (${app.reference_code}) is verified and waiting for payment (${formatMoney(app.total_amount, app.currency)} via InstaPay). Please visit idcard.nsue.org/status to upload your receipt.`;
    } else if (app.workflow_stage === "ready_for_delivery") {
      const itemsText =
        app.order_items && app.order_items.length > 0
          ? ` along with your merch (${app.order_items
              .map((i) => `${i.quantity > 1 ? `${i.quantity}x ` : ""}${i.variant_label || i.item_name}${i.selected_size ? ` (${i.selected_size})` : ""}`)
              .join(", ")})`
          : "";
      msg = `Great news ${name}! Your NSUE ${app.membership_tier === "honorary" ? "Honorary " : ""}ID Card (${app.reference_code}) is printed and ready for pickup/delivery${itemsText}.`;
    }
    return buildWhatsAppUrl(app.phone, msg);
  };

  const toggleBatchSelect = (id: string) => {
    setSelectedBatchIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const activePrintBatches = batches.filter((b) => b.status === "created");

  return (
    <div className="min-h-screen bg-[#f5f7f6] text-[#132018]">
      {toast ? (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[#0d1f16] px-4 py-2.5 text-[13px] font-medium text-white shadow-xl">
          <Check size={15} className="text-[#4ade80]" />
          <span>{toast}</span>
        </div>
      ) : null}

      {/* Top Navigation */}
      <header className="sticky top-0 z-20 border-b border-[#e2e7e4] bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/assets/website/nsue-logo-192.png"
              alt="NSUE"
              className="h-9 w-9 rounded-xl object-contain border border-[#e5eae7] bg-white p-0.5"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[16px] font-bold tracking-tight text-[#0d1f16]">
                  NSUE ID Card Portal
                </h1>
                <span className="hidden sm:inline rounded-full bg-[#eaf6ef] px-2 py-0.5 text-[10.5px] font-semibold text-[#006b3f]">
                  idcard.nsue.org
                </span>
              </div>
              {caller ? (
                <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#5e6b64]">
                  <span className="font-medium text-[#223028]">{caller.fullName}</span>
                  <span>•</span>
                  <span>{caller.roles.map(getRoleLabel).join(", ")}</span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/idcard/apply"
              target="_blank"
              className="hidden md:inline-flex items-center gap-1 rounded-full border border-[#d9e0dc] px-3 py-1.5 text-[12px] font-medium text-[#2a3630] hover:bg-[#f2f5f3]"
            >
              <span>Public Form</span>
              <ExternalLink size={12} />
            </Link>
            {caller?.isAdmin ? (
              <Link
                href="/workspace/id-cards"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#d9e0dc] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0d1f16] hover:bg-[#f2f5f3]"
              >
                <Settings size={13} />
                <span className="hidden sm:inline">Assign Roles / Merch</span>
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => void fetchQueue(activeStage)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#d9e0dc] bg-white text-[#2a3630] hover:bg-[#f2f5f3] cursor-pointer"
              title="Refresh"
            >
              <RefreshCw size={14} />
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#d9e0dc] bg-white px-3 py-1.5 text-[12px] font-medium text-[#b42318] hover:bg-[#fef3f2] cursor-pointer"
            >
              <LogOut size={13} />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] px-4 sm:px-6 py-5 space-y-5">
        {error ? (
          <div className="rounded-xl border border-[#f5c6c2] bg-[#fce8e6] px-4 py-3 text-[13px] text-[#b42318] flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        ) : null}

        {/* Stage Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {visibleTabs.map((st) => {
            const count = counts[st.stage] ?? 0;
            const active = activeStage === st.stage;
            const mine = canActOnStage(st.stage);
            const oldest = oldestAt[st.stage];
            const waitDays = oldest && count > 0 ? daysWaiting(oldest) : 0;
            return (
              <button
                key={st.stage}
                type="button"
                onClick={() => {
                  setActiveStage(st.stage);
                  setSelectedBatchIds([]);
                }}
                className={`shrink-0 inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[12.5px] font-semibold transition-all cursor-pointer border ${
                  active
                    ? "bg-[#0d1f16] text-white border-[#0d1f16] shadow-sm"
                    : "bg-white text-[#2f3b34] border-[#dfe5e1] hover:border-[#008751]/40"
                }`}
              >
                <span>{st.shortLabel}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    active
                      ? "bg-white/20 text-white"
                      : count > 0
                      ? "bg-[#eef3f0] text-[#0d1f16]"
                      : "bg-[#f5f7f6] text-[#7c8982]"
                  }`}
                >
                  {count}
                </span>
                {mine && !caller?.isAdmin ? (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? "bg-[#4ade80]" : "bg-[#008751]"
                    }`}
                    title="Your assigned stage"
                  />
                ) : null}
                {caller?.isAdmin && waitDays >= 3 && st.stage !== "delivered" ? (
                  <span className="text-[10px] font-bold text-[#d97706]">
                    {waitDays}d
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Active Print Batches Strip (on print_queue tab) */}
        {activeStage === "print_queue" && activePrintBatches.length > 0 ? (
          <div className="rounded-2xl border border-[#cbf0f8] bg-[#f2fbfd] p-4 space-y-3">
            <div className="flex items-center gap-2 text-[13px] font-bold text-[#005f66]">
              <Printer size={15} />
              <span>Pending Print Batches</span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {activePrintBatches.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-[#d6eef4] px-4 py-3"
                >
                  <div>
                    <div className="text-[13px] font-bold text-[#0d1f16]">
                      {b.batch_code}
                    </div>
                    <div className="text-[11.5px] text-[#5e6b64]">
                      {b.card_count} card(s) • {b.normal_count} Normal, {b.honorary_count} Honorary
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={`/api/id-cards/batches/${encodeURIComponent(b.id)}/pdf`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#007b83] px-3 py-1.5 text-[12px] font-semibold text-[#007b83] hover:bg-[#e4f7fb]"
                    >
                      <Download size={13} />
                      <span>PDF Sheet</span>
                    </a>
                    {canActOnStage("print_queue") ? (
                      <button
                        type="button"
                        onClick={() => void handleMarkBatchPrinted(b.id)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#008751] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#006b3f] cursor-pointer"
                      >
                        <CheckCircle2 size={13} />
                        <span>Mark Printed</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Filters & Batch Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e2e7e4] bg-white p-3.5">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-[360px]">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#78857f]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, ref code, university, phone..."
                className="w-full h-9 rounded-full border border-[#dce2de] bg-[#fafbfa] pl-9 pr-3 text-[12.5px] outline-none focus:border-[#008751]"
              />
            </div>
            <select
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
              className="h-9 rounded-full border border-[#dce2de] bg-white px-3 text-[12.5px]"
            >
              <option value="">All Tiers</option>
              <option value="normal">Normal</option>
              <option value="honorary">Honorary</option>
            </select>
            <label className="inline-flex items-center gap-1.5 rounded-full border border-[#dce2de] px-3 h-9 text-[12.5px] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={merchOnly}
                onChange={(e) => setMerchOnly(e.target.checked)}
              />
              <span>With Merch</span>
            </label>
          </div>

          {activeStage === "print_queue" && canActOnStage("print_queue") ? (
            <button
              type="button"
              disabled={selectedBatchIds.length === 0 || creatingBatch}
              onClick={() => void handleCreateBatch()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#007b83] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[#006066] disabled:opacity-40 cursor-pointer"
            >
              <Printer size={14} />
              <span>
                {creatingBatch
                  ? "Creating Batch..."
                  : `Create Batch (${selectedBatchIds.length})`}
              </span>
            </button>
          ) : null}
        </div>

        {/* Applications List */}
        {loading ? (
          <div className="rounded-2xl border border-[#e2e7e4] bg-white p-12 text-center text-[13.5px] text-[#66736c]">
            Loading queue...
          </div>
        ) : applications.length === 0 ? (
          <div className="rounded-2xl border border-[#e2e7e4] bg-white p-12 text-center space-y-2">
            <div className="text-[15px] font-semibold text-[#0d1f16]">
              Nothing in {getStageMeta(activeStage).label}
            </div>
            <p className="text-[13px] text-[#66736c]">
              Applications forwarded to this stage will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {applications.map((app) => {
              const waUrl = makeWhatsAppForApp(app);
              const waited = daysWaiting(app.updated_at || app.created_at);
              const isHon = app.membership_tier === "honorary";
              const items = app.order_items ?? [];
              const checked = selectedBatchIds.includes(app.id);

              return (
                <article
                  key={app.id}
                  className={`rounded-2xl border bg-white p-4 flex flex-col gap-3 transition-shadow hover:shadow-md ${
                    isHon ? "border-[#e6c86b]" : "border-[#e2e7e4]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {activeStage === "print_queue" && canActOnStage("print_queue") ? (
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleBatchSelect(app.id)}
                          className="mt-1 h-4 w-4 accent-[#007b83] cursor-pointer"
                        />
                      ) : null}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-[#008751]">
                            {app.reference_code}
                          </span>
                          {isHon ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10px] font-bold text-[#92400e]">
                              <Sparkles size={10} />
                              HONORARY
                            </span>
                          ) : (
                            <span className="rounded-full bg-[#f0f4f2] px-2 py-0.5 text-[10px] font-semibold text-[#47544d]">
                              NORMAL
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 truncate text-[15px] font-bold text-[#0d1f16]">
                          {app.name_english || app.full_name}
                        </h3>
                        {app.name_arabic ? (
                          <div
                            dir="rtl"
                            className="truncate text-[13px] text-[#4c5952]"
                          >
                            {app.name_arabic}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#f5f7f6] px-2 py-0.5 text-[11px] font-medium text-[#5e6b64]">
                      <Clock size={11} />
                      {waited}d
                    </span>
                  </div>

                  <div className="text-[12.5px] text-[#4c5952] space-y-0.5">
                    <div className="font-medium text-[#213027]">{app.university}</div>
                    {app.faculty || app.department ? (
                      <div className="truncate text-[12px]">
                        {[app.faculty, app.department].filter(Boolean).join(" • ")}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] border-t border-[#eef1ef] pt-2.5">
                    <span className="font-bold text-[#0d1f16]">
                      {formatMoney(app.total_amount, app.currency)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                        app.payment_status === "Verified by Treasurer"
                          ? "bg-[#d0f4d8] text-[#0f6220]"
                          : app.payment_status === "Proof Submitted"
                          ? "bg-[#e8f0fe] text-[#174ea6]"
                          : "bg-[#fef7e0] text-[#b06000]"
                      }`}
                    >
                      {app.payment_status}
                    </span>
                  </div>

                  {items.length > 0 ? (
                    <div className="rounded-xl bg-[#f6f9f7] px-3 py-2 text-[11.5px] text-[#213a2c] flex items-start gap-1.5">
                      <ShoppingBag size={13} className="mt-0.5 shrink-0 text-[#008751]" />
                      <span className="leading-snug">
                        {items
                          .map(
                            (i) =>
                              `${i.quantity > 1 ? `${i.quantity}x ` : ""}${i.variant_label || i.item_name}${i.selected_size ? ` (${i.selected_size})` : ""}`
                          )
                          .join(", ")}
                      </span>
                    </div>
                  ) : null}

                  {app.workflow_stage === "needs_correction" && app.correction_reason ? (
                    <div className="rounded-xl bg-[#fef0e7] px-3 py-2 text-[11.5px] text-[#9a3d00]">
                      <strong>Flagged:</strong> {app.correction_reason}
                    </div>
                  ) : null}

                  <div className="mt-auto pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void openDetail(app)}
                      className="flex-1 h-9 rounded-full bg-[#0d1f16] text-[12.5px] font-semibold text-white hover:bg-[#193828] cursor-pointer"
                    >
                      Review
                    </button>
                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#ccebd8] bg-[#eefaf2] text-[#008751] hover:bg-[#dcf5e6]"
                        title="Message on WhatsApp"
                      >
                        <MessageCircle size={15} />
                      </a>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Review Drawer */}
      {selectedApp ? (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-[1px]">
          <div className="h-full w-full max-w-[640px] bg-white shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-start justify-between gap-3 border-b border-[#e5eae7] px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[12px] font-bold text-[#008751]">
                    {selectedApp.reference_code}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStageMeta(selectedApp.workflow_stage).badgeClass}`}
                  >
                    {getStageMeta(selectedApp.workflow_stage).label}
                  </span>
                  {selectedApp.membership_tier === "honorary" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10.5px] font-bold text-[#92400e]">
                      <Sparkles size={10} />
                      HONORARY
                    </span>
                  ) : null}
                </div>
                <h2 className="mt-1 text-[19px] font-bold text-[#0d1f16]">
                  {selectedApp.name_english || selectedApp.full_name}
                </h2>
                {selectedApp.name_arabic ? (
                  <p dir="rtl" className="text-[15px] text-[#4c5952]">
                    {selectedApp.name_arabic}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="rounded-full p-2 hover:bg-[#f2f5f3] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Uploaded Documents Preview */}
              <section className="space-y-2.5">
                <h3 className="text-[12px] font-bold uppercase tracking-wide text-[#5e6b64]">
                  Submitted Files
                </h3>
                {loadingDetail ? (
                  <div className="text-[13px] text-[#66736c]">Loading private previews...</div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-3">
                    {[
                      { key: "profile_photo", label: "Profile Photo" },
                      { key: "eligibility_doc", label: "Student Proof" },
                      { key: "payment_proof", label: "InstaPay Receipt" },
                    ].map((f) => {
                      const url = signedUrls[f.key];
                      return (
                        <div
                          key={f.key}
                          className="rounded-xl border border-[#e2e7e4] bg-[#f8faf9] overflow-hidden"
                        >
                          <div className="px-2.5 py-1.5 text-[11px] font-semibold text-[#3a4540] border-b border-[#e2e7e4]">
                            {f.label}
                          </div>
                          {url ? (
                            <a
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="block aspect-[4/3] bg-white flex items-center justify-center overflow-hidden"
                            >
                              <img
                                src={url}
                                alt={f.label}
                                className="h-full w-full object-cover hover:scale-105 transition-transform"
                              />
                            </a>
                          ) : (
                            <div className="aspect-[4/3] flex items-center justify-center text-[11.5px] text-[#8a9790]">
                              Not uploaded
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Details Grid */}
              <section className="rounded-2xl border border-[#e2e7e4] bg-[#fafbfa] p-4 grid gap-3 sm:grid-cols-2 text-[13px]">
                <div>
                  <div className="text-[11px] text-[#66736c]">University</div>
                  <div className="font-semibold text-[#0d1f16]">{selectedApp.university}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#66736c]">Faculty / Department</div>
                  <div className="font-semibold text-[#0d1f16]">
                    {[selectedApp.faculty, selectedApp.department].filter(Boolean).join(" • ") || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#66736c]">Email</div>
                  <div className="font-medium break-all">{selectedApp.email}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#66736c]">WhatsApp / Phone</div>
                  <div className="font-medium">{selectedApp.phone || "—"}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#66736c]">Date of Birth</div>
                  <div className="font-medium">{selectedApp.date_of_birth || "—"}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#66736c]">Passport Number</div>
                  <div className="font-mono font-semibold text-[#0d1f16]">
                    {selectedApp.passport_number || "—"}
                  </div>
                </div>
              </section>

              {/* Payment & Merch Packing Checklist */}
              <section className="rounded-2xl border border-[#dce2de] bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0d1f16]">
                    <PackageCheck size={15} className="text-[#008751]" />
                    <span>Card &amp; Merch Breakdown</span>
                  </div>
                  <span className="text-[15px] font-bold text-[#008751]">
                    {formatMoney(selectedApp.total_amount, selectedApp.currency)}
                  </span>
                </div>
                <div className="text-[13px] flex justify-between text-[#2a3630]">
                  <span>
                    NSUE ID Card ({selectedApp.membership_tier === "honorary" ? "Honorary" : "Normal"})
                  </span>
                  <span className="font-semibold">
                    {formatMoney(selectedApp.card_fee, selectedApp.currency)}
                  </span>
                </div>
                {(selectedApp.order_items ?? []).map((item, idx) => (
                  <div
                    key={idx}
                    className="text-[13px] flex items-center justify-between gap-2 text-[#2a3630] border-t border-[#f0f3f1] pt-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.item_name}
                          className="h-9 w-9 rounded-lg object-contain border border-[#e5eae7] bg-[#fafbfa] p-0.5"
                        />
                      ) : null}
                      <span className="truncate">
                        {item.quantity > 1 ? `${item.quantity}x ` : ""}
                        <strong>{item.item_name}</strong>
                        {item.variant_label ? ` — ${item.variant_label}` : ""}
                        {item.selected_size ? ` (Size ${item.selected_size})` : ""}
                      </span>
                    </div>
                    <span className="font-semibold shrink-0">
                      {formatMoney(item.unit_price * item.quantity, selectedApp.currency)}
                    </span>
                  </div>
                ))}
                {selectedApp.instapay_reference ? (
                  <div className="text-[12px] text-[#5e6b64] border-t border-[#f0f3f1] pt-2">
                    InstaPay Reference:{" "}
                    <span className="font-mono font-semibold text-[#0d1f16]">
                      {selectedApp.instapay_reference}
                    </span>
                  </div>
                ) : null}
              </section>

              {/* Audit Timeline */}
              <section className="space-y-2.5">
                <h3 className="text-[12px] font-bold uppercase tracking-wide text-[#5e6b64]">
                  Activity Timeline
                </h3>
                {events.length === 0 ? (
                  <div className="text-[12.5px] text-[#7c8982]">No events logged yet.</div>
                ) : (
                  <div className="space-y-2">
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-xl border border-[#edf1ee] bg-[#fafbfa] px-3.5 py-2.5 text-[12px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#0d1f16]">{ev.actor_name}</span>
                          <span className="text-[#78857f]">
                            {new Date(ev.created_at).toLocaleString()}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[#3e4b44]">{ev.note || ev.action}</div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Action Footer */}
            <div className="border-t border-[#e5eae7] bg-[#f8faf9] p-4 space-y-2.5">
              {canActOnStage(selectedApp.workflow_stage) &&
              getStageMeta(selectedApp.workflow_stage).nextStage ? (
                <button
                  type="button"
                  disabled={acting}
                  onClick={() => void handleTransition({ action: "approve_forward" })}
                  className="w-full h-11 rounded-full bg-[#008751] text-[14px] font-bold text-white hover:bg-[#006b3f] disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck size={17} />
                  <span>{getStageMeta(selectedApp.workflow_stage).nextLabel}</span>
                </button>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                {canActOnStage(selectedApp.workflow_stage) &&
                ["intake_review", "eligibility_review", "payment_review"].includes(
                  selectedApp.workflow_stage
                ) ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setCorrectionOpen(true)}
                      className="flex-1 h-9 rounded-full border border-[#f5c79e] bg-[#fff7ed] text-[12.5px] font-semibold text-[#9a3d00] hover:bg-[#ffedd5] cursor-pointer"
                    >
                      Request Correction
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectOpen(true)}
                      className="h-9 rounded-full border border-[#f5c6c2] bg-[#fef3f2] px-4 text-[12.5px] font-semibold text-[#b42318] hover:bg-[#fee4e2] cursor-pointer"
                    >
                      Reject
                    </button>
                  </>
                ) : null}
                {makeWhatsAppForApp(selectedApp) ? (
                  <a
                    href={makeWhatsAppForApp(selectedApp)!}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#ccebd8] bg-white px-4 text-[12.5px] font-semibold text-[#008751] hover:bg-[#eefaf2]"
                  >
                    <MessageCircle size={14} />
                    <span>WhatsApp</span>
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Request Correction Modal */}
      {correctionOpen && selectedApp ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-[460px] rounded-2xl bg-white p-6 space-y-4 shadow-2xl">
            <h3 className="text-[17px] font-bold text-[#0d1f16]">Request Correction</h3>
            <p className="text-[12.5px] text-[#5e6b64]">
              Once the student re-uploads, the application will return directly to{" "}
              <strong>{getStageMeta(selectedApp.workflow_stage).label}</strong>.
            </p>
            <div className="space-y-2">
              {CORRECTION_PRESETS.map((p) => (
                <label
                  key={p.id}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-[12.5px] cursor-pointer ${
                    corrReason === p.label
                      ? "border-[#008751] bg-[#f2faf5]"
                      : "border-[#e2e7e4]"
                  }`}
                >
                  <input
                    type="radio"
                    name="corrPreset"
                    checked={corrReason === p.label}
                    onChange={() => {
                      setCorrReason(p.label);
                      setCorrFields(p.fields);
                    }}
                    className="mt-0.5 accent-[#008751]"
                  />
                  <span>{p.label}</span>
                </label>
              ))}
            </div>
            <textarea
              rows={2}
              value={corrNote}
              onChange={(e) => setCorrNote(e.target.value)}
              placeholder="Optional note to student..."
              className="w-full rounded-xl border border-[#dce2de] p-3 text-[13px]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorrectionOpen(false)}
                className="h-9 rounded-full border border-[#dce2de] px-4 text-[12.5px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={acting}
                onClick={() =>
                  void handleTransition({
                    action: "request_correction",
                    reason: corrReason,
                    note: corrNote,
                    fields: corrFields,
                  })
                }
                className="h-9 rounded-full bg-[#b84a00] px-5 text-[12.5px] font-semibold text-white hover:bg-[#933b00] disabled:opacity-50 cursor-pointer"
              >
                Send Back for Fix
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Reject Modal */}
      {rejectOpen && selectedApp ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-[420px] rounded-2xl bg-white p-6 space-y-4 shadow-2xl">
            <h3 className="text-[17px] font-bold text-[#b42318]">Reject Application</h3>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for rejection (visible to applicant on status tracker)..."
              className="w-full rounded-xl border border-[#dce2de] p-3 text-[13px]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectOpen(false)}
                className="h-9 rounded-full border border-[#dce2de] px-4 text-[12.5px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={acting || !rejectReason.trim()}
                onClick={() =>
                  void handleTransition({
                    action: "reject",
                    reason: rejectReason.trim(),
                  })
                }
                className="h-9 rounded-full bg-[#b42318] px-5 text-[12.5px] font-semibold text-white hover:bg-[#912018] disabled:opacity-50 cursor-pointer"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
