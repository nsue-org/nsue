"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createNsueQueryClient } from "@/lib/cache/query-client";
import { clearAllPersistedCache } from "@/lib/cache/query-persistence";

const AuthUserIdContext = createContext<string | null>(null);

export function useAuthenticatedUserId(): string | null {
  return useContext(AuthUserIdContext);
}

const LAST_USER_STORAGE_KEY = "nsue_last_auth_uid";

export function WorkspaceQueryProvider({
  initialUserId,
  children,
}: {
  initialUserId: string | null;
  children: React.ReactNode;
}) {
  const [queryClient] = useState(() => createNsueQueryClient());

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const lastUid = window.localStorage.getItem(LAST_USER_STORAGE_KEY);
      if (lastUid && initialUserId && lastUid !== initialUserId) {
        // User switched accounts in the same browser: wipe prior cache immediately.
        queryClient.clear();
        void clearAllPersistedCache();
      }
      if (initialUserId) {
        window.localStorage.setItem(LAST_USER_STORAGE_KEY, initialUserId);
      } else if (lastUid) {
        queryClient.clear();
        void clearAllPersistedCache();
        window.localStorage.removeItem(LAST_USER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access errors in private mode
    }
  }, [initialUserId, queryClient]);

  return (
    <AuthUserIdContext.Provider value={initialUserId}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </AuthUserIdContext.Provider>
  );
}
