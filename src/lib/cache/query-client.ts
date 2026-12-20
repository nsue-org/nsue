import { QueryClient } from "@tanstack/react-query";
import { CACHE_TIMES } from "./query-keys";

export function createNsueQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: CACHE_TIMES.DASHBOARD_STALE_MS,
        gcTime: CACHE_TIMES.DEFAULT_GC_MS,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
        retry: 1,
        retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
      },
      mutations: {
        retry: 0,
      },
    },
  });
}
