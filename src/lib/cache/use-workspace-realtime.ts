"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

/**
 * Selective, debounced Supabase Realtime invalidation for a workspace.
 *
 * - Opens a SINGLE WebSocket channel per authenticated browser tab.
 * - Filters strictly by `workspace_id=eq.<id>` (and Supabase RLS enforces row visibility).
 * - Debounces bursts of changes (e.g., bulk task import or multi-cell edits) into
 *   a single TanStack Query invalidation after 1.2s.
 * - Never triggers full page reloads or polling loops.
 */
export function useWorkspaceRealtimeInvalidation(
  workspaceId: string | undefined,
  onPagesChanged?: () => void
) {
  const queryClient = useQueryClient();
  const onPagesChangedRef = useRef(onPagesChanged);
  onPagesChangedRef.current = onPagesChanged;

  useEffect(() => {
    if (!workspaceId || !isSupabaseConfigured()) return;

    const supabase = createSupabaseBrowserClient();
    let recordsTimer: ReturnType<typeof setTimeout> | null = null;
    let pagesTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleRecordsInvalidate = () => {
      if (recordsTimer) clearTimeout(recordsTimer);
      recordsTimer = setTimeout(() => {
        void queryClient.invalidateQueries({
          queryKey: ["nsue", "workspace", workspaceId, "presidency"],
        });
        void queryClient.invalidateQueries({
          queryKey: ["nsue", "workspace", workspaceId, "office-data"],
        });
        void queryClient.invalidateQueries({
          queryKey: ["nsue", "workspace", workspaceId, "general-dashboard"],
        });
        void queryClient.invalidateQueries({
          queryKey: ["nsue", "workspace", workspaceId, "reports"],
        });
      }, 1200);
    };

    const schedulePagesInvalidate = () => {
      if (pagesTimer) clearTimeout(pagesTimer);
      pagesTimer = setTimeout(() => {
        onPagesChangedRef.current?.();
      }, 1200);
    };

    const channel = supabase
      .channel(`nsue-ws-sync-${workspaceId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "database_records",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        scheduleRecordsInvalidate
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "property_values",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        scheduleRecordsInvalidate
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "pages",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        schedulePagesInvalidate
      )
      .subscribe();

    return () => {
      if (recordsTimer) clearTimeout(recordsTimer);
      if (pagesTimer) clearTimeout(pagesTimer);
      void supabase.removeChannel(channel);
    };
  }, [workspaceId, queryClient]);
}
