"use client";

import { useEffect, useRef } from "react";
import {
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { CACHE_TIMES } from "./query-keys";
import { readPersistedEntry, writePersistedEntry } from "./query-persistence";

interface PersistedQueryOptions<TData>
  extends Omit<UseQueryOptions<TData, Error, TData, QueryKey>, "queryKey" | "queryFn"> {
  queryKey: QueryKey;
  queryFn: () => Promise<TData>;
  /** Authenticated user ID — REQUIRED for IndexedDB persistence (prevents cross-user leaks) */
  userId: string | null | undefined;
  /** Stable string key for IndexedDB storage */
  persistKey: string;
  /** Maximum age for IndexedDB entry before it is discarded */
  persistMaxAgeMs?: number;
}

/**
 * Wraps TanStack Query with user-scoped IndexedDB hydration & write-through.
 *
 * Flow:
 * 1. On mount, reads the user-scoped entry from IndexedDB.
 * 2. If present & unexpired and React Query has no fresher data, seeds the cache
 *    with the original `savedAt` timestamp so TanStack Query immediately renders
 *    cached data and only refetches in the background when `savedAt` is older
 *    than `staleTime`.
 * 3. Whenever fresh data arrives from Supabase, writes it back to IndexedDB.
 */
export function usePersistedQuery<TData>({
  queryKey,
  queryFn,
  userId,
  persistKey,
  persistMaxAgeMs = CACHE_TIMES.IDB_MAX_AGE_MS,
  enabled = true,
  ...rest
}: PersistedQueryOptions<TData>) {
  const queryClient = useQueryClient();
  const hydratedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !userId) return;
    const scopeToken = `${userId}::${persistKey}`;
    if (hydratedRef.current === scopeToken) return;
    hydratedRef.current = scopeToken;

    // Skip hydration if fresh data is already in memory
    const existingState = queryClient.getQueryState<TData>(queryKey);
    if (existingState?.data !== undefined) return;

    let cancelled = false;
    void readPersistedEntry<TData>(userId, persistKey).then((entry) => {
      if (cancelled || !entry) return;
      const current = queryClient.getQueryState<TData>(queryKey);
      if (current?.data !== undefined && current.dataUpdatedAt >= entry.savedAt) {
        return;
      }
      queryClient.setQueryData<TData>(queryKey, entry.data, {
        updatedAt: entry.savedAt,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [enabled, userId, persistKey, queryClient, queryKey]);

  const query = useQuery<TData, Error, TData, QueryKey>({
    queryKey,
    queryFn: async () => {
      const data = await queryFn();
      if (userId) {
        void writePersistedEntry(userId, persistKey, data, persistMaxAgeMs);
      }
      return data;
    },
    enabled,
    ...rest,
  });

  return query;
}
