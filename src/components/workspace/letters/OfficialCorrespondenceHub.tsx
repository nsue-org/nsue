"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Lock,
  Plus,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { getButtonClasses, useToast } from "@/components/ui";
import { NotificationBadge } from "@/components/workspace/NotificationBadge";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { generateOfficialLetterPdfBlob } from "@/lib/workspace/letter-pdf";
import {
  formatOfficialLetterDate,
  type OfficialLetterRecord,
  type OfficialLetterStatus,
} from "@/lib/workspace/letters-types";

type HubTab = "pending" | "archive" | "drafts" | "all";

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export function OfficialCorrespondenceHub() {
  const router = useRouter();
  const { activeWorkspace, currentExecutive, loading: workspaceLoading } =
    useWorkspace();
  const { showToast } = useToast();

  const isAllowedOffice = Boolean(
    currentExecutive &&
      (currentExecutive.role === "general_secretary" ||
        currentExecutive.role === "president" ||
        currentExecutive.positionTitle === "General Secretary" ||
        currentExecutive.positionTitle === "President" ||
        currentExecutive.positionTitle === "Vice President")
  );

  const [letters, setLetters] = useState<OfficialLetterRecord[]>([]);
  const [canCreate, setCanCreate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const [tab, setTab] = useState<HubTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | OfficialLetterStatus>("all");
  const [dateFilter, setDateFilter] = useState("");

  const loadLetters = useCallback(async () => {
    if (!activeWorkspace?.id) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/workspace/letters?workspaceId=${encodeURIComponent(activeWorkspace.id)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load correspondence");
      setLetters(data.letters ?? []);
      setCanCreate(Boolean(data.permissions?.canCreate));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Unable to load correspondence"
      );
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace?.id, showToast]);

  useEffect(() => {
    if (activeWorkspace?.id && isAllowedOffice) {
      void loadLetters();
    } else if (currentExecutive && !isAllowedOffice) {
      setLoading(false);
    }
  }, [activeWorkspace?.id, currentExecutive, isAllowedOffice, loadLetters]);

  const handleCreateLetter = async () => {
    if (!activeWorkspace?.id || !canCreate) return;
    setCreating(true);
    try {
      const res = await fetch("/api/workspace/letters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          sessionCode: "26/27",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create letter");
      router.push(`/workspace/letters/${data.letter.id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not create letter");
      setCreating(false);
    }
  };

  const handleDeleteDraft = async (id: string, refNo: string) => {
    if (!confirm(`Delete unlocked draft ${refNo}?`)) return;
    try {
      const res = await fetch(`/api/workspace/letters/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete draft");
      showToast(`Deleted draft ${refNo}`);
      await loadLetters();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const handleQuickDownloadPdf = async (letter: OfficialLetterRecord) => {
    try {
      if (letter.pdfStoragePath) {
        const res = await fetch(`/api/workspace/letters/${letter.id}/pdf`);
        if (res.ok) {
          const data = await res.json();
          if (data.url) {
            window.open(data.url, "_blank", "noopener,noreferrer");
            return;
          }
        }
      }
      const blob = await generateOfficialLetterPdfBlob(letter);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${letter.referenceNumber.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "PDF export failed");
    }
  };

  const pendingCount = useMemo(
    () => letters.filter((l) => l.status === "pending_approval").length,
    [letters]
  );
  const approvedCount = useMemo(
    () => letters.filter((l) => l.status === "approved").length,
    [letters]
  );
  const draftsCount = useMemo(
    () =>
      letters.filter((l) => l.status === "draft" || l.status === "rejected")
        .length,
    [letters]
  );

  const filteredLetters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return letters.filter((l) => {
      if (tab === "pending" && l.status !== "pending_approval") return false;
      if (tab === "archive" && l.status !== "approved") return false;
      if (
        tab === "drafts" &&
        l.status !== "draft" &&
        l.status !== "rejected"
      ) {
        return false;
      }
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (dateFilter && l.letterDate !== dateFilter) return false;
      if (q) {
        const haystack =
          `${l.referenceNumber} ${l.subject} ${stripHtml(l.recipientName)} ${l.createdByName}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [letters, tab, searchQuery, statusFilter, dateFilter]);

  if (workspaceLoading) {
    return (
      <div className="min-h-screen bg-[var(--ds-bg-canvas)] flex items-center justify-center text-[14px] text-[var(--ds-text-muted)]">
        Loading Official Correspondence...
      </div>
    );
  }

  if (currentExecutive && !isAllowedOffice) {
    return (
      <div
        data-design-system="notion-neue"
        className="min-h-screen bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)] flex flex-col items-center justify-center p-6 text-center space-y-4"
      >
        <Lock className="w-8 h-8 text-[var(--ds-text-muted)]" />
        <h1 className="text-[18px] font-semibold">
          Restricted to Presidency &amp; General Secretariat
        </h1>
        <p className="text-[14px] text-[var(--ds-text-muted)] max-w-md">
          Official Correspondence and the NSUE Letterhead system are only
          accessible to the Office of the President (President and Vice
          President) and the Office of the General Secretary.
        </p>
        <Link
          href="/workspace"
          className={getButtonClasses({ variant: "secondary", size: "sm" })}
        >
          Return to Workspace
        </Link>
      </div>
    );
  }

  return (
    <div
      data-design-system="notion-neue"
      data-ws-root
      className="ws-shell min-h-screen bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)]"
    >
      <header className="ws-sticky-header ws-header-safe sticky top-0 z-30 h-[64px] border-b border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)]">
        <div className="mx-auto max-w-[1252px] h-full px-4 sm:px-6 xl:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Workspace</span>
            </Link>
            <span className="hidden sm:inline text-[var(--ds-border-hairline)]">/</span>
            <h1 className="m-0 text-[15px] font-semibold truncate">
              Official Correspondence
            </h1>
          </div>

          {canCreate && (
            <button
              type="button"
              onClick={() => void handleCreateLetter()}
              disabled={creating}
              className={getButtonClasses({
                variant: "primary",
                size: "sm",
                className: "shrink-0 whitespace-nowrap",
              })}
            >
              <Plus className="w-4 h-4 sm:mr-1.5" />
              <span className="hidden sm:inline">
                {creating ? "Opening Letterhead..." : "Create New Letter"}
              </span>
              <span className="sm:hidden">{creating ? "Opening..." : "New"}</span>
            </button>
          )}
        </div>
      </header>

      <main className="ws-main-safe ws-main-container mx-auto max-w-[1252px] px-4 sm:px-6 xl:px-8 py-8 space-y-6">
        <div className="space-y-1">
          <h2
            className="text-[28px] font-medium tracking-tight"
            style={{ fontFamily: "var(--ds-font-display)" }}
          >
            NSUE Official Letters &amp; Permanent Archive
          </h2>
          <p className="text-[14px] text-[var(--ds-text-muted)]">
            Draft official correspondence on the NSUE letterhead, route for dual
            President &amp; General Secretary approval, and retrieve immutable
            archived PDFs.
          </p>
        </div>

        {/* Summary Strip */}
        <section className="ws-kpi-grid grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]">
            <div className="text-[12px] font-medium text-[var(--ds-text-muted)]">
              Awaiting Approval
            </div>
            <div className="mt-1.5 text-[24px] font-semibold tabular-nums text-[#a16c00]">
              {pendingCount}
            </div>
          </div>
          <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]">
            <div className="text-[12px] font-medium text-[var(--ds-text-muted)]">
              Approved Archive
            </div>
            <div className="mt-1.5 text-[24px] font-semibold tabular-nums text-[#0f6220]">
              {approvedCount}
            </div>
          </div>
          <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]">
            <div className="text-[12px] font-medium text-[var(--ds-text-muted)]">
              Drafts &amp; Returned
            </div>
            <div className="mt-1.5 text-[24px] font-semibold tabular-nums">
              {draftsCount}
            </div>
          </div>
          <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]">
            <div className="text-[12px] font-medium text-[var(--ds-text-muted)]">
              Total Correspondence
            </div>
            <div className="mt-1.5 text-[24px] font-semibold tabular-nums">
              {letters.length}
            </div>
          </div>
        </section>

        {/* Tabs & Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--ds-border-hairline)] pb-4">
          <div className="ws-tabs-strip flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: "All Letters", badge: 0 },
                { id: "pending", label: "Awaiting Approval", badge: pendingCount },
                { id: "archive", label: "Approved Archive", badge: 0 },
                ...(canCreate
                  ? [{ id: "drafts", label: "Drafts & Returned", badge: draftsCount }]
                  : []),
              ] as Array<{ id: HubTab; label: string; badge: number }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative h-[36px] px-4 rounded-full text-[13px] font-medium border transition-colors ${
                  tab === t.id
                    ? "bg-[var(--ds-btn-primary-bg)] text-[var(--ds-btn-primary-fg)] border-transparent"
                    : "bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)] border-[var(--ds-border-hairline)] hover:bg-[var(--ds-bg-secondary)]"
                }`}
              >
                {t.label}
                <NotificationBadge count={t.badge} />
              </button>
            ))}
          </div>

          <div className="ws-filter-bar flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]" />
              <input
                type="text"
                placeholder="Search ref #, subject, recipient..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 pl-9 pr-3 w-full sm:w-[230px] rounded-[8px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
              />
            </div>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by date"
              className="h-9 px-2.5 rounded-[8px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
            />
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | OfficialLetterStatus)
              }
              aria-label="Filter by status"
              className="h-9 px-2.5 rounded-[8px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
            >
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="pending_approval">Awaiting Approval</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>

        {/* Letters Table */}
        {loading ? (
          <div className="py-12 text-center text-[14px] text-[var(--ds-text-muted)]">
            Loading correspondence register...
          </div>
        ) : filteredLetters.length === 0 ? (
          <div className="py-16 px-6 rounded-[16px] border border-dashed border-[var(--ds-border-hairline)] text-center space-y-3">
            <FileText className="w-8 h-8 mx-auto text-[var(--ds-text-muted)]" />
            <div className="text-[15px] font-medium">
              No official letters match your filter
            </div>
            {canCreate && (
              <button
                type="button"
                onClick={() => void handleCreateLetter()}
                className={getButtonClasses({ variant: "primary", size: "sm" })}
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Create New Letter
              </button>
            )}
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Official correspondence register"
            className="ws-table-region rounded-[14px] border border-[var(--ds-border-hairline)]"
          >
            <table className="ws-table-stacked w-full text-left border-collapse text-[13px]">
              <thead className="bg-[var(--ds-bg-secondary)] text-[var(--ds-text-muted)] border-b border-[var(--ds-border-hairline)]">
                <tr>
                  <th className="py-3 px-4 font-medium">Ref No.</th>
                  <th className="py-3 px-4 font-medium">Subject</th>
                  <th className="py-3 px-4 font-medium">Recipient</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Approvals</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ds-border-hairline)]">
                {filteredLetters.map((l) => (
                  <tr
                    key={l.id}
                    className="hover:bg-[var(--ds-bg-secondary)]/40 transition-colors"
                  >
                    <td
                      data-label="Ref No."
                      className="py-3 px-4 font-mono font-semibold whitespace-nowrap"
                    >
                      <Link
                        href={`/workspace/letters/${l.id}`}
                        className="hover:underline"
                      >
                        {l.referenceNumber}
                      </Link>
                      {l.versionNumber > 1 && (
                        <span className="ml-1.5 text-[11px] text-[var(--ds-text-muted)]">
                          v{l.versionNumber}
                        </span>
                      )}
                    </td>
                    <td
                      data-label="Subject"
                      data-label-hidden="true"
                      className="py-3 px-4 max-w-[280px] truncate font-medium"
                    >
                      <Link
                        href={`/workspace/letters/${l.id}`}
                        className="hover:underline"
                      >
                        {l.subject || "(Untitled Official Letter)"}
                      </Link>
                    </td>
                    <td
                      data-label="Recipient"
                      className="py-3 px-4 max-w-[220px] truncate text-[var(--ds-text-muted)]"
                    >
                      {stripHtml(l.recipientName) || "—"}
                    </td>
                    <td
                      data-label="Date"
                      className="py-3 px-4 whitespace-nowrap text-[var(--ds-text-muted)]"
                    >
                      {formatOfficialLetterDate(l.letterDate)}
                    </td>
                    <td
                      data-label="Approvals"
                      className="py-3 px-4 whitespace-nowrap text-[12px]"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            l.presidentApprovedAt
                              ? "text-[#0f6220] font-medium"
                              : "text-[var(--ds-text-muted)]"
                          }
                        >
                          Pres: {l.presidentApprovedAt ? "✓" : "—"}
                        </span>
                        <span
                          className={
                            l.gsApprovedAt
                              ? "text-[#0f6220] font-medium"
                              : "text-[var(--ds-text-muted)]"
                          }
                        >
                          GS: {l.gsApprovedAt ? "✓" : "—"}
                        </span>
                      </div>
                    </td>
                    <td
                      data-label="Status"
                      className="py-3 px-4 whitespace-nowrap"
                    >
                      {l.status === "approved" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#d0f4d8] text-[#0f6220]">
                          <Lock className="w-3 h-3" /> Approved
                        </span>
                      ) : l.status === "pending_approval" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#ffe4af] text-[#a16c00]">
                          <Clock className="w-3 h-3" /> Pending
                        </span>
                      ) : l.status === "rejected" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#fdd3cd] text-[#b01601]">
                          <XCircle className="w-3 h-3" /> Returned
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#e6f3fe] text-[#005bab]">
                          <CheckCircle2 className="w-3 h-3" /> Draft
                        </span>
                      )}
                    </td>
                    <td
                      data-label="Actions"
                      className="ws-td-actions py-3 px-4 text-right whitespace-nowrap space-x-2"
                    >
                      <Link
                        href={`/workspace/letters/${l.id}`}
                        className="inline-flex items-center px-2.5 py-1 rounded-[6px] border border-[var(--ds-border-hairline)] text-[12px] font-medium hover:bg-[var(--ds-bg-secondary)]"
                      >
                        {l.isLocked ? "View" : "Open"}
                      </Link>
                      {l.status === "approved" && (
                        <button
                          type="button"
                          onClick={() => void handleQuickDownloadPdf(l)}
                          title="Download PDF"
                          className="inline-flex items-center px-2 py-1 rounded-[6px] border border-[var(--ds-border-hairline)] text-[12px] hover:bg-[var(--ds-bg-secondary)]"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canCreate && l.status === "draft" && !l.isLocked && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleDeleteDraft(l.id, l.referenceNumber)
                          }
                          title="Delete draft"
                          className="inline-flex items-center px-2 py-1 rounded-[6px] border border-[var(--ds-border-hairline)] text-[#b01601] hover:bg-[#fdd3cd]/30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
