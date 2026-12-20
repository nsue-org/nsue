"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Gavel,
  LifeBuoy,
  Megaphone,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  User,
  Wallet,
  XCircle,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Modal, getButtonClasses, useToast } from "@/components/ui";
import { useAuthenticatedUserId } from "@/components/workspace/QueryProvider";
import { CACHE_TIMES, nsueQueryKeys } from "@/lib/cache/query-keys";
import { writePersistedEntry } from "@/lib/cache/query-persistence";
import { usePersistedQuery } from "@/lib/cache/use-persisted-query";
import { NotificationBadge } from "@/components/workspace/NotificationBadge";
import {
  createPresidencyDecision,
  createPresidencyMeeting,
  deletePresidencyRecord,
  loadPresidencyData,
  readPropText,
  savePriorityTodo,
  updatePresidencyRecordField,
  type PresidencyDataBundle,
} from "@/lib/workspace/presidency-repository";
import {
  isMediaAwaitingApprovalRow,
  isOpenTaskRow,
  isPendingDecisionRow,
  isPendingReportRow,
  isUpcomingMeetingRow,
} from "@/lib/workspace/notification-counts";
import { deleteBlockFromSupabase } from "@/lib/workspace/content-repository";
import { NSUE_COMMITTEES, NSUE_OFFICES } from "@/lib/workspace/nsue-offices";
import { AssignTaskModal } from "./AssignTaskModal";
import {
  CreateFormButton,
  MyFormsNavLink,
} from "@/features/forms/components/CreateFormButton";
import { PwaPushBanner } from "./PwaPushBanner";
import { BulkTaskImportModal } from "./BulkTaskImportModal";
import { SupportIntakeQueuePanel } from "./PhaseAOpsPanels";
import {
  DirectoryAndFreelancePanel,
  IdCardManagementPanel,
  SecretariatRentalsPanel,
} from "./PhaseBOpsPanels";
import type { DatabaseRowRecord } from "@/lib/workspace/phase4-types";

type PresidencyTab =
  | "approvals"
  | "decisions"
  | "tasks"
  | "escalations"
  | "portals"
  | "accountability"
  | "reports"
  | "meetings"
  | "finance"
  | "media";

function getPillColor(label: string): string {
  const s = label.toLowerCase();
  if (
    s.includes("approved") ||
    s.includes("completed") ||
    s.includes("reviewed") ||
    s.includes("done") ||
    s.includes("resolved")
  ) {
    return "bg-[#d0f4d8] text-[#0f6220]";
  }
  if (
    s.includes("awaiting") ||
    s.includes("pending") ||
    s.includes("progress") ||
    s.includes("under") ||
    s.includes("medium")
  ) {
    return "bg-[#ffe4af] text-[#a16c00]";
  }
  if (
    s.includes("reject") ||
    s.includes("urgent") ||
    s.includes("high") ||
    s.includes("revision") ||
    s.includes("blocked")
  ) {
    return "bg-[#fdd3cd] text-[#b01601]";
  }
  if (s.includes("draft") || s.includes("proposal") || s.includes("received")) {
    return "bg-[#e6f3fe] text-[#005bab]";
  }
  return "bg-[#f2f7f4] text-[#78736f]";
}

function normalizeTaskStatus(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (!s || s === "not started") return "Not Started";
  if (s === "in progress") return "In Progress";
  if (s === "waiting") return "Waiting";
  if (s === "blocked") return "Blocked";
  if (s === "deferred") return "Deferred";
  if (s === "completed" || s === "done") return "Completed";
  if (s === "cancelled") return "Cancelled";
  return raw;
}

const EMPTY_PRESIDENCY_BUNDLE: PresidencyDataBundle = {
  schemasByTitle: {},
  rowsByDbTitle: {},
  priorityNotes: [],
  relationNamesByKey: {},
  financeSummary: [],
  pledgesSummary: { count: 0, totalEgp: 0, pendingCount: 0 },
  debtSummary: { count: 0, totalEgp: 0, paidEgp: 0, remainingEgp: 0 },
  intakeSummary: { openCount: 0, urgentArrestCount: 0 },
};

export function PresidencyWorkspace({
  workspaceId,
  pageTitle,
  officePageId,
  executiveName,
  initialTab = "approvals",
}: {
  workspaceId: string;
  pageTitle: string;
  officePageId: string;
  executiveName: string;
  initialTab?: PresidencyTab;
}) {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const userId = useAuthenticatedUserId();
  const [tab, setTab] = useState<PresidencyTab>(initialTab);

  const presidencyQueryKey = useMemo(
    () => nsueQueryKeys.presidencyData(workspaceId, officePageId),
    [workspaceId, officePageId]
  );
  const presidencyPersistKey = `presidency-data:${workspaceId}:${officePageId}`;

  const presidencyQuery = usePersistedQuery<PresidencyDataBundle>({
    queryKey: presidencyQueryKey,
    queryFn: () => loadPresidencyData(workspaceId, officePageId),
    userId,
    persistKey: presidencyPersistKey,
    staleTime: CACHE_TIMES.DASHBOARD_STALE_MS,
    enabled: Boolean(workspaceId),
  });

  const bundle = presidencyQuery.data ?? EMPTY_PRESIDENCY_BUNDLE;
  const loading = presidencyQuery.isLoading && !presidencyQuery.data;

  const setBundle = useCallback(
    (updater: (prev: PresidencyDataBundle) => PresidencyDataBundle) => {
      queryClient.setQueryData<PresidencyDataBundle>(presidencyQueryKey, (old) => {
        const next = updater(old ?? EMPTY_PRESIDENCY_BUNDLE);
        if (userId) {
          void writePersistedEntry(
            userId,
            presidencyPersistKey,
            next,
            CACHE_TIMES.IDB_MAX_AGE_MS
          );
        }
        return next;
      });
    },
    [queryClient, presidencyQueryKey, presidencyPersistKey, userId]
  );

  // Modals & Filters
  const [assignTaskOpen, setAssignTaskOpen] = useState(false);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [newDecisionOpen, setNewDecisionOpen] = useState(false);
  const [newMeetingOpen, setNewMeetingOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<{
    kind: string;
    row: DatabaseRowRecord;
    dbTitle: string;
  } | null>(null);
  const [taskOfficeFilter, setTaskOfficeFilter] = useState("ALL");
  const [taskCommitteeFilter, setTaskCommitteeFilter] = useState("ALL");
  const [taskSearch, setTaskSearch] = useState("");
  const [decisionSearch, setDecisionSearch] = useState("");
  const [newPriorityText, setNewPriorityText] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  // New Decision form
  const [decTitle, setDecTitle] = useState("");
  const [decBody, setDecBody] = useState("Presidential Directive");
  const [decDate, setDecDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [decDesc, setDecDesc] = useState("");

  // New Meeting form
  const [mtgTitle, setMtgTitle] = useState("");
  const [mtgType, setMtgType] = useState("Executive Council Meeting");
  const [mtgDate, setMtgDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [mtgLocation, setMtgLocation] = useState("");
  const [mtgAgenda, setMtgAgenda] = useState("");

  const refresh = useCallback(async () => {
    try {
      await presidencyQuery.refetch();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not load presidency data"
      );
    }
  }, [presidencyQuery, showToast]);

  const getRelName = useCallback(
    (rowId: string, propName: string): string => {
      const names = bundle.relationNamesByKey[`${rowId}:${propName}`];
      return names && names.length > 0 ? names.join(", ") : "";
    },
    [bundle.relationNamesByKey]
  );

  const decisions = useMemo(
    () => bundle.rowsByDbTitle["Decisions and Resolutions Register"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const tasks = useMemo(
    () => bundle.rowsByDbTitle["Executive Task Register"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const reports = useMemo(
    () => bundle.rowsByDbTitle["Executive Activity Reports"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const media = useMemo(
    () =>
      bundle.rowsByDbTitle["Media, Announcements and Communications"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const meetings = useMemo(
    () => bundle.rowsByDbTitle["Meetings and Minutes"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const studentCases = useMemo(
    () => bundle.rowsByDbTitle["Student Enquiries and Support Cases"] ?? [],
    [bundle.rowsByDbTitle]
  );

  const openStudentCases = useMemo(
    () =>
      studentCases.filter((c) => {
        const s = readPropText(c, "Status").toLowerCase();
        return s !== "resolved" && s !== "closed";
      }),
    [studentCases]
  );

  // Unified Approvals Queue
  const approvalQueue = useMemo(() => {
    const items: Array<{
      id: string;
      kind: "Decision" | "Task" | "Announcement" | "Activity Report";
      dbTitle: string;
      title: string;
      subtitle: string;
      owner: string;
      status: string;
      row: DatabaseRowRecord;
    }> = [];

    for (const r of decisions) {
      const st = readPropText(r, "Approval Status");
      if (st === "Awaiting Approval" || st === "Proposal / Draft") {
        items.push({
          id: r.id,
          kind: "Decision",
          dbTitle: "Decisions and Resolutions Register",
          title: readPropText(r, "Decision Title") || "Untitled Decision",
          subtitle:
            readPropText(r, "Decision-Making Body") || "Resolution",
          owner: getRelName(r.id, "Proposed By"),
          status: st,
          row: r,
        });
      }
    }
    for (const r of tasks) {
      const st = readPropText(r, "Approval Status");
      if (st === "Awaiting Approval") {
        items.push({
          id: r.id,
          kind: "Task",
          dbTitle: "Executive Task Register",
          title: readPropText(r, "Task Title") || "Untitled Task",
          subtitle:
            readPropText(r, "Department / Office") || "Executive Task",
          owner: getRelName(r.id, "Responsible Executive"),
          status: st,
          row: r,
        });
      }
    }
    for (const r of media) {
      const st = readPropText(r, "Approval Status");
      if (st === "Awaiting Approval") {
        items.push({
          id: r.id,
          kind: "Announcement",
          dbTitle: "Media, Announcements and Communications",
          title: readPropText(r, "Content Title") || "Untitled Post",
          subtitle: readPropText(r, "Content Category") || "PRO Media",
          owner: getRelName(r.id, "Responsible Executive"),
          status: st,
          row: r,
        });
      }
    }
    for (const r of reports) {
      const st = readPropText(r, "Review Status");
      if (st === "Pending Review") {
        items.push({
          id: r.id,
          kind: "Activity Report",
          dbTitle: "Executive Activity Reports",
          title: readPropText(r, "Report Title") || "Untitled Report",
          subtitle: readPropText(r, "Office") || "Office Report",
          owner: getRelName(r.id, "Executive"),
          status: st,
          row: r,
        });
      }
    }
    return items;
  }, [decisions, tasks, media, reports, getRelName]);

  const activeTasksCount = useMemo(
    () => tasks.filter(isOpenTaskRow).length,
    [tasks]
  );

  const pendingReportsCount = useMemo(
    () => reports.filter(isPendingReportRow).length,
    [reports]
  );

  const pendingDecisionsCount = useMemo(
    () => decisions.filter(isPendingDecisionRow).length,
    [decisions]
  );

  const pendingMediaCount = useMemo(
    () => media.filter(isMediaAwaitingApprovalRow).length,
    [media]
  );

  const pendingMeetingsAndPrioritiesCount = useMemo(
    () =>
      meetings.filter(isUpcomingMeetingRow).length +
      bundle.priorityNotes.filter(
        (b) => b.type === "to_do" && !b.content.checked
      ).length,
    [meetings, bundle.priorityNotes]
  );

  const taskOffices = useMemo(() => {
    const set = new Set<string>();
    for (const t of tasks) {
      const o = readPropText(t, "Department / Office");
      if (o) set.add(o);
    }
    return Array.from(set).sort();
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return tasks.filter((t) => {
      if (
        taskOfficeFilter !== "ALL" &&
        readPropText(t, "Department / Office") !== taskOfficeFilter
      ) {
        return false;
      }
      if (
        taskCommitteeFilter !== "ALL" &&
        !readPropText(t, "Committees")
          .toLowerCase()
          .includes(taskCommitteeFilter.toLowerCase())
      ) {
        return false;
      }
      if (!q) return true;
      const title = readPropText(t, "Task Title").toLowerCase();
      const owner = getRelName(t.id, "Responsible Executive").toLowerCase();
      return title.includes(q) || owner.includes(q);
    });
  }, [tasks, taskOfficeFilter, taskCommitteeFilter, taskSearch, getRelName]);

  const officeScorecard = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    return NSUE_OFFICES.map((office) => {
      const short = office.officeName
        .replace("Office of the ", "")
        .replace(" Secretary", "")
        .replace(" (PRO)", "")
        .toLowerCase();
      const matchingTasks = tasks.filter((t) => {
        const dept = readPropText(t, "Department / Office").toLowerCase();
        return (
          dept.includes(short) ||
          (short.includes("pro") && dept.includes("public")) ||
          (short.includes("financial") && dept.includes("finance"))
        );
      });
      const openCount = matchingTasks.filter((t) => isOpenTaskRow(t)).length;
      const overdueCount = matchingTasks.filter((t) => {
        if (!isOpenTaskRow(t)) return false;
        const due = readPropText(t, "Due Date").slice(0, 10);
        return Boolean(due && due < todayIso);
      }).length;
      const reportsCount = reports.filter((r) => {
        const ro = readPropText(r, "Office").toLowerCase();
        return (
          ro.includes(short) ||
          (short.includes("pro") && ro.includes("public")) ||
          (short.includes("financial") && ro.includes("finance"))
        );
      }).length;
      return {
        officeName: office.officeName,
        positionsCount: office.positions.length,
        openCount,
        overdueCount,
        reportsCount,
      };
    });
  }, [tasks, reports]);

  const filteredDecisions = useMemo(() => {
    const q = decisionSearch.trim().toLowerCase();
    if (!q) return decisions;
    return decisions.filter(
      (d) =>
        readPropText(d, "Decision Title").toLowerCase().includes(q) ||
        readPropText(d, "Description").toLowerCase().includes(q)
    );
  }, [decisions, decisionSearch]);

  const financeTotals = useMemo(() => {
    return bundle.financeSummary.reduce(
      (acc, r) => ({
        income: acc.income + r.totalIncome,
        spent: acc.spent + r.totalSpent,
        entries: acc.entries + r.transactionCount,
      }),
      { income: 0, spent: 0, entries: 0 }
    );
  }, [bundle.financeSummary]);

  const handleFieldUpdate = async (
    dbTitle: string,
    row: DatabaseRowRecord,
    updates: Record<string, string>,
    successMsg: string
  ) => {
    const schema = bundle.schemasByTitle[dbTitle];
    if (!schema) return;
    setBusyId(row.id);
    try {
      await Promise.all(
        Object.entries(updates).map(([k, v]) =>
          updatePresidencyRecordField(workspaceId, schema, row, k, v)
        )
      );
      showToast(successMsg);
      const officeTarget = readPropText(row, "Department / Office") || readPropText(row, "Office") || "";
      const itemTitle =
        readPropText(row, "Task Title") ||
        readPropText(row, "Decision Title") ||
        readPropText(row, "Content Title") ||
        dbTitle;
      void fetch("/api/notifications/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          title: successMsg,
          message: `${itemTitle} — updated by ${executiveName}.`,
          officeName: officeTarget || "All",
          url: "/workspace",
        }),
      }).catch(() => {});
      await refresh();
      setDetailItem(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update item");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteRecord = async (row: DatabaseRowRecord) => {
    setBusyId(row.id);
    try {
      await deletePresidencyRecord(row.id, row.pageId);
      showToast("Item removed");
      setDetailItem(null);
      await refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not delete item");
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    const schema = bundle.schemasByTitle["Decisions and Resolutions Register"];
    if (!schema || !decTitle.trim()) return;
    setBusyId("new-dec");
    try {
      await createPresidencyDecision({
        workspaceId,
        schema,
        title: decTitle,
        description: decDesc,
        body: decBody,
        date: decDate,
      });
      setDecTitle("");
      setDecDesc("");
      setNewDecisionOpen(false);
      showToast("Decision saved");
      await refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not create decision"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    const schema = bundle.schemasByTitle["Meetings and Minutes"];
    if (!schema || !mtgTitle.trim()) return;
    setBusyId("new-mtg");
    try {
      await createPresidencyMeeting({
        workspaceId,
        schema,
        title: mtgTitle,
        meetingType: mtgType,
        date: mtgDate,
        location: mtgLocation,
        agenda: mtgAgenda,
      });
      setMtgTitle("");
      setMtgLocation("");
      setMtgAgenda("");
      setNewMeetingOpen(false);
      showToast("Meeting scheduled");
      await refresh();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not schedule meeting"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleAddPriority = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPriorityText.trim()) return;
    try {
      const saved = await savePriorityTodo(
        workspaceId,
        officePageId,
        newPriorityText.trim()
      );
      setBundle((prev) => ({
        ...prev,
        priorityNotes: [...prev.priorityNotes, saved],
      }));
      setNewPriorityText("");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not add priority");
    }
  };

  const handleTogglePriority = async (
    blk: PresidencyDataBundle["priorityNotes"][number]
  ) => {
    try {
      const saved = await savePriorityTodo(
        workspaceId,
        officePageId,
        "",
        blk
      );
      setBundle((prev) => ({
        ...prev,
        priorityNotes: prev.priorityNotes.map((n) =>
          n.id === saved.id ? saved : n
        ),
      }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update item");
    }
  };

  const handleDeletePriority = async (id: string) => {
    try {
      await deleteBlockFromSupabase(id);
      setBundle((prev) => ({
        ...prev,
        priorityNotes: prev.priorityNotes.filter((n) => n.id !== id),
      }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not remove item");
    }
  };

  const priorityTodos = bundle.priorityNotes.filter((b) => b.type === "to_do");
  const isOfficeView = pageTitle === "Office of the Presidency";

  return (
    <div
      data-design-system="notion-neue"
      data-ws-root
      className="ws-shell min-h-screen flex flex-col bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)] selection:bg-[#d0f4d8] selection:text-[#006837]"
      style={{ fontFamily: "var(--ds-font-body)" }}
    >
      {/* Clean App Header */}
      <header className="ws-sticky-header ws-header-safe sticky top-0 z-30 h-[64px] w-full bg-[var(--ds-bg-canvas)] border-b border-[var(--ds-border-hairline)]">
        <div className="mx-auto max-w-[1252px] h-full px-4 sm:px-6 xl:px-8 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 h-[36px] px-2.5 sm:px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] hover:bg-[var(--ds-bg-secondary)] text-[13px] font-medium text-[var(--ds-text-primary)] no-underline shrink-0 transition-colors"
            >
              <ArrowLeft size={15} />
              <span className="hidden sm:inline">Workspace</span>
            </Link>
            <span
              className="text-[15px] sm:text-[18px] font-medium tracking-[-0.015em] text-[var(--ds-text-primary)] truncate"
              style={{ fontFamily: "var(--ds-font-display)" }}
            >
              {pageTitle}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:inline-flex">
              <PwaPushBanner workspaceId={workspaceId} />
            </div>
            <button
              type="button"
              onClick={() => setNewDecisionOpen(true)}
              className={getButtonClasses({
                variant: "secondary",
                size: "md",
                className: "hidden sm:inline-flex",
              })}
              style={{ borderRadius: "var(--ds-btn-radius)" }}
            >
              <Gavel size={15} />
              <span>New decision</span>
            </button>

            {/* Forms buttons temporarily restricted to the PRO Office dashboard only.
                Uncomment below to re-enable on the Presidency dashboard:
            <MyFormsNavLink />
            <CreateFormButton variant="subtle" />
            */}

            <Link
              href="/workspace/letters"
              className={getButtonClasses({
                variant: "secondary",
                size: "md",
                className: "hidden sm:inline-flex",
              })}
              style={{ borderRadius: "var(--ds-btn-radius)" }}
            >
              <FileText size={15} />
              <span>Official Letters</span>
            </Link>

            <button
              type="button"
              onClick={() => setAssignTaskOpen(true)}
              className={getButtonClasses({
                variant: "primary",
                size: "md",
                className: "px-3 sm:px-4 whitespace-nowrap",
              })}
              style={{ borderRadius: "var(--ds-btn-radius)" }}
            >
              <Plus size={16} />
              <span className="sm:hidden">Assign</span>
              <span className="hidden sm:inline">Assign task</span>
            </button>
          </div>
        </div>
      </header>

      <main className="ws-main-safe flex-1 w-full">
        <div className="ws-main-container mx-auto max-w-[1252px] px-4 sm:px-6 xl:px-8 pt-8 pb-20 space-y-8">
          {/* Welcome Header */}
          <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <h1
                className="m-0 text-[26px] sm:text-[38px] font-medium leading-[1.14] tracking-[-0.025em]"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                {isOfficeView
                  ? "Office of the Presidency"
                  : "Union Oversight & Approvals"}
              </h1>
              <p className="m-0 text-[14px] sm:text-[15px] text-[var(--ds-text-muted)]">
                {isOfficeView
                  ? "Coordinate council meetings, weekly priorities, and Presidential directives with the Vice President."
                  : "Approve union decisions, check executive tasks, review office updates, and track union finances."}
              </p>
              {/* Mobile quick actions bar */}
              <div className="flex flex-wrap items-center gap-2 pt-2 sm:hidden">
                <PwaPushBanner workspaceId={workspaceId} />
                <button
                  type="button"
                  onClick={() => setNewDecisionOpen(true)}
                  className={getButtonClasses({
                    variant: "secondary",
                    size: "sm",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Gavel size={14} />
                  <span>New decision</span>
                </button>
                <Link
                  href="/workspace/letters"
                  className={getButtonClasses({
                    variant: "secondary",
                    size: "sm",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <FileText size={14} />
                  <span>Official Letters</span>
                </Link>
              </div>
            </div>
          </section>

          {/* 4-Card Bento Summary Strip */}
          <section className="ws-kpi-grid grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              {
                id: "approvals" as const,
                label: "Needs Approval",
                count: approvalQueue.length,
                badgeCount: approvalQueue.length,
                hint: "Decisions, tasks & posts",
              },
              {
                id: "reports" as const,
                label: "Pending Reports",
                count: pendingReportsCount,
                badgeCount: pendingReportsCount,
                hint: "From union offices",
              },
              {
                id: "tasks" as const,
                label: "Active Union Tasks",
                count: activeTasksCount,
                badgeCount: activeTasksCount,
                hint: "Currently open",
              },
              {
                id: "finance" as const,
                label: "Union Balance (EGP)",
                count: (
                  financeTotals.income - financeTotals.spent
                ).toLocaleString(),
                badgeCount: bundle.pledgesSummary.pendingCount,
                hint: `${bundle.pledgesSummary.count} pledge${bundle.pledgesSummary.count === 1 ? "" : "s"} recorded`,
              },
            ].map((card) => {
              const active = tab === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setTab(card.id)}
                  className={`relative p-4 sm:p-5 rounded-[16px] border text-left cursor-pointer transition-colors ${
                    active
                      ? "bg-[var(--ds-bg-secondary)] border-[#008751]/40"
                      : "bg-[var(--ds-bg-surface)] border-[var(--ds-border-hairline)] hover:bg-[var(--ds-bg-secondary)]/50"
                  }`}
                >
                  <NotificationBadge count={loading ? 0 : card.badgeCount} />
                  <div className="text-[13px] font-medium text-[var(--ds-text-muted)]">
                    {card.label}
                  </div>
                  <div
                    className="mt-2 text-[26px] sm:text-[32px] font-medium leading-none tabular-nums text-[var(--ds-text-primary)]"
                    style={{ fontFamily: "var(--ds-font-display)" }}
                  >
                    {loading ? "—" : card.count}
                  </div>
                  <div className="mt-1.5 text-[12px] text-[var(--ds-text-active)]">
                    {card.hint}
                  </div>
                </button>
              );
            })}
          </section>

          {/* Open Student Support Cases / Urgent Arrests Banner */}
          {!loading && (openStudentCases.length > 0 || bundle.intakeSummary.openCount > 0) ? (
            <div
              className={`p-4 rounded-[14px] border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                bundle.intakeSummary.urgentArrestCount > 0
                  ? "border-[#d92d20]/40 bg-[#fef3f2]"
                  : "border-[#a16c00]/25 bg-[#ffe4af]/35"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {bundle.intakeSummary.urgentArrestCount > 0 ? (
                  <ShieldAlert size={18} className="text-[#b01601] shrink-0 mt-0.5" />
                ) : (
                  <LifeBuoy size={18} className="text-[#a16c00] shrink-0 mt-0.5" />
                )}
                <div className="text-[13px]">
                  <strong className="font-medium text-[var(--ds-text-primary)]">
                    {bundle.intakeSummary.urgentArrestCount > 0
                      ? `${bundle.intakeSummary.urgentArrestCount} urgent police arrest / Embassy escalation(s)`
                      : `${openStudentCases.length + bundle.intakeSummary.openCount} open student support case(s)`}
                  </strong>{" "}
                  <span className="text-[var(--ds-text-muted)]">
                    awaiting review in Student Escalations &amp; Support.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTab("escalations")}
                className={getButtonClasses({
                  variant: "outline",
                  size: "sm",
                })}
                style={{ borderRadius: "var(--ds-btn-radius)" }}
              >
                Open Escalations
              </button>
            </div>
          ) : null}

          {/* Section Navigation Pills */}
          <nav
            aria-label="Presidency sections"
            className="ws-tabs-strip pt-2 flex flex-wrap items-center gap-x-3 gap-y-2.5 border-b border-[var(--ds-border-hairline)] pb-4"
          >
            {(
              [
                {
                  id: "approvals",
                  label: "Approvals",
                  badge: approvalQueue.length,
                },
                {
                  id: "decisions",
                  label: "Decisions",
                  badge: pendingDecisionsCount,
                },
                {
                  id: "tasks",
                  label: "Union Tasks",
                  badge: activeTasksCount,
                },
                {
                  id: "escalations",
                  label: "Escalations",
                  badge: openStudentCases.length + bundle.intakeSummary.openCount,
                },
                {
                  id: "portals",
                  label: "ID Cards & Rentals",
                  badge: 0,
                },
                {
                  id: "accountability",
                  label: "Office Scorecard",
                  badge: 0,
                },
                {
                  id: "reports",
                  label: "Office Reports",
                  badge: pendingReportsCount,
                },
                {
                  id: "meetings",
                  label: "Meetings & Priorities",
                  badge: pendingMeetingsAndPrioritiesCount,
                },
                {
                  id: "finance",
                  label: "Finance",
                  badge: bundle.pledgesSummary.pendingCount,
                },
                {
                  id: "media",
                  label: "Media Queue",
                  badge: pendingMediaCount,
                },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative h-[36px] px-4 rounded-full text-[13px] font-medium cursor-pointer border transition-colors ${
                  tab === t.id
                    ? "bg-[var(--ds-btn-primary-bg)] text-[var(--ds-btn-primary-fg)] border-transparent"
                    : "bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)] border-[var(--ds-border-hairline)] hover:bg-[var(--ds-bg-secondary)]"
                }`}
              >
                {t.label}
                <NotificationBadge count={loading ? 0 : t.badge} />
              </button>
            ))}
          </nav>

          {/* Main Tab Content */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-36 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/50 animate-pulse"
                />
              ))}
            </div>
          ) : tab === "approvals" ? (
            <section className="space-y-4">
              <h2
                className="m-0 text-[22px] font-medium"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                Items waiting for your sign-off
              </h2>

              {approvalQueue.length === 0 ? (
                <div className="p-10 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/40 text-center space-y-2">
                  <CheckCircle2
                    size={28}
                    className="mx-auto text-[var(--ds-text-active)]"
                  />
                  <div className="text-[16px] font-medium">All caught up</div>
                  <p className="m-0 text-[14px] text-[var(--ds-text-muted)]">
                    No decisions, tasks, reports, or announcements are waiting
                    for Presidential approval right now.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {approvalQueue.map((item) => {
                    const isBusy = busyId === item.id;
                    const isReport = item.kind === "Activity Report";
                    return (
                      <div
                        key={item.id}
                        className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12px] font-medium text-[var(--ds-text-active)]">
                              {item.kind} · {item.subtitle}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getPillColor(
                                item.status
                              )}`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDetailItem({
                                kind: item.kind,
                                row: item.row,
                                dbTitle: item.dbTitle,
                              })
                            }
                            className="text-left bg-transparent border-0 p-0 cursor-pointer text-[16px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                          >
                            {item.title}
                          </button>
                          {item.owner ? (
                            <div className="flex items-center gap-1.5 text-[12px] text-[var(--ds-text-muted)]">
                              <User size={12} />
                              <span>{item.owner}</span>
                            </div>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--ds-border-hairline)]">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleFieldUpdate(
                                item.dbTitle,
                                item.row,
                                isReport
                                  ? {
                                      "Review Status": "Reviewed",
                                      "Reviewed By": "President",
                                    }
                                  : item.kind === "Decision"
                                    ? {
                                        "Approval Status": "Approved",
                                        "Approved By": "President",
                                      }
                                    : { "Approval Status": "Approved" },
                                `${item.kind} approved`
                              )
                            }
                            className={getButtonClasses({
                              variant: "primary",
                              size: "sm",
                              className: "h-[34px] px-3.5",
                            })}
                            style={{ borderRadius: "var(--ds-btn-radius)" }}
                          >
                            <Check size={14} />
                            <span>
                              {isReport ? "Mark reviewed" : "Approve"}
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleFieldUpdate(
                                item.dbTitle,
                                item.row,
                                isReport
                                  ? {
                                      "Review Status": "Revision Required",
                                      "Reviewed By": "President",
                                    }
                                  : item.kind === "Announcement"
                                    ? {
                                        "Approval Status": "Revision Requested",
                                      }
                                    : { "Approval Status": "Rejected" },
                                "Sent back for revision"
                              )
                            }
                            className={getButtonClasses({
                              variant: "outline",
                              size: "sm",
                              className: "h-[34px] px-3.5",
                            })}
                            style={{ borderRadius: "var(--ds-btn-radius)" }}
                          >
                            <XCircle size={14} />
                            <span>
                              {isReport || item.kind === "Announcement"
                                ? "Request revision"
                                : "Reject"}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ) : tab === "decisions" ? (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Decisions &amp; Presidential Directives
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)] pointer-events-none"
                    />
                    <input
                      type="search"
                      value={decisionSearch}
                      onChange={(e) => setDecisionSearch(e.target.value)}
                      placeholder="Find a decision..."
                      className="h-[36px] w-full sm:w-[190px] pl-8 pr-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setNewDecisionOpen(true)}
                    className={getButtonClasses({
                      variant: "primary",
                      size: "md",
                    })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    <Plus size={15} />
                    <span>New decision</span>
                  </button>
                </div>
              </div>

              {filteredDecisions.length === 0 ? (
                <div className="p-10 rounded-[16px] border border-dashed border-[var(--ds-border-hairline)] text-center space-y-2">
                  <div className="text-[15px] font-medium">
                    No decisions found
                  </div>
                  <p className="m-0 text-[13px] text-[var(--ds-text-muted)]">
                    Record union resolutions or Presidential directives so every
                    office can follow them.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredDecisions.map((d) => {
                    const approval =
                      readPropText(d, "Approval Status") || "Proposal / Draft";
                    const impl =
                      readPropText(d, "Implementation Status") || "Not Started";
                    const body = readPropText(d, "Decision-Making Body");
                    const date = readPropText(d, "Date");
                    const exec = getRelName(d.id, "Responsible Executive");
                    return (
                      <div
                        key={d.id}
                        className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[12px] text-[var(--ds-text-muted)]">
                              {body || "Resolution"} {date ? `· ${date}` : ""}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setDetailItem({
                                  kind: "Decision",
                                  row: d,
                                  dbTitle:
                                    "Decisions and Resolutions Register",
                                })
                              }
                              className="mt-1 text-left bg-transparent border-0 p-0 cursor-pointer text-[16px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                            >
                              {readPropText(d, "Decision Title") ||
                                "Untitled Decision"}
                            </button>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${getPillColor(
                              approval
                            )}`}
                          >
                            {approval}
                          </span>
                        </div>

                        {readPropText(d, "Description") ? (
                          <p className="m-0 text-[13px] leading-[20px] text-[var(--ds-text-muted)] line-clamp-2">
                            {readPropText(d, "Description")}
                          </p>
                        ) : null}

                        {exec ? (
                          <div className="flex items-center gap-1.5 text-[12px] text-[var(--ds-text-muted)]">
                            <User size={12} />
                            <span>Lead: {exec}</span>
                          </div>
                        ) : null}

                        <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getPillColor(
                              impl
                            )}`}
                          >
                            {impl}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {approval !== "Approved" ? (
                              <button
                                type="button"
                                disabled={busyId === d.id}
                                onClick={() =>
                                  void handleFieldUpdate(
                                    "Decisions and Resolutions Register",
                                    d,
                                    {
                                      "Approval Status": "Approved",
                                      "Approved By": "President",
                                    },
                                    "Decision approved"
                                  )
                                }
                                className={getButtonClasses({
                                  variant: "secondary",
                                  size: "sm",
                                })}
                                style={{ borderRadius: "var(--ds-btn-radius)" }}
                              >
                                Approve
                              </button>
                            ) : impl !== "Completed" ? (
                              <button
                                type="button"
                                disabled={busyId === d.id}
                                onClick={() =>
                                  void handleFieldUpdate(
                                    "Decisions and Resolutions Register",
                                    d,
                                    { "Implementation Status": "Completed" },
                                    "Marked as completed"
                                  )
                                }
                                className={getButtonClasses({
                                  variant: "secondary",
                                  size: "sm",
                                })}
                                style={{ borderRadius: "var(--ds-btn-radius)" }}
                              >
                                Mark completed
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ) : tab === "tasks" ? (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Union Tasks Across Offices
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)] pointer-events-none"
                    />
                    <input
                      type="search"
                      value={taskSearch}
                      onChange={(e) => setTaskSearch(e.target.value)}
                      placeholder="Find task or executive..."
                      className="h-[36px] w-full sm:w-[190px] pl-8 pr-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                    />
                  </div>
                  <select
                    aria-label="Filter tasks by office"
                    value={taskOfficeFilter}
                    onChange={(e) => setTaskOfficeFilter(e.target.value)}
                    className="h-[36px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                  >
                    <option value="ALL">All offices</option>
                    {taskOffices.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter tasks by committee"
                    value={taskCommitteeFilter}
                    onChange={(e) => setTaskCommitteeFilter(e.target.value)}
                    className="h-[36px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                  >
                    <option value="ALL">All committees</option>
                    {NSUE_COMMITTEES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setBulkImportOpen(true)}
                    className={getButtonClasses({
                      variant: "secondary",
                      size: "md",
                    })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    <Upload size={15} />
                    <span>Bulk import</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssignTaskOpen(true)}
                    className={getButtonClasses({
                      variant: "primary",
                      size: "md",
                    })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    <ClipboardCheck size={15} />
                    <span>Assign task</span>
                  </button>
                </div>
              </div>

              {filteredTasks.length === 0 ? (
                <div className="p-10 rounded-[16px] border border-dashed border-[var(--ds-border-hairline)] text-center space-y-2">
                  <div className="text-[15px] font-medium">No tasks found</div>
                  <p className="m-0 text-[13px] text-[var(--ds-text-muted)]">
                    Use Assign task to delegate work to any union executive.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredTasks.map((t) => {
                    const status = normalizeTaskStatus(
                      readPropText(t, "Status")
                    );
                    const priority = readPropText(t, "Priority") || "Medium";
                    const office =
                      readPropText(t, "Department / Office") || "General";
                    const owner = getRelName(t.id, "Responsible Executive");
                    const due = readPropText(t, "Due Date");
                    return (
                      <div
                        key={t.id}
                        className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12px] text-[var(--ds-text-muted)] truncate">
                              {office}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${getPillColor(
                                priority
                              )}`}
                            >
                              {priority}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDetailItem({
                                kind: "Task",
                                row: t,
                                dbTitle: "Executive Task Register",
                              })
                            }
                            className="text-left bg-transparent border-0 p-0 cursor-pointer text-[15px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                          >
                            {readPropText(t, "Task Title") || "Untitled Task"}
                          </button>
                          {owner ? (
                            <div className="flex items-center gap-1.5 text-[12px] text-[var(--ds-text-muted)]">
                              <User size={12} />
                              <span>{owner}</span>
                            </div>
                          ) : null}
                        </div>

                        <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex items-center justify-between gap-2">
                          <select
                            aria-label="Update task status"
                            value={status}
                            disabled={busyId === t.id}
                            onChange={(e) =>
                              void handleFieldUpdate(
                                "Executive Task Register",
                                t,
                                { Status: e.target.value },
                                "Task status updated"
                              )
                            }
                            className={`h-[28px] px-2.5 rounded-full text-[11px] font-medium border-0 cursor-pointer ${getPillColor(
                              status
                            )}`}
                          >
                            <option value="Not Started">Not Started</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Waiting">Waiting</option>
                            <option value="Blocked">Blocked</option>
                            <option value="Deferred">Deferred</option>
                            <option value="Completed">Completed</option>
                          </select>
                          <span className="text-[12px] text-[var(--ds-text-muted)] tabular-nums">
                            {due || "No due date"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ) : tab === "escalations" ? (
            <section className="space-y-5">
              <div className="space-y-1">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Student Escalations &amp; Embassy Liaison Queue
                </h2>
                <p className="m-0 text-[13px] text-[var(--ds-text-muted)]">
                  Live student intake from /contact and active welfare or arrest cases.
                </p>
              </div>
              <SupportIntakeQueuePanel workspaceId={workspaceId} />
            </section>
          ) : tab === "portals" ? (
            <section className="space-y-8">
              <div className="space-y-4">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Student ID Card Applications &amp; InstaPay Verification
                </h2>
                <IdCardManagementPanel workspaceId={workspaceId} />
              </div>
              <div className="space-y-4">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Secretariat Rentals &amp; Monthly State-Union Quotas
                </h2>
                <SecretariatRentalsPanel workspaceId={workspaceId} />
              </div>
              <div className="space-y-4">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Business Directory &amp; Freelancing Hub Approvals
                </h2>
                <DirectoryAndFreelancePanel workspaceId={workspaceId} />
              </div>
            </section>
          ) : tab === "accountability" ? (
            <section className="space-y-4">
              <div className="space-y-1">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  9-Office Accountability Scorecard
                </h2>
                <p className="m-0 text-[13px] text-[var(--ds-text-muted)]">
                  Open tasks, overdue items, and submitted reports across all 9 union offices.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {officeScorecard.map((sc) => (
                  <div
                    key={sc.officeName}
                    className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-2"
                  >
                    <div className="text-[14px] font-semibold text-[var(--ds-text-primary)]">
                      {sc.officeName}
                    </div>
                    <div className="text-[12px] text-[var(--ds-text-muted)]">
                      {sc.positionsCount} executive seat{sc.positionsCount === 1 ? "" : "s"}
                    </div>
                    <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex items-center justify-between text-[12px] tabular-nums">
                      <span>Open: <strong>{sc.openCount}</strong></span>
                      <span className={sc.overdueCount > 0 ? "text-[#b01601] font-semibold" : ""}>
                        Overdue: {sc.overdueCount}
                      </span>
                      <span>Reports: <strong>{sc.reportsCount}</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : tab === "reports" ? (
            <section className="space-y-4">
              <h2
                className="m-0 text-[22px] font-medium"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                Executive Activity Reports
              </h2>
              {reports.length === 0 ? (
                <div className="p-10 rounded-[16px] border border-dashed border-[var(--ds-border-hairline)] text-center space-y-2">
                  <FileText
                    size={26}
                    className="mx-auto text-[var(--ds-text-muted)]"
                  />
                  <div className="text-[15px] font-medium">
                    No activity reports submitted yet
                  </div>
                  <p className="m-0 text-[13px] text-[var(--ds-text-muted)]">
                    Weekly and monthly updates submitted by union offices will
                    appear here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {reports.map((r) => {
                    const review =
                      readPropText(r, "Review Status") || "Pending Review";
                    const office = readPropText(r, "Office") || "Office";
                    const period = readPropText(r, "Reporting Period");
                    const date = readPropText(r, "Submission Date");
                    const author = getRelName(r.id, "Executive");
                    return (
                      <div
                        key={r.id}
                        className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[12px] text-[var(--ds-text-active)] font-medium">
                              {office} {period ? `· ${period}` : ""}{" "}
                              {date ? `· ${date}` : ""}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setDetailItem({
                                  kind: "Activity Report",
                                  row: r,
                                  dbTitle: "Executive Activity Reports",
                                })
                              }
                              className="mt-1 text-left bg-transparent border-0 p-0 cursor-pointer text-[16px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                            >
                              {readPropText(r, "Report Title") ||
                                "Untitled Report"}
                            </button>
                            {author ? (
                              <div className="mt-1 flex items-center gap-1.5 text-[12px] text-[var(--ds-text-muted)]">
                                <User size={12} />
                                <span>{author}</span>
                              </div>
                            ) : null}
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${getPillColor(
                              review
                            )}`}
                          >
                            {review}
                          </span>
                        </div>

                        {readPropText(r, "Achievements") ? (
                          <p className="m-0 text-[13px] text-[var(--ds-text-muted)] line-clamp-2">
                            {readPropText(r, "Achievements")}
                          </p>
                        ) : null}

                        {review !== "Reviewed" ? (
                          <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() =>
                                void handleFieldUpdate(
                                  "Executive Activity Reports",
                                  r,
                                  {
                                    "Review Status": "Reviewed",
                                    "Reviewed By": "President",
                                  },
                                  "Report marked as reviewed"
                                )
                              }
                              className={getButtonClasses({
                                variant: "primary",
                                size: "sm",
                              })}
                              style={{ borderRadius: "var(--ds-btn-radius)" }}
                            >
                              Mark reviewed
                            </button>
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() =>
                                void handleFieldUpdate(
                                  "Executive Activity Reports",
                                  r,
                                  {
                                    "Review Status": "Revision Required",
                                    "Reviewed By": "President",
                                  },
                                  "Revision requested"
                                )
                              }
                              className={getButtonClasses({
                                variant: "outline",
                                size: "sm",
                              })}
                              style={{ borderRadius: "var(--ds-btn-radius)" }}
                            >
                              Request revision
                            </button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ) : tab === "meetings" ? (
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Left: Meetings */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2
                    className="m-0 text-[22px] font-medium"
                    style={{ fontFamily: "var(--ds-font-display)" }}
                  >
                    Council &amp; Office Meetings
                  </h2>
                  <button
                    type="button"
                    onClick={() => setNewMeetingOpen(true)}
                    className={getButtonClasses({
                      variant: "primary",
                      size: "sm",
                      className: "h-[34px] px-3.5",
                    })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    <Plus size={14} />
                    <span>Schedule</span>
                  </button>
                </div>

                {meetings.length === 0 ? (
                  <div className="p-8 rounded-[16px] border border-dashed border-[var(--ds-border-hairline)] text-center space-y-2">
                    <Calendar
                      size={24}
                      className="mx-auto text-[var(--ds-text-muted)]"
                    />
                    <div className="text-[14px] font-medium">
                      No meetings scheduled
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {meetings.map((m) => (
                      <div
                        key={m.id}
                        className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--ds-text-active)] font-medium">
                          <span>
                            {readPropText(m, "Meeting Type") || "Meeting"}
                          </span>
                          <span className="tabular-nums text-[var(--ds-text-muted)]">
                            {readPropText(m, "Meeting Date") || "Date TBD"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDetailItem({
                              kind: "Meeting",
                              row: m,
                              dbTitle: "Meetings and Minutes",
                            })
                          }
                          className="text-left bg-transparent border-0 p-0 cursor-pointer text-[15px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                        >
                          {readPropText(m, "Meeting Title") ||
                            "Untitled Meeting"}
                        </button>
                        {readPropText(m, "Location / Meeting Link") ? (
                          <div className="text-[12px] text-[var(--ds-text-muted)]">
                            {readPropText(m, "Location / Meeting Link")}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right: Presidential Priorities Checklist */}
              <div className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/50 space-y-4">
                <div>
                  <h2
                    className="m-0 text-[20px] font-medium"
                    style={{ fontFamily: "var(--ds-font-display)" }}
                  >
                    Presidential Priorities
                  </h2>
                  <p className="m-0 mt-1 text-[13px] text-[var(--ds-text-muted)]">
                    Keep track of your top focus items for this week.
                  </p>
                </div>

                <form onSubmit={handleAddPriority} className="flex gap-2">
                  <input
                    type="text"
                    value={newPriorityText}
                    onChange={(e) => setNewPriorityText(e.target.value)}
                    placeholder="Add a priority item..."
                    className="flex-1 h-[38px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[14px]"
                  />
                  <button
                    type="submit"
                    className={getButtonClasses({
                      variant: "primary",
                      size: "md",
                    })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    Add
                  </button>
                </form>

                {priorityTodos.length === 0 ? (
                  <div className="py-4 text-[13px] text-[var(--ds-text-muted)]">
                    No priority items yet.
                  </div>
                ) : (
                  <ul className="m-0 p-0 list-none divide-y divide-[var(--ds-border-hairline)]">
                    {priorityTodos.map((item) => {
                      const label = (item.content.runs ?? [])
                        .map((r) => r.text)
                        .join("");
                      const checked = Boolean(item.content.checked);
                      return (
                        <li
                          key={item.id}
                          className="py-2.5 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => void handleTogglePriority(item)}
                            className="flex items-center gap-2.5 text-left bg-transparent border-0 p-0 cursor-pointer flex-1 min-w-0"
                          >
                            <span
                              className={`w-5 h-5 rounded-[6px] border flex items-center justify-center shrink-0 ${
                                checked
                                  ? "bg-[#008751] border-[#008751] text-white"
                                  : "bg-[var(--ds-bg-canvas)] border-[var(--ds-border-hairline)]"
                              }`}
                            >
                              {checked ? <Check size={12} /> : null}
                            </span>
                            <span
                              className={`text-[14px] ${
                                checked
                                  ? "line-through text-[var(--ds-text-muted)]"
                                  : "text-[var(--ds-text-primary)]"
                              }`}
                            >
                              {label || "Priority item"}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeletePriority(item.id)}
                            aria-label="Delete priority"
                            className="w-7 h-7 rounded-full inline-flex items-center justify-center border-0 bg-transparent text-[var(--ds-text-muted)] hover:text-[#b01601] cursor-pointer shrink-0"
                          >
                            <Trash2 size={13} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>
          ) : tab === "finance" ? (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2
                    className="m-0 text-[22px] font-medium"
                    style={{ fontFamily: "var(--ds-font-display)" }}
                  >
                    Union Budget &amp; Financial Oversight
                  </h2>
                  <p className="m-0 mt-1 text-[13px] text-[var(--ds-text-muted)]">
                    Live income, expenditure, and student support pledges.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
                  <div className="text-[13px] text-[var(--ds-text-muted)]">
                    Total Income
                  </div>
                  <div className="mt-1.5 text-[24px] font-medium text-[#0f6220] tabular-nums">
                    EGP {financeTotals.income.toLocaleString()}
                  </div>
                </div>
                <div className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
                  <div className="text-[13px] text-[var(--ds-text-muted)]">
                    Total Spent
                  </div>
                  <div className="mt-1.5 text-[24px] font-medium text-[#b01601] tabular-nums">
                    EGP {financeTotals.spent.toLocaleString()}
                  </div>
                </div>
                <div className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]">
                  <div className="text-[13px] text-[var(--ds-text-muted)]">
                    Donation Pledges
                  </div>
                  <div className="mt-1.5 text-[24px] font-medium text-[var(--ds-text-primary)] tabular-nums">
                    EGP {bundle.pledgesSummary.totalEgp.toLocaleString()}
                  </div>
                  <div className="mt-1 text-[12px] text-[var(--ds-text-active)]">
                    {bundle.pledgesSummary.count} pledge
                    {bundle.pledgesSummary.count === 1 ? "" : "s"}
                  </div>
                </div>
                <div className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
                  <div className="text-[13px] text-[var(--ds-text-muted)]">
                    Inherited Debt Remaining
                  </div>
                  <div className="mt-1.5 text-[24px] font-medium text-[#b01601] tabular-nums">
                    EGP {bundle.debtSummary.remainingEgp.toLocaleString()}
                  </div>
                  <div className="mt-1 text-[12px] text-[var(--ds-text-muted)]">
                    Paid EGP {bundle.debtSummary.paidEgp.toLocaleString()} ({bundle.debtSummary.count} item{bundle.debtSummary.count === 1 ? "" : "s"})
                  </div>
                </div>
              </div>

              {bundle.financeSummary.length === 0 ? (
                <div className="p-8 rounded-[16px] border border-dashed border-[var(--ds-border-hairline)] text-center space-y-2">
                  <Wallet
                    size={24}
                    className="mx-auto text-[var(--ds-text-muted)]"
                  />
                  <div className="text-[14px] font-medium">
                    No financial transactions recorded yet
                  </div>
                </div>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Union financial summary by category"
                  className="ws-table-region rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] overflow-hidden"
                >
                  <table className="ws-table-stacked w-full sm:table-fixed border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/50 text-[12px] text-[var(--ds-text-muted)]">
                        <th className="py-3 px-4 font-medium w-[40%]">
                          Category
                        </th>
                        <th className="py-3 px-4 font-medium text-right w-[22%]">
                          Income
                        </th>
                        <th className="py-3 px-4 font-medium text-right w-[22%]">
                          Spent
                        </th>
                        <th className="py-3 px-4 font-medium text-right w-[16%]">
                          Items
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--ds-border-hairline)] tabular-nums">
                      {bundle.financeSummary.map((row) => (
                        <tr key={row.category}>
                          <td
                            data-label="Category"
                            data-label-hidden="true"
                            className="py-3 px-4 font-medium truncate"
                          >
                            {row.category}
                          </td>
                          <td
                            data-label="Income"
                            className="py-3 px-4 text-right text-[#0f6220]"
                          >
                            {row.totalIncome.toLocaleString()}
                          </td>
                          <td
                            data-label="Spent"
                            className="py-3 px-4 text-right text-[#b01601]"
                          >
                            {row.totalSpent.toLocaleString()}
                          </td>
                          <td
                            data-label="Items"
                            className="py-3 px-4 text-right text-[var(--ds-text-muted)]"
                          >
                            {row.transactionCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : (
            <section className="space-y-4">
              <h2
                className="m-0 text-[22px] font-medium"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                Media &amp; Announcements Queue
              </h2>
              {media.length === 0 ? (
                <div className="p-10 rounded-[16px] border border-dashed border-[var(--ds-border-hairline)] text-center space-y-2">
                  <Megaphone
                    size={26}
                    className="mx-auto text-[var(--ds-text-muted)]"
                  />
                  <div className="text-[15px] font-medium">
                    No announcements in the queue
                  </div>
                  <p className="m-0 text-[13px] text-[var(--ds-text-muted)]">
                    Drafts prepared by the PRO office for Presidential review
                    will appear here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {media.map((m) => {
                    const approval =
                      readPropText(m, "Approval Status") || "Draft";
                    return (
                      <div
                        key={m.id}
                        className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[12px] text-[var(--ds-text-muted)]">
                              {readPropText(m, "Content Category") ||
                                "Announcement"}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setDetailItem({
                                  kind: "Announcement",
                                  row: m,
                                  dbTitle:
                                    "Media, Announcements and Communications",
                                })
                              }
                              className="mt-1 text-left bg-transparent border-0 p-0 cursor-pointer text-[16px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                            >
                              {readPropText(m, "Content Title") ||
                                "Untitled Announcement"}
                            </button>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${getPillColor(
                              approval
                            )}`}
                          >
                            {approval}
                          </span>
                        </div>
                        <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busyId === m.id}
                            onClick={() =>
                              void handleFieldUpdate(
                                "Media, Announcements and Communications",
                                m,
                                { "Approval Status": "Approved" },
                                "Announcement approved"
                              )
                            }
                            className={getButtonClasses({
                              variant: "primary",
                              size: "sm",
                            })}
                            style={{ borderRadius: "var(--ds-btn-radius)" }}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={busyId === m.id}
                            onClick={() =>
                              void handleFieldUpdate(
                                "Media, Announcements and Communications",
                                m,
                                { "Approval Status": "Revision Requested" },
                                "Revision requested"
                              )
                            }
                            className={getButtonClasses({
                              variant: "outline",
                              size: "sm",
                            })}
                            style={{ borderRadius: "var(--ds-btn-radius)" }}
                          >
                            Request revision
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {/* Assign Task Modal */}
      <AssignTaskModal
        open={assignTaskOpen}
        workspaceId={workspaceId}
        assignedByName={executiveName || "President"}
        onClose={() => setAssignTaskOpen(false)}
        onAssigned={() => void refresh()}
      />

      {/* New Decision Modal */}
      <Modal
        open={newDecisionOpen}
        onClose={() => setNewDecisionOpen(false)}
        title="Record a decision or directive"
        maxWidth="520px"
      >
        <form onSubmit={handleCreateDecision} className="space-y-3.5">
          <div className="space-y-1">
            <label className="block text-[12px] font-medium text-[var(--ds-text-muted)]">
              Decision title
            </label>
            <input
              type="text"
              required
              value={decTitle}
              onChange={(e) => setDecTitle(e.target.value)}
              placeholder="e.g., Approve Cairo Airport Welcome Committee Budget"
              className="w-full h-[38px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[14px]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[12px] font-medium text-[var(--ds-text-muted)]">
                Decision body
              </label>
              <select
                value={decBody}
                onChange={(e) => setDecBody(e.target.value)}
                className="w-full h-[38px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
              >
                <option value="Presidential Directive">
                  Presidential Directive
                </option>
                <option value="Executive Council">Executive Council</option>
                <option value="General Assembly">General Assembly</option>
                <option value="Emergency Council">Emergency Council</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-[12px] font-medium text-[var(--ds-text-muted)]">
                Date
              </label>
              <input
                type="date"
                value={decDate}
                onChange={(e) => setDecDate(e.target.value)}
                className="w-full h-[38px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="block text-[12px] font-medium text-[var(--ds-text-muted)]">
              Summary
            </label>
            <textarea
              rows={3}
              value={decDesc}
              onChange={(e) => setDecDesc(e.target.value)}
              placeholder="Explain what was agreed and who should carry it out..."
              className="w-full p-3 rounded-[12px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px] resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setNewDecisionOpen(false)}
              className={getButtonClasses({ variant: "ghost", size: "md" })}
              style={{ borderRadius: "var(--ds-btn-radius)" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyId === "new-dec"}
              className={getButtonClasses({ variant: "primary", size: "md" })}
              style={{ borderRadius: "var(--ds-btn-radius)" }}
            >
              {busyId === "new-dec" ? "Saving..." : "Save decision"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Schedule Meeting Modal */}
      <Modal
        open={newMeetingOpen}
        onClose={() => setNewMeetingOpen(false)}
        title="Schedule a meeting"
        maxWidth="520px"
      >
        <form onSubmit={handleCreateMeeting} className="space-y-3.5">
          <div className="space-y-1">
            <label className="block text-[12px] font-medium text-[var(--ds-text-muted)]">
              Meeting title
            </label>
            <input
              type="text"
              required
              value={mtgTitle}
              onChange={(e) => setMtgTitle(e.target.value)}
              placeholder="e.g., Monthly Executive Council Check-in"
              className="w-full h-[38px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[14px]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[12px] font-medium text-[var(--ds-text-muted)]">
                Type
              </label>
              <select
                value={mtgType}
                onChange={(e) => setMtgType(e.target.value)}
                className="w-full h-[38px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
              >
                <option value="Executive Council Meeting">
                  Executive Council Meeting
                </option>
                <option value="Emergency Meeting">Emergency Meeting</option>
                <option value="Institutional Meeting">
                  Institutional Meeting
                </option>
                <option value="Student Consultation">
                  Student Consultation
                </option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-[12px] font-medium text-[var(--ds-text-muted)]">
                Date
              </label>
              <input
                type="date"
                value={mtgDate}
                onChange={(e) => setMtgDate(e.target.value)}
                className="w-full h-[38px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="block text-[12px] font-medium text-[var(--ds-text-muted)]">
              Location or Zoom link
            </label>
            <input
              type="text"
              value={mtgLocation}
              onChange={(e) => setMtgLocation(e.target.value)}
              placeholder="e.g., Cairo Secretariat or Zoom link"
              className="w-full h-[38px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[12px] font-medium text-[var(--ds-text-muted)]">
              Agenda
            </label>
            <textarea
              rows={3}
              value={mtgAgenda}
              onChange={(e) => setMtgAgenda(e.target.value)}
              placeholder="Topics to cover..."
              className="w-full p-3 rounded-[12px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px] resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setNewMeetingOpen(false)}
              className={getButtonClasses({ variant: "ghost", size: "md" })}
              style={{ borderRadius: "var(--ds-btn-radius)" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyId === "new-mtg"}
              className={getButtonClasses({ variant: "primary", size: "md" })}
              style={{ borderRadius: "var(--ds-btn-radius)" }}
            >
              {busyId === "new-mtg" ? "Scheduling..." : "Schedule meeting"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Actionable Item Detail Modal */}
      <Modal
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={detailItem?.kind ?? "Details"}
        maxWidth="560px"
      >
        {detailItem ? (
          <div className="space-y-4">
            <div className="space-y-2 text-[13px] max-h-[380px] overflow-y-auto">
              {(bundle.schemasByTitle[detailItem.dbTitle]?.properties ?? [])
                .filter((p) => !p.name.toLowerCase().includes("flag"))
                .map((prop) => {
                  const displayVal =
                    prop.type === "relation"
                      ? getRelName(detailItem.row.id, prop.name)
                      : readPropText(detailItem.row, prop.name);
                  if (!displayVal) return null;
                  return (
                    <div
                      key={prop.id}
                      className="py-2 border-b border-[var(--ds-border-hairline)] last:border-b-0"
                    >
                      <div className="text-[11px] font-medium text-[var(--ds-text-muted)]">
                        {prop.name}
                      </div>
                      <div className="mt-0.5 text-[14px] text-[var(--ds-text-primary)] whitespace-pre-wrap">
                        {displayVal}
                      </div>
                    </div>
                  );
                })}
            </div>

            <div className="pt-3 border-t border-[var(--ds-border-hairline)] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={busyId === detailItem.row.id}
                onClick={() => void handleDeleteRecord(detailItem.row)}
                className="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-full border border-[#b01601]/25 bg-transparent text-[#b01601] hover:bg-[#fdd3cd]/40 text-[12px] font-medium cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Remove</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {detailItem.kind === "Decision" &&
                readPropText(detailItem.row, "Approval Status") !==
                  "Approved" ? (
                  <button
                    type="button"
                    disabled={busyId === detailItem.row.id}
                    onClick={() =>
                      void handleFieldUpdate(
                        detailItem.dbTitle,
                        detailItem.row,
                        {
                          "Approval Status": "Approved",
                          "Approved By": "President",
                        },
                        "Decision approved"
                      )
                    }
                    className={getButtonClasses({
                      variant: "primary",
                      size: "sm",
                    })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    Approve decision
                  </button>
                ) : null}

                {detailItem.kind === "Task" &&
                normalizeTaskStatus(readPropText(detailItem.row, "Status")) !==
                  "Completed" ? (
                  <button
                    type="button"
                    disabled={busyId === detailItem.row.id}
                    onClick={() =>
                      void handleFieldUpdate(
                        detailItem.dbTitle,
                        detailItem.row,
                        { Status: "Completed" },
                        "Task marked completed"
                      )
                    }
                    className={getButtonClasses({
                      variant: "primary",
                      size: "sm",
                    })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    Mark completed
                  </button>
                ) : null}

                {detailItem.kind === "Activity Report" &&
                readPropText(detailItem.row, "Review Status") !== "Reviewed" ? (
                  <button
                    type="button"
                    disabled={busyId === detailItem.row.id}
                    onClick={() =>
                      void handleFieldUpdate(
                        detailItem.dbTitle,
                        detailItem.row,
                        {
                          "Review Status": "Reviewed",
                          "Reviewed By": "President",
                        },
                        "Report marked reviewed"
                      )
                    }
                    className={getButtonClasses({
                      variant: "primary",
                      size: "sm",
                    })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    Mark reviewed
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <BulkTaskImportModal
        open={bulkImportOpen}
        onClose={() => setBulkImportOpen(false)}
        workspaceId={workspaceId}
        onImported={() => void refresh()}
      />
    </div>
  );
}
