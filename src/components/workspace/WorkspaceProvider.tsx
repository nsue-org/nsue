"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui";
import { useAuthenticatedUserId } from "@/components/workspace/QueryProvider";
import { CACHE_TIMES, nsueQueryKeys } from "@/lib/cache/query-keys";
import {
  clearPersistedCacheForUser,
  readPersistedEntry,
  writePersistedEntry,
} from "@/lib/cache/query-persistence";
import { usePersistedQuery } from "@/lib/cache/use-persisted-query";
import { useWorkspaceRealtimeInvalidation } from "@/lib/cache/use-workspace-realtime";
import type { WorkspaceDesignSystem } from "@/lib/theme/theme-registry";
import { getWorkspaceRepository } from "@/lib/workspace/repository";
import {
  loadCurrentExecutive,
  loadOfficeDirectory,
  type CurrentExecutiveProfile,
  type OfficeDirectoryEntry,
} from "@/lib/workspace/content-repository";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  CreatePageInput,
  PageRecord,
  PageSection,
  PageTreeNode,
  ThemePreference,
  UpdatePageInput,
  WorkspaceSummary,
} from "@/lib/workspace/types";

interface WorkspaceContextValue {
  workspaces: WorkspaceSummary[];
  activeWorkspace: WorkspaceSummary | null;
  pages: PageRecord[];
  activePages: PageRecord[];
  trashedPages: PageRecord[];
  favoritePages: PageRecord[];
  backendMode: "supabase" | "dev-server-store";
  currentExecutive: CurrentExecutiveProfile | null;
  officeDirectory: OfficeDirectoryEntry[];
  signOut: () => Promise<void>;
  loading: boolean;
  error: string | null;
  themePreference: ThemePreference;
  resolvedTheme: WorkspaceDesignSystem;
  setThemePreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
  switchWorkspace: (workspaceId: string) => void;
  createWorkspace: (name: string, icon?: string) => Promise<void>;
  getPageById: (id: string) => PageRecord | undefined;
  getBreadcrumbs: (pageId: string) => PageRecord[];
  getTree: (section: PageSection) => PageTreeNode[];
  createPage: (input: Omit<CreatePageInput, "workspaceId">) => Promise<PageRecord | null>;
  updatePage: (id: string, patch: UpdatePageInput) => Promise<void>;
  duplicatePage: (id: string) => Promise<void>;
  movePage: (id: string, targetParentId: string | null, targetSection?: PageSection) => Promise<void>;
  moveToTrash: (id: string, activePageId?: string) => Promise<void>;
  restoreFromTrash: (id: string) => Promise<void>;
  permanentlyDelete: (id: string, activePageId?: string) => Promise<void>;
  recordVisit: (id: string) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const userId = useAuthenticatedUserId();
  const repo = useMemo(() => getWorkspaceRepository(), []);

  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>("");
  const [pages, setPages] = useState<PageRecord[]>([]);
  const [backendMode, setBackendMode] = useState<"supabase" | "dev-server-store">(
    "dev-server-store"
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [themePreference, setThemePreference] = useState<ThemePreference>("light");
  const [systemDark, setSystemDark] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const resolvedTheme: WorkspaceDesignSystem =
    themePreference === "dark" || (themePreference === "system" && systemDark)
      ? "workspace-dark"
      : "workspace-light";

  const toggleTheme = useCallback(() => {
    setThemePreference((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const applySnapshot = useCallback(
    (snap: { workspaces: WorkspaceSummary[]; pages: PageRecord[]; backendMode: "supabase" | "dev-server-store" }, wsId?: string) => {
      setWorkspaces(snap.workspaces);
      setPages(snap.pages);
      setBackendMode(snap.backendMode);
      setActiveWorkspaceId((curr) => {
        if (wsId && snap.workspaces.some((w) => w.id === wsId)) return wsId;
        if (curr && snap.workspaces.some((w) => w.id === curr)) return curr;
        return snap.workspaces[0]?.id ?? "";
      });
      setError(null);
      setLoading(false);
    },
    []
  );

  const refresh = useCallback(
    async (wsId?: string) => {
      try {
        const snap = await repo.getSnapshot();
        applySnapshot(snap, wsId);
        queryClient.setQueryData(nsueQueryKeys.workspaceSnapshot(), snap);
        if (userId) {
          void writePersistedEntry(
            userId,
            "workspace-snapshot",
            snap,
            CACHE_TIMES.IDB_MAX_AGE_MS
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load workspace");
      } finally {
        setLoading(false);
      }
    },
    [repo, applySnapshot, queryClient, userId]
  );

  useEffect(() => {
    let cancelled = false;
    // 1. Hydrate immediately from user-scoped IndexedDB for instant reload UX
    if (userId) {
      void readPersistedEntry<{
        workspaces: WorkspaceSummary[];
        pages: PageRecord[];
        backendMode: "supabase" | "dev-server-store";
      }>(userId, "workspace-snapshot").then((entry) => {
        if (cancelled || !entry) return;
        applySnapshot(entry.data);
        queryClient.setQueryData(nsueQueryKeys.workspaceSnapshot(), entry.data, {
          updatedAt: entry.savedAt,
        });
        // Skip network fetch if cached snapshot is still fresh
        if (Date.now() - entry.savedAt < CACHE_TIMES.WORKSPACE_STALE_MS) {
          return;
        }
        void refresh();
      });
    }
    // 2. Always fetch on cold start if no fresh cache is in memory
    const cached = queryClient.getQueryState(nsueQueryKeys.workspaceSnapshot());
    if (
      !cached?.data ||
      Date.now() - (cached.dataUpdatedAt ?? 0) >= CACHE_TIMES.WORKSPACE_STALE_MS
    ) {
      void refresh();
    }
    return () => {
      cancelled = true;
    };
  }, [userId, applySnapshot, queryClient, refresh]);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0] ?? null,
    [workspaces, activeWorkspaceId]
  );

  useWorkspaceRealtimeInvalidation(
    activeWorkspace?.id,
    useCallback(() => {
      void refresh(activeWorkspace?.id);
    }, [refresh, activeWorkspace?.id])
  );

  const { data: currentExecutive = null } = usePersistedQuery<CurrentExecutiveProfile | null>({
    queryKey: nsueQueryKeys.currentExecutive(activeWorkspace?.id ?? ""),
    queryFn: () => loadCurrentExecutive(activeWorkspace!.id),
    enabled: Boolean(activeWorkspace?.id),
    userId,
    persistKey: `current-executive:${activeWorkspace?.id ?? ""}`,
    staleTime: CACHE_TIMES.PROFILE_STALE_MS,
  });

  const { data: officeDirectory = [] } = usePersistedQuery<OfficeDirectoryEntry[]>({
    queryKey: nsueQueryKeys.officeDirectory(activeWorkspace?.id ?? ""),
    queryFn: () => loadOfficeDirectory(activeWorkspace!.id),
    enabled: Boolean(activeWorkspace?.id),
    userId,
    persistKey: `office-directory:${activeWorkspace?.id ?? ""}`,
    staleTime: CACHE_TIMES.WORKSPACE_STALE_MS,
  });

  const signOut = useCallback(async () => {
    // Immediately clear all in-memory and persisted browser caches on sign-out
    queryClient.clear();
    await clearPersistedCacheForUser(userId);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem("nsue_last_auth_uid");
      } catch {
        // Ignore storage errors
      }
    }
    if (isSupabaseConfigured()) {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    }
    router.push("/workspace/login");
    router.refresh();
  }, [queryClient, userId, router]);

  const wsPages = useMemo(
    () => pages.filter((p) => p.workspaceId === activeWorkspace?.id),
    [pages, activeWorkspace]
  );

  const activePages = useMemo(
    () => wsPages.filter((p) => !p.deletedAt && !p.isArchived),
    [wsPages]
  );

  const trashedPages = useMemo(
    () => wsPages.filter((p) => Boolean(p.deletedAt)),
    [wsPages]
  );

  const favoritePages = useMemo(
    () => activePages.filter((p) => p.isFavorite),
    [activePages]
  );

  const getPageById = useCallback(
    (id: string) => pages.find((p) => p.id === id),
    [pages]
  );

  const getBreadcrumbs = useCallback(
    (pageId: string): PageRecord[] => {
      const chain: PageRecord[] = [];
      const seen = new Set<string>();
      let curr = pages.find((p) => p.id === pageId);
      while (curr && !seen.has(curr.id)) {
        seen.add(curr.id);
        chain.unshift(curr);
        curr = curr.parentId ? pages.find((p) => p.id === curr!.parentId) : undefined;
      }
      return chain;
    },
    [pages]
  );

  const getTree = useCallback(
    (section: PageSection): PageTreeNode[] => {
      const scoped = activePages.filter(
        (p) => p.section === section && !p.isDatabaseRecord
      );
      const map = new Map<string, PageTreeNode>();
      for (const p of scoped) {
        map.set(p.id, { ...p, children: [] });
      }
      const roots: PageTreeNode[] = [];
      for (const node of map.values()) {
        if (node.parentId && map.has(node.parentId)) {
          map.get(node.parentId)!.children.push(node);
        } else {
          roots.push(node);
        }
      }
      return roots;
    },
    [activePages]
  );

  const switchWorkspace = useCallback(
    (workspaceId: string) => {
      setActiveWorkspaceId(workspaceId);
      router.push("/workspace");
    },
    [router]
  );

  const createWorkspace = useCallback(
    async (name: string, icon?: string) => {
      const ws = await repo.createWorkspace(name, icon);
      await refresh(ws.id);
      showToast(`Created workspace "${ws.name}"`);
      router.push("/workspace");
    },
    [repo, refresh, router, showToast]
  );

  const createPage = useCallback(
    async (input: Omit<CreatePageInput, "workspaceId">) => {
      if (!activeWorkspace) {
        showToast("Workspace is still loading. Please try again.");
        return null;
      }
      try {
        const created = await repo.createPage({
          ...input,
          workspaceId: activeWorkspace.id,
        });
        await refresh();
        router.push(`/workspace/${created.id}`);
        return created;
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not create page");
        return null;
      }
    },
    [activeWorkspace, repo, refresh, router, showToast]
  );

  const updatePage = useCallback(
    async (id: string, patch: UpdatePageInput) => {
      try {
        const updated = await repo.updatePage(id, patch);
        setPages((prev) => prev.map((p) => (p.id === id ? updated : p)));
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not update page");
      }
    },
    [repo, showToast]
  );

  const duplicatePage = useCallback(
    async (id: string) => {
      try {
        const copy = await repo.duplicatePage(id);
        await refresh();
        showToast(`Created copy "${copy.title}"`);
        router.push(`/workspace/${copy.id}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not copy page");
      }
    },
    [repo, refresh, router, showToast]
  );

  const movePage = useCallback(
    async (
      id: string,
      targetParentId: string | null,
      targetSection?: PageSection
    ) => {
      await repo.movePage(id, targetParentId, targetSection);
      await refresh();
      showToast("Page moved");
    },
    [repo, refresh, showToast]
  );

  const moveToTrash = useCallback(
    async (id: string, activePageId?: string) => {
      try {
        await repo.softDeletePage(id);
        await refresh();
        showToast("Moved to Trash");
        if (activePageId === id) {
          router.push("/workspace");
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not move to Trash");
      }
    },
    [repo, refresh, router, showToast]
  );

  const restoreFromTrash = useCallback(
    async (id: string) => {
      const restored = await repo.restorePage(id);
      await refresh();
      showToast(`Restored "${restored.title}"`);
    },
    [repo, refresh, showToast]
  );

  const permanentlyDelete = useCallback(
    async (id: string, activePageId?: string) => {
      await repo.permanentlyDeletePage(id);
      await refresh();
      showToast("Permanently deleted");
      if (activePageId === id) {
        router.push("/workspace");
      }
    },
    [repo, refresh, router, showToast]
  );

  const recordVisit = useCallback(
    async (id: string) => {
      await repo.recordVisit(id);
    },
    [repo]
  );

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        activeWorkspace,
        pages,
        activePages,
        trashedPages,
        favoritePages,
        backendMode,
        currentExecutive,
        officeDirectory,
        signOut,
        loading,
        error,
        themePreference,
        resolvedTheme,
        setThemePreference,
        toggleTheme,
        switchWorkspace,
        createWorkspace,
        getPageById,
        getBreadcrumbs,
        getTree,
        createPage,
        updatePage,
        duplicatePage,
        movePage,
        moveToTrash,
        restoreFromTrash,
        permanentlyDelete,
        recordVisit,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  }
  return ctx;
}
