"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, FileText, Lock, Search, X } from "lucide-react";
import { getButtonClasses } from "@/components/ui";

export interface ExecutiveReportItem {
  id: string;
  pageId: string;
  createdBy: string;
  createdAt: string;
  submissionDate: string;
  title: string;
  isHidden: boolean;
  hiddenAt: string | null;
  authorName: string;
  authorPosition: string;
  authorOffice: string;
  fields: Record<string, unknown>;
}

interface ExecutiveReportsTabProps {
  workspaceId: string;
  onTotalChange?: (total: number) => void;
}

const REPORT_TEXT_SECTIONS: Array<{ key: string; label: string }> = [
  { key: "Achievements", label: "Achievements" },
  { key: "Tasks Completed", label: "Tasks Completed" },
  { key: "Tasks In Progress", label: "Tasks In Progress" },
  { key: "Outstanding Tasks", label: "Outstanding Tasks" },
  { key: "Challenges", label: "Challenges" },
  { key: "Support Required", label: "Support Required" },
  { key: "Next Period Priorities", label: "Next Period Priorities" },
];

function formatReportDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function asText(val: unknown): string {
  if (val == null) return "";
  if (typeof val === "string") return val.trim();
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  return "";
}

export function ExecutiveReportsTab({
  workspaceId,
  onTotalChange,
}: ExecutiveReportsTabProps) {
  const [reports, setReports] = useState<ExecutiveReportItem[]>([]);
  const [total, setTotal] = useState(0);
  const [canModerate, setCanModerate] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [selectedReport, setSelectedReport] =
    useState<ExecutiveReportItem | null>(null);

  const pageSize = 25;

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setOffset(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchReports = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        workspaceId,
        q: debouncedSearch,
        limit: String(pageSize),
        offset: String(offset),
      });
      const res = await fetch(`/api/workspace/reports?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load reports");
      }
      const list = Array.isArray(data.reports) ? data.reports : [];
      const nextTotal = Number(data.total ?? list.length);
      setReports(list);
      setTotal(nextTotal);
      setCanModerate(Boolean(data.canModerate));
      if (!debouncedSearch && offset === 0) {
        onTotalChange?.(nextTotal);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load reports");
    } finally {
      setLoading(false);
    }
  }, [workspaceId, debouncedSearch, offset, onTotalChange]);

  useEffect(() => {
    void fetchReports();
  }, [fetchReports]);

  const handleToggleHidden = async (
    e: React.MouseEvent,
    report: ExecutiveReportItem
  ) => {
    e.stopPropagation();
    if (!canModerate || togglingId) return;
    const nextHidden = !report.isHidden;
    setTogglingId(report.id);
    try {
      const res = await fetch(
        `/api/workspace/reports/${report.id}/visibility`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ workspaceId, isHidden: nextHidden }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update report visibility");
      }
      setReports((prev) =>
        prev.map((item) =>
          item.id === report.id
            ? {
                ...item,
                isHidden: Boolean(data.report?.isHidden),
                hiddenAt: data.report?.hiddenAt ?? null,
              }
            : item
        )
      );
      setSelectedReport((prev) =>
        prev && prev.id === report.id
          ? {
              ...prev,
              isHidden: Boolean(data.report?.isHidden),
              hiddenAt: data.report?.hiddenAt ?? null,
            }
          : prev
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to update report visibility"
      );
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <section aria-labelledby="reports-heading" className="min-w-0 space-y-5">
      {/* Header + Top Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2
            id="reports-heading"
            className="m-0 text-[22px] font-medium leading-[28px] tracking-[-0.015em] text-[var(--ds-text-primary)]"
            style={{ fontFamily: "var(--ds-font-display)" }}
          >
            Executive Reports
          </h2>
          <p className="m-0 mt-1 text-[13px] text-[var(--ds-text-muted)]">
            All reports uploaded by executives. Click any report to read it in
            full.
          </p>
        </div>

        <div className="relative w-full sm:w-[320px]">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)] pointer-events-none"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search reports by word, executive, or title..."
            aria-label="Search reports"
            className="w-full h-[38px] pl-9 pr-9 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[14px] text-[var(--ds-text-primary)] placeholder:text-[var(--ds-text-muted)] focus:outline-none focus:border-[#008751]"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label="Clear report search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full inline-flex items-center justify-center text-[var(--ds-text-muted)] hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)] cursor-pointer border-0 bg-transparent"
            >
              <X size={13} />
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="rounded-[12px] border border-red-200 bg-red-50/70 px-4 py-3 text-[13px] text-red-700">
          {error}
        </div>
      ) : null}

      <div className="rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-14 rounded-[10px] bg-[var(--ds-bg-secondary)]/60 animate-pulse"
              />
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="m-0 text-[15px] font-medium text-[var(--ds-text-primary)]">
              {debouncedSearch
                ? `No reports contain "${debouncedSearch}"`
                : "No executive reports uploaded yet"}
            </p>
            <p className="m-0 text-[14px] text-[var(--ds-text-muted)]">
              {debouncedSearch
                ? "Try another keyword or clear your search."
                : "Reports submitted by executives will appear here."}
            </p>
            {debouncedSearch ? (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  className={getButtonClasses({
                    variant: "secondary",
                    size: "md",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  Clear search
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block">
              <table className="w-full table-fixed border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/60 text-[12px] font-medium text-[var(--ds-text-muted)]">
                    <th className="py-3 px-4 font-medium w-[44%]">Header</th>
                    <th className="py-3 px-3 font-medium w-[28%]">
                      Executive
                    </th>
                    <th className="py-3 px-3 font-medium w-[16%]">Date</th>
                    {canModerate ? (
                      <th className="py-3 px-4 text-right font-medium w-[12%]">
                        Visibility
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ds-border-hairline)] text-[14px]">
                  {reports.map((report) => {
                    const officeLabel =
                      asText(report.fields["Office"]) ||
                      report.authorPosition ||
                      report.authorOffice;
                    const period = asText(report.fields["Reporting Period"]);

                    return (
                      <tr
                        key={report.id}
                        onClick={() => setSelectedReport(report)}
                        className={`cursor-pointer transition-colors ${
                          report.isHidden
                            ? "opacity-55 bg-[var(--ds-bg-secondary)]/45 hover:opacity-75"
                            : "hover:bg-[var(--ds-bg-secondary)]/50"
                        }`}
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-8 h-8 rounded-[10px] bg-[var(--ds-bg-secondary)] text-[var(--ds-text-active)] flex items-center justify-center shrink-0">
                              <FileText size={16} strokeWidth={1.75} />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-medium text-[var(--ds-text-primary)] truncate">
                                  {report.title}
                                </span>
                                {report.isHidden ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-900 border border-amber-200 shrink-0">
                                    <Lock size={10} />
                                    Secret · Do not share
                                  </span>
                                ) : null}
                              </div>
                              {period ? (
                                <p className="m-0 text-[12px] text-[var(--ds-text-muted)] truncate">
                                  {period}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="min-w-0">
                            <p className="m-0 font-medium text-[var(--ds-text-primary)] truncate">
                              {report.authorName}
                            </p>
                            {officeLabel ? (
                              <p className="m-0 text-[12px] text-[var(--ds-text-muted)] truncate">
                                {officeLabel}
                              </p>
                            ) : null}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap text-[13px] text-[var(--ds-text-muted)] tabular-nums">
                          {formatReportDate(report.submissionDate)}
                        </td>
                        {canModerate ? (
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => void handleToggleHidden(e, report)}
                              disabled={togglingId === report.id}
                              aria-label={
                                report.isHidden
                                  ? "Unhide report for all executives"
                                  : "Hide report from other executives"
                              }
                              title={
                                report.isHidden
                                  ? "Unhide report (make visible to all executives)"
                                  : "Hide report (Presidency, General Secretary & author only)"
                              }
                              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--ds-text-muted)] hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)] cursor-pointer border-0 bg-transparent transition-colors disabled:opacity-50"
                            >
                              {report.isHidden ? (
                                <EyeOff size={16} />
                              ) : (
                                <Eye size={16} />
                              )}
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile List */}
            <div className="md:hidden divide-y divide-[var(--ds-border-hairline)]">
              {reports.map((report) => {
                const officeLabel =
                  asText(report.fields["Office"]) ||
                  report.authorPosition ||
                  report.authorOffice;
                return (
                  <div
                    key={report.id}
                    onClick={() => setSelectedReport(report)}
                    className={`p-4 space-y-2 cursor-pointer transition-colors ${
                      report.isHidden
                        ? "opacity-55 bg-[var(--ds-bg-secondary)]/45"
                        : "hover:bg-[var(--ds-bg-secondary)]/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="m-0 text-[14px] font-medium text-[var(--ds-text-primary)]">
                          {report.title}
                        </p>
                        {report.isHidden ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-900 border border-amber-200">
                            <Lock size={10} />
                            Secret · Do not share
                          </span>
                        ) : null}
                      </div>
                      {canModerate ? (
                        <button
                          type="button"
                          onClick={(e) => void handleToggleHidden(e, report)}
                          disabled={togglingId === report.id}
                          aria-label={
                            report.isHidden
                              ? "Unhide report for all executives"
                              : "Hide report from other executives"
                          }
                          className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--ds-text-muted)] hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)] cursor-pointer border-0 bg-transparent shrink-0"
                        >
                          {report.isHidden ? (
                            <EyeOff size={16} />
                          ) : (
                            <Eye size={16} />
                          )}
                        </button>
                      ) : null}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--ds-text-muted)]">
                      <span className="truncate">
                        {report.authorName}
                        {officeLabel ? ` · ${officeLabel}` : ""}
                      </span>
                      <span className="tabular-nums shrink-0">
                        {formatReportDate(report.submissionDate)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Footer */}
            {total > pageSize ? (
              <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/30 text-[13px] text-[var(--ds-text-muted)]">
                <span>
                  Showing {offset + 1}–{Math.min(offset + reports.length, total)}{" "}
                  of {total}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={offset === 0}
                    onClick={() => setOffset(Math.max(0, offset - pageSize))}
                    className={getButtonClasses({
                      variant: "secondary",
                      size: "sm",
                    })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={offset + pageSize >= total}
                    onClick={() => setOffset(offset + pageSize)}
                    className={getButtonClasses({
                      variant: "secondary",
                      size: "sm",
                    })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    Next
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Full Report Modal */}
      {selectedReport ? (
        <div
          className="ws-modal-overlay fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
          onClick={() => setSelectedReport(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="ws-modal-sheet w-full max-w-2xl max-h-[92dvh] sm:max-h-[85vh] overflow-y-auto overscroll-contain rounded-t-[18px] sm:rounded-[20px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] shadow-xl"
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-6 py-4 border-b border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3
                    id="report-modal-title"
                    className="m-0 text-[18px] font-semibold text-[var(--ds-text-primary)]"
                  >
                    {selectedReport.title}
                  </h3>
                  {selectedReport.isHidden ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-900 border border-amber-200">
                      <Lock size={10} />
                      Secret · Do not share
                    </span>
                  ) : null}
                </div>
                <p className="m-0 text-[13px] text-[var(--ds-text-muted)]">
                  Posted by{" "}
                  <span className="font-medium text-[var(--ds-text-primary)]">
                    {selectedReport.authorName}
                  </span>
                  {asText(selectedReport.fields["Office"]) ||
                  selectedReport.authorPosition
                    ? ` (${
                        asText(selectedReport.fields["Office"]) ||
                        selectedReport.authorPosition
                      })`
                    : ""}{" "}
                  · {formatReportDate(selectedReport.submissionDate)}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {canModerate ? (
                  <button
                    type="button"
                    onClick={(e) => void handleToggleHidden(e, selectedReport)}
                    disabled={togglingId === selectedReport.id}
                    aria-label={
                      selectedReport.isHidden
                        ? "Unhide report for all executives"
                        : "Hide report from other executives"
                    }
                    title={
                      selectedReport.isHidden
                        ? "Unhide report"
                        : "Hide report from other executives"
                    }
                    className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--ds-text-muted)] hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)] cursor-pointer border-0 bg-transparent"
                  >
                    {selectedReport.isHidden ? (
                      <EyeOff size={16} />
                    ) : (
                      <Eye size={16} />
                    )}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setSelectedReport(null)}
                  aria-label="Close report"
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--ds-text-muted)] hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)] cursor-pointer border-0 bg-transparent"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {/* Metadata pills */}
              <div className="flex flex-wrap gap-2 text-[12px]">
                {asText(selectedReport.fields["Reporting Period"]) ? (
                  <span className="px-2.5 py-1 rounded-full bg-[var(--ds-bg-secondary)] text-[var(--ds-text-primary)]">
                    Period: {asText(selectedReport.fields["Reporting Period"])}
                  </span>
                ) : null}
                {asText(selectedReport.fields["Review Status"]) ? (
                  <span className="px-2.5 py-1 rounded-full bg-[var(--ds-bg-secondary)] text-[var(--ds-text-primary)]">
                    Status: {asText(selectedReport.fields["Review Status"])}
                  </span>
                ) : null}
                {asText(selectedReport.fields["Reviewed By"]) ? (
                  <span className="px-2.5 py-1 rounded-full bg-[var(--ds-bg-secondary)] text-[var(--ds-text-primary)]">
                    Reviewed by: {asText(selectedReport.fields["Reviewed By"])}
                  </span>
                ) : null}
              </div>

              {/* Report Body Sections */}
              <div className="space-y-4">
                {REPORT_TEXT_SECTIONS.map(({ key, label }) => {
                  const content = asText(selectedReport.fields[key]);
                  if (!content) return null;
                  return (
                    <div
                      key={key}
                      className="rounded-[12px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] p-4 space-y-1.5"
                    >
                      <h4 className="m-0 text-[12px] font-semibold uppercase tracking-wide text-[var(--ds-text-muted)]">
                        {label}
                      </h4>
                      <p className="m-0 text-[14px] leading-relaxed text-[var(--ds-text-primary)] whitespace-pre-wrap">
                        {content}
                      </p>
                    </div>
                  );
                })}
                {REPORT_TEXT_SECTIONS.every(
                  ({ key }) => !asText(selectedReport.fields[key])
                ) ? (
                  <p className="m-0 text-[14px] text-[var(--ds-text-muted)]">
                    No additional report details were provided.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
