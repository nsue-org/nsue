"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  FileText,
  Paperclip,
  Plus,
  Printer,
  Send,
  Upload,
} from "lucide-react";
import { getButtonClasses, useToast } from "@/components/ui";
import {
  createTypedRecord,
  readField,
} from "@/lib/workspace/executive-repository";
import {
  getReceiptSignedUrl,
  getTransactionReceipts,
  uploadTransactionReceipt,
} from "@/lib/workspace/finance-receipts";
import {
  buildFinancialReportText,
  parseTransactionNotes,
} from "@/lib/workspace/financial-report-formatter";
import type { FinanceTransparencyRow } from "@/lib/workspace/content-repository";
import type {
  DatabaseRowRecord,
  DatabaseSchema,
  PropertyCellValue,
} from "@/lib/workspace/phase4-types";

function pillColor(status: string): string {
  const s = status.toLowerCase();
  if (
    s.includes("verified") ||
    s.includes("approved") ||
    s.includes("income")
  ) {
    return "bg-[#d8f1dc] text-[#0f6220]";
  }
  if (
    s.includes("flagged") ||
    s.includes("rejected") ||
    s.includes("expenditure")
  ) {
    return "bg-[#fdd3cd] text-[#b01601]";
  }
  return "bg-[#fde8c8] text-[#8a5100]";
}

export function FinanceLedgerPanel({
  workspaceId,
  financeSchema,
  transactions,
  financeSummary,
  financeTotals,
  pledgesSummary,
  busyId,
  onRecordNew,
  onOpenReportBuilder,
  onOpenDetail,
  onFieldChange,
  onRefresh,
}: {
  workspaceId: string;
  financeSchema: DatabaseSchema | undefined;
  transactions: DatabaseRowRecord[];
  financeSummary: FinanceTransparencyRow[];
  financeTotals: { income: number; spent: number };
  pledgesSummary: { count: number; totalEgp: number; pendingCount: number };
  busyId: string | null;
  onRecordNew: () => void;
  onOpenReportBuilder: () => void;
  onOpenDetail: (row: DatabaseRowRecord) => void;
  onFieldChange: (
    dbTitle: string,
    row: DatabaseRowRecord,
    fields: Record<string, PropertyCellValue>,
    toastMessage: string
  ) => Promise<void>;
  onRefresh: () => void;
}) {
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState("ALL");
  const [verifyFilter, setVerifyFilter] = useState("ALL");
  const [uploadingTxId, setUploadingTxId] = useState<string | null>(null);
  const [showBreakdown, setShowBreakdown] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      const k = readField(tx, "Income / Expenditure") || "Expenditure";
      const v = readField(tx, "Verification Status") || "Awaiting Verification";
      if (kindFilter !== "ALL" && k !== kindFilter) return false;
      if (verifyFilter !== "ALL" && v !== verifyFilter) return false;
      if (!q) return true;
      return (
        readField(tx, "Transaction Description").toLowerCase().includes(q) ||
        readField(tx, "Category").toLowerCase().includes(q) ||
        readField(tx, "Financial Notes").toLowerCase().includes(q)
      );
    });
  }, [transactions, search, kindFilter, verifyFilter]);

  const handleAttachReceipt = async (tx: DatabaseRowRecord, file: File) => {
    setUploadingTxId(tx.id);
    try {
      await uploadTransactionReceipt(workspaceId, tx, financeSchema, file);
      showToast(`Receipt "${file.name}" attached`);
      onRefresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not upload receipt"
      );
    } finally {
      setUploadingTxId(null);
    }
  };

  const handleOpenReceipt = async (storagePath: string) => {
    try {
      const url = await getReceiptSignedUrl(storagePath);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not open receipt"
      );
    }
  };

  return (
    <section className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
          <div className="text-[12px] text-[var(--ds-text-muted)]">
            Total Funds Received
          </div>
          <div className="mt-1 text-[22px] font-medium text-[#0f6220] tabular-nums">
            EGP {financeTotals.income.toLocaleString()}
          </div>
        </div>
        <div className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
          <div className="text-[12px] text-[var(--ds-text-muted)]">
            Total Spent
          </div>
          <div className="mt-1 text-[22px] font-medium text-[#b01601] tabular-nums">
            EGP {financeTotals.spent.toLocaleString()}
          </div>
        </div>
        <div className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]">
          <div className="text-[12px] text-[var(--ds-text-muted)]">
            Current Balance
          </div>
          <div className="mt-1 text-[22px] font-medium text-[var(--ds-text-primary)] tabular-nums">
            EGP {(financeTotals.income - financeTotals.spent).toLocaleString()}
          </div>
        </div>
        <div className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
          <div className="text-[12px] text-[var(--ds-text-muted)]">
            Donation Pledges
          </div>
          <div className="mt-1 text-[22px] font-medium text-[var(--ds-text-primary)] tabular-nums">
            EGP {pledgesSummary.totalEgp.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--ds-text-muted)]">
            {pledgesSummary.count} pledge{pledgesSummary.count === 1 ? "" : "s"}{" "}
            ({pledgesSummary.pendingCount} pending)
          </div>
        </div>
      </div>

      {/* Header & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2
            className="m-0 text-[20px] font-medium"
            style={{ fontFamily: "var(--ds-font-display)" }}
          >
            Ledger ({transactions.length})
          </h2>
          {financeSummary.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowBreakdown((v) => !v)}
              className="h-[28px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px] text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] cursor-pointer"
            >
              {showBreakdown ? "Hide category summary" : "Category summary"}
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenReportBuilder}
            className={getButtonClasses({ variant: "outline", size: "md" })}
            style={{ borderRadius: "var(--ds-btn-radius)" }}
          >
            <FileText size={15} />
            <span>Generate Financial Report</span>
          </button>
          <button
            type="button"
            onClick={onRecordNew}
            className={getButtonClasses({ variant: "primary", size: "md" })}
            style={{ borderRadius: "var(--ds-btn-radius)" }}
          >
            <Plus size={15} />
            <span>Record transaction</span>
          </button>
        </div>
      </div>

      {/* Collapsible Category Breakdown */}
      {showBreakdown && financeSummary.length > 0 ? (
        <div
          tabIndex={0}
          role="region"
          aria-label="Financial breakdown by category"
          className="ws-table-region rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] overflow-hidden"
        >
          <table className="ws-table-stacked w-full sm:table-fixed border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/50 text-[12px] text-[var(--ds-text-muted)]">
                <th className="py-2.5 px-4 font-medium w-[40%]">Category</th>
                <th className="py-2.5 px-4 font-medium text-right w-[22%]">
                  Income
                </th>
                <th className="py-2.5 px-4 font-medium text-right w-[22%]">
                  Spent
                </th>
                <th className="py-2.5 px-4 font-medium text-right w-[16%]">
                  Items
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ds-border-hairline)] tabular-nums">
              {financeSummary.map((row) => (
                <tr key={row.category}>
                  <td
                    data-label="Category"
                    data-label-hidden="true"
                    className="py-2.5 px-4 font-medium truncate"
                  >
                    {row.category}
                  </td>
                  <td
                    data-label="Income"
                    className="py-2.5 px-4 text-right text-[#0f6220]"
                  >
                    {row.totalIncome.toLocaleString()}
                  </td>
                  <td
                    data-label="Spent"
                    className="py-2.5 px-4 text-right text-[#b01601]"
                  >
                    {row.totalSpent.toLocaleString()}
                  </td>
                  <td
                    data-label="Items"
                    className="py-2.5 px-4 text-right text-[var(--ds-text-muted)]"
                  >
                    {row.transactionCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {/* Filters */}
      <div className="ws-filter-bar flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search description, source, or notes..."
          className="h-[36px] w-full sm:w-[240px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
        />
        <select
          aria-label="Filter by income or expenditure"
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value)}
          className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
        >
          <option value="ALL">Income &amp; Expenses</option>
          <option value="Income">Income (Funds Received)</option>
          <option value="Expenditure">Expenditure (Money Spent)</option>
        </select>
        <select
          aria-label="Filter by verification status"
          value={verifyFilter}
          onChange={(e) => setVerifyFilter(e.target.value)}
          className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
        >
          <option value="ALL">All verification</option>
          <option value="Awaiting Verification">Awaiting Verification</option>
          <option value="Verified">Verified</option>
          <option value="Flagged">Flagged</option>
        </select>
      </div>

      {/* Transactions Grid */}
      {filtered.length === 0 ? (
        <div className="p-10 rounded-[16px] border border-dashed border-[var(--ds-border-hairline)] text-center space-y-1.5">
          <div className="text-[15px] font-medium text-[var(--ds-text-primary)]">
            {transactions.length === 0
              ? "No transactions recorded yet"
              : "No matching transactions"}
          </div>
          <p className="m-0 text-[13px] text-[var(--ds-text-muted)]">
            Click Record transaction to log funds received or union spending
            with an optional receipt.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((tx) => {
            const kind = readField(tx, "Income / Expenditure") || "Expenditure";
            const amt = Number(readField(tx, "Amount") || 0);
            const cur = readField(tx, "Currency") || "EGP";
            const ver =
              readField(tx, "Verification Status") || "Awaiting Verification";
            const method = readField(tx, "Payment Method");
            const txT = readField(tx, "Transaction Type");
            const dateVal = readField(tx, "Date");
            const { counterparty, cleanNotes } = parseTransactionNotes(
              readField(tx, "Financial Notes")
            );
            const receipts = getTransactionReceipts(tx);

            return (
              <div
                key={tx.id}
                className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="text-[12px] text-[var(--ds-text-muted)]">
                        {dateVal || "No date"}
                        {readField(tx, "Category")
                          ? ` · ${readField(tx, "Category")}`
                          : ""}
                        {method ? ` · ${method}` : ""}
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(tx)}
                        className="text-left bg-transparent border-0 p-0 cursor-pointer text-[15px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                      >
                        {readField(tx, "Transaction Description") ||
                          "Transaction"}
                      </button>
                      {counterparty ? (
                        <div className="text-[12px] font-medium text-[var(--ds-text-primary)]">
                          {kind === "Income" ? "From: " : "Paid to: "}
                          {counterparty}
                        </div>
                      ) : null}
                      {cleanNotes ? (
                        <p className="m-0 text-[12px] text-[var(--ds-text-muted)] line-clamp-2">
                          {cleanNotes}
                        </p>
                      ) : null}
                      {txT ? (
                        <div className="text-[11px] text-[var(--ds-text-muted)]">
                          {txT}
                        </div>
                      ) : null}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[15px] font-medium tabular-nums">
                        {cur} {amt.toLocaleString()}
                      </div>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${pillColor(
                          kind
                        )}`}
                      >
                        {kind}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[var(--ds-border-hairline)] flex flex-wrap items-center justify-between gap-2">
                  {/* Receipt upload / preview */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {receipts.map((rec, idx) => (
                      <button
                        key={`${rec.storagePath}-${idx}`}
                        type="button"
                        onClick={() => void handleOpenReceipt(rec.storagePath)}
                        className="inline-flex items-center gap-1 h-[26px] px-2.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[11px] font-medium text-[var(--ds-text-active)] hover:bg-[var(--ds-bg-secondary)] cursor-pointer"
                        title={`View ${rec.filename}`}
                      >
                        <Paperclip size={11} />
                        <span className="max-w-[120px] truncate">
                          {rec.filename}
                        </span>
                      </button>
                    ))}
                    <label className="inline-flex items-center gap-1 h-[26px] px-2.5 rounded-full border border-dashed border-[var(--ds-border-hairline)] bg-transparent text-[11px] font-medium text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] cursor-pointer">
                      <Upload size={11} />
                      <span>
                        {uploadingTxId === tx.id
                          ? "Uploading..."
                          : receipts.length > 0
                            ? "+ Receipt"
                            : "Attach receipt"}
                      </span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        disabled={uploadingTxId === tx.id}
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleAttachReceipt(tx, f);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>

                  {/* Verification status */}
                  <select
                    aria-label="Update transaction verification"
                    value={ver}
                    disabled={busyId === tx.id}
                    onChange={(e) =>
                      void onFieldChange(
                        "Finance and Budget Records",
                        tx,
                        { "Verification Status": e.target.value },
                        `Transaction marked ${e.target.value}`
                      )
                    }
                    className={`h-[26px] px-2.5 rounded-full text-[11px] font-medium border-0 cursor-pointer ${pillColor(
                      ver
                    )}`}
                  >
                    <option value="Awaiting Verification">
                      Awaiting Verification
                    </option>
                    <option value="Verified">Verified</option>
                    <option value="Flagged">Flagged</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function FinancialReportBuilderPanel({
  workspaceId,
  executiveName,
  transactions,
  reportsSchema,
  submittedReports,
  onSubmitted,
  onOpenReportDetail,
}: {
  workspaceId: string;
  executiveName: string;
  transactions: DatabaseRowRecord[];
  reportsSchema: DatabaseSchema | undefined;
  submittedReports: DatabaseRowRecord[];
  onSubmitted: () => void;
  onOpenReportDetail: (row: DatabaseRowRecord) => void;
}) {
  const { showToast } = useToast();
  const [reportTitle, setReportTitle] = useState("FINANCIAL REPORT");
  const [reportDate, setReportDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [openingStatement, setOpeningStatement] = useState(
    "Following my inauguration as the Financial Secretary of the Union, I wish to present a record of the funds received so far."
  );
  const [closingStatement, setClosingStatement] = useState(
    "This report is presented in the spirit of transparency, accountability, and proper financial record-keeping."
  );
  const [submittedBy, setSubmittedBy] = useState(() =>
    executiveName ? `${executiveName} (Financial Secretary)` : "Financial Secretary"
  );
  const [scope, setScope] = useState<"Income" | "ALL" | "Expenditure">("Income");
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const previewRef = useRef<HTMLPreElement>(null);

  const scopedTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (scope === "ALL") return true;
      const k = readField(tx, "Income / Expenditure") || "Expenditure";
      return k === scope;
    });
  }, [transactions, scope]);

  const includedTransactions = useMemo(
    () => scopedTransactions.filter((tx) => !excludedIds.has(tx.id)),
    [scopedTransactions, excludedIds]
  );

  const reportText = useMemo(
    () =>
      buildFinancialReportText({
        title: reportTitle,
        reportDate,
        openingStatement,
        closingStatement,
        submittedBy,
        transactions: includedTransactions,
      }),
    [
      reportTitle,
      reportDate,
      openingStatement,
      closingStatement,
      submittedBy,
      includedTransactions,
    ]
  );

  const toggleTx = (id: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      showToast("Financial report copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast("Could not copy automatically — select the preview text");
    }
  };

  const handlePrint = () => {
    const win = window.open("", "_blank", "width=800,height=900");
    if (!win) {
      showToast("Allow pop-ups to print or save as PDF");
      return;
    }
    const escaped = reportText
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\*([^*]+)\*/g, "<strong>$1</strong>")
      .replace(/\n/g, "<br/>");
    win.document.write(`<!doctype html>
<html>
<head>
  <title>${reportTitle}</title>
  <style>
    body { font-family: Georgia, "Times New Roman", serif; max-width: 720px; margin: 48px auto; padding: 0 24px; color: #111; line-height: 1.6; font-size: 15px; }
    .header { border-bottom: 2px solid #0f6220; padding-bottom: 12px; margin-bottom: 24px; font-family: system-ui, sans-serif; }
    .org { font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #0f6220; font-weight: 700; }
  </style>
</head>
<body>
  <div class="header">
    <div class="org">Nigerian Students Union in Egypt (NSUE) — Office of the Financial Secretary</div>
  </div>
  <div>${escaped}</div>
</body>
</html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  const handleSubmitReport = async () => {
    if (!reportsSchema) {
      showToast("Activity Reports register not found");
      return;
    }
    if (includedTransactions.length === 0) {
      showToast("Select at least one transaction to include in the report");
      return;
    }
    setSubmitting(true);
    try {
      await createTypedRecord(
        workspaceId,
        reportsSchema,
        `${reportTitle.trim() || "Financial Report"} — ${reportDate}`,
        {
          Office: "Financial Secretary",
          "Reporting Period": "Financial Report",
          "Submission Date": { start: reportDate, end: null },
          "Review Status": "Pending Review",
          "Reviewed By": "Pending",
          Achievements: reportText,
        }
      );

      void fetch("/api/notifications/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          title: "New Financial Report Submitted",
          message: `${reportTitle.trim() || "Financial Report"} (${reportDate}) was submitted by the Financial Secretary for review.`,
          officeName: "Office of the Presidency",
          url: "/workspace",
        }),
      }).catch(() => {});

      showToast("Financial report submitted to Presidency & General Secretary");
      onSubmitted();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not submit financial report"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Configuration & Transaction Picker */}
        <div className="lg:col-span-6 p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-4">
          <div>
            <h2
              className="m-0 text-[18px] font-medium"
              style={{ fontFamily: "var(--ds-font-display)" }}
            >
              Build Financial Report
            </h2>
            <p className="m-0 mt-1 text-[12px] text-[var(--ds-text-muted)]">
              Automatically formats your ledger entries with amounts in figures
              &amp; words and a summary by source.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[var(--ds-text-muted)]">
                Report Title
              </label>
              <input
                type="text"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                className="w-full h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[var(--ds-text-muted)]">
                Report Date
              </label>
              <input
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="w-full h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[var(--ds-text-muted)]">
              Opening Statement
            </label>
            <textarea
              rows={2}
              value={openingStatement}
              onChange={(e) => setOpeningStatement(e.target.value)}
              className="w-full p-2.5 rounded-[12px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px] resize-none"
            />
          </div>

          {/* Transaction Picker */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[var(--ds-text-primary)]">
                Include Ledger Entries ({includedTransactions.length}/
                {scopedTransactions.length})
              </span>
              <div className="inline-flex p-0.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]">
                {(
                  [
                    { id: "Income", label: "Income" },
                    { id: "ALL", label: "All" },
                    { id: "Expenditure", label: "Spent" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScope(opt.id)}
                    className={`h-[26px] px-2.5 rounded-full text-[11px] font-medium border-0 cursor-pointer ${
                      scope === opt.id
                        ? "bg-[var(--ds-bg-surface)] text-[var(--ds-text-primary)] shadow-xs"
                        : "bg-transparent text-[var(--ds-text-muted)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {scopedTransactions.length === 0 ? (
              <div className="p-4 rounded-[12px] border border-dashed border-[var(--ds-border-hairline)] text-[12px] text-[var(--ds-text-muted)] text-center">
                No {scope === "ALL" ? "" : scope.toLowerCase()} transactions
                recorded yet. Add entries in Ledger first.
              </div>
            ) : (
              <div className="max-h-[210px] overflow-y-auto space-y-1.5 pr-1">
                {scopedTransactions.map((tx) => {
                  const checked = !excludedIds.has(tx.id);
                  const cur = readField(tx, "Currency") || "EGP";
                  const amt = Number(readField(tx, "Amount") || 0);
                  const { counterparty } = parseTransactionNotes(
                    readField(tx, "Financial Notes")
                  );
                  return (
                    <label
                      key={tx.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-[10px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] cursor-pointer text-[12px]"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTx(tx.id)}
                        />
                        <span className="truncate">
                          <span className="font-medium">
                            {readField(tx, "Transaction Description") ||
                              "Transaction"}
                          </span>
                          {counterparty ? (
                            <span className="text-[var(--ds-text-muted)]">
                              {" "}
                              · {counterparty}
                            </span>
                          ) : null}
                        </span>
                      </span>
                      <span className="tabular-nums font-medium shrink-0">
                        {cur} {amt.toLocaleString()}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[var(--ds-text-muted)]">
                Closing Statement
              </label>
              <input
                type="text"
                value={closingStatement}
                onChange={(e) => setClosingStatement(e.target.value)}
                className="w-full h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[var(--ds-text-muted)]">
                Submitted By
              </label>
              <input
                type="text"
                value={submittedBy}
                onChange={(e) => setSubmittedBy(e.target.value)}
                className="w-full h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px]"
              />
            </div>
          </div>
        </div>

        {/* Right: Live Formatted Preview & Actions */}
        <div className="lg:col-span-6 p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] flex flex-col justify-between space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[var(--ds-text-muted)] uppercase tracking-wide">
                Live Report Preview
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className={getButtonClasses({ variant: "outline", size: "sm" })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className={getButtonClasses({ variant: "outline", size: "sm" })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Printer size={13} />
                  <span>Print / PDF</span>
                </button>
              </div>
            </div>
            <pre
              ref={previewRef}
              className="m-0 p-4 rounded-[12px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px] leading-relaxed whitespace-pre-wrap font-sans max-h-[420px] overflow-y-auto"
            >
              {reportText}
            </pre>
          </div>

          <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex items-center justify-between gap-3">
            <span className="text-[11px] text-[var(--ds-text-muted)]">
              Submitting sends this report to Presidency &amp; General Secretary
              for review.
            </span>
            <button
              type="button"
              disabled={submitting || includedTransactions.length === 0}
              onClick={() => void handleSubmitReport()}
              className={getButtonClasses({ variant: "primary", size: "md" })}
              style={{ borderRadius: "var(--ds-btn-radius)" }}
            >
              <Send size={14} />
              <span>
                {submitting ? "Submitting..." : "Submit Official Report"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Submitted Reports Archive */}
      <div className="space-y-3">
        <h3
          className="m-0 text-[18px] font-medium"
          style={{ fontFamily: "var(--ds-font-display)" }}
        >
          Submitted Reports ({submittedReports.length})
        </h3>
        {submittedReports.length === 0 ? (
          <div className="p-8 rounded-[16px] border border-dashed border-[var(--ds-border-hairline)] text-center text-[13px] text-[var(--ds-text-muted)]">
            No financial or activity reports submitted yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {submittedReports.map((r) => {
              const rev = readField(r, "Review Status") || "Pending Review";
              return (
                <div
                  key={r.id}
                  className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-[var(--ds-text-muted)]">
                        {readField(r, "Reporting Period") || "Report"} ·{" "}
                        {readField(r, "Submission Date") || "Recent"}
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenReportDetail(r)}
                        className="mt-0.5 text-left bg-transparent border-0 p-0 cursor-pointer text-[14px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                      >
                        {readField(r, "Report Title") || "Financial Report"}
                      </button>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${pillColor(
                        rev
                      )}`}
                    >
                      {rev}
                    </span>
                  </div>
                  {readField(r, "Achievements") ? (
                    <p className="m-0 text-[12px] text-[var(--ds-text-muted)] line-clamp-3 whitespace-pre-wrap">
                      {readField(r, "Achievements")}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
