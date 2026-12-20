"use client";

import React, { useEffect } from "react";
import { IconButton } from "./Button";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  maxWidth?: string;
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = "560px",
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title ?? "Dialog"}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
      />
      <div
        className="relative z-10 w-full border border-[var(--ds-border-popover)] bg-[var(--ds-bg-surface)] text-[var(--ds-text-primary)] overflow-hidden rounded-t-[14px] sm:rounded-[var(--ds-radius-popover)] max-h-[92dvh] flex flex-col"
        style={{
          maxWidth,
          boxShadow: "var(--ds-shadow-popover)",
        }}
      >
        {title ? (
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--ds-border-hairline)] shrink-0">
            <h2 className="text-[15px] font-semibold m-0">{title}</h2>
            <IconButton label="Close dialog" onClick={onClose}>
              <span aria-hidden="true" className="text-[16px] leading-none">
                ×
              </span>
            </IconButton>
          </div>
        ) : null}
        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] sm:pb-4 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>
  );
}
