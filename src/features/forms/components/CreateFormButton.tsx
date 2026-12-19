"use client";

import React from "react";
import Link from "next/link";
import { FilePlus2, ClipboardList } from "lucide-react";

interface CreateFormButtonProps {
  variant?: "primary" | "subtle";
  label?: string;
  className?: string;
}

export function CreateFormButton({
  variant = "primary",
  label = "Create Form",
  className = "",
}: CreateFormButtonProps) {
  const baseClass =
    variant === "primary"
      ? "inline-flex items-center gap-1.5 rounded-full bg-[#0b57d0] px-3.5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#0842a0] whitespace-nowrap"
      : "inline-flex items-center gap-1.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] px-3.5 py-2 text-[13px] font-medium text-[var(--ds-text-primary)] transition-colors hover:bg-[var(--ds-bg-secondary)] whitespace-nowrap";

  return (
    <Link href="/workspace/forms?new=1" className={`${baseClass} ${className}`}>
      <FilePlus2 className="h-3.5 w-3.5" />
      <span>{label}</span>
    </Link>
  );
}

export function MyFormsNavLink({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/workspace/forms"
      className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] px-3.5 py-2 text-[13px] font-medium text-[var(--ds-text-primary)] transition-colors hover:bg-[var(--ds-bg-secondary)] whitespace-nowrap ${className}`}
    >
      <ClipboardList className="h-3.5 w-3.5" />
      <span>My Forms</span>
    </Link>
  );
}
