"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Download,
  ExternalLink,
  LogOut,
  MessageCircle,
  Printer,
  RefreshCw,
  Search,
  Settings,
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

export function IdCardPortalDashboard({ initialStage }: { initialStage?: string }) {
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

  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState("");
  const [merchOnly, setMerchOnly] = useState(false);

  const [selectedApp, setSelectedApp] = useState<IdCardApplicationRecord | null>(null);
  const [events, setEvents] = useState<IdCardEventRecord[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [acting, setActing] = useState(false);

  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [corrReason, setCorrReason] = useState(CORRECTION_PRESETS[0].label);
  const [corrFields, setCorrFields] = useState<string[]>(CORRECTION_PRESETS[0].fields);
  const [corrNote, setCorrNote] = useState("");

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [creatingBatch, setCreatingBatch] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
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

        const res = await fetch(`/api/id-cards/queue?${qs.toString()}`, { cache: "no-store" });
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
            c.roles.find((r) => r !== "admin" && DEFAULT_STAGE_BY_ROLE[r]) ?? c.roles[0];
          const nextStage = DEFAULT_STAGE_BY_ROLE[preferred] ?? "intake_review";
          setStageInitialized(true);
          if (nextStage !== stageToFetch) setActiveStage(nextStage);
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
          const res = await fetch(`/api/id-cards/${encodeURIComponent(app.id)}/file?kind=${f.key}`);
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
      // Keep drawer usable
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
      const res = await fetch(`/api/id-cards/${encodeURIComponent(selectedApp.id)}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Action failed");

      setCorrectionOpen(false);
      setRejectOpen(false);
      setCorrNote("");
      setRejectReason("");
      setSelectedApp(null);

      showToast(
        payload.action === "approve_forward"
          ? `Moved to ${getStageMeta(json.workflow_stage).label}`
          : payload.action === "request_correction"
          ? "Sent back for correction"
          : "Application rejected"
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
      showToast(`Created ${json.batch.batch_code}`);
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
      showToast(`${json.movedCount} card(s) sent to Delivery`);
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

  const makeWhatsAppForApp = (app: IdCardApplicationRecord) => {
    const name = app.name_english || app.full_name;
    let msg = `Hello ${name}, this is NSUE regarding your ID card application (${app.reference_code}).`;
    if (app.workflow_stage === "needs_correction" && app.correction_reason) {
      msg = `Hello ${name}, please update your NSUE ID card application (${app.reference_code}): ${app.correction_reason}.${app.correction_note ? ` Note: ${app.correction_note}` : ""} Re-upload at idcard.nsue.org/status.`;
    } else if (
      app.workflow_stage === "payment_review" &&
      app.payment_status === "Awaiting Payment"
    ) {
      msg = `Hello ${name}, your NSUE ID card (${app.reference_code}) is awaiting payment (${formatMoney(app.total_amount, app.currency)} via InstaPay). Upload your receipt at idcard.nsue.org/status.`;
    } else if (app.workflow_stage === "ready_for_delivery") {
      const itemsText =
        app.order_items && app.order_items.length > 0
          ? ` and your merch (${app.order_items
              .map(
                (i) =>
                  `${i.quantity > 1 ? `${i.quantity}x ` : ""}${i.variant_label || i.item_name}${i.selected_size ? ` (${i.selected_size})` : ""}`
              )
              .join(", ")})`
          : "";
      msg = `Hello ${name}, your NSUE ${app.membership_tier === "honorary" ? "Honorary " : ""}ID card (${app.reference_code}) is ready for pickup${itemsText}.`;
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
    <div data-design-system="workspace-light" className="min-h-dvh bg-white text-[#2c2c2b]">
      {toast ? (
        <div className="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] sm:inset-x-auto sm:bottom-5 sm:right-5 z-50 flex items-center justify-center sm:justify-start gap-2 rounded-[8px] bg-[#2c2c2b] px-4 py-2.5 sm:py-2 text-[13px] font-medium text-white shadow-lg">
          <Check size={14} className="shrink-0" />
          <span>{toast}</span>
        </div>
      ) : null}

      {/* Flat Workspace Header */}
      <header className="sticky top-0 z-20 border-b border-[#e6e5e3] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-5 min-h-[56px] py-2 sm:py-0 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img
              src="/assets/website/nsue-logo-192.png"
              alt="NSUE"
              className="h-6 w-6 object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-[14px] font-semibold text-[#2c2c2b] truncate">
                  ID Card Portal
                </span>
                {caller ? (
                  <span className="hidden sm:inline text-[12.5px] text-[#7d7a75] truncate">
                    {caller.fullName} · {caller.roles.map(getRoleLabel).join(", ")}
                  </span>
                ) : null}
              </div>
              {caller ? (
                <div className="sm:hidden text-[11.5px] leading-tight text-[#7d7a75] truncate max-w-[200px]">
                  {caller.roles.map(getRoleLabel).join(", ")}
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <Link
              href="/idcard/apply"
              target="_blank"
              className="hidden md:inline-flex items-center gap-1 h-[30px] px-2.5 rounded-[6px] text-[12.5px] text-[#7d7a75] hover:bg-[#f4f3f3] hover:text-[#2c2c2b]"
            >
              <span>Public form</span>
              <ExternalLink size={12} />
            </Link>
            {caller?.isAdmin ? (
              <Link
                href="/workspace/id-cards"
                className="inline-flex h-[38px] min-w-[38px] sm:h-[30px] sm:min-w-0 items-center justify-center gap-1.5 px-2.5 rounded-[6px] text-[12.5px] font-medium text-[#2c2c2b] hover:bg-[#f4f3f3]"
                aria-label="Manage portal"
              >
                <Settings size={15} className="sm:w-[13px] sm:h-[13px]" />
                <span className="hidden sm:inline">Manage</span>
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => void fetchQueue(activeStage)}
              className="inline-flex h-[38px] w-[38px] sm:h-[30px] sm:w-[30px] items-center justify-center rounded-[6px] text-[#7d7a75] hover:bg-[#f4f3f3] hover:text-[#2c2c2b] cursor-pointer"
              aria-label="Refresh"
            >
              <RefreshCw size={15} className="sm:w-[14px] sm:h-[14px]" />
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex h-[38px] min-w-[38px] sm:h-[30px] sm:min-w-0 items-center justify-center gap-1.5 px-2.5 rounded-[6px] text-[12.5px] text-[#7d7a75] hover:bg-[#f4f3f3] hover:text-[#cf5148] cursor-pointer"
              aria-label="Sign out"
            >
              <LogOut size={15} className="sm:w-[13px] sm:h-[13px]" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] px-4 sm:px-5 py-4 sm:py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6 space-y-4 sm:space-y-5">
        {error ? <p className="text-[13px] text-[#cf5148]">{error}</p> : null}

        {/* Underline Stage Tabs (Notion/Linear style) */}
        <div className="-mx-4 px-4 sm:mx-0 sm:px-0 flex gap-4 sm:gap-5 overflow-x-auto border-b border-[#e6e5e3] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {ID_CARD_STAGES.map((st) => {
            const count = counts[st.stage] ?? 0;
            const active = activeStage === st.stage;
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
                className={`shrink-0 min-h-[42px] sm:min-h-0 py-2 sm:py-0 sm:pb-2.5 -mb-px inline-flex items-center gap-1.5 text-[13px] whitespace-nowrap transition-colors border-b-2 cursor-pointer ${
                  active
                    ? "border-[#008751] text-[#2c2c2b] font-semibold"
                    : "border-transparent text-[#7d7a75] hover:text-[#2c2c2b]"
                }`}
              >
                <span>{st.shortLabel}</span>
                <span className="tabular-nums text-[11.5px] text-[#a19e99]">{count}</span>
                {caller?.isAdmin && waitDays >= 3 && st.stage !== "delivered" ? (
                  <span className="text-[10.5px] text-[#b06000] tabular-nums">{waitDays}d</span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Pending Print Batches */}
        {activeStage === "print_queue" && activePrintBatches.length > 0 ? (
          <div className="border-b border-[#e6e5e3] pb-4 space-y-2">
            <div className="text-[12px] font-medium text-[#7d7a75]">Pending print batches</div>
            <div className="divide-y divide-[#f0efed]">
              {activePrintBatches.map((b) => (
                <div key={b.id} className="py-3 sm:py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                  <div className="text-[13px]">
                    <span className="font-mono font-medium text-[#2c2c2b]">{b.batch_code}</span>
                    <span className="ml-2 text-[#7d7a75]">
                      {b.card_count} cards ({b.normal_count} normal, {b.honorary_count} honorary)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/idcard/print?batchId=${encodeURIComponent(b.id)}`}
                      target="_blank"
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 h-[38px] sm:h-[30px] px-3 rounded-[6px] border border-[#e6e5e3] text-[12.5px] font-medium text-[#2c2c2b] hover:bg-[#f4f3f3] whitespace-nowrap"
                    >
                      <Printer size={13} />
                      <span>Print Batch PDF</span>
                    </Link>
                    <a
                      href={`/api/id-cards/batches/${encodeURIComponent(b.id)}/pdf`}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 h-[38px] sm:h-[30px] px-3 rounded-[6px] border border-[#e6e5e3] text-[12.5px] font-medium text-[#7d7a75] hover:bg-[#f4f3f3] whitespace-nowrap"
                    >
                      <Download size={13} />
                      <span>Summary Sheet</span>
                    </a>
                    {canActOnStage("print_queue") ? (
                      <button
                        type="button"
                        onClick={() => void handleMarkBatchPrinted(b.id)}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-[38px] sm:h-[30px] px-3 rounded-[6px] bg-[#008751] text-white text-[12.5px] font-medium hover:bg-[#006b3f] cursor-pointer whitespace-nowrap"
                      >
                        <span>Mark printed</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 flex-1">
            <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-[320px]">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#a19e99] sm:w-[14px] sm:h-[14px]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, code, university..."
                className="w-full h-[40px] sm:h-[34px] rounded-[6px] border border-[#e6e5e3] bg-white pl-9 sm:pl-8 pr-3 text-[15px] sm:text-[13px] outline-none focus:border-[#008751]"
              />
            </div>
            <div className="flex items-center justify-between sm:justify-start gap-3">
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                className="flex-1 sm:flex-none h-[40px] sm:h-[34px] rounded-[6px] border border-[#e6e5e3] bg-white px-2.5 text-[14px] sm:text-[13px] text-[#2c2c2b] outline-none"
              >
                <option value="">All tiers</option>
                <option value="normal">Normal</option>
                <option value="honorary">Honorary</option>
              </select>
              <label className="inline-flex h-[40px] sm:h-auto items-center gap-2 sm:gap-1.5 text-[13.5px] sm:text-[13px] text-[#7d7a75] cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={merchOnly}
                  onChange={(e) => setMerchOnly(e.target.checked)}
                  className="h-4 w-4 sm:h-3.5 sm:w-3.5 accent-[#008751]"
                />
                <span>With merch</span>
              </label>
            </div>
          </div>

          {activeStage === "print_queue" && canActOnStage("print_queue") ? (
            <button
              type="button"
              disabled={selectedBatchIds.length === 0 || creatingBatch}
              onClick={() => void handleCreateBatch()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-[40px] sm:h-[34px] px-3.5 rounded-[6px] bg-[#008751] text-white text-[13.5px] sm:text-[13px] font-medium hover:bg-[#006b3f] disabled:opacity-40 cursor-pointer"
            >
              <Printer size={14} />
              <span>
                {creatingBatch ? "Creating..." : `Create batch (${selectedBatchIds.length})`}
              </span>
            </button>
          ) : null}
        </div>

        {/* Clean Hairline Queue Table / List */}
        {loading ? (
          <div className="py-12 text-center text-[13.5px] text-[#7d7a75]">Loading...</div>
        ) : applications.length === 0 ? (
          <div className="py-16 text-center space-y-1 border-t border-[#f0efed]">
            <p className="text-[14px] font-medium text-[#2c2c2b]">
              No applications in {getStageMeta(activeStage).label}
            </p>
            <p className="text-[13px] text-[#7d7a75]">
              Forwarded applications will appear here.
            </p>
          </div>
        ) : (
          <div className="border-t border-[#e6e5e3] divide-y divide-[#f0efed]">
            {applications.map((app) => {
              const waUrl = makeWhatsAppForApp(app);
              const waited = daysWaiting(app.updated_at || app.created_at);
              const items = app.order_items ?? [];
              const checked = selectedBatchIds.includes(app.id);

              return (
                <div
                  key={app.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 hover:bg-[#f9f8f7] -mx-2 px-2 sm:-mx-3 sm:px-3 rounded-[8px] transition-colors"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    {activeStage === "print_queue" && canActOnStage("print_queue") ? (
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleBatchSelect(app.id)}
                        className="mt-1 sm:mt-0 h-[18px] w-[18px] sm:h-4 sm:w-4 accent-[#008751] cursor-pointer shrink-0"
                      />
                    ) : null}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono text-[11.5px] text-[#7d7a75]">
                          {app.reference_code}
                        </span>
                        <span className="text-[14.5px] sm:text-[14px] font-medium text-[#2c2c2b] truncate max-w-full">
                          {app.name_english || app.full_name}
                        </span>
                        {app.membership_tier === "honorary" ? (
                          <span className="text-[11px] font-medium text-[#926912]">
                            Honorary
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-0.5 text-[12.5px] text-[#7d7a75] truncate">
                        {app.university}
                        {items.length > 0
                          ? ` · ${items.length} merch item${items.length > 1 ? "s" : ""}`
                          : ""}
                        {app.workflow_stage === "needs_correction" && app.correction_reason
                          ? ` · Flagged: ${app.correction_reason}`
                          : ""}
                      </div>
                      {/* Mobile-only amount & status summary */}
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 md:hidden text-[12px]">
                        <span className="tabular-nums font-semibold text-[#2c2c2b]">
                          {formatMoney(app.total_amount, app.currency)}
                        </span>
                        <span className="text-[#d4d2ce]">·</span>
                        <span className="text-[#5f5e59]">{app.payment_status}</span>
                        <span className="text-[#d4d2ce]">·</span>
                        <span className="text-[#7d7a75] tabular-nums">{waited}d</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-4 shrink-0 text-[13px]">
                    <div className="text-right hidden md:block">
                      <div className="tabular-nums font-medium text-[#2c2c2b]">
                        {formatMoney(app.total_amount, app.currency)}
                      </div>
                      <div className="text-[11.5px] text-[#7d7a75]">
                        {app.payment_status} · {waited}d
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-1.5 w-full sm:w-auto">
                      {waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-[38px] w-[38px] sm:h-[30px] sm:w-[30px] shrink-0 items-center justify-center rounded-[6px] border border-[#e6e5e3] text-[#006837] hover:bg-[#eef6f1]"
                          title="Message on WhatsApp"
                          aria-label="Message on WhatsApp"
                        >
                          <MessageCircle size={16} className="sm:w-[14px] sm:h-[14px]" />
                        </a>
                      ) : null}
                      {activeStage === "print_queue" && canActOnStage("print_queue") ? (
                        <Link
                          href={`/idcard/print?id=${encodeURIComponent(app.id)}`}
                          target="_blank"
                          className="inline-flex h-[38px] sm:h-[30px] shrink-0 items-center gap-1 px-3 sm:px-2.5 rounded-[6px] border border-[#e6e5e3] bg-white text-[12.5px] sm:text-[12px] font-medium text-[#2c2c2b] hover:bg-[#f4f3f3]"
                          title="Print single ID card (Front & Back with QR)"
                        >
                          <Printer size={13} className="sm:w-[12px] sm:h-[12px]" />
                          <span>PDF</span>
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void openDetail(app)}
                        className="flex-1 sm:flex-none h-[38px] sm:h-[30px] px-3.5 sm:px-3 rounded-[6px] border border-[#e6e5e3] bg-white text-[13px] sm:text-[12.5px] font-medium text-[#2c2c2b] hover:bg-[#f4f3f3] cursor-pointer"
                      >
                        Review
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Review Drawer */}
      {selectedApp ? (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/30">
          <div className="h-dvh w-full max-w-[580px] bg-white sm:border-l border-[#e6e5e3] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#e6e5e3] px-4 py-3.5 sm:px-6 sm:py-4 shrink-0">
              <div className="min-w-0">
                <div className="text-[11.5px] sm:text-[12px] text-[#7d7a75] font-mono break-words">
                  {selectedApp.reference_code} · {getStageMeta(selectedApp.workflow_stage).label}
                  {selectedApp.membership_tier === "honorary" ? " · Honorary" : ""}
                </div>
                <h2 className="mt-1 text-[17px] sm:text-[19px] font-semibold text-[#2c2c2b] break-words">
                  {selectedApp.name_english || selectedApp.full_name}
                </h2>
                {selectedApp.name_arabic ? (
                  <p dir="rtl" className="text-[14px] sm:text-[14.5px] text-[#5f5e59]">
                    {selectedApp.name_arabic}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                aria-label="Close review drawer"
                className="inline-flex h-[40px] w-[40px] sm:h-auto sm:w-auto items-center justify-center rounded-[6px] sm:p-1.5 text-[#7d7a75] hover:bg-[#f4f3f3] cursor-pointer shrink-0 -mr-1.5 sm:mr-0"
              >
                <X size={20} className="sm:w-[18px] sm:h-[18px]" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5 space-y-5 sm:space-y-6">
              {/* Files */}
              <section className="space-y-2.5">
                <h3 className="text-[12px] font-medium text-[#7d7a75]">Uploaded files</h3>
                {loadingDetail ? (
                  <p className="text-[13px] text-[#7d7a75]">Loading previews...</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:gap-3">
                    {[
                      { key: "profile_photo", label: "Portrait", fullLabel: "Portrait photo" },
                      { key: "eligibility_doc", label: "Student ID", fullLabel: "Student proof" },
                      { key: "payment_proof", label: "Receipt", fullLabel: "InstaPay receipt" },
                    ].map((f) => {
                      const url = signedUrls[f.key];
                      return (
                        <div key={f.key} className="space-y-1 sm:space-y-1.5 min-w-0">
                          <div className="text-[11px] sm:text-[11.5px] text-[#7d7a75] truncate">
                            <span className="sm:hidden">{f.label}</span>
                            <span className="hidden sm:inline">{f.fullLabel}</span>
                          </div>
                          {url ? (
                            <a
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="block aspect-square sm:aspect-[4/3] rounded-[8px] border border-[#e6e5e3] bg-[#f9f8f7] overflow-hidden"
                            >
                              <img src={url} alt={f.fullLabel} className="h-full w-full object-cover" />
                            </a>
                          ) : (
                            <div className="aspect-square sm:aspect-[4/3] rounded-[8px] border border-[#f0efed] bg-[#f9f8f7] flex items-center justify-center text-[11px] sm:text-[11.5px] text-[#a19e99]">
                              None
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Details */}
              <section className="border-t border-[#f0efed] pt-4 grid grid-cols-1 min-[420px]:grid-cols-2 gap-3 text-[13px]">
                <DetailRow label="University" value={selectedApp.university} />
                <DetailRow
                  label="Faculty / department"
                  value={[selectedApp.faculty, selectedApp.department].filter(Boolean).join(" / ") || "Not provided"}
                />
                <DetailRow label="Email" value={selectedApp.email} />
                <DetailRow label="WhatsApp / phone" value={selectedApp.phone || "Not provided"} />
                <DetailRow label="Date of birth" value={selectedApp.date_of_birth || "Not provided"} />
                <DetailRow label="Passport number" value={selectedApp.passport_number || "Not provided"} mono />
              </section>

              {/* Card + Merch Packing List */}
              <section className="border-t border-[#f0efed] pt-4 space-y-2 text-[13px]">
                <div className="text-[12px] font-medium text-[#7d7a75] pb-1">
                  Card and merch items
                </div>
                <div className="flex justify-between gap-3">
                  <span>
                    NSUE ID card ({selectedApp.membership_tier === "honorary" ? "Honorary" : "Normal"})
                  </span>
                  <span className="tabular-nums font-medium shrink-0">
                    {formatMoney(selectedApp.card_fee, selectedApp.currency)}
                  </span>
                </div>
                {(selectedApp.order_items ?? []).map((item, idx) => (
                  <div key={idx} className="flex justify-between gap-3 text-[#5f5e59]">
                    <span>
                      {item.quantity > 1 ? `${item.quantity}× ` : ""}
                      {item.variant_label || item.item_name}
                      {item.selected_size ? ` (${item.selected_size})` : ""}
                    </span>
                    <span className="tabular-nums shrink-0">
                      {formatMoney(item.unit_price * item.quantity, selectedApp.currency)}
                    </span>
                  </div>
                ))}
                <div className="pt-2 border-t border-[#f0efed] flex justify-between gap-3 font-semibold text-[#2c2c2b]">
                  <span>Total</span>
                  <span className="tabular-nums shrink-0">
                    {formatMoney(selectedApp.total_amount, selectedApp.currency)}
                  </span>
                </div>
                {selectedApp.instapay_reference ? (
                  <div className="text-[12px] text-[#7d7a75] break-all">
                    InstaPay ref: <span className="font-mono text-[#2c2c2b]">{selectedApp.instapay_reference}</span>
                  </div>
                ) : null}
              </section>

              {/* Timeline */}
              <section className="border-t border-[#f0efed] pt-4 space-y-2">
                <div className="text-[12px] font-medium text-[#7d7a75]">History</div>
                {events.length === 0 ? (
                  <p className="text-[12.5px] text-[#a19e99]">No activity yet.</p>
                ) : (
                  <div className="space-y-2.5 sm:space-y-2">
                    {events.map((ev) => (
                      <div key={ev.id} className="text-[12.5px] border-b border-[#f5f4f2] pb-2">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2">
                          <span className="font-medium text-[#2c2c2b]">{ev.actor_name}</span>
                          <span className="text-[#a19e99] text-[11.5px]">
                            {new Date(ev.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-[#5f5e59] mt-0.5 break-words">{ev.note || ev.action}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Actions */}
            <div className="border-t border-[#e6e5e3] bg-[#f9f8f7] px-4 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-4 space-y-2.5 shrink-0">
              {canActOnStage(selectedApp.workflow_stage) &&
              getStageMeta(selectedApp.workflow_stage).nextStage ? (
                <button
                  type="button"
                  disabled={acting}
                  onClick={() => void handleTransition({ action: "approve_forward" })}
                  className="w-full h-[44px] sm:h-[40px] rounded-[6px] bg-[#008751] hover:bg-[#006b3f] text-white text-[14px] sm:text-[13.5px] font-medium cursor-pointer disabled:opacity-50"
                >
                  {getStageMeta(selectedApp.workflow_stage).nextLabel}
                </button>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                {canActOnStage("print_queue") &&
                ["print_queue", "ready_for_delivery", "delivered"].includes(
                  selectedApp.workflow_stage
                ) ? (
                  <Link
                    href={`/idcard/print?id=${encodeURIComponent(selectedApp.id)}`}
                    target="_blank"
                    className="w-full sm:w-auto inline-flex h-[40px] sm:h-[34px] items-center justify-center gap-1.5 rounded-[6px] border border-[#e6e5e3] bg-white px-3.5 text-[13px] sm:text-[12.5px] font-medium text-[#2c2c2b] hover:bg-[#f4f3f3]"
                  >
                    <Printer size={14} className="sm:w-[13px] sm:h-[13px]" />
                    <span>Download Card PDF (with QR)</span>
                  </Link>
                ) : null}
                {canActOnStage(selectedApp.workflow_stage) &&
                ["intake_review", "eligibility_review", "payment_review"].includes(
                  selectedApp.workflow_stage
                ) ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setCorrectionOpen(true)}
                      className="flex-1 min-w-[140px] h-[40px] sm:h-[34px] rounded-[6px] border border-[#e6e5e3] bg-white text-[13px] sm:text-[12.5px] font-medium text-[#2c2c2b] hover:bg-[#f4f3f3] cursor-pointer"
                    >
                      Request correction
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectOpen(true)}
                      className="h-[40px] sm:h-[34px] px-4 rounded-[6px] border border-[#e6e5e3] bg-white text-[13px] sm:text-[12.5px] font-medium text-[#cf5148] hover:bg-[#fdf2f2] cursor-pointer"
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
                    className="inline-flex h-[40px] sm:h-[34px] items-center justify-center gap-1.5 rounded-[6px] border border-[#e6e5e3] bg-white px-3.5 text-[13px] sm:text-[12.5px] font-medium text-[#006837] hover:bg-[#eef6f1]"
                  >
                    <MessageCircle size={14} className="sm:w-[13px] sm:h-[13px]" />
                    <span>WhatsApp</span>
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Correction Modal */}
      {correctionOpen && selectedApp ? (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4">
          <div className="w-full max-w-[440px] max-h-[90dvh] overflow-y-auto rounded-t-[14px] sm:rounded-[12px] border border-[#e6e5e3] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4 shadow-xl">
            <h3 className="text-[16px] font-semibold text-[#2c2c2b]">Request correction</h3>
            <p className="text-[13px] text-[#7d7a75]">
              When the student re-uploads, the application returns to{" "}
              <span className="text-[#2c2c2b] font-medium">
                {getStageMeta(selectedApp.workflow_stage).label}
              </span>
              .
            </p>
            <div className="space-y-1.5 sm:space-y-2">
              {CORRECTION_PRESETS.map((p) => (
                <label key={p.id} className="flex items-start gap-2.5 py-1.5 sm:py-0 text-[13.5px] sm:text-[13px] cursor-pointer">
                  <input
                    type="radio"
                    name="corrPreset"
                    checked={corrReason === p.label}
                    onChange={() => {
                      setCorrReason(p.label);
                      setCorrFields(p.fields);
                    }}
                    className="mt-1 h-4 w-4 sm:h-3.5 sm:w-3.5 accent-[#008751] shrink-0"
                  />
                  <span>{p.label}</span>
                </label>
              ))}
            </div>
            <textarea
              rows={2}
              value={corrNote}
              onChange={(e) => setCorrNote(e.target.value)}
              placeholder="Optional note..."
              className="w-full rounded-[6px] border border-[#e6e5e3] p-2.5 text-[15px] sm:text-[13px] outline-none focus:border-[#008751]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorrectionOpen(false)}
                className="flex-1 sm:flex-none h-[42px] sm:h-[34px] px-3.5 rounded-[6px] border border-[#e6e5e3] text-[13.5px] sm:text-[13px] cursor-pointer"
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
                className="flex-1 sm:flex-none h-[42px] sm:h-[34px] px-4 rounded-[6px] bg-[#008751] text-white text-[13.5px] sm:text-[13px] font-medium cursor-pointer disabled:opacity-50"
              >
                Send back
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Reject Modal */}
      {rejectOpen && selectedApp ? (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4">
          <div className="w-full max-w-[400px] max-h-[90dvh] overflow-y-auto rounded-t-[14px] sm:rounded-[12px] border border-[#e6e5e3] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4 shadow-xl">
            <h3 className="text-[16px] font-semibold text-[#2c2c2b]">Reject application</h3>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason shown to applicant..."
              className="w-full rounded-[6px] border border-[#e6e5e3] p-2.5 text-[15px] sm:text-[13px] outline-none focus:border-[#cf5148]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectOpen(false)}
                className="flex-1 sm:flex-none h-[42px] sm:h-[34px] px-3.5 rounded-[6px] border border-[#e6e5e3] text-[13.5px] sm:text-[13px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={acting || !rejectReason.trim()}
                onClick={() =>
                  void handleTransition({ action: "reject", reason: rejectReason.trim() })
                }
                className="flex-1 sm:flex-none h-[42px] sm:h-[34px] px-4 rounded-[6px] bg-[#cf5148] text-white text-[13.5px] sm:text-[13px] font-medium cursor-pointer disabled:opacity-50"
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DetailRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-[11.5px] text-[#7d7a75]">{label}</div>
      <div className={`text-[#2c2c2b] break-all ${mono ? "font-mono" : ""}`}>{value}</div>
    </div>
  );
}
