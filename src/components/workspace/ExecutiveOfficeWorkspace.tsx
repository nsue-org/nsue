"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ClipboardCheck,
  Plus,
  Search,
  Settings,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { Modal, getButtonClasses, useToast } from "@/components/ui";
import { useAuthenticatedUserId } from "@/components/workspace/QueryProvider";
import { CACHE_TIMES, nsueQueryKeys } from "@/lib/cache/query-keys";
import { usePersistedQuery } from "@/lib/cache/use-persisted-query";
import { NotificationBadge } from "@/components/workspace/NotificationBadge";
import {
  createTypedRecord,
  loadExecutiveWorkspaceData,
  readField,
  setRecordFields,
  softDeleteTypedRecord,
  type ExecutiveDataBundle,
  type OfficeWorkspaceRole,
} from "@/lib/workspace/executive-repository";
import {
  isActiveProjectRow,
  isOpenSupportCaseRow,
  isOpenTaskRow,
  isPendingCaptureRow,
  isPendingDecisionRow,
  isPendingHandoverRow,
  isPendingMediaForProRow,
  isPendingReportRow,
  isPendingTransactionRow,
  isTaskAssignedToOffice,
  isUpcomingMeetingRow,
} from "@/lib/workspace/notification-counts";
import { AssignTaskModal } from "./AssignTaskModal";
import {
  CreateFormButton,
  MyFormsNavLink,
} from "@/features/forms/components/CreateFormButton";
import { SettingsMembersModal } from "./SettingsMembersModal";
import { ProPublishingStudio } from "./ProPublishingStudio";
import { DonationPledgesPanel } from "./DonationPledgesPanel";
import { PwaPushBanner } from "./PwaPushBanner";
import { BulkTaskImportModal } from "./BulkTaskImportModal";
import { NSUE_COMMITTEES } from "@/lib/workspace/nsue-offices";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { slugifyTitle } from "@/lib/public/site-data";
import type { PropertyCellValue } from "@/lib/workspace/phase4-types";
import {
  CampusRepsAndEscalationsPanel,
  InheritedDebtPanel,
  SecretariatOpsPanel,
  SportsMatchesPanel,
  SportsTryoutsPanel,
  SupportIntakeQueuePanel,
} from "./PhaseAOpsPanels";
import {
  DirectoryAndFreelancePanel,
  IdCardManagementPanel,
  SecretariatRentalsPanel,
} from "./PhaseBOpsPanels";
import {
  ExecutiveCreateModals,
  type CreateModalKind,
} from "./ExecutiveCreateModals";
import {
  FinanceLedgerPanel,
  FinancialReportBuilderPanel,
} from "./FinancialSecretaryPanels";
import { WestAfricanConferenceConcernsPanel } from "./WestAfricanConferenceConcernsPanel";
import {
  getReceiptSignedUrl,
  getTransactionReceipts,
} from "@/lib/workspace/finance-receipts";
import type { DatabaseRowRecord } from "@/lib/workspace/phase4-types";

interface OfficeMeta {
  title: string;
  subtitle: string;
  deptFilter: string | null;
  reportOfficeLabel: string;
  projectCategory: string;
  tabs: Array<{ id: string; label: string }>;
  primaryCta: { label: string; action: "assign" | CreateModalKind };
}

const OFFICE_META: Record<OfficeWorkspaceRole, OfficeMeta> = {
  general_secretary: {
    title: "General Secretariat & Operations",
    subtitle:
      "Coordinate all 9 union offices, process quick captures, review reports, and manage executive accounts.",
    deptFilter: null,
    reportOfficeLabel: "General Secretary",
    projectCategory: "Administration",
    tabs: [
      { id: "capture", label: "Quick Capture" },
      { id: "tasks", label: "All Union Tasks" },
      { id: "operations", label: "Secretariat Ops" },
      { id: "rentals", label: "Hall Rentals" },
      { id: "intake", label: "Student Intake" },
      { id: "portals", label: "Directory & Freelance" },
      { id: "reports", label: "Office Reports" },
      { id: "handover", label: "Handover Register" },
      { id: "meetings", label: "Meetings & Decisions" },
    ],
    primaryCta: { label: "Assign task", action: "assign" },
  },
  education: {
    title: "Education & Academic Affairs",
    subtitle:
      "Track Nigerian student representation across Egyptian universities, academic seminars, and office tasks.",
    deptFilter: "Education",
    reportOfficeLabel: "Education Secretary 1",
    projectCategory: "Education",
    tabs: [
      { id: "universities", label: "Egyptian Universities" },
      { id: "id_cards", label: "ID Card Portal" },
      { id: "academic_support", label: "Campus Reps & Intake" },
      { id: "portals", label: "Freelance & Directory" },
      { id: "tasks", label: "Tasks" },
      { id: "projects", label: "Programmes & Seminars" },
      { id: "meetings", label: "Meetings" },
      { id: "reports", label: "Reports" },
    ],
    primaryCta: { label: "Add university", action: "university" },
  },
  pro: {
    title: "Public Relations & Communications",
    subtitle:
      "Publish official news, articles, and events to the NSUE website and manage announcements.",
    deptFilter: "Public Relations",
    reportOfficeLabel: "PRO 1",
    projectCategory: "Media",
    tabs: [
      { id: "website", label: "Website Publishing" },
      { id: "media", label: "Media Queue" },
      { id: "portals", label: "Directory & Freelance" },
      { id: "tasks", label: "Tasks" },
      { id: "projects", label: "Events & Campaigns" },
      { id: "meetings", label: "Meetings" },
    ],
    primaryCta: { label: "Draft announcement", action: "media" },
  },
  finance: {
    title: "Office of the Financial Secretary",
    subtitle:
      "Record union funds received and expenses, attach receipts, and generate official financial reports.",
    deptFilter: "Finance",
    reportOfficeLabel: "Financial Secretary",
    projectCategory: "Administration",
    tabs: [
      { id: "ledger", label: "Ledger & Summary" },
      { id: "reports", label: "Financial Reports" },
      { id: "collections", label: "Pledges & Debts" },
      { id: "tasks", label: "Tasks & Meetings" },
    ],
    primaryCta: { label: "Record transaction", action: "transaction" },
  },
  international: {
    title: "International & Institutional Relations",
    subtitle:
      "Maintain embassy, university, NGO, and partner contacts and schedule follow-ups.",
    deptFilter: "International Affairs",
    reportOfficeLabel: "International Affairs Secretary",
    projectCategory: "Institutional Engagement",
    tabs: [
      { id: "contacts", label: "Partner Directory" },
      { id: "projects", label: "Engagements & Visits" },
      { id: "tasks", label: "Tasks" },
      { id: "meetings", label: "Meetings" },
      { id: "reports", label: "Reports" },
    ],
    primaryCta: { label: "Add contact", action: "contact" },
  },
  women_affairs: {
    title: "Women Affairs & Student Welfare",
    subtitle:
      "Support women students, run welfare programmes, and track confidential student support cases.",
    deptFilter: "Women Affairs",
    reportOfficeLabel: "Women Affairs Secretary",
    projectCategory: "Welfare",
    tabs: [
      { id: "cases", label: "Student Support" },
      { id: "intake", label: "Live Intake" },
      { id: "projects", label: "Welfare Programmes" },
      { id: "tasks", label: "Tasks" },
      { id: "meetings", label: "Meetings" },
      { id: "reports", label: "Reports" },
    ],
    primaryCta: { label: "New support case", action: "case" },
  },
  student_support: {
    title: "Student Enquiries & Welfare Support",
    subtitle:
      "Confidential student cases for accommodation, academic guidance, welfare, and consular referrals.",
    deptFilter: null,
    reportOfficeLabel: "Women Affairs Secretary",
    projectCategory: "Welfare",
    tabs: [
      { id: "cases", label: "Support Cases" },
      { id: "intake", label: "Live Intake" },
      { id: "contacts", label: "Partner Contacts" },
    ],
    primaryCta: { label: "New support case", action: "case" },
  },
  social: {
    title: "Social & Cultural Affairs",
    subtitle:
      "Plan welcome gatherings, cultural festivals, and community events for students in Egypt.",
    deptFilter: "Social",
    reportOfficeLabel: "Social Secretary",
    projectCategory: "Social",
    tabs: [
      { id: "projects", label: "Social Events" },
      { id: "conference_concerns", label: "WASC 2026 Concerns" },
      { id: "tasks", label: "Tasks" },
      { id: "meetings", label: "Meetings" },
      { id: "reports", label: "Reports" },
    ],
    primaryCta: { label: "New event", action: "project" },
  },
  sports: {
    title: "Sports & Athletics",
    subtitle:
      "Organize inter-university tournaments, football cups, and campus sports activities.",
    deptFilter: "Sports",
    reportOfficeLabel: "Sports Secretary",
    projectCategory: "Sports",
    tabs: [
      { id: "projects", label: "Tournaments & Events" },
      { id: "tryouts", label: "Teams & Tryouts" },
      { id: "matches", label: "Fixtures & Results" },
      { id: "tasks", label: "Tasks" },
      { id: "meetings", label: "Meetings" },
      { id: "reports", label: "Reports" },
    ],
    primaryCta: { label: "New tournament", action: "project" },
  },
};

function pillColor(val: string): string {
  const s = val.toLowerCase();
  if (
    s.includes("complete") ||
    s.includes("done") ||
    s.includes("approved") ||
    s.includes("verified") ||
    s.includes("reviewed") ||
    s.includes("resolved") ||
    s.includes("processed") ||
    s.includes("active") ||
    s.includes("income")
  ) {
    return "bg-[#d0f4d8] text-[#0f6220]";
  }
  if (
    s.includes("progress") ||
    s.includes("pending") ||
    s.includes("awaiting") ||
    s.includes("medium") ||
    s.includes("follow")
  ) {
    return "bg-[#ffe4af] text-[#a16c00]";
  }
  if (
    s.includes("urgent") ||
    s.includes("high") ||
    s.includes("blocked") ||
    s.includes("flagged") ||
    s.includes("reject") ||
    s.includes("expenditure")
  ) {
    return "bg-[#fdd3cd] text-[#b01601]";
  }
  if (s.includes("new") || s.includes("draft") || s.includes("received")) {
    return "bg-[#e6f3fe] text-[#005bab]";
  }
  if (s.includes("defer")) {
    return "bg-[#efeafd] text-[#4b32a8]";
  }
  return "bg-[#f2f7f4] text-[#78736f]";
}

function normStatus(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (!s || s === "not started") return "Not Started";
  if (s === "in progress") return "In Progress";
  if (s === "waiting") return "Waiting";
  if (s === "blocked") return "Blocked";
  if (s === "deferred") return "Deferred";
  if (s === "completed" || s === "done") return "Completed";
  return raw;
}

export function ExecutiveOfficeWorkspace({
  workspaceId,
  pageTitle,
  roleKey,
  executiveName,
  isGeneralSecretary,
  initialTab,
}: {
  workspaceId: string;
  pageTitle: string;
  roleKey: OfficeWorkspaceRole;
  executiveName: string;
  isGeneralSecretary: boolean;
  initialTab?: string;
}) {
  const meta = OFFICE_META[roleKey];
  const { showToast } = useToast();
  const userId = useAuthenticatedUserId();
  const includeFinance = roleKey === "finance";

  const [tab, setTab] = useState(initialTab || meta.tabs[0].id);

  const officeQuery = usePersistedQuery<ExecutiveDataBundle>({
    queryKey: nsueQueryKeys.executiveOfficeData(workspaceId, includeFinance),
    queryFn: () => loadExecutiveWorkspaceData(workspaceId, includeFinance),
    userId,
    persistKey: `office-data:${workspaceId}:${includeFinance ? "finance" : "standard"}`,
    staleTime: CACHE_TIMES.DASHBOARD_STALE_MS,
    enabled: Boolean(workspaceId),
  });

  const bundle = useMemo<ExecutiveDataBundle>(
    () =>
      officeQuery.data ?? {
        schemasByTitle: {},
        rowsByDbTitle: {},
        relationNamesByKey: {},
        financeSummary: [],
        pledgesSummary: { count: 0, totalEgp: 0, pendingCount: 0 },
      },
    [officeQuery.data]
  );
  const loading = officeQuery.isLoading && !officeQuery.data;
  const [search, setSearch] = useState("");
  const [taskOfficeFilter, setTaskOfficeFilter] = useState("ALL");
  const [taskCommitteeFilter, setTaskCommitteeFilter] = useState("ALL");
  const [taskStatusFilter, setTaskStatusFilter] = useState("ALL");
  const [mediaApprovalFilter, setMediaApprovalFilter] = useState("ALL");
  const [mediaStageFilter, setMediaStageFilter] = useState("ALL");
  const [univSearch, setUnivSearch] = useState("");
  const [univCityFilter, setUnivCityFilter] = useState("ALL");
  const [univVerifyFilter, setUnivVerifyFilter] = useState("ALL");
  const [contactSearch, setContactSearch] = useState("");
  const [contactTypeFilter, setContactTypeFilter] = useState("ALL");
  const [contactTrackFilter, setContactTrackFilter] = useState("ALL");
  const [contactStatusFilter, setContactStatusFilter] = useState("ALL");
  const [caseSearch, setCaseSearch] = useState("");
  const [caseStatusFilter, setCaseStatusFilter] = useState("ALL");
  const [casePriorityFilter, setCasePriorityFilter] = useState("ALL");
  const [projectSearch, setProjectSearch] = useState("");
  const [projectStatusFilter, setProjectStatusFilter] = useState("ALL");
  const [projectFundingFilter, setProjectFundingFilter] = useState("ALL");
  const [financeCollectionsTab, setFinanceCollectionsTab] = useState<
    "pledges" | "debts" | "id_cards"
  >("pledges");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [createKind, setCreateKind] = useState<CreateModalKind>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignPrefill, setAssignPrefill] = useState<{
    title: string;
    notes: string;
  } | null>(null);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<{
    kind: string;
    dbTitle: string;
    row: DatabaseRowRecord;
  } | null>(null);

  const refresh = useCallback(async () => {
    try {
      await officeQuery.refetch();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load data");
    }
  }, [officeQuery, showToast]);

  useEffect(() => {
    setTab(initialTab || meta.tabs[0].id);
    setSearch("");
    setTaskOfficeFilter("ALL");
    setTaskCommitteeFilter("ALL");
    setTaskStatusFilter("ALL");
  }, [roleKey, meta.tabs, initialTab]);

  const relName = useCallback(
    (rowId: string, propName: string) =>
      bundle.relationNamesByKey[`${rowId}:${propName}`]?.join(", ") ?? "",
    [bundle.relationNamesByKey]
  );

  // Scoped datasets (unfiltered by search for accurate badge notifications)
  const allTasks = useMemo(
    () => bundle.rowsByDbTitle["Executive Task Register"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const officeTasks = useMemo(
    () =>
      meta.deptFilter
        ? allTasks.filter((t) => isTaskAssignedToOffice(t, meta.deptFilter!))
        : allTasks,
    [allTasks, meta.deptFilter]
  );
  const taskOffices = useMemo(() => {
    const set = new Set<string>();
    for (const t of allTasks) {
      const d = readField(t, "Department / Office");
      if (d) set.add(d);
    }
    return Array.from(set).sort();
  }, [allTasks]);

  const scopedTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const todayIso = new Date().toISOString().slice(0, 10);
    return officeTasks.filter((t) => {
      if (
        taskOfficeFilter !== "ALL" &&
        readField(t, "Department / Office") !== taskOfficeFilter
      ) {
        return false;
      }
      if (
        taskCommitteeFilter !== "ALL" &&
        !readField(t, "Committees")
          .toLowerCase()
          .includes(taskCommitteeFilter.toLowerCase())
      ) {
        return false;
      }
      if (taskStatusFilter !== "ALL") {
        const st = normStatus(readField(t, "Status"));
        if (taskStatusFilter === "OPEN" && !isOpenTaskRow(t)) return false;
        if (taskStatusFilter === "OVERDUE") {
          const due = readField(t, "Due Date").slice(0, 10);
          if (!isOpenTaskRow(t) || !due || due >= todayIso) return false;
        } else if (
          taskStatusFilter !== "OPEN" &&
          st.toLowerCase() !== taskStatusFilter.toLowerCase()
        ) {
          return false;
        }
      }
      if (!q) return true;
      return readField(t, "Task Title").toLowerCase().includes(q);
    });
  }, [
    officeTasks,
    search,
    taskOfficeFilter,
    taskCommitteeFilter,
    taskStatusFilter,
  ]);

  const allReports = useMemo(
    () => bundle.rowsByDbTitle["Executive Activity Reports"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const scopedReports = useMemo(() => {
    if (roleKey === "general_secretary") return allReports;
    return allReports.filter((r) => {
      const off = readField(r, "Office");
      return (
        !off ||
        off.toLowerCase().includes(meta.reportOfficeLabel.split(" ")[0].toLowerCase())
      );
    });
  }, [allReports, roleKey, meta.reportOfficeLabel]);

  const allProjects = useMemo(
    () => bundle.rowsByDbTitle["Projects, Programmes and Events"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const scopedProjects = useMemo(() => {
    if (roleKey === "pro" || roleKey === "general_secretary") return allProjects;
    return allProjects.filter((p) => {
      const cat = readField(p, "Project Category").toLowerCase();
      if (!cat) return true;
      if (roleKey === "social") {
        return cat.includes("social") || cat.includes("cultural");
      }
      return cat.includes(meta.projectCategory.toLowerCase());
    });
  }, [allProjects, roleKey, meta.projectCategory]);

  const captures = useMemo(
    () => bundle.rowsByDbTitle["NSUE — Administrative Quick Capture"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const universities = useMemo(
    () =>
      bundle.rowsByDbTitle[
        "Egyptian Universities and Nigerian Student Representation"
      ] ?? [],
    [bundle.rowsByDbTitle]
  );
  const contacts = useMemo(
    () => bundle.rowsByDbTitle["Institutional Relations and Contacts"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const transactions = useMemo(
    () => bundle.rowsByDbTitle["Finance and Budget Records"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const supportCases = useMemo(
    () => bundle.rowsByDbTitle["Student Enquiries and Support Cases"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const media = useMemo(
    () =>
      bundle.rowsByDbTitle["Media, Announcements and Communications"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const handover = useMemo(
    () => bundle.rowsByDbTitle["Handover Register"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const meetings = useMemo(
    () => bundle.rowsByDbTitle["Meetings and Minutes"] ?? [],
    [bundle.rowsByDbTitle]
  );
  const decisions = useMemo(
    () => bundle.rowsByDbTitle["Decisions and Resolutions Register"] ?? [],
    [bundle.rowsByDbTitle]
  );

  const tabBadgeCounts = useMemo<Record<string, number>>(
    () => ({
      capture: captures.filter(isPendingCaptureRow).length,
      tasks: officeTasks.filter(isOpenTaskRow).length,
      reports: scopedReports.filter(isPendingReportRow).length,
      handover: handover.filter(isPendingHandoverRow).length,
      meetings:
        meetings.filter(isUpcomingMeetingRow).length +
        (roleKey === "general_secretary"
          ? decisions.filter(isPendingDecisionRow).length
          : 0),
      projects: scopedProjects.filter(isActiveProjectRow).length,
      media: media.filter(isPendingMediaForProRow).length,
      ledger: transactions.filter(isPendingTransactionRow).length,
      collections: bundle.pledgesSummary.pendingCount,
      pledges: bundle.pledgesSummary.pendingCount,
      cases: supportCases.filter(isOpenSupportCaseRow).length,
    }),
    [
      captures,
      officeTasks,
      scopedReports,
      handover,
      meetings,
      roleKey,
      decisions,
      scopedProjects,
      media,
      transactions,
      bundle.pledgesSummary.pendingCount,
      supportCases,
    ]
  );

  const financeTotals = useMemo(
    () =>
      bundle.financeSummary.reduce(
        (acc, r) => ({
          income: acc.income + r.totalIncome,
          spent: acc.spent + r.totalSpent,
        }),
        { income: 0, spent: 0 }
      ),
    [bundle.financeSummary]
  );

  const handleFieldChange = async (
    dbTitle: string,
    row: DatabaseRowRecord,
    fields: Record<string, PropertyCellValue>,
    toastMsg: string
  ) => {
    const schema = bundle.schemasByTitle[dbTitle];
    if (!schema) return;
    setBusyId(row.id);
    try {
      await setRecordFields(workspaceId, schema, row, fields);
      showToast(toastMsg);
      await refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update item");
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishMediaToWebsite = async (m: DatabaseRowRecord) => {
    if (!isSupabaseConfigured()) return;
    const title = readField(m, "Content Title") || "NSUE Update";
    const bodyText = readField(m, "Content") || "";
    const cat = readField(m, "Content Category") || "Union Update";
    const kindVal = cat.toLowerCase().includes("event") ? "event" : "news";

    setBusyId(m.id);
    try {
      const supabase = createSupabaseBrowserClient();
      const slug = `${slugifyTitle(title)}-${Date.now().toString(36).slice(-4)}`;
      const { error } = await supabase.from("public_posts").insert({
        workspace_id: workspaceId,
        kind: kindVal,
        slug,
        title,
        tagline: bodyText.slice(0, 140),
        category: cat,
        body: bodyText,
        author_name: executiveName || "PRO",
        is_published: true,
        published_at: new Date().toISOString(),
      });
      if (error) throw error;
      const schema = bundle.schemasByTitle["Media, Announcements and Communications"];
      if (schema) {
        await setRecordFields(workspaceId, schema, m, {
          Status: "Published",
          "Production Stage": "Posted",
          "Publication Date": { start: new Date().toISOString().slice(0, 10), end: null },
          "Published URL":
            kindVal === "event"
              ? `${window.location.origin}/events`
              : `${window.location.origin}/${kindVal}/${slug}`,
        });
      }
      showToast("Published directly to NSUE public website!");
      await refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not publish post");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (row: DatabaseRowRecord) => {
    setBusyId(row.id);
    try {
      await softDeleteTypedRecord(row.id, row.pageId);
      showToast("Item removed");
      setDetailItem(null);
      await refresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not remove item");
    } finally {
      setBusyId(null);
    }
  };

  const handlePrimaryCta = () => {
    if (meta.primaryCta.action === "assign") {
      setAssignOpen(true);
    } else {
      setCreateKind(meta.primaryCta.action);
    }
  };

  return (
    <div
      data-design-system="notion-neue"
      data-ws-root
      className="ws-shell min-h-screen flex flex-col bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)] selection:bg-[#d0f4d8] selection:text-[#006837]"
      style={{ fontFamily: "var(--ds-font-body)" }}
    >
      {/* Clean Header */}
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
            {isGeneralSecretary ? (
              <button
                type="button"
                onClick={() => setTeamOpen(true)}
                className={getButtonClasses({
                  variant: "outline",
                  size: "md",
                  className: "hidden md:inline-flex",
                })}
                style={{ borderRadius: "var(--ds-btn-radius)" }}
              >
                <Settings size={15} />
                <span>Manage team</span>
              </button>
            ) : null}

            {roleKey !== "student_support" ? (
              <button
                type="button"
                onClick={() => setCreateKind("report")}
                className={getButtonClasses({
                  variant: "secondary",
                  size: "md",
                  className: "hidden sm:inline-flex",
                })}
                style={{ borderRadius: "var(--ds-btn-radius)" }}
              >
                <span>Submit report</span>
              </button>
            ) : null}

            {roleKey === "pro" ? (
              <div className="hidden sm:flex items-center gap-2">
                <MyFormsNavLink />
                <CreateFormButton variant="subtle" />
              </div>
            ) : null}

            {roleKey === "general_secretary" ? (
              <Link
                href="/workspace/letters"
                className={getButtonClasses({
                  variant: "secondary",
                  size: "md",
                  className: "hidden sm:inline-flex",
                })}
                style={{ borderRadius: "var(--ds-btn-radius)" }}
              >
                <ClipboardCheck size={15} />
                <span>Official Letters</span>
              </Link>
            ) : null}

            <button
              type="button"
              onClick={handlePrimaryCta}
              className={getButtonClasses({
                variant: "primary",
                size: "md",
                className: "px-3 sm:px-4 whitespace-nowrap",
              })}
              style={{ borderRadius: "var(--ds-btn-radius)" }}
            >
              <Plus size={16} />
              <span className="max-w-[110px] sm:max-w-none truncate">{meta.primaryCta.label}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="ws-main-safe flex-1 w-full">
        <div className="ws-main-container mx-auto max-w-[1252px] px-4 sm:px-6 xl:px-8 pt-8 pb-20 space-y-8">
          {/* Office Heading */}
          <section className="space-y-2.5">
            <h1
              className="m-0 text-[26px] sm:text-[38px] font-medium leading-[1.14] tracking-[-0.025em]"
              style={{ fontFamily: "var(--ds-font-display)" }}
            >
              {meta.title}
            </h1>
            <p className="m-0 text-[14px] sm:text-[15px] text-[var(--ds-text-muted)] max-w-[70ch]">
              {meta.subtitle}
            </p>
            {/* Mobile quick actions bar so team management, alerts, and reports are reachable on phones */}
            <div className="flex flex-wrap items-center gap-2 pt-1 md:hidden">
              <div className="sm:hidden">
                <PwaPushBanner workspaceId={workspaceId} />
              </div>
              {isGeneralSecretary ? (
                <button
                  type="button"
                  onClick={() => setTeamOpen(true)}
                  className={getButtonClasses({
                    variant: "outline",
                    size: "sm",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Settings size={14} />
                  <span>Manage team</span>
                </button>
              ) : null}
              {roleKey === "general_secretary" ? (
                <Link
                  href="/workspace/letters"
                  className={getButtonClasses({
                    variant: "secondary",
                    size: "sm",
                    className: "sm:hidden",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <ClipboardCheck size={14} />
                  <span>Official Letters</span>
                </Link>
              ) : null}
              {roleKey === "pro" ? (
                <div className="flex flex-wrap items-center gap-2 sm:hidden">
                  <MyFormsNavLink />
                  <CreateFormButton variant="subtle" />
                </div>
              ) : null}
              {roleKey !== "student_support" ? (
                <button
                  type="button"
                  onClick={() => setCreateKind("report")}
                  className={getButtonClasses({
                    variant: "secondary",
                    size: "sm",
                    className: "sm:hidden",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <span>Submit report</span>
                </button>
              ) : null}
            </div>
          </section>

          {/* Navigation Pills */}
          <nav
            aria-label="Office sections"
            className="ws-tabs-strip pt-2 flex flex-wrap items-center gap-x-3 gap-y-2.5 border-b border-[var(--ds-border-hairline)] pb-4"
          >
            {meta.tabs.map((t) => (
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
                <NotificationBadge
                  count={loading ? 0 : (tabBadgeCounts[t.id] ?? 0)}
                />
              </button>
            ))}
          </nav>

          {/* Content */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-32 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/50 animate-pulse"
                />
              ))}
            </div>
          ) : tab === "tasks" ? (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  {meta.deptFilter ? `${meta.deptFilter} Tasks` : "Union Tasks"} (
                  {scopedTasks.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)] pointer-events-none"
                    />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Find a task..."
                      className="h-[36px] w-full sm:w-[190px] pl-8 pr-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                    />
                  </div>
                  {roleKey === "education" ||
                  roleKey === "international" ||
                  roleKey === "social" ||
                  roleKey === "sports" ||
                  roleKey === "finance" ? (
                    <select
                      aria-label="Filter tasks by committee"
                      value={taskCommitteeFilter}
                      onChange={(e) => setTaskCommitteeFilter(e.target.value)}
                      className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                    >
                      <option value="ALL">All committees</option>
                      {NSUE_COMMITTEES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  ) : null}

                  {roleKey === "general_secretary" ? (
                    <>
                      <select
                        aria-label="Filter tasks by office"
                        value={taskOfficeFilter}
                        onChange={(e) => setTaskOfficeFilter(e.target.value)}
                        className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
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
                        className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                      >
                        <option value="ALL">All committees</option>
                        {NSUE_COMMITTEES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Filter tasks by status"
                        value={taskStatusFilter}
                        onChange={(e) => setTaskStatusFilter(e.target.value)}
                        className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                      >
                        <option value="ALL">All statuses</option>
                        <option value="OPEN">Open tasks</option>
                        <option value="OVERDUE">Overdue</option>
                        <option value="Blocked">Blocked</option>
                        <option value="Deferred">Deferred</option>
                        <option value="Completed">Completed</option>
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
                        onClick={() => {
                          setAssignPrefill(null);
                          setAssignOpen(true);
                        }}
                        className={getButtonClasses({
                          variant: "primary",
                          size: "md",
                        })}
                        style={{ borderRadius: "var(--ds-btn-radius)" }}
                      >
                        <ClipboardCheck size={15} />
                        <span>Assign task</span>
                      </button>
                    </>
                  ) : null}
                </div>
              </div>

              {scopedTasks.length === 0 ? (
                <EmptyState
                  title="No tasks yet"
                  description="Tasks assigned to your office will show up here."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {scopedTasks.map((t) => {
                    const status = normStatus(readField(t, "Status"));
                    const priority = readField(t, "Priority") || "Medium";
                    const owner = relName(t.id, "Responsible Executive");
                    const due = readField(t, "Due Date");
                    return (
                      <div
                        key={t.id}
                        className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12px] text-[var(--ds-text-muted)] truncate">
                              {readField(t, "Department / Office") || "General"}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${pillColor(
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
                                dbTitle: "Executive Task Register",
                                row: t,
                              })
                            }
                            className="text-left bg-transparent border-0 p-0 cursor-pointer text-[15px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                          >
                            {readField(t, "Task Title") || "Untitled Task"}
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
                            aria-label="Task status"
                            value={status}
                            disabled={busyId === t.id}
                            onChange={(e) =>
                              void handleFieldChange(
                                "Executive Task Register",
                                t,
                                { Status: e.target.value },
                                "Task status updated"
                              )
                            }
                            className={`h-[28px] px-2.5 rounded-full text-[11px] font-medium border-0 cursor-pointer ${pillColor(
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
              {roleKey === "finance" ? (
                <div className="pt-4 border-t border-[var(--ds-border-hairline)] space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3
                      className="m-0 text-[18px] font-medium"
                      style={{ fontFamily: "var(--ds-font-display)" }}
                    >
                      Meetings ({meetings.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setCreateKind("meeting")}
                      className={getButtonClasses({
                        variant: "outline",
                        size: "sm",
                      })}
                      style={{ borderRadius: "var(--ds-btn-radius)" }}
                    >
                      <Plus size={14} />
                      <span>Schedule meeting</span>
                    </button>
                  </div>
                  {meetings.length === 0 ? (
                    <EmptyState
                      title="No meetings scheduled yet"
                      description="Union-wide and committee meetings appear here."
                    />
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {meetings.slice(0, 6).map((m) => (
                        <div
                          key={m.id}
                          className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[12px]">
                            <span className="font-medium text-[var(--ds-text-active)]">
                              {readField(m, "Meeting Type") || "Meeting"}
                            </span>
                            <span className="text-[var(--ds-text-muted)] tabular-nums">
                              {readField(m, "Meeting Date") || "Date TBD"}
                              {readField(m, "Start Time")
                                ? ` · ${readField(m, "Start Time")}`
                                : ""}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDetailItem({
                                kind: "Meeting",
                                dbTitle: "Meetings and Minutes",
                                row: m,
                              })
                            }
                            className="text-left bg-transparent border-0 p-0 cursor-pointer text-[14px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                          >
                            {readField(m, "Meeting Title") || "Meeting"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </section>
          ) : tab === "reports" ? (
            roleKey === "finance" ? (
              <FinancialReportBuilderPanel
                workspaceId={workspaceId}
                executiveName={executiveName}
                transactions={transactions}
                reportsSchema={bundle.schemasByTitle["Executive Activity Reports"]}
                submittedReports={scopedReports}
                onSubmitted={() => void refresh()}
                onOpenReportDetail={(row) =>
                  setDetailItem({
                    kind: "Report",
                    dbTitle: "Executive Activity Reports",
                    row,
                  })
                }
              />
            ) : (
              <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Activity Reports ({scopedReports.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateKind("report")}
                  className={getButtonClasses({
                    variant: "primary",
                    size: "md",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Plus size={15} />
                  <span>Submit report</span>
                </button>
              </div>
              {scopedReports.length === 0 ? (
                <EmptyState
                  title="No reports yet"
                  description="Submit a weekly or monthly report to keep union leadership updated."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {scopedReports.map((r) => {
                    const review =
                      readField(r, "Review Status") || "Pending Review";
                    return (
                      <div
                        key={r.id}
                        className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[12px] text-[var(--ds-text-active)] font-medium">
                              {readField(r, "Office") || "Office"} ·{" "}
                              {readField(r, "Reporting Period") || "Report"}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setDetailItem({
                                  kind: "Activity Report",
                                  dbTitle: "Executive Activity Reports",
                                  row: r,
                                })
                              }
                              className="mt-1 text-left bg-transparent border-0 p-0 cursor-pointer text-[16px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                            >
                              {readField(r, "Report Title") ||
                                "Untitled Report"}
                            </button>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${pillColor(
                              review
                            )}`}
                          >
                            {review}
                          </span>
                        </div>
                        {readField(r, "Achievements") ? (
                          <p className="m-0 text-[13px] text-[var(--ds-text-muted)] line-clamp-2">
                            {readField(r, "Achievements")}
                          </p>
                        ) : null}
                        {isGeneralSecretary && review !== "Reviewed" ? (
                          <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void handleFieldChange(
                                  "Executive Activity Reports",
                                  r,
                                  {
                                    "Review Status": "Reviewed",
                                    "Reviewed By": "General Secretary",
                                  },
                                  "Marked as reviewed"
                                )
                              }
                              className={getButtonClasses({
                                variant: "primary",
                                size: "sm",
                              })}
                              style={{ borderRadius: "var(--ds-btn-radius)" }}
                            >
                              <Check size={14} />
                              <span>Mark reviewed</span>
                            </button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
            )
          ) : tab === "projects" ? (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Programmes &amp; Events ({scopedProjects.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateKind("project")}
                  className={getButtonClasses({
                    variant: "primary",
                    size: "md",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Plus size={15} />
                  <span>Add programme</span>
                </button>
              </div>

              {/* Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">Total Events</div>
                  <div className="mt-1 text-[20px] font-semibold tabular-nums">
                    {scopedProjects.length}
                  </div>
                </div>
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">Active / Planning</div>
                  <div className="mt-1 text-[20px] font-semibold text-[#a16c00] tabular-nums">
                    {scopedProjects.filter(isActiveProjectRow).length}
                  </div>
                </div>
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">Funding Confirmed</div>
                  <div className="mt-1 text-[20px] font-semibold text-[#0f6220] tabular-nums">
                    {
                      scopedProjects.filter((p) => {
                        const f = readField(p, "Funding Status").toLowerCase();
                        return f.includes("confirmed") || f.includes("self-funded");
                      }).length
                    }
                  </div>
                </div>
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">Completed</div>
                  <div className="mt-1 text-[20px] font-semibold tabular-nums">
                    {
                      scopedProjects.filter(
                        (p) => readField(p, "Status").toLowerCase() === "completed"
                      ).length
                    }
                  </div>
                </div>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={projectSearch}
                  onChange={(e) => setProjectSearch(e.target.value)}
                  placeholder="Search event or programme..."
                  className="h-[36px] w-full sm:w-[205px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                />
                <select
                  aria-label="Filter programmes by status"
                  value={projectStatusFilter}
                  onChange={(e) => setProjectStatusFilter(e.target.value)}
                  className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                >
                  <option value="ALL">All statuses</option>
                  <option value="Idea">Idea</option>
                  <option value="Planning">Planning</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
                <select
                  aria-label="Filter programmes by funding"
                  value={projectFundingFilter}
                  onChange={(e) => setProjectFundingFilter(e.target.value)}
                  className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                >
                  <option value="ALL">All funding</option>
                  <option value="Confirmed Sponsorship">Confirmed Sponsorship</option>
                  <option value="Self-Funded">Self-Funded</option>
                  <option value="Unfunded — Needs Sponsor">Unfunded — Needs Sponsor</option>
                </select>
              </div>

              {scopedProjects.length === 0 ? (
                <EmptyState
                  title="No programmes or events yet"
                  description="Add an event, workshop, or tournament to track dates and budgets."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {scopedProjects
                    .filter((p) => {
                      const st = readField(p, "Status") || "Planning";
                      const fund = readField(p, "Funding Status") || "Unfunded — Needs Sponsor";
                      if (projectStatusFilter !== "ALL" && st !== projectStatusFilter) return false;
                      if (projectFundingFilter !== "ALL" && fund !== projectFundingFilter) return false;
                      const q = projectSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        readField(p, "Project / Event Name").toLowerCase().includes(q) ||
                        readField(p, "Description").toLowerCase().includes(q)
                      );
                    })
                    .map((p) => {
                      const projStatus = readField(p, "Status") || "Planning";
                      const fundingStatus =
                        readField(p, "Funding Status") || "Unfunded — Needs Sponsor";
                      const budget = readField(p, "Budget Estimate");
                      const actualSpend = readField(p, "Actual Expenditure");
                      return (
                        <div
                          key={p.id}
                          className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-[12px] text-[var(--ds-text-muted)]">
                                {readField(p, "Project Category") || "Programme"}{" "}
                                {readField(p, "Start Date")
                                  ? `· ${readField(p, "Start Date")}`
                                  : ""}
                                {budget ? ` · Est. EGP ${Number(budget).toLocaleString()}` : ""}
                                {actualSpend ? ` · Spent EGP ${Number(actualSpend).toLocaleString()}` : ""}
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setDetailItem({
                                    kind: "Programme / Event",
                                    dbTitle: "Projects, Programmes and Events",
                                    row: p,
                                  })
                                }
                                className="mt-1 text-left bg-transparent border-0 p-0 cursor-pointer text-[16px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                              >
                                {readField(p, "Project / Event Name") ||
                                  "Untitled Event"}
                              </button>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${pillColor(
                                readField(p, "Priority") || "Medium"
                              )}`}
                            >
                              {readField(p, "Priority") || "Medium"}
                            </span>
                          </div>
                          {readField(p, "Description") ? (
                            <p className="m-0 text-[13px] text-[var(--ds-text-muted)] line-clamp-2">
                              {readField(p, "Description")}
                            </p>
                          ) : null}
                          <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <select
                                aria-label="Programme status"
                                value={projStatus}
                                disabled={busyId === p.id}
                                onChange={(e) =>
                                  void handleFieldChange(
                                    "Projects, Programmes and Events",
                                    p,
                                    { Status: e.target.value },
                                    "Programme status updated"
                                  )
                                }
                                className={`h-[26px] px-2.5 rounded-full text-[11px] font-medium border-0 cursor-pointer ${pillColor(
                                  projStatus
                                )}`}
                              >
                                <option value="Idea">Idea</option>
                                <option value="Planning">Planning</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Completed">Completed</option>
                                <option value="Cancelled">Cancelled</option>
                              </select>
                              <select
                                aria-label="Funding status"
                                value={fundingStatus}
                                disabled={busyId === p.id}
                                onChange={(e) =>
                                  void handleFieldChange(
                                    "Projects, Programmes and Events",
                                    p,
                                    { "Funding Status": e.target.value },
                                    "Funding status updated"
                                  )
                                }
                                className={`h-[26px] px-2.5 rounded-full text-[11px] font-medium border-0 cursor-pointer ${
                                  fundingStatus.toLowerCase().includes("unfunded")
                                    ? "bg-[#fdd3cd] text-[#b01601]"
                                    : "bg-[#d0f4d8] text-[#0f6220]"
                                }`}
                              >
                                <option value="Confirmed Sponsorship">Confirmed Sponsorship</option>
                                <option value="Self-Funded">Self-Funded</option>
                                <option value="Unfunded — Needs Sponsor">Unfunded — Needs Sponsor</option>
                              </select>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <button
                                type="button"
                                disabled={busyId === p.id}
                                onClick={() => {
                                  const spent = window.prompt(
                                    "Actual expenditure (EGP, optional):",
                                    actualSpend || ""
                                  );
                                  if (spent === null) return;
                                  const outcomes = window.prompt(
                                    "Post-event outcomes / attendance:",
                                    readField(p, "Outcomes") || ""
                                  );
                                  if (outcomes === null) return;
                                  const lessons = window.prompt(
                                    "Lessons learned (optional):",
                                    readField(p, "Lessons Learned") || ""
                                  );
                                  if (lessons === null) return;
                                  void handleFieldChange(
                                    "Projects, Programmes and Events",
                                    p,
                                    {
                                      ...(spent.trim()
                                        ? { "Actual Expenditure": Number(spent.trim()) }
                                        : {}),
                                      ...(outcomes.trim() ? { Outcomes: outcomes.trim() } : {}),
                                      ...(lessons.trim()
                                        ? { "Lessons Learned": lessons.trim() }
                                        : {}),
                                      Status: "Completed",
                                    },
                                    "Event outcomes & expenditure saved"
                                  );
                                }}
                                className="font-medium text-[var(--ds-text-active)] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                              >
                                Log outcomes
                              </button>
                              <button
                                type="button"
                                disabled={busyId === p.id}
                                onClick={async () => {
                                  const mediaSchema =
                                    bundle.schemasByTitle[
                                      "Media, Announcements and Communications"
                                    ];
                                  if (!mediaSchema) {
                                    showToast("Media queue schema not available");
                                    return;
                                  }
                                  setBusyId(p.id);
                                  try {
                                    const name =
                                      readField(p, "Project / Event Name") || "Union Event";
                                    await createTypedRecord(workspaceId, mediaSchema, name, {
                                      "Content Category": "Events",
                                      "Approval Status": "Awaiting Approval",
                                      "Production Stage": "Idea",
                                      Platform: ["Website", "Instagram", "WhatsApp Channels"],
                                      "Draft Date": {
                                        start: new Date().toISOString().slice(0, 10),
                                        end: null,
                                      },
                                      Content: readField(p, "Description") || "",
                                    });
                                    showToast("Announcement draft sent to PRO & Presidency");
                                  } catch (err) {
                                    showToast(
                                      err instanceof Error
                                        ? err.message
                                        : "Could not request announcement"
                                    );
                                  } finally {
                                    setBusyId(null);
                                  }
                                }}
                                className="font-medium text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                              >
                                Request PRO promo
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>
          ) : tab === "tryouts" ? (
            <section className="space-y-4">
              <h2
                className="m-0 text-[22px] font-medium"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                Sports Teams &amp; Athlete Tryouts
              </h2>
              <SportsTryoutsPanel workspaceId={workspaceId} />
            </section>
          ) : tab === "matches" ? (
            <section className="space-y-4">
              <h2
                className="m-0 text-[22px] font-medium"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                Tournament Fixtures &amp; Results
              </h2>
              <SportsMatchesPanel workspaceId={workspaceId} />
            </section>
          ) : tab === "academic_support" ? (
            <section className="space-y-4">
              <h2
                className="m-0 text-[22px] font-medium"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                University Representatives &amp; Academic Intake
              </h2>
              <CampusRepsAndEscalationsPanel workspaceId={workspaceId} />
            </section>
          ) : tab === "universities" ? (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Egyptian Universities ({universities.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateKind("university")}
                  className={getButtonClasses({
                    variant: "primary",
                    size: "md",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Plus size={15} />
                  <span>Add university</span>
                </button>
              </div>

              {/* Census Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">Mapped Institutions</div>
                  <div className="mt-1 text-[22px] font-semibold tabular-nums">
                    {universities.length}
                  </div>
                </div>
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">Verified Censuses</div>
                  <div className="mt-1 text-[22px] font-semibold text-[#0f6220] tabular-nums">
                    {
                      universities.filter(
                        (u) => readField(u, "Population Verification Status") === "Verified"
                      ).length
                    }
                  </div>
                </div>
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">Est. Nigerian Students</div>
                  <div className="mt-1 text-[22px] font-semibold tabular-nums">
                    {universities
                      .reduce(
                        (sum, u) =>
                          sum + (Number(readField(u, "Estimated Nigerian Student Population")) || 0),
                        0
                      )
                      .toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Search & Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={univSearch}
                  onChange={(e) => setUnivSearch(e.target.value)}
                  placeholder="Search university or rep..."
                  className="h-[36px] w-full sm:w-[210px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                />
                <select
                  aria-label="Filter universities by city"
                  value={univCityFilter}
                  onChange={(e) => setUnivCityFilter(e.target.value)}
                  className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                >
                  <option value="ALL">All cities</option>
                  {["Cairo", "Giza", "Alexandria", "Mansoura", "Tanta", "Zagazig", "Assiut", "Beni Suef", "Ismailia", "Other"].map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
                <select
                  aria-label="Filter by verification status"
                  value={univVerifyFilter}
                  onChange={(e) => setUnivVerifyFilter(e.target.value)}
                  className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                >
                  <option value="ALL">All verification statuses</option>
                  <option value="Verified">Verified</option>
                  <option value="Partially Verified">Partially Verified</option>
                  <option value="Unverified">Unverified</option>
                  <option value="Needs Update">Needs Update</option>
                </select>
              </div>

              {universities.length === 0 ? (
                <EmptyState
                  title="No universities added yet"
                  description="Record Egyptian universities, Nigerian student reps, and campus challenges."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {universities
                    .filter((u) => {
                      const loc = readField(u, "University Location") || "Cairo";
                      const ver = readField(u, "Population Verification Status") || "Unverified";
                      if (univCityFilter !== "ALL" && loc !== univCityFilter) return false;
                      if (univVerifyFilter !== "ALL" && ver !== univVerifyFilter) return false;
                      const q = univSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        readField(u, "University Name").toLowerCase().includes(q) ||
                        readField(u, "Nigerian Student Representative").toLowerCase().includes(q)
                      );
                    })
                    .map((u) => {
                      const verStatus =
                        readField(u, "Population Verification Status") || "Unverified";
                      const relStatus =
                        readField(u, "Institutional Relationship Status") || "Not Initiated";
                      return (
                        <div
                          key={u.id}
                          className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-2.5"
                        >
                          <div className="text-[12px] text-[var(--ds-text-active)] font-medium">
                            {readField(u, "University Location") || "Egypt"} ·{" "}
                            {readField(u, "University Type") || "University"}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDetailItem({
                                kind: "University",
                                dbTitle:
                                  "Egyptian Universities and Nigerian Student Representation",
                                row: u,
                              })
                            }
                            className="text-left bg-transparent border-0 p-0 cursor-pointer text-[15px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                          >
                            {readField(u, "University Name") || "University"}
                          </button>
                          <div className="text-[12px] text-[var(--ds-text-muted)]">
                            Rep:{" "}
                            {readField(u, "Nigerian Student Representative") ||
                              "Unassigned"}
                            {readField(u, "Estimated Nigerian Student Population")
                              ? ` · ~${readField(
                                  u,
                                  "Estimated Nigerian Student Population"
                                )} students`
                              : ""}
                          </div>
                          <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex flex-wrap items-center justify-between gap-1.5">
                            <select
                              aria-label="Verification status"
                              value={verStatus}
                              disabled={busyId === u.id}
                              onChange={(e) =>
                                void handleFieldChange(
                                  "Egyptian Universities and Nigerian Student Representation",
                                  u,
                                  {
                                    "Population Verification Status": e.target.value,
                                    "Date Last Verified": {
                                      start: new Date().toISOString().slice(0, 10),
                                      end: null,
                                    },
                                  },
                                  "Census verification updated"
                                )
                              }
                              className={`h-[26px] px-2 rounded-full text-[11px] font-medium border-0 cursor-pointer ${pillColor(
                                verStatus
                              )}`}
                            >
                              <option value="Unverified">Unverified</option>
                              <option value="Partially Verified">Partially Verified</option>
                              <option value="Verified">Verified</option>
                              <option value="Needs Update">Needs Update</option>
                            </select>
                            <select
                              aria-label="Relationship status"
                              value={relStatus}
                              disabled={busyId === u.id}
                              onChange={(e) =>
                                void handleFieldChange(
                                  "Egyptian Universities and Nigerian Student Representation",
                                  u,
                                  { "Institutional Relationship Status": e.target.value },
                                  "Relationship status updated"
                                )
                              }
                              className="h-[26px] px-2 rounded-full text-[11px] font-medium border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)]"
                            >
                              <option value="Not Initiated">Not Initiated</option>
                              <option value="Initial Outreach">Initial Outreach</option>
                              <option value="Active Contact">Active Contact</option>
                              <option value="Established Partnership">Established Partnership</option>
                              <option value="Requires Follow-up">Requires Follow-up</option>
                            </select>
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() => {
                                const pop = window.prompt(
                                  `Update estimated Nigerian student count for ${readField(u, "University Name")}:`,
                                  readField(u, "Estimated Nigerian Student Population") || ""
                                );
                                if (pop === null) return;
                                const rep = window.prompt(
                                  "Update Nigerian Student Representative name:",
                                  readField(u, "Nigerian Student Representative") || ""
                                );
                                if (rep === null) return;
                                void handleFieldChange(
                                  "Egyptian Universities and Nigerian Student Representation",
                                  u,
                                  {
                                    "Estimated Nigerian Student Population": pop.trim()
                                      ? Number(pop.trim())
                                      : null,
                                    "Nigerian Student Representative": rep.trim(),
                                    "Date Last Verified": {
                                      start: new Date().toISOString().slice(0, 10),
                                      end: null,
                                    },
                                  },
                                  "University census updated"
                                );
                              }}
                              className="text-[11px] font-medium text-[var(--ds-text-active)] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                            >
                              Update census
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>
          ) : tab === "website" ? (
            <ProPublishingStudio
              workspaceId={workspaceId}
              authorName={executiveName || "PRO"}
            />
          ) : tab === "media" ? (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Media &amp; Production Pipeline ({media.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter media by approval"
                    value={mediaApprovalFilter}
                    onChange={(e) => setMediaApprovalFilter(e.target.value)}
                    className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                  >
                    <option value="ALL">All approvals</option>
                    <option value="Draft">Draft</option>
                    <option value="Awaiting Approval">Awaiting Approval</option>
                    <option value="Approved">Approved</option>
                    <option value="Revision Requested">Revision Requested</option>
                  </select>
                  <select
                    aria-label="Filter media by production stage"
                    value={mediaStageFilter}
                    onChange={(e) => setMediaStageFilter(e.target.value)}
                    className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                  >
                    <option value="ALL">All stages</option>
                    <option value="Idea">Idea</option>
                    <option value="Filming">Filming</option>
                    <option value="Editing">Editing</option>
                    <option value="Ready">Ready</option>
                    <option value="Posted">Posted</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setCreateKind("media")}
                    className={getButtonClasses({
                      variant: "primary",
                      size: "md",
                    })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    <Plus size={15} />
                    <span>Draft announcement</span>
                  </button>
                </div>
              </div>
              {media.length === 0 ? (
                <EmptyState
                  title="No announcement drafts"
                  description="Draft an official announcement, video reel, or update for Presidential review and multi-platform posting."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {media
                    .filter((m) => {
                      const ap = readField(m, "Approval Status") || "Draft";
                      const stg = readField(m, "Production Stage") || "Idea";
                      if (mediaApprovalFilter !== "ALL" && ap !== mediaApprovalFilter) {
                        return false;
                      }
                      if (mediaStageFilter !== "ALL" && stg !== mediaStageFilter) {
                        return false;
                      }
                      return true;
                    })
                    .map((m) => {
                      const approval = readField(m, "Approval Status") || "Draft";
                      const stage = readField(m, "Production Stage") || "Idea";
                      const pubStatus = readField(m, "Status") || "Idea";
                      const platforms = readField(m, "Platform");
                      const execTagged = Boolean(m.values["Executives Tagged"]);
                      const privacyOk = Boolean(m.values["Female-Event Privacy Verified"]);
                      const pubUrl = readField(m, "Published URL");
                      return (
                        <div
                          key={m.id}
                          className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-[12px] text-[var(--ds-text-muted)]">
                                {readField(m, "Content Category") || "Announcement"}
                                {platforms ? ` · ${platforms}` : ""}
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setDetailItem({
                                    kind: "Announcement",
                                    dbTitle: "Media, Announcements and Communications",
                                    row: m,
                                  })
                                }
                                className="mt-1 text-left bg-transparent border-0 p-0 cursor-pointer text-[16px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                              >
                                {readField(m, "Content Title") || "Untitled"}
                              </button>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${pillColor(
                                approval
                              )}`}
                            >
                              {approval}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--ds-text-secondary)]">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={execTagged}
                                disabled={busyId === m.id}
                                onChange={(e) =>
                                  void handleFieldChange(
                                    "Media, Announcements and Communications",
                                    m,
                                    { "Executives Tagged": e.target.checked },
                                    "Updated tagging check"
                                  )
                                }
                              />
                              <span>Execs tagged</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={privacyOk}
                                disabled={busyId === m.id}
                                onChange={(e) =>
                                  void handleFieldChange(
                                    "Media, Announcements and Communications",
                                    m,
                                    { "Female-Event Privacy Verified": e.target.checked },
                                    "Updated privacy verification"
                                  )
                                }
                              />
                              <span>Female-event privacy OK</span>
                            </label>
                          </div>

                          <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <select
                                aria-label="Production stage"
                                value={stage}
                                disabled={busyId === m.id}
                                onChange={(e) =>
                                  void handleFieldChange(
                                    "Media, Announcements and Communications",
                                    m,
                                    { "Production Stage": e.target.value },
                                    "Production stage updated"
                                  )
                                }
                                className="h-[28px] px-2.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[11px] font-medium"
                              >
                                <option value="Idea">Stage: Idea</option>
                                <option value="Filming">Stage: Filming</option>
                                <option value="Editing">Stage: Editing</option>
                                <option value="Ready">Stage: Ready</option>
                                <option value="Posted">Stage: Posted</option>
                              </select>
                              <select
                                aria-label="Media status"
                                value={pubStatus}
                                disabled={busyId === m.id}
                                onChange={(e) =>
                                  void handleFieldChange(
                                    "Media, Announcements and Communications",
                                    m,
                                    { Status: e.target.value },
                                    "Status updated"
                                  )
                                }
                                className={`h-[28px] px-2.5 rounded-full text-[11px] font-medium border-0 cursor-pointer ${pillColor(
                                  pubStatus
                                )}`}
                              >
                                <option value="Idea">Idea</option>
                                <option value="Drafting">Drafting</option>
                                <option value="Published">Published</option>
                              </select>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === m.id}
                                onClick={() => {
                                  const nextUrl = window.prompt(
                                    "Enter published post URL (Instagram, YouTube, TikTok, etc.):",
                                    pubUrl
                                  );
                                  if (nextUrl === null) return;
                                  void handleFieldChange(
                                    "Media, Announcements and Communications",
                                    m,
                                    { "Published URL": nextUrl.trim() },
                                    "Published URL saved"
                                  );
                                }}
                                className={getButtonClasses({
                                  variant: "outline",
                                  size: "sm",
                                })}
                                style={{ borderRadius: "var(--ds-btn-radius)" }}
                              >
                                {pubUrl ? "Edit URL" : "Set URL"}
                              </button>
                              {approval === "Approved" && pubStatus !== "Published" ? (
                                <button
                                  type="button"
                                  disabled={busyId === m.id}
                                  onClick={() => void handlePublishMediaToWebsite(m)}
                                  className={getButtonClasses({
                                    variant: "primary",
                                    size: "sm",
                                  })}
                                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                                >
                                  Publish to website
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
          ) : tab === "ledger" ? (
            <FinanceLedgerPanel
              workspaceId={workspaceId}
              financeSchema={bundle.schemasByTitle["Finance and Budget Records"]}
              transactions={transactions}
              financeSummary={bundle.financeSummary}
              financeTotals={financeTotals}
              pledgesSummary={bundle.pledgesSummary}
              busyId={busyId}
              onRecordNew={() => setCreateKind("transaction")}
              onOpenReportBuilder={() => setTab("reports")}
              onOpenDetail={(tx) =>
                setDetailItem({
                  kind: "Transaction",
                  dbTitle: "Finance and Budget Records",
                  row: tx,
                })
              }
              onFieldChange={handleFieldChange}
              onRefresh={() => void refresh()}
            />
          ) : tab === "collections" ? (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex p-1 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]">
                  {(
                    [
                      { id: "pledges", label: "Donation Pledges" },
                      { id: "debts", label: "Inherited Debts" },
                      { id: "id_cards", label: "ID Card Proofs" },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setFinanceCollectionsTab(sub.id)}
                      className={`h-[30px] px-3.5 rounded-full text-[12px] font-medium border-0 cursor-pointer transition-colors ${
                        financeCollectionsTab === sub.id
                          ? "bg-[var(--ds-bg-surface)] text-[var(--ds-text-primary)] shadow-xs"
                          : "bg-transparent text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]"
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              </div>
              {financeCollectionsTab === "pledges" ? (
                <DonationPledgesPanel workspaceId={workspaceId} />
              ) : financeCollectionsTab === "debts" ? (
                <InheritedDebtPanel workspaceId={workspaceId} />
              ) : (
                <IdCardManagementPanel workspaceId={workspaceId} />
              )}
            </section>
          ) : tab === "pledges" ? (
            <DonationPledgesPanel workspaceId={workspaceId} />
          ) : tab === "contacts" ? (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Partner &amp; Institutional Outreach ({contacts.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateKind("contact")}
                  className={getButtonClasses({
                    variant: "primary",
                    size: "md",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Plus size={15} />
                  <span>Add contact</span>
                </button>
              </div>

              {/* Outreach Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">Total Partners</div>
                  <div className="mt-1 text-[20px] font-semibold tabular-nums">
                    {contacts.length}
                  </div>
                </div>
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">Active</div>
                  <div className="mt-1 text-[20px] font-semibold text-[#0f6220] tabular-nums">
                    {contacts.filter((c) => readField(c, "Relationship Status") === "Active").length}
                  </div>
                </div>
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">Follow-ups Due</div>
                  <div className="mt-1 text-[20px] font-semibold text-[#a16c00] tabular-nums">
                    {
                      contacts.filter((c) => {
                        const st = readField(c, "Relationship Status");
                        const nextDue = readField(c, "Next Follow-up Date").slice(0, 10);
                        const today = new Date().toISOString().slice(0, 10);
                        return st === "Follow-up Required" || (nextDue && nextDue <= today);
                      }).length
                    }
                  </div>
                </div>
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">July Conference / Diplomatic</div>
                  <div className="mt-1 text-[20px] font-semibold tabular-nums">
                    {
                      contacts.filter((c) => {
                        const tr = readField(c, "Outreach Track");
                        return tr && tr !== "General Partner";
                      }).length
                    }
                  </div>
                </div>
              </div>

              {/* Search & Outreach Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={contactSearch}
                  onChange={(e) => setContactSearch(e.target.value)}
                  placeholder="Search org or contact..."
                  className="h-[36px] w-full sm:w-[195px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                />
                <select
                  aria-label="Filter by organisation type"
                  value={contactTypeFilter}
                  onChange={(e) => setContactTypeFilter(e.target.value)}
                  className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                >
                  <option value="ALL">All types</option>
                  {[
                    "Nigerian Diplomatic Representation",
                    "Egyptian Universities",
                    "African Student Associations",
                    "Educational Organisations",
                    "Government Institutions",
                    "NGOs",
                    "Businesses",
                    "Other Relevant Organisations",
                  ].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by outreach track"
                  value={contactTrackFilter}
                  onChange={(e) => setContactTrackFilter(e.target.value)}
                  className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                >
                  <option value="ALL">All tracks</option>
                  <option value="General Partner">General Partner</option>
                  <option value="Embassy & Consular Visitation">Embassy &amp; Consular Visitation</option>
                  <option value="Al-Azhar Visitation">Al-Azhar Visitation</option>
                  <option value="Residency Queue Proposal">Residency Queue Proposal</option>
                  <option value="July AI Conference Outreach">July AI Conference Outreach</option>
                </select>
                <select
                  aria-label="Filter by relationship status"
                  value={contactStatusFilter}
                  onChange={(e) => setContactStatusFilter(e.target.value)}
                  className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                >
                  <option value="ALL">All statuses</option>
                  <option value="Active">Active</option>
                  <option value="Prospective">Prospective</option>
                  <option value="Follow-up Required">Follow-up Required</option>
                  <option value="Dormant">Dormant</option>
                </select>
              </div>

              {contacts.length === 0 ? (
                <EmptyState
                  title="No partner contacts yet"
                  description="Keep Nigerian embassy, Al-Azhar, ministry, conference speaker, and NGO contacts organized in one place."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {contacts
                    .filter((c) => {
                      const type = readField(c, "Organisation Type") || "";
                      const track = readField(c, "Outreach Track") || "General Partner";
                      const st = readField(c, "Relationship Status") || "Active";
                      if (contactTypeFilter !== "ALL" && type !== contactTypeFilter) return false;
                      if (contactTrackFilter !== "ALL" && track !== contactTrackFilter) return false;
                      if (contactStatusFilter !== "ALL" && st !== contactStatusFilter) return false;
                      const q = contactSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        readField(c, "Organisation Name").toLowerCase().includes(q) ||
                        readField(c, "Contact Person").toLowerCase().includes(q)
                      );
                    })
                    .map((c) => {
                      const relStatus = readField(c, "Relationship Status") || "Active";
                      const stage = readField(c, "Outreach Stage") || "Identified";
                      const track = readField(c, "Outreach Track") || "General Partner";
                      const nextFollowUp = readField(c, "Next Follow-up Date").slice(0, 10);
                      const todayIso = new Date().toISOString().slice(0, 10);
                      const isDue = Boolean(nextFollowUp && nextFollowUp <= todayIso);
                      return (
                        <div
                          key={c.id}
                          className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-[var(--ds-text-active)] font-medium truncate">
                              {track}
                            </span>
                            <span className="text-[11px] text-[var(--ds-text-muted)] truncate">
                              {readField(c, "Organisation Type") || "Partner"}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDetailItem({
                                kind: "Partner Contact",
                                dbTitle: "Institutional Relations and Contacts",
                                row: c,
                              })
                            }
                            className="text-left bg-transparent border-0 p-0 cursor-pointer text-[15px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                          >
                            {readField(c, "Organisation Name") || "Organisation"}
                          </button>
                          <div className="text-[12px] text-[var(--ds-text-muted)] space-y-0.5">
                            <div>
                              {readField(c, "Contact Person") || "No contact person"}
                              {readField(c, "Official Position")
                                ? ` · ${readField(c, "Official Position")}`
                                : ""}
                            </div>
                            {nextFollowUp ? (
                              <div className={isDue ? "text-[#b01601] font-medium" : ""}>
                                Next follow-up: {nextFollowUp} {isDue ? "(Due)" : ""}
                              </div>
                            ) : null}
                          </div>

                          <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex flex-wrap items-center justify-between gap-1.5">
                            <select
                              aria-label="Relationship status"
                              value={relStatus}
                              disabled={busyId === c.id}
                              onChange={(e) =>
                                void handleFieldChange(
                                  "Institutional Relations and Contacts",
                                  c,
                                  { "Relationship Status": e.target.value },
                                  "Relationship status updated"
                                )
                              }
                              className={`h-[26px] px-2 rounded-full text-[11px] font-medium border-0 cursor-pointer ${pillColor(
                                relStatus
                              )}`}
                            >
                              <option value="Active">Active</option>
                              <option value="Prospective">Prospective</option>
                              <option value="Follow-up Required">Follow-up Required</option>
                              <option value="Dormant">Dormant</option>
                            </select>
                            <select
                              aria-label="Outreach stage"
                              value={stage}
                              disabled={busyId === c.id}
                              onChange={(e) =>
                                void handleFieldChange(
                                  "Institutional Relations and Contacts",
                                  c,
                                  { "Outreach Stage": e.target.value },
                                  "Outreach stage updated"
                                )
                              }
                              className="h-[26px] px-2 rounded-full text-[11px] font-medium border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)]"
                            >
                              <option value="Identified">Identified</option>
                              <option value="Initial Letter Sent">Letter Sent</option>
                              <option value="Follow-up Scheduled">Follow-up</option>
                              <option value="Meeting Confirmed">Meeting Confirmed</option>
                              <option value="Active Partnership / Confirmed">Confirmed</option>
                              <option value="Completed">Completed</option>
                            </select>
                            <button
                              type="button"
                              disabled={busyId === c.id}
                              onClick={() => {
                                const note = window.prompt(
                                  `Log correspondence / follow-up for ${readField(c, "Organisation Name")}:`,
                                  ""
                                );
                                if (note === null) return;
                                const nextDate = window.prompt(
                                  "Next follow-up date (YYYY-MM-DD, optional):",
                                  nextFollowUp
                                );
                                if (nextDate === null) return;
                                const prevCorr = readField(c, "Related Correspondence");
                                const stamp = new Date().toISOString().slice(0, 10);
                                const updatedCorr = note.trim()
                                  ? `${stamp}: ${note.trim()}${prevCorr ? `\n${prevCorr}` : ""}`
                                  : prevCorr;
                                void handleFieldChange(
                                  "Institutional Relations and Contacts",
                                  c,
                                  {
                                    "Last Contact Date": { start: stamp, end: null },
                                    ...(nextDate.trim()
                                      ? { "Next Follow-up Date": { start: nextDate.trim(), end: null } }
                                      : {}),
                                    ...(updatedCorr ? { "Related Correspondence": updatedCorr } : {}),
                                  },
                                  "Follow-up logged"
                                );
                              }}
                              className="text-[11px] font-medium text-[var(--ds-text-active)] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                            >
                              Log follow-up
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>
          ) : tab === "cases" ? (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Student Support Cases ({supportCases.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateKind("case")}
                  className={getButtonClasses({
                    variant: "primary",
                    size: "md",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Plus size={15} />
                  <span>New case</span>
                </button>
              </div>

              {/* Support Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">Total Cases</div>
                  <div className="mt-1 text-[20px] font-semibold tabular-nums">
                    {supportCases.length}
                  </div>
                </div>
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">Open Cases</div>
                  <div className="mt-1 text-[20px] font-semibold text-[#a16c00] tabular-nums">
                    {supportCases.filter(isOpenSupportCaseRow).length}
                  </div>
                </div>
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">Urgent / High</div>
                  <div className="mt-1 text-[20px] font-semibold text-[#b01601] tabular-nums">
                    {
                      supportCases.filter((sc) => {
                        const pr = readField(sc, "Priority");
                        return isOpenSupportCaseRow(sc) && (pr === "Urgent" || pr === "High");
                      }).length
                    }
                  </div>
                </div>
                <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]">
                  <div className="text-[12px] text-[var(--ds-text-muted)]">Resolved</div>
                  <div className="mt-1 text-[20px] font-semibold text-[#0f6220] tabular-nums">
                    {supportCases.filter((sc) => !isOpenSupportCaseRow(sc)).length}
                  </div>
                </div>
              </div>

              {/* Search & Case Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={caseSearch}
                  onChange={(e) => setCaseSearch(e.target.value)}
                  placeholder="Search case or summary..."
                  className="h-[36px] w-full sm:w-[205px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                />
                <select
                  aria-label="Filter cases by status"
                  value={caseStatusFilter}
                  onChange={(e) => setCaseStatusFilter(e.target.value)}
                  className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                >
                  <option value="ALL">All statuses</option>
                  <option value="OPEN">Open cases only</option>
                  <option value="Received">Received</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Assigned">Assigned</option>
                  <option value="Awaiting External Response">Awaiting External Response</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Closed">Closed</option>
                </select>
                <select
                  aria-label="Filter cases by priority"
                  value={casePriorityFilter}
                  onChange={(e) => setCasePriorityFilter(e.target.value)}
                  className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
                >
                  <option value="ALL">All priorities</option>
                  <option value="Urgent">Urgent</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>

              {supportCases.length === 0 ? (
                <EmptyState
                  title="No support cases open"
                  description="Student welfare, housing, and urgent support enquiries appear here."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {supportCases
                    .filter((sc) => {
                      const st = readField(sc, "Status") || "Received";
                      const prio = readField(sc, "Priority") || "Medium";
                      if (caseStatusFilter === "OPEN" && !isOpenSupportCaseRow(sc)) return false;
                      if (
                        caseStatusFilter !== "ALL" &&
                        caseStatusFilter !== "OPEN" &&
                        st !== caseStatusFilter
                      ) {
                        return false;
                      }
                      if (casePriorityFilter !== "ALL" && prio !== casePriorityFilter) return false;
                      const q = caseSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        readField(sc, "Case Reference").toLowerCase().includes(q) ||
                        readField(sc, "Description").toLowerCase().includes(q)
                      );
                    })
                    .map((sc) => {
                      const st = readField(sc, "Status") || "Received";
                      const prio = readField(sc, "Priority") || "Medium";
                      const nextFollowUp = readField(sc, "Next Follow-up Date").slice(0, 10);
                      const todayIso = new Date().toISOString().slice(0, 10);
                      const isDue = Boolean(
                        isOpenSupportCaseRow(sc) && nextFollowUp && nextFollowUp <= todayIso
                      );
                      return (
                        <div
                          key={sc.id}
                          className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12px] text-[var(--ds-text-muted)]">
                              {readField(sc, "Enquiry Category") || "Support"} ·{" "}
                              {readField(sc, "Confidentiality Level") || "Restricted"}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${pillColor(
                                prio
                              )}`}
                            >
                              {prio}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDetailItem({
                                kind: "Support Case",
                                dbTitle: "Student Enquiries and Support Cases",
                                row: sc,
                              })
                            }
                            className="text-left bg-transparent border-0 p-0 cursor-pointer text-[16px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                          >
                            {readField(sc, "Case Reference") || "Student Case"}
                          </button>
                          {readField(sc, "Description") ? (
                            <p className="m-0 text-[13px] text-[var(--ds-text-muted)] line-clamp-2">
                              {readField(sc, "Description")}
                            </p>
                          ) : null}
                          {nextFollowUp ? (
                            <div
                              className={`text-[12px] ${
                                isDue ? "text-[#b01601] font-medium" : "text-[var(--ds-text-muted)]"
                              }`}
                            >
                              Next follow-up: {nextFollowUp} {isDue ? "(Due)" : ""}
                            </div>
                          ) : null}
                          <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex flex-wrap items-center justify-between gap-2">
                            <select
                              aria-label="Update case status"
                              value={st}
                              disabled={busyId === sc.id}
                              onChange={(e) =>
                                void handleFieldChange(
                                  "Student Enquiries and Support Cases",
                                  sc,
                                  { Status: e.target.value },
                                  "Case status updated"
                                )
                              }
                              className={`h-[26px] px-2.5 rounded-full text-[11px] font-medium border-0 cursor-pointer ${pillColor(
                                st
                              )}`}
                            >
                              <option value="Received">Received</option>
                              <option value="Under Review">Under Review</option>
                              <option value="Assigned">Assigned</option>
                              <option value="Awaiting External Response">Awaiting External Response</option>
                              <option value="In Progress">In Progress</option>
                              <option value="Resolved">Resolved</option>
                              <option value="Closed">Closed</option>
                            </select>
                            {isOpenSupportCaseRow(sc) ? (
                              <button
                                type="button"
                                disabled={busyId === sc.id}
                                onClick={() => {
                                  const summary = window.prompt(
                                    `Enter resolution summary for "${readField(sc, "Case Reference") || "Case"}":`,
                                    readField(sc, "Resolution Summary") || ""
                                  );
                                  if (summary === null) return;
                                  void handleFieldChange(
                                    "Student Enquiries and Support Cases",
                                    sc,
                                    {
                                      "Resolution Summary": summary.trim(),
                                      Status: "Resolved",
                                      "Date Resolved": {
                                        start: new Date().toISOString().slice(0, 10),
                                        end: null,
                                      },
                                    },
                                    "Case marked resolved"
                                  );
                                }}
                                className={getButtonClasses({
                                  variant: "outline",
                                  size: "sm",
                                })}
                                style={{ borderRadius: "var(--ds-btn-radius)" }}
                              >
                                Log resolution
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>
          ) : tab === "capture" ? (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Secretariat Quick Capture ({captures.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateKind("capture")}
                  className={getButtonClasses({
                    variant: "primary",
                    size: "md",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Plus size={15} />
                  <span>Quick capture</span>
                </button>
              </div>
              {captures.length === 0 ? (
                <EmptyState
                  title="Quick Capture queue is clear"
                  description="Jot down incoming updates, messages, or tasks before assigning them to an office."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {captures.map((cap) => {
                    const st = readField(cap, "Processing Status") || "New";
                    return (
                      <div
                        key={cap.id}
                        className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] text-[var(--ds-text-active)] font-medium">
                            {readField(cap, "Information Category") || "Note"}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${pillColor(
                              st
                            )}`}
                          >
                            {st}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDetailItem({
                              kind: "Quick Capture",
                              dbTitle: "NSUE — Administrative Quick Capture",
                              row: cap,
                            })
                          }
                          className="text-left bg-transparent border-0 p-0 cursor-pointer text-[16px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                        >
                          {readField(cap, "Capture Title") || "Untitled Note"}
                        </button>
                        {readField(cap, "Raw Information") ? (
                          <p className="m-0 text-[13px] text-[var(--ds-text-muted)] line-clamp-2">
                            {readField(cap, "Raw Information")}
                          </p>
                        ) : null}
                        <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setAssignPrefill({
                                title: readField(cap, "Capture Title") || "",
                                notes: readField(cap, "Raw Information") || "",
                              });
                              setAssignOpen(true);
                            }}
                            className={getButtonClasses({
                              variant: "primary",
                              size: "sm",
                            })}
                            style={{ borderRadius: "var(--ds-btn-radius)" }}
                          >
                            <ClipboardCheck size={13} />
                            <span>Convert to task</span>
                          </button>
                          {st !== "Processed" ? (
                            <button
                              type="button"
                              onClick={() =>
                                void handleFieldChange(
                                  "NSUE — Administrative Quick Capture",
                                  cap,
                                  { "Processing Status": "Processed" },
                                  "Marked as processed"
                                )
                              }
                              className={getButtonClasses({
                                variant: "secondary",
                                size: "sm",
                              })}
                              style={{ borderRadius: "var(--ds-btn-radius)" }}
                            >
                              Mark processed
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ) : tab === "operations" ? (
            <section className="space-y-4">
              <h2
                className="m-0 text-[22px] font-medium"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                Secretariat Daily Operations & Inventory
              </h2>
              <SecretariatOpsPanel
                workspaceId={workspaceId}
                executiveName={executiveName}
              />
            </section>
          ) : tab === "id_cards" ? (
            <section className="space-y-4">
              <h2
                className="m-0 text-[22px] font-medium"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                Student Identity Card Applications &amp; InstaPay Proofs
              </h2>
              <IdCardManagementPanel workspaceId={workspaceId} />
            </section>
          ) : tab === "rentals" ? (
            <section className="space-y-4">
              <h2
                className="m-0 text-[22px] font-medium"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                Secretariat Hall Rentals &amp; Monthly Quota Tracker
              </h2>
              <SecretariatRentalsPanel workspaceId={workspaceId} />
            </section>
          ) : tab === "portals" ? (
            <section className="space-y-4">
              <h2
                className="m-0 text-[22px] font-medium"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                Business Directory (100 EGP/mo) &amp; Freelancing Hub Moderation
              </h2>
              <DirectoryAndFreelancePanel workspaceId={workspaceId} />
            </section>
          ) : tab === "debts" ? (
            <section className="space-y-4">
              <h2
                className="m-0 text-[22px] font-medium"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                Inherited Union Debt Ledger
              </h2>
              <InheritedDebtPanel workspaceId={workspaceId} />
            </section>
          ) : tab === "intake" ? (
            <section className="space-y-4">
              <h2
                className="m-0 text-[22px] font-medium"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                Student Feedback & Escalation Intake
              </h2>
              <SupportIntakeQueuePanel workspaceId={workspaceId} />
            </section>
          ) : tab === "conference_concerns" ? (
            <section className="space-y-4">
              <h2
                className="m-0 text-[22px] font-medium"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                West African Students&apos; Conference 2026 — Student Concerns
              </h2>
              <WestAfricanConferenceConcernsPanel workspaceId={workspaceId} />
            </section>
          ) : tab === "handover" ? (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2
                  className="m-0 text-[22px] font-medium"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Handover Register ({handover.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateKind("handover")}
                  className={getButtonClasses({
                    variant: "primary",
                    size: "md",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Plus size={15} />
                  <span>Add handover</span>
                </button>
              </div>
              {handover.length === 0 ? (
                <EmptyState
                  title="No handover records yet"
                  description="Track documents, accounts, and assets transferred between administrations."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {handover.map((h) => {
                    const transferStatus =
                      readField(h, "Account and Access Transfer Status") || "In Progress";
                    return (
                      <div
                        key={h.id}
                        className="p-5 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-2.5"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setDetailItem({
                              kind: "Handover Record",
                              dbTitle: "Handover Register",
                              row: h,
                            })
                          }
                          className="text-left bg-transparent border-0 p-0 cursor-pointer text-[16px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                        >
                          {readField(h, "Handover Record") || "Handover"}
                        </button>
                        <div className="text-[12px] text-[var(--ds-text-muted)]">
                          {readField(h, "Outgoing Executive") || "Outgoing"} →{" "}
                          {readField(h, "Incoming Executive") || "Incoming"}
                        </div>
                        <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex items-center justify-between gap-2">
                          <select
                            aria-label="Handover transfer status"
                            value={transferStatus}
                            disabled={busyId === h.id}
                            onChange={(e) =>
                              void handleFieldChange(
                                "Handover Register",
                                h,
                                { "Account and Access Transfer Status": e.target.value },
                                "Handover status updated"
                              )
                            }
                            className={`h-[28px] px-2.5 rounded-full text-[11px] font-medium border-0 cursor-pointer ${pillColor(
                              transferStatus
                            )}`}
                          >
                            <option value="In Progress">In Progress</option>
                            <option value="Completed">Completed</option>
                            <option value="Verified">Verified</option>
                          </select>
                          <span className="text-[11px] text-[var(--ds-text-muted)]">
                            {readField(h, "Handover Date") || ""}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ) : (
            <section
              className={
                roleKey === "general_secretary"
                  ? "grid grid-cols-1 lg:grid-cols-2 gap-6"
                  : "space-y-4"
              }
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h2
                    className="m-0 text-[20px] font-medium"
                    style={{ fontFamily: "var(--ds-font-display)" }}
                  >
                    Union Meeting Schedule ({meetings.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setCreateKind("meeting")}
                    className={getButtonClasses({
                      variant: "primary",
                      size: "sm",
                      className: "h-[34px] px-3.5",
                    })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    <Plus size={14} />
                    <span>Schedule meeting</span>
                  </button>
                </div>
                {meetings.length === 0 ? (
                  <EmptyState
                    title="No meetings scheduled yet"
                    description="Schedule a meeting so all union members can see the date, time, and link."
                  />
                ) : (
                  <div
                    className={
                      roleKey === "general_secretary"
                        ? "space-y-3"
                        : "grid grid-cols-1 md:grid-cols-2 gap-4"
                    }
                  >
                    {meetings.map((m) => {
                      const mtgStatus = readField(m, "Approval Status") || "Draft";
                      return (
                        <div
                          key={m.id}
                          className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-[12px]">
                            <span className="font-medium text-[var(--ds-text-active)]">
                              {readField(m, "Meeting Type") || "Meeting"}
                            </span>
                            <span className="text-[var(--ds-text-muted)] tabular-nums">
                              {readField(m, "Meeting Date") || "Date TBD"}
                              {readField(m, "Start Time")
                                ? ` · ${readField(m, "Start Time")}`
                                : ""}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDetailItem({
                                kind: "Meeting",
                                dbTitle: "Meetings and Minutes",
                                row: m,
                              })
                            }
                            className="text-left bg-transparent border-0 p-0 cursor-pointer text-[15px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                          >
                            {readField(m, "Meeting Title") || "Meeting"}
                          </button>
                          {readField(m, "Location / Meeting Link") ? (
                            <div className="text-[12px] text-[var(--ds-text-muted)]">
                              {readField(m, "Location / Meeting Link")}
                            </div>
                          ) : null}

                          {roleKey === "general_secretary" ? (
                            <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex flex-wrap items-center justify-between gap-2">
                              <select
                                aria-label="Meeting approval status"
                                value={mtgStatus}
                                disabled={busyId === m.id}
                                onChange={(e) =>
                                  void handleFieldChange(
                                    "Meetings and Minutes",
                                    m,
                                    { "Approval Status": e.target.value },
                                    "Meeting status updated"
                                  )
                                }
                                className={`h-[26px] px-2.5 rounded-full text-[11px] font-medium border-0 cursor-pointer ${pillColor(
                                  mtgStatus
                                )}`}
                              >
                                <option value="Draft">Draft</option>
                                <option value="Awaiting Approval">Awaiting Approval</option>
                                <option value="Approved">Approved</option>
                                <option value="Rejected">Rejected</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  const existing = readField(m, "Discussion Summary") || "";
                                  const next = window.prompt(
                                    `Record minutes / discussion summary for "${readField(m, "Meeting Title") || "Meeting"}":`,
                                    existing
                                  );
                                  if (next === null) return;
                                  void handleFieldChange(
                                    "Meetings and Minutes",
                                    m,
                                    {
                                      "Discussion Summary": next.trim(),
                                      "Approval Status": "Awaiting Approval",
                                    },
                                    "Minutes saved"
                                  );
                                }}
                                className={getButtonClasses({
                                  variant: "outline",
                                  size: "sm",
                                })}
                                style={{ borderRadius: "var(--ds-btn-radius)" }}
                              >
                                Record minutes
                              </button>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {roleKey === "general_secretary" ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h2
                      className="m-0 text-[20px] font-medium"
                      style={{ fontFamily: "var(--ds-font-display)" }}
                    >
                      Decisions ({decisions.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setCreateKind("decision")}
                      className={getButtonClasses({
                        variant: "secondary",
                        size: "sm",
                        className: "h-[34px] px-3.5",
                      })}
                      style={{ borderRadius: "var(--ds-btn-radius)" }}
                    >
                      <Plus size={14} />
                      <span>New decision</span>
                    </button>
                  </div>
                  {decisions.length === 0 ? (
                    <EmptyState
                      title="No decisions recorded"
                      description="Council resolutions appear here."
                    />
                  ) : (
                    decisions.map((d) => (
                      <div
                        key={d.id}
                        className="p-4 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setDetailItem({
                              kind: "Decision",
                              dbTitle: "Decisions and Resolutions Register",
                              row: d,
                            })
                          }
                          className="text-left bg-transparent border-0 p-0 cursor-pointer text-[15px] font-medium text-[var(--ds-text-primary)] hover:text-[var(--ds-text-active)]"
                        >
                          {readField(d, "Decision Title") || "Decision"}
                        </button>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${pillColor(
                            readField(d, "Approval Status") || "Draft"
                          )}`}
                        >
                          {readField(d, "Approval Status") || "Draft"}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              ) : null}
            </section>
          )}
        </div>
      </main>

      <ExecutiveCreateModals
        kind={createKind}
        workspaceId={workspaceId}
        schemasByTitle={bundle.schemasByTitle}
        defaultOfficeLabel={meta.reportOfficeLabel}
        defaultCategory={meta.projectCategory}
        onClose={() => setCreateKind(null)}
        onCreated={() => void refresh()}
      />

      <AssignTaskModal
        open={assignOpen}
        workspaceId={workspaceId}
        assignedByName={executiveName || "General Secretary"}
        initialTitle={assignPrefill?.title}
        initialNotes={assignPrefill?.notes}
        onClose={() => {
          setAssignOpen(false);
          setAssignPrefill(null);
        }}
        onAssigned={() => void refresh()}
      />

      <SettingsMembersModal
        open={teamOpen}
        onClose={() => setTeamOpen(false)}
      />

      {/* Detail Modal */}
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
                  if (prop.type === "file") {
                    const files = getTransactionReceipts(detailItem.row);
                    if (files.length === 0) return null;
                    return (
                      <div
                        key={prop.id}
                        className="py-2 border-b border-[var(--ds-border-hairline)] last:border-b-0"
                      >
                        <div className="text-[11px] font-medium text-[var(--ds-text-muted)]">
                          {prop.name}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {files.map((f, idx) => (
                            <button
                              key={`${f.storagePath}-${idx}`}
                              type="button"
                              onClick={() => {
                                void getReceiptSignedUrl(f.storagePath)
                                  .then((url) =>
                                    window.open(url, "_blank", "noopener,noreferrer")
                                  )
                                  .catch((err) =>
                                    showToast(
                                      err instanceof Error
                                        ? err.message
                                        : "Could not open receipt"
                                    )
                                  );
                              }}
                              className="inline-flex items-center gap-1.5 h-[28px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px] font-medium text-[var(--ds-text-active)] cursor-pointer"
                            >
                              {f.filename}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  }
                  const val =
                    prop.type === "relation"
                      ? relName(detailItem.row.id, prop.name)
                      : readField(detailItem.row, prop.name);
                  if (!val) return null;
                  return (
                    <div
                      key={prop.id}
                      className="py-2 border-b border-[var(--ds-border-hairline)] last:border-b-0"
                    >
                      <div className="text-[11px] font-medium text-[var(--ds-text-muted)]">
                        {prop.name}
                      </div>
                      <div className="mt-0.5 text-[14px] text-[var(--ds-text-primary)] whitespace-pre-wrap">
                        {val}
                      </div>
                    </div>
                  );
                })}
            </div>
            <div className="pt-3 border-t border-[var(--ds-border-hairline)] flex justify-between">
              <button
                type="button"
                disabled={busyId === detailItem.row.id}
                onClick={() => void handleDelete(detailItem.row)}
                className="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-full border border-[#b01601]/25 bg-transparent text-[#b01601] hover:bg-[#fdd3cd]/40 text-[12px] font-medium cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Remove</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className={getButtonClasses({ variant: "secondary", size: "sm" })}
                style={{ borderRadius: "var(--ds-btn-radius)" }}
              >
                Close
              </button>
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

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="p-10 rounded-[16px] border border-dashed border-[var(--ds-border-hairline)] text-center space-y-1.5">
      <div className="text-[15px] font-medium text-[var(--ds-text-primary)]">
        {title}
      </div>
      <p className="m-0 text-[13px] text-[var(--ds-text-muted)]">
        {description}
      </p>
    </div>
  );
}
