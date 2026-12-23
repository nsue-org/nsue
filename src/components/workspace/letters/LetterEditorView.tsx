"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bold,
  CheckCircle2,
  Clock,
  Download,
  FilePlus2,
  History,
  Italic,
  List,
  ListOrdered,
  Lock,
  Printer,
  Save,
  Send,
  ShieldCheck,
  Stamp,
  Table2,
  Trash2,
  Underline,
  XCircle,
} from "lucide-react";
import { Modal, getButtonClasses, useToast } from "@/components/ui";
import { useWorkspace } from "@/components/workspace/WorkspaceProvider";
import { LetterheadSheet } from "@/components/workspace/letters/LetterheadSheet";
import { generateOfficialLetterPdfBlob } from "@/lib/workspace/letter-pdf";
import type {
  LetterAuditLogRecord,
  OfficialLetterRecord,
} from "@/lib/workspace/letters-types";

interface LetterPermissions {
  canEdit: boolean;
  canSubmit: boolean;
  canApplyStamp: boolean;
  canApproveAsPresident: boolean;
  canApproveAsGeneralSecretary: boolean;
  canReject: boolean;
  canRevise: boolean;
  canDelete: boolean;
}

function StatusBadge({ status }: { status: OfficialLetterRecord["status"] }) {
  if (status === "approved") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium bg-[#d0f4d8] text-[#0f6220]">
        <Lock className="w-3.5 h-3.5" />
        Approved &amp; Locked
      </span>
    );
  }
  if (status === "pending_approval") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium bg-[#ffe4af] text-[#a16c00]">
        <Clock className="w-3.5 h-3.5" />
        Awaiting Approval
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium bg-[#fdd3cd] text-[#b01601]">
        <XCircle className="w-3.5 h-3.5" />
        Returned for Revision
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium bg-[#e6f3fe] text-[#005bab]">
      Draft
    </span>
  );
}

export function LetterEditorView({ letterId }: { letterId: string }) {
  const router = useRouter();
  const { currentExecutive, loading: workspaceLoading } = useWorkspace();
  const { showToast } = useToast();
  const recipientEditorRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);

  const isAllowedOffice = Boolean(
    currentExecutive &&
      (currentExecutive.role === "general_secretary" ||
        currentExecutive.role === "president" ||
        currentExecutive.positionTitle === "General Secretary" ||
        currentExecutive.positionTitle === "President" ||
        currentExecutive.positionTitle === "Vice President")
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [approving, setApproving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [previewScale, setPreviewScale] = useState(1.05);
  const [tableMenuOpen, setTableMenuOpen] = useState(false);
  const [newTableRows, setNewTableRows] = useState(3);
  const [newTableCols, setNewTableCols] = useState(2);
  const [newTableStyle, setNewTableStyle] = useState<"borderless" | "bordered">(
    "borderless"
  );
  const [activeTable, setActiveTable] = useState<HTMLTableElement | null>(null);
  const [activeTableStyle, setActiveTableStyle] = useState<
    "borderless" | "bordered"
  >("borderless");
  const savedRangeRef = useRef<Range | null>(null);

  const [letter, setLetter] = useState<OfficialLetterRecord | null>(null);
  const [auditLogs, setAuditLogs] = useState<LetterAuditLogRecord[]>([]);
  const [permissions, setPermissions] = useState<LetterPermissions>({
    canEdit: false,
    canSubmit: false,
    canApplyStamp: false,
    canApproveAsPresident: false,
    canApproveAsGeneralSecretary: false,
    canReject: false,
    canRevise: false,
    canDelete: false,
  });

  const loadLetter = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/workspace/letters/${letterId}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load official letter");
      }
      setLetter(data.letter);
      setAuditLogs(data.auditLogs ?? []);
      setPermissions(data.permissions);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Unable to load official letter"
      );
    } finally {
      setLoading(false);
    }
  }, [letterId, showToast]);

  useEffect(() => {
    if (isAllowedOffice) {
      void loadLetter();
    } else if (currentExecutive && !isAllowedOffice) {
      setLoading(false);
    }
  }, [currentExecutive, isAllowedOffice, loadLetter]);

  // Keep contentEditable boxes synced when letter loads or changes ID
  useEffect(() => {
    if (
      recipientEditorRef.current &&
      letter &&
      recipientEditorRef.current.innerHTML !== letter.recipientName
    ) {
      recipientEditorRef.current.innerHTML = letter.recipientName || "";
    }
    if (editorRef.current && letter && editorRef.current.innerHTML !== letter.bodyHtml) {
      editorRef.current.innerHTML = letter.bodyHtml || "";
    }
  }, [letter?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateField = <K extends keyof OfficialLetterRecord>(
    key: K,
    value: OfficialLetterRecord[K]
  ) => {
    setLetter((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const execRecipientFormat = (command: string) => {
    recipientEditorRef.current?.focus();
    document.execCommand(command, false);
    if (recipientEditorRef.current) {
      updateField("recipientName", recipientEditorRef.current.innerHTML);
    }
  };

  const execFormat = (command: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false);
    if (editorRef.current) {
      updateField("bodyHtml", editorRef.current.innerHTML);
    }
  };

  const syncActiveTable = useCallback(() => {
    const editor = editorRef.current;
    const sel = window.getSelection();
    if (!editor || !sel || sel.rangeCount === 0) {
      setActiveTable(null);
      return;
    }
    let node: Node | null = sel.anchorNode;
    while (node && node !== editor) {
      if (
        node.nodeType === Node.ELEMENT_NODE &&
        (node as HTMLElement).tagName.toLowerCase() === "table"
      ) {
        const tbl = node as HTMLTableElement;
        const explicit = tbl.getAttribute("data-table-style");
        const style: "borderless" | "bordered" =
          explicit === "bordered"
            ? "bordered"
            : explicit === "borderless"
              ? "borderless"
              : Number(tbl.getAttribute("border") || 0) > 0
                ? "bordered"
                : "borderless";
        setActiveTable(tbl);
        setActiveTableStyle(style);
        return;
      }
      node = node.parentNode;
    }
    setActiveTable(null);
  }, []);

  const syncBodyHtmlFromEditor = () => {
    if (editorRef.current) {
      updateField("bodyHtml", editorRef.current.innerHTML);
    }
  };

  const insertTableAtSelection = () => {
    const editor = editorRef.current;
    if (!editor) return;

    const rows = Math.max(1, Math.min(30, newTableRows));
    const cols = Math.max(1, Math.min(6, newTableCols));

    const table = document.createElement("table");
    table.setAttribute("data-table-style", newTableStyle);
    const tbody = document.createElement("tbody");

    for (let r = 0; r < rows; r++) {
      const tr = document.createElement("tr");
      for (let c = 0; c < cols; c++) {
        const cell = document.createElement(
          newTableStyle === "bordered" && r === 0 ? "th" : "td"
        );
        cell.innerHTML = "<br>";
        tr.appendChild(cell);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);

    const trailingPara = document.createElement("p");
    trailingPara.innerHTML = "<br>";

    editor.focus();
    const sel = window.getSelection();
    const activeRange =
      savedRangeRef.current &&
      editor.contains(savedRangeRef.current.commonAncestorContainer)
        ? savedRangeRef.current
        : sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)
          ? sel.getRangeAt(0)
          : null;

    if (activeRange) {
      // Find the top-level block child inside `editor` so <table> is never nested inside <p>/<div>
      let topBlock: Node | null = activeRange.startContainer;
      while (topBlock && topBlock.parentNode && topBlock.parentNode !== editor) {
        topBlock = topBlock.parentNode;
      }
      if (topBlock && topBlock.parentNode === editor) {
        editor.insertBefore(table, topBlock.nextSibling);
        editor.insertBefore(trailingPara, table.nextSibling);
      } else {
        editor.appendChild(table);
        editor.appendChild(trailingPara);
      }
    } else {
      editor.appendChild(table);
      editor.appendChild(trailingPara);
    }

    // Place cursor in the first cell
    const firstCell = table.querySelector("th, td");
    if (firstCell && sel) {
      const range = document.createRange();
      range.setStart(firstCell, 0);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    }

    setTableMenuOpen(false);
    savedRangeRef.current = null;
    syncBodyHtmlFromEditor();
    syncActiveTable();
  };

  const toggleActiveTableStyle = (nextStyle: "borderless" | "bordered") => {
    if (!activeTable) return;
    activeTable.setAttribute("data-table-style", nextStyle);
    if (nextStyle === "borderless") {
      activeTable.removeAttribute("border");
    }
    setActiveTableStyle(nextStyle);
    syncBodyHtmlFromEditor();
  };

  const addTableRow = () => {
    if (!activeTable) return;
    const tbody = activeTable.querySelector("tbody") || activeTable;
    const rows = Array.from(activeTable.querySelectorAll("tr"));
    const colCount = rows[0]?.children.length || 2;
    const newTr = document.createElement("tr");
    for (let i = 0; i < colCount; i++) {
      const td = document.createElement("td");
      td.innerHTML = "<br>";
      newTr.appendChild(td);
    }
    tbody.appendChild(newTr);
    syncBodyHtmlFromEditor();
  };

  const removeLastTableRow = () => {
    if (!activeTable) return;
    const rows = Array.from(activeTable.querySelectorAll("tr"));
    if (rows.length <= 1) {
      activeTable.remove();
      setActiveTable(null);
    } else {
      rows[rows.length - 1].remove();
    }
    syncBodyHtmlFromEditor();
  };

  const addTableCol = () => {
    if (!activeTable) return;
    const rows = Array.from(activeTable.querySelectorAll("tr"));
    rows.forEach((tr) => {
      const tag =
        tr.firstElementChild?.tagName.toLowerCase() === "th" ? "th" : "td";
      const cell = document.createElement(tag);
      cell.innerHTML = "<br>";
      tr.appendChild(cell);
    });
    syncBodyHtmlFromEditor();
  };

  const removeLastTableCol = () => {
    if (!activeTable) return;
    const rows = Array.from(activeTable.querySelectorAll("tr"));
    const colCount = rows[0]?.children.length || 1;
    if (colCount <= 1) {
      activeTable.remove();
      setActiveTable(null);
    } else {
      rows.forEach((tr) => {
        if (tr.lastElementChild) tr.lastElementChild.remove();
      });
    }
    syncBodyHtmlFromEditor();
  };

  const deleteActiveTable = () => {
    if (!activeTable) return;
    activeTable.remove();
    setActiveTable(null);
    syncBodyHtmlFromEditor();
  };

  const handleSave = async (silent = false): Promise<OfficialLetterRecord | null> => {
    if (!letter || !permissions.canEdit) return letter;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        letterDate: letter.letterDate,
        recipientName: letter.recipientName,
        subject: letter.subject,
        bodyHtml: letter.bodyHtml,
      };
      if (permissions.canApplyStamp) {
        payload.includeStamp = letter.includeStamp;
      }
      const res = await fetch(`/api/workspace/letters/${letter.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save draft");
      setLetter(data.letter);
      if (!silent) {
        showToast("Draft saved");
      }
      return data.letter as OfficialLetterRecord;
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Save failed");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStamp = async () => {
    if (!letter || !permissions.canApplyStamp) return;
    const nextStamp = !letter.includeStamp;
    updateField("includeStamp", nextStamp);
    const res = await fetch(`/api/workspace/letters/${letter.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ includeStamp: nextStamp }),
    }).catch(() => null);
    if (res && !res.ok) {
      updateField("includeStamp", !nextStamp);
      const data = await res.json().catch(() => null);
      showToast(data?.error || "Could not update official stamp");
    }
  };

  const handleSubmitForApproval = async () => {
    if (!letter || !permissions.canSubmit) return;
    setSubmitting(true);
    try {
      const saved = await handleSave(true);
      if (!saved) return;
      const res = await fetch(`/api/workspace/letters/${letter.id}/submit`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submission failed");
      showToast("Submitted for approval — President & GS notified.");
      await loadLetter();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  const archiveFinalPdf = async (approvedLetter: OfficialLetterRecord) => {
    try {
      const blob = await generateOfficialLetterPdfBlob(approvedLetter);
      const form = new FormData();
      const safeRef = approvedLetter.referenceNumber.replace(/[^a-zA-Z0-9_-]/g, "_");
      form.append("file", new File([blob], `${safeRef}.pdf`, { type: "application/pdf" }));
      await fetch(`/api/workspace/letters/${approvedLetter.id}/pdf`, {
        method: "POST",
        body: form,
      });
    } catch {
      // Download still works client-side if background upload fails
    }
  };

  const handleApprove = async () => {
    if (!letter) return;
    setApproving(true);
    try {
      const res = await fetch(`/api/workspace/letters/${letter.id}/approve`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Approval failed");

      const updatedLetter = data.letter as OfficialLetterRecord;
      if (data.fullyApproved) {
        await archiveFinalPdf(updatedLetter);
        showToast("Letter approved, signed, and permanently archived.");
      } else {
        showToast("Signature applied — awaiting second officeholder.");
      }
      await loadLetter();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Approval failed");
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    if (!letter || !rejectReason.trim()) return;
    setApproving(true);
    try {
      const res = await fetch(`/api/workspace/letters/${letter.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: rejectReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Rejection failed");
      setRejectModalOpen(false);
      setRejectReason("");
      showToast("Letter returned for revision");
      await loadLetter();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Rejection failed");
    } finally {
      setApproving(false);
    }
  };

  const handleRevise = async () => {
    if (!letter || !permissions.canRevise) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/workspace/letters/${letter.id}/revise`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create revision");
      showToast(`Revision ${data.letter.referenceNumber} created`);
      router.push(`/workspace/letters/${data.letter.id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Revision failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!letter) return;
    setExportingPdf(true);
    try {
      const blob = await generateOfficialLetterPdfBlob(letter);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${letter.referenceNumber.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
      a.click();
      URL.revokeObjectURL(url);

      if (letter.status === "approved") {
        void fetch(`/api/workspace/letters/${letter.id}/pdf?logOnly=1`).catch(
          () => {}
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "PDF export failed");
    } finally {
      setExportingPdf(false);
    }
  };

  if (workspaceLoading || loading) {
    return (
      <div className="min-h-screen bg-[var(--ds-bg-canvas)] flex items-center justify-center">
        <div className="text-[14px] text-[var(--ds-text-muted)]">
          Loading official letterhead...
        </div>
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

  if (!letter) {
    return (
      <div className="min-h-screen bg-[var(--ds-bg-canvas)] flex flex-col items-center justify-center gap-4 p-6">
        <p className="text-[15px] text-[var(--ds-text-primary)]">
          Official letter not found or you do not have access.
        </p>
        <Link
          href="/workspace/letters"
          className={getButtonClasses({ variant: "secondary", size: "sm" })}
        >
          Back to Official Correspondence
        </Link>
      </div>
    );
  }

  const canApprove =
    permissions.canApproveAsPresident || permissions.canApproveAsGeneralSecretary;

  return (
    <div
      data-design-system="notion-neue"
      data-ws-root
      className="ws-shell min-h-screen bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)]"
    >
      {/* Top Action Header (hidden when printing) */}
      <header className="ws-sticky-header ws-header-safe print:hidden sticky top-0 z-30 border-b border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)]/95 backdrop-blur">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 min-h-[64px] py-2 sm:py-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/workspace/letters"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Correspondence</span>
            </Link>
            <span className="text-[var(--ds-border-hairline)]">/</span>
            <span className="font-mono text-[13px] font-semibold text-[var(--ds-text-primary)] truncate">
              {letter.referenceNumber}
            </span>
            {letter.versionNumber > 1 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--ds-bg-secondary)] border border-[var(--ds-border-hairline)]">
                v{letter.versionNumber}
              </span>
            )}
            <StatusBadge status={letter.status} />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {permissions.canEdit && (
              <>
                <button
                  type="button"
                  onClick={() => void handleSave(false)}
                  disabled={saving}
                  className={getButtonClasses({ variant: "secondary", size: "sm" })}
                >
                  <Save className="w-4 h-4 mr-1.5" />
                  {saving ? "Saving..." : "Save Draft"}
                </button>
                {permissions.canSubmit && (
                  <button
                    type="button"
                    onClick={() => void handleSubmitForApproval()}
                    disabled={submitting}
                    className={getButtonClasses({ variant: "primary", size: "sm" })}
                  >
                    <Send className="w-4 h-4 mr-1.5" />
                    {submitting ? "Submitting..." : "Submit for Approval"}
                  </button>
                )}
              </>
            )}

            {canApprove && (
              <>
                <button
                  type="button"
                  onClick={() => setRejectModalOpen(true)}
                  disabled={approving}
                  className={getButtonClasses({ variant: "secondary", size: "sm" })}
                >
                  <XCircle className="w-4 h-4 mr-1.5 text-[#b01601]" />
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => void handleApprove()}
                  disabled={approving}
                  className={getButtonClasses({ variant: "primary", size: "sm" })}
                >
                  <CheckCircle2 className="w-4 h-4 mr-1.5" />
                  {approving
                    ? "Signing..."
                    : permissions.canApproveAsPresident
                      ? "Approve & Apply President Signature"
                      : "Approve & Apply GS Signature"}
                </button>
              </>
            )}

            {letter.status === "approved" && (
              <>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className={getButtonClasses({ variant: "secondary", size: "sm" })}
                >
                  <Printer className="w-4 h-4 mr-1.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  disabled={exportingPdf}
                  className={getButtonClasses({ variant: "primary", size: "sm" })}
                >
                  <Download className="w-4 h-4 mr-1.5" />
                  {exportingPdf ? "Generating PDF..." : "Download PDF"}
                </button>
                {permissions.canRevise && (
                  <button
                    type="button"
                    onClick={() => void handleRevise()}
                    disabled={submitting}
                    className={getButtonClasses({ variant: "secondary", size: "sm" })}
                  >
                    <FilePlus2 className="w-4 h-4 mr-1.5" />
                    Create Revision
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace Split */}
      <div className="mx-auto max-w-[1440px] flex flex-col lg:flex-row print:block">
        {/* Left Control & Workflow Sidebar (hidden when printing) */}
        <aside className="print:hidden w-full lg:w-[400px] xl:w-[420px] shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] p-5 space-y-5 lg:max-h-[calc(100vh-64px)] lg:overflow-y-auto">
          {letter.status === "rejected" && letter.rejectionReason && (
            <div className="p-3.5 rounded-[12px] border border-[#f5b4ab] bg-[#fdd3cd]/40 text-[13px] text-[#7a1001] space-y-1">
              <div className="font-semibold">
                Returned by {letter.rejectedByName || "Approver"}
              </div>
              <p>{letter.rejectionReason}</p>
            </div>
          )}

          {letter.isLocked && (
            <div className="p-3.5 rounded-[12px] border border-[#b7e4c2] bg-[#d0f4d8]/40 text-[13px] text-[#0f6220] flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Permanently Read-Only</div>
                <p className="text-[12px] opacity-90">
                  This letter has been approved by both the President and General
                  Secretary and cannot be edited or deleted.
                </p>
              </div>
            </div>
          )}

          {/* Live Editor Form (General Secretary on unlocked drafts/rejected) */}
          {permissions.canEdit ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[var(--ds-text-muted)] mb-1">
                    Reference No.
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={letter.referenceNumber}
                    className="w-full h-9 px-3 rounded-[8px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)] text-[13px] font-mono text-[var(--ds-text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--ds-text-muted)] mb-1">
                    Letter Date
                  </label>
                  <input
                    type="date"
                    value={letter.letterDate}
                    onChange={(e) => updateField("letterDate", e.target.value)}
                    className="w-full h-9 px-3 rounded-[8px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[12px] font-medium text-[var(--ds-text-muted)]">
                    Recipient (Freeform — type &amp; format as needed)
                  </label>
                  <div className="flex items-center gap-1">
                    {[
                      { cmd: "bold", icon: Bold, label: "Bold" },
                      { cmd: "italic", icon: Italic, label: "Italic" },
                      { cmd: "underline", icon: Underline, label: "Underline" },
                    ].map(({ cmd, icon: Icon, label }) => (
                      <button
                        key={cmd}
                        type="button"
                        title={label}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          execRecipientFormat(cmd);
                        }}
                        className="p-1.5 rounded hover:bg-[var(--ds-bg-secondary)] text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]"
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    ))}
                  </div>
                </div>
                <div
                  ref={recipientEditorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(e) =>
                    updateField("recipientName", e.currentTarget.innerHTML)
                  }
                  className="min-h-[76px] max-h-[140px] overflow-y-auto p-2.5 rounded-[8px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0f6220]/30"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[var(--ds-text-muted)] mb-1">
                  Subject / Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. APPOINTMENT AS ASSISTANT WOMEN AFFAIRS SECRETARY"
                  value={letter.subject}
                  onChange={(e) => updateField("subject", e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px] font-medium"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[12px] font-medium text-[var(--ds-text-muted)]">
                    Letter Content (Live Preview)
                  </label>
                  <div className="flex items-center gap-0.5 relative">
                    {[
                      { cmd: "bold", icon: Bold, label: "Bold" },
                      { cmd: "italic", icon: Italic, label: "Italic" },
                      { cmd: "underline", icon: Underline, label: "Underline" },
                      { cmd: "insertUnorderedList", icon: List, label: "Bullets" },
                      {
                        cmd: "insertOrderedList",
                        icon: ListOrdered,
                        label: "Numbered",
                      },
                    ].map(({ cmd, icon: Icon, label }) => (
                      <button
                        key={cmd}
                        type="button"
                        title={label}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          execFormat(cmd);
                        }}
                        className="p-1.5 rounded hover:bg-[var(--ds-bg-secondary)] text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]"
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    ))}
                    <button
                      type="button"
                      title="Insert Table"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        const sel = window.getSelection();
                        if (
                          sel &&
                          sel.rangeCount > 0 &&
                          editorRef.current?.contains(sel.anchorNode)
                        ) {
                          savedRangeRef.current = sel.getRangeAt(0).cloneRange();
                        }
                        setTableMenuOpen((prev) => !prev);
                      }}
                      className={`p-1.5 rounded transition-colors ${
                        tableMenuOpen || activeTable
                          ? "bg-[var(--ds-bg-secondary)] text-[var(--ds-text-primary)]"
                          : "text-[var(--ds-text-muted)] hover:bg-[var(--ds-bg-secondary)] hover:text-[var(--ds-text-primary)]"
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" />
                    </button>

                    {tableMenuOpen && (
                      <div className="absolute right-0 top-full mt-1.5 z-30 w-[236px] rounded-[10px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] shadow-lg p-3 space-y-2.5">
                        <div className="text-[12px] font-semibold text-[var(--ds-text-primary)]">
                          Insert Table
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[11px] text-[var(--ds-text-muted)] space-y-1">
                            <span>Rows</span>
                            <input
                              type="number"
                              min={1}
                              max={30}
                              value={newTableRows}
                              onChange={(e) =>
                                setNewTableRows(Number(e.target.value) || 1)
                              }
                              className="w-full h-8 px-2 rounded-[6px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px] text-[var(--ds-text-primary)]"
                            />
                          </label>
                          <label className="text-[11px] text-[var(--ds-text-muted)] space-y-1">
                            <span>Columns</span>
                            <input
                              type="number"
                              min={1}
                              max={6}
                              value={newTableCols}
                              onChange={(e) =>
                                setNewTableCols(Number(e.target.value) || 1)
                              }
                              className="w-full h-8 px-2 rounded-[6px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px] text-[var(--ds-text-primary)]"
                            />
                          </label>
                        </div>
                        <div className="space-y-1">
                          <div className="text-[11px] text-[var(--ds-text-muted)]">
                            Style
                          </div>
                          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[7px] bg-[var(--ds-bg-secondary)] border border-[var(--ds-border-hairline)]">
                            {(["borderless", "bordered"] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setNewTableStyle(st)}
                                className={`h-7 rounded-[5px] text-[11px] font-medium capitalize transition-colors ${
                                  newTableStyle === st
                                    ? "bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)] shadow-sm"
                                    : "text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]"
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => setTableMenuOpen(false)}
                            className="h-7 px-2.5 rounded-[6px] text-[11px] text-[var(--ds-text-muted)] hover:bg-[var(--ds-bg-secondary)]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={insertTableAtSelection}
                            className="h-7 px-3 rounded-[6px] text-[11px] font-medium bg-[#0f6220] text-white hover:bg-[#0c511a]"
                          >
                            Insert
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {activeTable && (
                  <div className="mb-1.5 flex flex-wrap items-center gap-1 rounded-[7px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/70 px-2 py-1 text-[11px]">
                    <div className="flex items-center rounded-[5px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] p-0.5 mr-1">
                      {(["borderless", "bordered"] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            toggleActiveTableStyle(st);
                          }}
                          className={`px-1.5 py-0.5 rounded-[4px] capitalize font-medium ${
                            activeTableStyle === st
                              ? "bg-[#0f6220] text-white"
                              : "text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        addTableRow();
                      }}
                      className="px-1.5 py-0.5 rounded hover:bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)]"
                    >
                      +Row
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        removeLastTableRow();
                      }}
                      className="px-1.5 py-0.5 rounded hover:bg-[var(--ds-bg-canvas)] text-[var(--ds-text-muted)]"
                    >
                      −Row
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        addTableCol();
                      }}
                      className="px-1.5 py-0.5 rounded hover:bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)]"
                    >
                      +Col
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        removeLastTableCol();
                      }}
                      className="px-1.5 py-0.5 rounded hover:bg-[var(--ds-bg-canvas)] text-[var(--ds-text-muted)]"
                    >
                      −Col
                    </button>
                    <button
                      type="button"
                      title="Delete table"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        deleteActiveTable();
                      }}
                      className="ml-auto p-1 rounded hover:bg-[#fdd3cd]/60 text-[#b01601]"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(e) => {
                    updateField("bodyHtml", e.currentTarget.innerHTML);
                    syncActiveTable();
                  }}
                  onClick={syncActiveTable}
                  onKeyUp={syncActiveTable}
                  className="nsue-letter-editor min-h-[210px] max-h-[320px] overflow-y-auto p-3 rounded-[8px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0f6220]/30"
                />
              </div>

              <div className="pt-2 border-t border-[var(--ds-border-hairline)] space-y-2.5">
                <div className="text-[12px] font-semibold text-[var(--ds-text-primary)]">
                  Tenure Signatories &amp; Official Stamp
                </div>
                <div className="p-2.5 rounded-[8px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/50 text-[12px] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--ds-text-muted)]">President:</span>
                    <span className="font-semibold text-[var(--ds-text-primary)]">
                      {letter.presidentName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--ds-text-muted)]">
                      General Secretary:
                    </span>
                    <span className="font-semibold text-[var(--ds-text-primary)]">
                      {letter.generalSecretaryName}
                    </span>
                  </div>
                </div>

                {permissions.canApplyStamp ? (
                  <button
                    type="button"
                    onClick={() => void handleToggleStamp()}
                    className={`w-full h-10 px-3 rounded-[10px] border text-[13px] font-medium flex items-center justify-center gap-2 transition-colors ${
                      letter.includeStamp
                        ? "bg-[#d0f4d8] border-[#0f6220]/40 text-[#0f6220]"
                        : "bg-[var(--ds-bg-secondary)] border-[var(--ds-border-hairline)] text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-canvas)]"
                    }`}
                  >
                    <Stamp className="w-4 h-4" />
                    {letter.includeStamp
                      ? "Official NSUE Stamp Applied (Click to Remove)"
                      : "Apply Official NSUE Stamp"}
                  </button>
                ) : (
                  <div className="p-2.5 rounded-[8px] border border-dashed border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/40 text-[12px] text-[var(--ds-text-muted)]">
                    Only the President or General Secretary can apply the
                    official NSUE stamp and signatures. Once you submit this
                    letter, it will remain pending until both approve it.
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Read-Only Metadata Summary */
            <div className="space-y-3 text-[13px]">
              <div className="p-3.5 rounded-[12px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/50 space-y-2">
                <div className="font-semibold text-[var(--ds-text-primary)]">
                  Approval &amp; Signatures
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--ds-text-muted)]">President</span>
                  {letter.presidentApprovedAt ? (
                    <span className="text-[#0f6220] font-medium">
                      Signed ·{" "}
                      {new Date(letter.presidentApprovedAt).toLocaleDateString()}
                    </span>
                  ) : (
                    <span className="text-[#a16c00]">Pending</span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--ds-text-muted)]">
                    General Secretary
                  </span>
                  {letter.gsApprovedAt ? (
                    <span className="text-[#0f6220] font-medium">
                      Signed · {new Date(letter.gsApprovedAt).toLocaleDateString()}
                    </span>
                  ) : (
                    <span className="text-[#a16c00]">Pending</span>
                  )}
                </div>
                {permissions.canApplyStamp && (
                  <button
                    type="button"
                    onClick={() => void handleToggleStamp()}
                    className={`mt-2 w-full h-9 px-3 rounded-[8px] border text-[12px] font-medium flex items-center justify-center gap-2 transition-colors ${
                      letter.includeStamp
                        ? "bg-[#d0f4d8] border-[#0f6220]/40 text-[#0f6220]"
                        : "bg-[var(--ds-bg-canvas)] border-[var(--ds-border-hairline)] text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-secondary)]"
                    }`}
                  >
                    <Stamp className="w-3.5 h-3.5" />
                    {letter.includeStamp
                      ? "Official NSUE Stamp Applied (Click to Remove)"
                      : "Apply Official NSUE Stamp"}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Audit Trail */}
          <div className="pt-3 border-t border-[var(--ds-border-hairline)] space-y-2.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ds-text-primary)]">
              <History className="w-3.5 h-3.5" />
              Audit Trail
            </div>
            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="text-[12px] p-2.5 rounded-[8px] bg-[var(--ds-bg-secondary)]/60 border border-[var(--ds-border-hairline)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium capitalize">
                      {log.action.replace(/_/g, " ")}
                    </span>
                    <span className="text-[11px] text-[var(--ds-text-muted)]">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--ds-text-muted)] mt-0.5">
                    {log.actorName} ({log.actorRole})
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Live A4 Letterhead Preview Stage */}
        <main className="flex-1 bg-[#eef0ed] dark:bg-[#191a18] print:bg-white p-4 sm:p-8 print:p-0 lg:max-h-[calc(100vh-64px)] lg:overflow-y-auto print:max-h-none print:overflow-visible">
          <div className="print:hidden flex items-center justify-between max-w-[680px] mx-auto mb-4 text-[12px] text-[var(--ds-text-muted)]">
            <span>Live A4 Official Letterhead Preview</span>
            <div className="flex items-center gap-1.5">
              {[0.75, 0.9, 1.05, 1.2].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setPreviewScale(z)}
                  className={`px-2 py-0.5 rounded border text-[11px] ${
                    previewScale === z
                      ? "bg-[var(--ds-btn-primary-bg)] text-[var(--ds-btn-primary-fg)] border-transparent"
                      : "bg-white/80 text-[#333] border-[#d6d6d2]"
                  }`}
                >
                  {Math.round(z * 100)}%
                </button>
              ))}
            </div>
          </div>

          <div className="hidden print:block">
            <LetterheadSheet letter={letter} forPrint />
          </div>
          <div className="print:hidden">
            <LetterheadSheet letter={letter} scale={previewScale} />
          </div>
        </main>
      </div>

      {/* Reject Reason Modal */}
      <Modal
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Reject Official Letter"
      >
        <div className="space-y-4">
          <p className="text-[13px] text-[var(--ds-text-muted)]">
            Provide a clear reason so the General Secretary can revise and
            resubmit this letter.
          </p>
          <textarea
            rows={4}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for returning this letter..."
            className="w-full p-3 rounded-[8px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectModalOpen(false)}
              className={getButtonClasses({ variant: "secondary", size: "sm" })}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!rejectReason.trim() || approving}
              onClick={() => void handleReject()}
              className={getButtonClasses({ variant: "primary", size: "sm" })}
            >
              Confirm Rejection
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
