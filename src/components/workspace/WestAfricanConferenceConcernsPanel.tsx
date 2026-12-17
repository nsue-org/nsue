"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Calendar, Phone, RefreshCw, School, User } from "lucide-react";
import { getButtonClasses } from "@/components/ui";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

interface ConferenceConcernRecord {
  id: string;
  full_name: string;
  university: string;
  phone: string | null;
  concern: string;
  suggested_solution: string;
  created_at: string;
}

export function WestAfricanConferenceConcernsPanel({
  workspaceId,
}: {
  workspaceId: string;
}) {
  const [items, setItems] = useState<ConferenceConcernRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadConcerns = useCallback(async () => {
    if (!isSupabaseConfigured() || !workspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const supabase = createSupabaseBrowserClient();
    const { data, error: queryError } = await supabase
      .from("west_african_conference_concerns")
      .select(
        "id, full_name, university, phone, concern, suggested_solution, created_at"
      )
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (queryError) {
      setError(queryError.message);
      setItems([]);
    } else {
      setItems((data ?? []) as ConferenceConcernRecord[]);
    }
    setLoading(false);
  }, [workspaceId]);

  useEffect(() => {
    void loadConcerns();
  }, [loadConcerns]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 text-[13px] text-[var(--ds-text-muted)]">
          Student concerns and suggested solutions submitted for the West African
          Students&apos; Conference (22 December 2026). Total:{" "}
          <strong className="text-[var(--ds-text-primary)]">
            {items.length}
          </strong>
        </p>
        <button
          type="button"
          onClick={() => void loadConcerns()}
          disabled={loading}
          className={getButtonClasses({ variant: "secondary", size: "sm" })}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error ? (
        <div className="rounded-[8px] border border-[#f5c2c7] bg-[#fff5f5] p-3 text-[13px] text-[#b01601]">
          {error}
        </div>
      ) : loading ? (
        <div className="space-y-3">
          <div className="h-28 rounded-[10px] bg-[var(--ds-bg-secondary)] animate-pulse" />
          <div className="h-28 rounded-[10px] bg-[var(--ds-bg-secondary)] animate-pulse" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[10px] border border-[var(--ds-border-default)] bg-[var(--ds-bg-surface)] p-6 text-center text-[13px] text-[var(--ds-text-muted)]">
          No conference concerns submitted yet. Submissions from{" "}
          <code>/west-african-conference-concerns</code> will appear here.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const submittedDate = new Date(item.created_at).toLocaleString(
              undefined,
              {
                year: "numeric",
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              }
            );
            return (
              <article
                key={item.id}
                className="rounded-[10px] border border-[var(--ds-border-default)] bg-[var(--ds-bg-surface)] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ds-border-hairline)] pb-2.5">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ds-text-primary)]">
                      <User className="w-3.5 h-3.5 text-[var(--ds-text-muted)]" />
                      {item.full_name || "Anonymous"}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[var(--ds-text-secondary)]">
                      <School className="w-3.5 h-3.5 text-[var(--ds-text-muted)]" />
                      {item.university}
                    </span>
                    {item.phone ? (
                      <span className="inline-flex items-center gap-1.5 text-[var(--ds-text-secondary)]">
                        <Phone className="w-3.5 h-3.5 text-[var(--ds-text-muted)]" />
                        {item.phone}
                      </span>
                    ) : null}
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--ds-text-muted)]">
                    <Calendar className="w-3.5 h-3.5" />
                    {submittedDate}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-[8px] bg-[var(--ds-bg-secondary)]/60 p-3 space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ds-text-muted)]">
                      Problem / Concern Raised
                    </div>
                    <p className="m-0 whitespace-pre-wrap text-[13px] leading-[20px] text-[var(--ds-text-primary)]">
                      {item.concern}
                    </p>
                  </div>
                  <div className="rounded-[8px] bg-[#eef6f1] p-3 space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#006837]">
                      Student&apos;s Suggested Solution
                    </div>
                    <p className="m-0 whitespace-pre-wrap text-[13px] leading-[20px] text-[var(--ds-text-primary)]">
                      {item.suggested_solution}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
