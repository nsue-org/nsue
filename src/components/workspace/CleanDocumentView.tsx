"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Lock,
  Plus,
  Share2,
  Star,
  Trash2,
  Unlock,
} from "lucide-react";
import { PageIcon, getButtonClasses } from "@/components/ui";
import { SharePageModal } from "./SharePageModal";
import type { LoadedPageContent } from "@/lib/workspace/content-repository";
import type { BlockRecord, BlockType } from "@/lib/workspace/phase4-types";
import type { PageRecord } from "@/lib/workspace/types";

function blockText(b: BlockRecord): string {
  return (b.content.runs ?? []).map((r) => r.text).join("");
}

const POS_ALPHA = "123456789abcdefghijklmnopqrstuvwxyz";

/** Generate a lexicographically sortable position string between `before` and `after`. */
function positionBetween(
  before?: string | null,
  after?: string | null
): string {
  const a = before ?? "";
  const b = after ?? "";

  if (!a && !b) return "m";
  if (!b) {
    const last = a[a.length - 1];
    const idx = POS_ALPHA.indexOf(last);
    if (idx >= 0 && idx < POS_ALPHA.length - 1) {
      return a.slice(0, -1) + POS_ALPHA[idx + 1];
    }
    return a + "m";
  }
  if (a >= b) {
    return a + "m";
  }

  let out = "";
  for (let i = 0; i < 40; i++) {
    const ca = i < a.length ? POS_ALPHA.indexOf(a[i]) : -1;
    const cb = i < b.length ? POS_ALPHA.indexOf(b[i]) : POS_ALPHA.length;

    // Handle legacy positions containing '0' cleanly
    const lo = i < a.length && ca === -1 ? -1 : ca;
    const hi = i < b.length && cb === -1 ? 0 : cb;

    if (lo + 1 < hi) {
      const mid =
        lo === -1 ? Math.floor(hi / 2) : Math.floor((lo + hi) / 2);
      if (mid > lo && mid < hi) {
        return out + POS_ALPHA[mid];
      }
    }

    if (lo === -1 && hi === 0) {
      return a + "m";
    }

    out += i < a.length ? a[i] : POS_ALPHA[0];
  }

  return a + "m";
}

function CleanBlockRow({
  block,
  locked,
  autoFocus,
  onFocused,
  onSave,
  onDelete,
  onInsertAfter,
  onFocusPrevious,
  registerTextarea,
}: {
  block: BlockRecord;
  locked: boolean;
  autoFocus: boolean;
  onFocused: () => void;
  onSave: (b: BlockRecord) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onInsertAfter: (
    blockId: string,
    nextType: BlockType,
    initialTexts: string[],
    currentTextOverride?: string
  ) => Promise<void>;
  onFocusPrevious: (blockId: string) => void;
  registerTextarea: (id: string, el: HTMLTextAreaElement | null) => void;
}) {
  const remoteText = blockText(block);
  const [val, setVal] = useState(remoteText);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isFocusedRef = useRef(false);

  // Sync external block updates when remote content changes while not actively editing
  useEffect(() => {
    if (!isFocusedRef.current) {
      setVal(remoteText);
    }
  }, [block.id, remoteText]);

  // Auto-grow textarea vertically so lines never clip or show an internal scrollbar
  const syncHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 24)}px`;
  };

  useLayoutEffect(() => {
    syncHeight();
  }, [val, block.type]);

  useEffect(() => {
    const handleResize = () => syncHeight();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (autoFocus && textareaRef.current) {
      const el = textareaRef.current;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
      onFocused();
    }
  }, [autoFocus, onFocused]);

  if (block.type === "divider") {
    return (
      <hr className="my-5 border-0 border-t border-[var(--ds-border-hairline)]" />
    );
  }

  if (block.type === "child_page" && block.content.url) {
    return (
      <Link
        href={`/workspace/${block.content.url}`}
        className="my-2 flex items-center justify-between gap-3 px-4 py-3 rounded-[12px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/50 hover:bg-[var(--ds-bg-secondary)] no-underline text-[var(--ds-text-primary)] transition-colors"
      >
        <span className="text-[14px] font-medium">
          {blockText(block) || "Open subpage"}
        </span>
        <ExternalLink size={14} className="text-[var(--ds-text-muted)]" />
      </Link>
    );
  }

  if (block.type === "table" && Array.isArray(block.content.rows)) {
    return (
      <div
        tabIndex={0}
        role="region"
        aria-label="Document table"
        className="ws-table-region my-4 rounded-[12px] border border-[var(--ds-border-hairline)] overflow-x-auto"
      >
        <table className="w-full min-w-[420px] sm:min-w-0 sm:table-fixed border-collapse text-left text-[13px]">
          <tbody className="divide-y divide-[var(--ds-border-hairline)]">
            {block.content.rows.map((r, rIdx) => (
              <tr
                key={rIdx}
                className={
                  rIdx === 0 ? "bg-[var(--ds-bg-secondary)]/60 font-medium" : ""
                }
              >
                {r.map((cell, cIdx) => (
                  <td
                    key={cIdx}
                    className="py-2.5 px-3 border-r last:border-r-0 border-[var(--ds-border-hairline)] break-words"
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (
    (block.type === "bookmark" ||
      block.type === "embed" ||
      block.type === "file") &&
    block.content.url
  ) {
    return (
      <a
        href={block.content.url}
        target="_blank"
        rel="noreferrer"
        className="my-2 flex items-center justify-between gap-3 px-4 py-2.5 rounded-[12px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/50 hover:bg-[var(--ds-bg-secondary)] no-underline text-[var(--ds-text-primary)]"
      >
        <span className="text-[13px] font-medium truncate">
          {blockText(block) || block.content.url}
        </span>
        <ExternalLink size={14} className="text-[var(--ds-text-muted)] shrink-0" />
      </a>
    );
  }

  const commit = (textOverride?: string) => {
    const nextText = textOverride !== undefined ? textOverride : val;
    if (locked || nextText === remoteText) return;
    void onSave({
      ...block,
      content: { ...block.content, runs: [{ text: nextText }] },
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (locked) return;
    const isList =
      block.type === "to_do" || block.type === "bulleted_list";
    const isHeading = block.type.startsWith("heading");

    if (e.key === "Enter" && !e.shiftKey && (isList || isHeading)) {
      e.preventDefault();
      // Empty list item exits list into a clean paragraph
      if (isList && val.trim() === "") {
        void onSave({
          ...block,
          type: "text",
          content: { runs: [{ text: "" }], checked: undefined },
        });
        return;
      }

      const start = e.currentTarget.selectionStart ?? val.length;
      const end = e.currentTarget.selectionEnd ?? val.length;
      const before = val.slice(0, start);
      const after = val.slice(end);

      setVal(before);
      const nextType: BlockType = isList ? block.type : "text";
      void onInsertAfter(block.id, nextType, [after], before);
      return;
    }

    if (e.key === "Backspace" && val === "") {
      if (isList) {
        e.preventDefault();
        onFocusPrevious(block.id);
        void onDelete(block.id);
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (locked) return;
    if (block.type !== "to_do" && block.type !== "bulleted_list") return;

    const pasted = e.clipboardData.getData("text");
    if (!pasted.includes("\n")) return;

    const lines = pasted
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*(?:[-*•]\s*(?:\[[ xX]?\]\s*)?|\d+[.)]\s*)/, "").trimEnd())
      .filter((line) => line.length > 0);

    if (lines.length <= 1) return;
    e.preventDefault();

    const start = e.currentTarget.selectionStart ?? val.length;
    const end = e.currentTarget.selectionEnd ?? val.length;
    const before = val.slice(0, start);
    const after = val.slice(end);

    const firstLine = `${before}${lines[0]}`;
    const rest = lines.slice(1);
    if (after.trim().length > 0) {
      rest[rest.length - 1] = `${rest[rest.length - 1]}${after}`;
    }

    setVal(firstLine);
    void onInsertAfter(block.id, block.type, rest, firstLine);
  };

  const isHeading = block.type.startsWith("heading");
  const isChecklist = block.type === "to_do";

  const textStyleClass =
    block.type === "heading_1"
      ? "text-[24px] font-medium leading-[1.25] mt-4"
      : isHeading
        ? "text-[18px] font-medium leading-[1.35] mt-3"
        : `text-[15px] leading-[24px] ${
            block.content.checked
              ? "line-through text-[var(--ds-text-muted)]"
              : ""
          }`;

  return (
    <div
      className={`group flex items-start gap-2.5 ${
        isChecklist
          ? "py-2 px-2.5 rounded-[10px] hover:bg-[var(--ds-bg-secondary)]/45 transition-colors"
          : "py-1.5"
      }`}
    >
      {isChecklist ? (
        <button
          type="button"
          disabled={locked}
          onClick={() => {
            void onSave({
              ...block,
              content: {
                ...block.content,
                runs: [{ text: val }],
                checked: !block.content.checked,
              },
            });
          }}
          aria-label="Toggle checklist item"
          className={`mt-[2px] w-5 h-5 rounded-[6px] border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
            block.content.checked
              ? "bg-[#008751] border-[#008751] text-white"
              : "bg-[var(--ds-bg-canvas)] border-[var(--ds-border-hairline)] hover:border-[#008751]"
          }`}
        >
          {block.content.checked ? <Check size={12} strokeWidth={2.5} /> : null}
        </button>
      ) : block.type === "bulleted_list" ? (
        <span className="mt-[10px] w-1.5 h-1.5 rounded-full bg-[#008751] shrink-0 ml-1" />
      ) : null}

      <div
        className={`flex-1 min-w-0 ${
          block.type === "callout"
            ? "p-4 rounded-[12px] bg-[var(--ds-bg-secondary)] border border-[var(--ds-border-hairline)]"
            : block.type === "quote"
              ? "pl-3.5 border-l-2 border-[#008751] text-[var(--ds-text-muted)]"
              : ""
        }`}
      >
        {locked ? (
          <div
            className={`${textStyleClass} whitespace-pre-wrap break-words`}
            style={
              isHeading ? { fontFamily: "var(--ds-font-display)" } : undefined
            }
          >
            {val || " "}
          </div>
        ) : (
          <textarea
            ref={(el) => {
              textareaRef.current = el;
              registerTextarea(block.id, el);
            }}
            rows={1}
            value={val}
            onFocus={() => {
              isFocusedRef.current = true;
            }}
            onChange={(e) => setVal(e.target.value)}
            onBlur={() => {
              isFocusedRef.current = false;
              commit();
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={
              isHeading
                ? "Section heading..."
                : isChecklist
                  ? "Checklist item (press Enter for next)..."
                  : block.type === "bulleted_list"
                    ? "List item (press Enter for next)..."
                    : "Write here..."
            }
            className={`w-full block bg-transparent border-0 p-0 focus:outline-none resize-none overflow-hidden text-[var(--ds-text-primary)] placeholder:text-[var(--ds-text-muted)]/60 ${textStyleClass}`}
            style={
              isHeading ? { fontFamily: "var(--ds-font-display)" } : undefined
            }
          />
        )}
        {!locked &&
        (isChecklist || block.type === "bulleted_list") &&
        val.includes("\n") ? (
          <button
            type="button"
            onClick={() => {
              const lines = val
                .split(/\r?\n/)
                .map((l) => l.trim())
                .filter(Boolean);
              if (lines.length <= 1) {
                const single = lines[0] ?? "";
                setVal(single);
                commit(single);
                return;
              }
              setVal(lines[0]);
              void onInsertAfter(block.id, block.type, lines.slice(1), lines[0]);
            }}
            className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)] hover:bg-[#d0f4d8] text-[11px] font-medium text-[var(--ds-text-active)] cursor-pointer transition-colors"
          >
            Separate into individual items
          </button>
        ) : null}
      </div>

      {!locked ? (
        <button
          type="button"
          onClick={() => void onDelete(block.id)}
          aria-label="Remove item"
          className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 w-7 h-7 rounded-full inline-flex items-center justify-center border-0 bg-transparent text-[var(--ds-text-muted)] hover:text-[#b01601] cursor-pointer shrink-0 transition-opacity"
        >
          <Trash2 size={13} />
        </button>
      ) : null}
    </div>
  );
}

export function CleanDocumentView({
  page,
  childPages,
  content,
  loadingContent,
  onUpdatePage,
  onDuplicatePage,
  onMoveToTrash,
  onCreateSubpage,
  onSaveBlock,
  onDeleteBlock,
}: {
  page: PageRecord;
  childPages: PageRecord[];
  content: LoadedPageContent;
  loadingContent: boolean;
  onUpdatePage: (patch: {
    title?: string;
    isFavorite?: boolean;
    isLocked?: boolean;
  }) => Promise<void>;
  onDuplicatePage: () => Promise<void>;
  onMoveToTrash: () => Promise<void>;
  onCreateSubpage: () => Promise<void>;
  onSaveBlock: (b: BlockRecord) => Promise<void>;
  onDeleteBlock: (id: string) => Promise<void>;
}) {
  const [titleDraft, setTitleDraft] = useState(page.title);
  const [shareOpen, setShareOpen] = useState(false);
  const [focusBlockId, setFocusBlockId] = useState<string | null>(null);
  const textareaMapRef = useRef<Map<string, HTMLTextAreaElement>>(new Map());

  useEffect(() => {
    setTitleDraft(page.title);
  }, [page.id, page.title]);

  const visibleBlocks = [...content.blocks]
    .filter(
      (b) =>
        !b.deletedAt &&
        b.type !== "child_database" &&
        b.type !== "linked_database_view"
    )
    .sort((a, b) =>
      a.position < b.position ? -1 : a.position > b.position ? 1 : 0
    );

  const registerTextarea = (id: string, el: HTMLTextAreaElement | null) => {
    if (el) {
      textareaMapRef.current.set(id, el);
    } else {
      textareaMapRef.current.delete(id);
    }
  };

  const addBlock = async (type: BlockType) => {
    const newId = crypto.randomUUID();
    const lastPos = visibleBlocks[visibleBlocks.length - 1]?.position;
    setFocusBlockId(newId);
    await onSaveBlock({
      id: newId,
      workspaceId: page.workspaceId,
      pageId: page.id,
      parentBlockId: null,
      type,
      position: positionBetween(lastPos, null),
      content: {
        runs: [{ text: "" }],
        checked: type === "to_do" ? false : undefined,
      },
      format: {},
      version: 1,
      deletedAt: null,
    });
  };

  const handleInsertAfter = async (
    blockId: string,
    nextType: BlockType,
    initialTexts: string[],
    currentTextOverride?: string
  ) => {
    const idx = visibleBlocks.findIndex((b) => b.id === blockId);
    const current = idx >= 0 ? visibleBlocks[idx] : undefined;
    const nextExisting = idx >= 0 ? visibleBlocks[idx + 1] : undefined;

    if (current && currentTextOverride !== undefined) {
      await onSaveBlock({
        ...current,
        content: {
          ...current.content,
          runs: [{ text: currentTextOverride }],
        },
      });
    }

    let prevPos = current?.position;
    const afterPos = nextExisting?.position ?? null;
    let lastCreatedId: string | null = null;

    for (const txt of initialTexts) {
      const pos = positionBetween(prevPos, afterPos);
      const id = crypto.randomUUID();
      lastCreatedId = id;
      prevPos = pos;
      await onSaveBlock({
        id,
        workspaceId: page.workspaceId,
        pageId: page.id,
        parentBlockId: null,
        type: nextType,
        position: pos,
        content: {
          runs: [{ text: txt }],
          checked: nextType === "to_do" ? false : undefined,
        },
        format: {},
        version: 1,
        deletedAt: null,
      });
    }

    if (lastCreatedId) {
      setFocusBlockId(lastCreatedId);
    }
  };

  const handleFocusPrevious = (blockId: string) => {
    const idx = visibleBlocks.findIndex((b) => b.id === blockId);
    if (idx > 0) {
      const prev = visibleBlocks[idx - 1];
      const prevEl = textareaMapRef.current.get(prev.id);
      if (prevEl) {
        prevEl.focus();
        const len = prevEl.value.length;
        prevEl.setSelectionRange(len, len);
      }
    }
  };

  return (
    <div
      data-design-system="notion-neue"
      data-ws-root
      className="ws-shell min-h-screen flex flex-col bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)] selection:bg-[#d0f4d8] selection:text-[#006837]"
      style={{ fontFamily: "var(--ds-font-body)" }}
    >
      {/* Clean Topbar — matches Presidency & Office apps */}
      <header className="ws-sticky-header ws-header-safe sticky top-0 z-30 h-[64px] w-full bg-[var(--ds-bg-canvas)] border-b border-[var(--ds-border-hairline)]">
        <div className="mx-auto max-w-[1040px] h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] hover:bg-[var(--ds-bg-secondary)] text-[13px] font-medium text-[var(--ds-text-primary)] no-underline shrink-0 transition-colors"
            >
              <ArrowLeft size={15} />
              <span className="hidden sm:inline">Workspace</span>
            </Link>
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                page.section === "shared"
                  ? "bg-[#d0f4d8] text-[#0f6220]"
                  : "bg-[#f2f7f4] text-[#78736f]"
              }`}
            >
              {page.section === "shared" ? "Shared" : "Private"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                void onUpdatePage({ isFavorite: !page.isFavorite })
              }
              aria-label={page.isFavorite ? "Unstar page" : "Star page"}
              className="w-9 h-9 rounded-full inline-flex items-center justify-center border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] hover:bg-[var(--ds-bg-secondary)] cursor-pointer"
            >
              <Star
                size={15}
                className={
                  page.isFavorite
                    ? "fill-[#008751] text-[#008751]"
                    : "text-[var(--ds-text-muted)]"
                }
              />
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className={getButtonClasses({
                variant: "secondary",
                size: "sm",
                className: "h-[34px] px-3",
              })}
              style={{ borderRadius: "var(--ds-btn-radius)" }}
            >
              <Share2 size={14} />
              <span className="hidden sm:inline">Share</span>
            </button>

            <button
              type="button"
              onClick={() => void onDuplicatePage()}
              title="Make a copy"
              aria-label="Make a copy"
              className="w-9 h-9 rounded-full inline-flex items-center justify-center border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] hover:bg-[var(--ds-bg-secondary)] text-[var(--ds-text-muted)] cursor-pointer"
            >
              <Copy size={14} />
            </button>

            <button
              type="button"
              onClick={() => void onUpdatePage({ isLocked: !page.isLocked })}
              title={page.isLocked ? "Unlock editing" : "Lock editing"}
              aria-label={page.isLocked ? "Unlock editing" : "Lock editing"}
              className="w-9 h-9 rounded-full inline-flex items-center justify-center border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] hover:bg-[var(--ds-bg-secondary)] text-[var(--ds-text-muted)] cursor-pointer"
            >
              {page.isLocked ? <Unlock size={14} /> : <Lock size={14} />}
            </button>

            <button
              type="button"
              onClick={() => void onMoveToTrash()}
              title="Move to Trash"
              aria-label="Move to Trash"
              className="w-9 h-9 rounded-full inline-flex items-center justify-center border border-[#b01601]/20 bg-[var(--ds-bg-canvas)] hover:bg-[#fdd3cd]/40 text-[#b01601] cursor-pointer"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Document Surface */}
      <main className="flex-1 w-full bg-[var(--ds-bg-secondary)]/30 py-8 sm:py-10">
        <div className="mx-auto max-w-[860px] px-4 sm:px-6 space-y-6">
          <div className="p-6 sm:p-10 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-6">
            {/* Title */}
            <div className="pb-5 border-b border-[var(--ds-border-hairline)]">
              {page.isLocked ? (
                <h1
                  className="m-0 text-[28px] sm:text-[34px] font-medium leading-[1.15] tracking-[-0.025em]"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  {page.title || "Untitled"}
                </h1>
              ) : (
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={() => {
                    const clean = titleDraft.trim() || "Untitled";
                    if (clean !== page.title) {
                      void onUpdatePage({ title: clean });
                    }
                  }}
                  placeholder="Page title..."
                  className="w-full bg-transparent border-0 p-0 text-[28px] sm:text-[34px] font-medium leading-[1.15] tracking-[-0.025em] text-[var(--ds-text-primary)] focus:outline-none"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                />
              )}
              {page.isLocked ? (
                <div className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-[var(--ds-text-muted)]">
                  <Lock size={12} />
                  <span>Read-only mode</span>
                </div>
              ) : null}
            </div>

            {/* Content Sections */}
            {loadingContent ? (
              <div className="space-y-3 py-4">
                <div className="h-5 w-3/4 rounded bg-[var(--ds-bg-secondary)] animate-pulse" />
                <div className="h-5 w-1/2 rounded bg-[var(--ds-bg-secondary)] animate-pulse" />
              </div>
            ) : visibleBlocks.length === 0 ? (
              <div className="py-6 text-[14px] text-[var(--ds-text-muted)]">
                This page has no written sections yet. Use the buttons below to
                add text, headings, or checklist items.
              </div>
            ) : (
              <div className="space-y-1.5">
                {visibleBlocks.map((blk) => (
                  <CleanBlockRow
                    key={blk.id}
                    block={blk}
                    locked={page.isLocked}
                    autoFocus={focusBlockId === blk.id}
                    onFocused={() => setFocusBlockId(null)}
                    onSave={onSaveBlock}
                    onDelete={onDeleteBlock}
                    onInsertAfter={handleInsertAfter}
                    onFocusPrevious={handleFocusPrevious}
                    registerTextarea={registerTextarea}
                  />
                ))}
              </div>
            )}

            {/* Simple Add Controls */}
            {!page.isLocked ? (
              <div className="pt-4 border-t border-[var(--ds-border-hairline)] flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void addBlock("text")}
                  className={getButtonClasses({
                    variant: "secondary",
                    size: "sm",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Plus size={14} />
                  <span>Add paragraph</span>
                </button>
                <button
                  type="button"
                  onClick={() => void addBlock("heading_2")}
                  className={getButtonClasses({
                    variant: "outline",
                    size: "sm",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Plus size={14} />
                  <span>Add heading</span>
                </button>
                <button
                  type="button"
                  onClick={() => void addBlock("bulleted_list")}
                  className={getButtonClasses({
                    variant: "outline",
                    size: "sm",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Plus size={14} />
                  <span>Add list item</span>
                </button>
                <button
                  type="button"
                  onClick={() => void addBlock("to_do")}
                  className={getButtonClasses({
                    variant: "outline",
                    size: "sm",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Plus size={14} />
                  <span>Add checklist</span>
                </button>
              </div>
            ) : null}
          </div>

          {/* Related / Nested Pages */}
          <div className="p-6 rounded-[16px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2
                className="m-0 text-[18px] font-medium"
                style={{ fontFamily: "var(--ds-font-display)" }}
              >
                Related pages ({childPages.length})
              </h2>
              {!page.isLocked ? (
                <button
                  type="button"
                  onClick={() => void onCreateSubpage()}
                  className={getButtonClasses({
                    variant: "secondary",
                    size: "sm",
                  })}
                  style={{ borderRadius: "var(--ds-btn-radius)" }}
                >
                  <Plus size={14} />
                  <span>New subpage</span>
                </button>
              ) : null}
            </div>

            {childPages.length === 0 ? (
              <p className="m-0 text-[13px] text-[var(--ds-text-muted)]">
                No subpages inside this document.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {childPages.map((cp) => (
                  <Link
                    key={cp.id}
                    href={`/workspace/${cp.id}`}
                    className="flex items-center gap-3 p-3.5 rounded-[12px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-secondary)]/40 hover:bg-[var(--ds-bg-secondary)] no-underline text-[var(--ds-text-primary)] transition-colors"
                  >
                    <span className="w-8 h-8 rounded-[8px] bg-[var(--ds-bg-canvas)] text-[var(--ds-text-active)] flex items-center justify-center shrink-0">
                      <PageIcon name={cp.icon} size={16} />
                    </span>
                    <span className="text-[14px] font-medium truncate">
                      {cp.title || "Untitled"}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      <SharePageModal
        open={shareOpen}
        page={page}
        onClose={() => setShareOpen(false)}
      />
    </div>
  );
}
