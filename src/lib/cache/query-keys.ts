/**
 * Centralized TanStack Query keys and cache TTL policies for the NSUE platform.
 *
 * All private workspace queries are intentionally scoped by workspaceId (and
 * optionally office/page/user) so cache invalidation is surgical and user data
 * can never bleed across sessions or workspaces.
 */

export const CACHE_TIMES = {
  /** Executive profile & permissions — rarely change during a session */
  PROFILE_STALE_MS: 10 * 60 * 1000,
  /** Workspace tree & office directory — moderate volatility */
  WORKSPACE_STALE_MS: 3 * 60 * 1000,
  /** Office/Presidency dashboard bundles — updated by Realtime + mutations */
  DASHBOARD_STALE_MS: 2 * 60 * 1000,
  /** Individual page blocks & hosted DBs */
  PAGE_CONTENT_STALE_MS: 2 * 60 * 1000,
  /** Executive activity reports & paginated tables */
  REPORTS_STALE_MS: 60 * 1000,
  /** Keep inactive queries in memory for 30 minutes */
  DEFAULT_GC_MS: 30 * 60 * 1000,
  /** Maximum age for IndexedDB persisted entries (30 minutes) */
  IDB_MAX_AGE_MS: 30 * 60 * 1000,
} as const;

export const nsueQueryKeys = {
  all: ["nsue"] as const,

  workspaceSnapshot: (workspaceId?: string) =>
    ["nsue", "workspace", "snapshot", workspaceId ?? "default"] as const,

  currentExecutive: (workspaceId: string) =>
    ["nsue", "workspace", workspaceId, "executive"] as const,

  officeDirectory: (workspaceId: string) =>
    ["nsue", "workspace", workspaceId, "directory"] as const,

  presidencyData: (workspaceId: string, officePageId?: string) =>
    ["nsue", "workspace", workspaceId, "presidency", officePageId ?? "default"] as const,

  executiveOfficeData: (workspaceId: string, includeFinance: boolean) =>
    [
      "nsue",
      "workspace",
      workspaceId,
      "office-data",
      includeFinance ? "finance" : "standard",
    ] as const,

  generalDashboardData: (workspaceId: string) =>
    ["nsue", "workspace", workspaceId, "general-dashboard"] as const,

  pageContent: (pageId: string) =>
    ["nsue", "page", pageId, "content"] as const,

  executiveReports: (
    workspaceId: string,
    search: string,
    page: number,
    pageSize: number
  ) =>
    [
      "nsue",
      "workspace",
      workspaceId,
      "reports",
      search.trim().toLowerCase(),
      page,
      pageSize,
    ] as const,
} as const;
