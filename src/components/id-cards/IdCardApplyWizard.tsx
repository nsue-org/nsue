"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  PartyPopper,
  RotateCcw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Upload,
} from "lucide-react";
import { LiveIdCardPreview } from "@/components/id-cards/LiveIdCardPreview";
import {
  clearDraftStorage,
  createEmptyDraft,
  loadDraftBlob,
  loadDraftFromStorage,
  saveDraftBlob,
  saveDraftToStorage,
  saveLastSubmittedRef,
  type DraftFileSlot,
  type IdCardDraftState,
} from "@/lib/id-cards/draft-storage";
import {
  EGYPT_UNIVERSITIES,
  computeMerchTotalWithBundle,
  formatMoney,
  type IdCardMerchItem,
  type IdCardSettings,
} from "@/lib/id-cards/types";

const FALLBACK_SETTINGS: IdCardSettings = {
  currency: "EGP",
  normal_card_fee: 100,
  honorary_card_fee: 150,
  instapay_handle: "nsue@instapay",
  instapay_account_name: "Nigerian Students' Union in Egypt",
  instapay_phone: "",
  instapay_note:
    "Switch to your InstaPay app, transfer the exact total, take a screenshot of the confirmation, then come right back here — everything you entered is saved automatically.",
  pin_bundle_enabled: true,
  pin_bundle_price: 55,
  applications_open: true,
};

const FALLBACK_MERCH: IdCardMerchItem[] = [
  {
    id: "fallback-pin-1",
    category: "pin",
    slug: "pin-official-crest",
    name: "Official NSUE Crest Pin",
    variant_label: "Crest Edition",
    description: "Button lapel pin featuring the NSUE seal, Nigeria map, and motto.",
    price: 25,
    available_sizes: [],
    image_url: "/Union merch mockup/PIn Variant 1.png",
    hero_image_url: "/Union merch mockup/Pin Mockup.jpeg",
    badge: "Most Popular",
    sort_order: 1,
    stock_qty: null,
  },
  {
    id: "fallback-pin-2",
    category: "pin",
    slug: "pin-nigeria-map",
    name: "Nigeria Map NSUE Pin",
    variant_label: "Map Edition",
    description: "Clean green-white-green Nigeria map lapel pin with NSUE lettering.",
    price: 25,
    available_sizes: [],
    image_url: "/Union merch mockup/Pin Variant 2.png",
    hero_image_url: null,
    badge: null,
    sort_order: 2,
    stock_qty: null,
  },
  {
    id: "fallback-pin-3",
    category: "pin",
    slug: "pin-nigerian-flag",
    name: "Nigerian Flag Pin",
    variant_label: "Flag Edition",
    description: "Classic glossy green-white-green Nigerian flag lapel pin.",
    price: 20,
    available_sizes: [],
    image_url: "/Union merch mockup/Pin Variant 3.png",
    hero_image_url: null,
    badge: null,
    sort_order: 3,
    stock_qty: null,
  },
  {
    id: "fallback-cap-1",
    category: "cap",
    slug: "cap-black-embroidered",
    name: "NSUE Embroidered Crest Cap",
    variant_label: "Crest — Stealth Black",
    description: "Structured black baseball cap with full-color embroidered NSUE crest.",
    price: 120,
    available_sizes: [],
    image_url: "/Union merch mockup/Cap Variant 2.jpg",
    hero_image_url: "/Union merch mockup/Cap Mockup.png",
    badge: "Best Seller",
    sort_order: 1,
    stock_qty: null,
  },
  {
    id: "fallback-cap-2",
    category: "cap",
    slug: "cap-classic-white",
    name: "NSUE Embroidered Crest Cap",
    variant_label: "Crest — Classic White",
    description: "Crisp white curved-brim cap with full-color embroidered NSUE crest.",
    price: 120,
    available_sizes: [],
    image_url: "/Union merch mockup/Cap Variant 1.jpg",
    hero_image_url: "/Union merch mockup/Cap Mockup.png",
    badge: null,
    sort_order: 2,
    stock_qty: null,
  },
  {
    id: "fallback-cap-3",
    category: "cap",
    slug: "cap-nigerian-green",
    name: "NSUE Embroidered Crest Cap",
    variant_label: "Crest — Nigerian Green",
    description: "Bold emerald green cap with full-color embroidered NSUE crest.",
    price: 120,
    available_sizes: [],
    image_url: "/Union merch mockup/Cap Variant 3.jpg",
    hero_image_url: "/Union merch mockup/Cap Mockup.png",
    badge: "Limited",
    sort_order: 3,
    stock_qty: null,
  },
  {
    id: "fallback-cap-4",
    category: "cap",
    slug: "cap-line-white",
    name: "NSUE Line Logo Cap",
    variant_label: "Line Edition — White",
    description: "Crisp white cap featuring the modern embroidered NSUE oval line patch.",
    price: 120,
    available_sizes: [],
    image_url: "/Union merch mockup/Cap line Variant 1.png",
    hero_image_url: "/Union merch mockup/Cap Mockup.png",
    badge: "New Drop",
    sort_order: 4,
    stock_qty: null,
  },
  {
    id: "fallback-cap-5",
    category: "cap",
    slug: "cap-line-black",
    name: "NSUE Line Logo Cap",
    variant_label: "Line Edition — Black",
    description: "Everyday black cap featuring the modern embroidered NSUE oval line patch.",
    price: 120,
    available_sizes: [],
    image_url: "/Union merch mockup/Cap line Variant 2.png",
    hero_image_url: "/Union merch mockup/Cap Mockup.png",
    badge: "New Drop",
    sort_order: 5,
    stock_qty: null,
  },
];

type StepId =
  | "welcome"
  | "name"
  | "contact"
  | "academic"
  | "identity"
  | "student_proof"
  | "profile_photo"
  | "tier_preview"
  | "pins"
  | "tshirts"
  | "caps"
  | "summary"
  | "instapay"
  | "done";

interface SubmittedResult {
  reference_code: string;
  name_english: string;
  name_arabic?: string | null;
  university: string;
  membership_tier: "normal" | "honorary";
  total_amount: number;
  currency: string;
  payment_status: string;
}

export function IdCardApplyWizard() {
  const [settings, setSettings] = useState<IdCardSettings>(FALLBACK_SETTINGS);
  const [merchCatalog, setMerchCatalog] = useState<IdCardMerchItem[]>(FALLBACK_MERCH);
  const [draft, setDraft] = useState<IdCardDraftState>(() => createEmptyDraft());
  const [hydrated, setHydrated] = useState(false);
  const [resumedNotice, setResumedNotice] = useState(false);

  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [proofPreviewName, setProofPreviewName] = useState<string | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [uploadingSlot, setUploadingSlot] = useState<DraftFileSlot | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<SubmittedResult | null>(null);
  const [sizePickerForId, setSizePickerForId] = useState<string | null>(null);
  const [lastRef, setLastRef] = useState<{ refCode: string; email: string } | null>(null);

  const previewUrlsRef = useRef<string[]>([]);

  // Load config from Supabase (falls back cleanly to repo mockups if migration isn't run yet)
  useEffect(() => {
    fetch("/api/public/id-cards/config")
      .then((r) => r.json())
      .then((json) => {
        if (json?.ok && json.config) {
          if (json.config.settings) {
            setSettings({
              ...FALLBACK_SETTINGS,
              ...json.config.settings,
              normal_card_fee: Number(json.config.settings.normal_card_fee ?? 100),
              honorary_card_fee: Number(json.config.settings.honorary_card_fee ?? 150),
              pin_bundle_price:
                json.config.settings.pin_bundle_price !== null &&
                json.config.settings.pin_bundle_price !== undefined
                  ? Number(json.config.settings.pin_bundle_price)
                  : null,
            });
          }
          if (Array.isArray(json.config.merch) && json.config.merch.length > 0) {
            setMerchCatalog(
              json.config.merch.map((m: IdCardMerchItem) => ({
                ...m,
                price: Number(m.price ?? 0),
                available_sizes: Array.isArray(m.available_sizes) ? m.available_sizes : [],
              }))
            );
          }
        }
      })
      .catch(() => {
        // Keep fallback mockups smoothly
      });
  }, []);

  // Hydrate persistent device draft + IndexedDB file previews
  useEffect(() => {
    const saved = loadDraftFromStorage();
    if (saved) {
      setDraft(saved);
      if (saved.step > 0 || saved.nameEnglish) {
        setResumedNotice(true);
      }
      if (saved.uploadedFiles.eligibility_doc?.fileName) {
        setProofPreviewName(saved.uploadedFiles.eligibility_doc.fileName);
      }
      void (async () => {
        const photoBlob = await loadDraftBlob("profile_photo");
        if (photoBlob) {
          const u = URL.createObjectURL(photoBlob.file);
          previewUrlsRef.current.push(u);
          setPhotoPreviewUrl(u);
        }
        const receiptBlob = await loadDraftBlob("payment_proof");
        if (receiptBlob && receiptBlob.type.startsWith("image/")) {
          const u = URL.createObjectURL(receiptBlob.file);
          previewUrlsRef.current.push(u);
          setReceiptPreviewUrl(u);
        }
      })();
    }
    try {
      const raw = window.localStorage.getItem("nsue_id_card_last_ref_v1");
      if (raw) setLastRef(JSON.parse(raw));
    } catch {
      // ignore
    }
    setHydrated(true);

    return () => {
      previewUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Save draft continuously on every change
  useEffect(() => {
    if (!hydrated || submitted) return;
    saveDraftToStorage(draft);
  }, [draft, hydrated, submitted]);

  const pins = useMemo(() => merchCatalog.filter((m) => m.category === "pin"), [merchCatalog]);
  const tshirts = useMemo(
    () => merchCatalog.filter((m) => m.category === "tshirt"),
    [merchCatalog]
  );
  const caps = useMemo(() => merchCatalog.filter((m) => m.category === "cap"), [merchCatalog]);

  const steps = useMemo<StepId[]>(() => {
    const list: StepId[] = [
      "welcome",
      "name",
      "contact",
      "academic",
      "identity",
      "student_proof",
      "profile_photo",
      "tier_preview",
    ];
    if (pins.length > 0) list.push("pins");
    if (tshirts.length > 0) list.push("tshirts");
    if (caps.length > 0) list.push("caps");
    list.push("summary");
    if (draft.paymentMode === "pay_now_instapay") list.push("instapay");
    return list;
  }, [pins.length, tshirts.length, caps.length, draft.paymentMode]);

  const safeStepIndex = Math.min(Math.max(0, draft.step), steps.length - 1);
  const currentStep: StepId = submitted ? "done" : steps[safeStepIndex];
  const progressPct =
    currentStep === "done"
      ? 100
      : currentStep === "welcome"
      ? 4
      : Math.round(((safeStepIndex) / (steps.length - 1)) * 100);

  // Totals calculation
  const merchById = useMemo(
    () => new Map(merchCatalog.map((m) => [m.id, m])),
    [merchCatalog]
  );
  const cardFee =
    draft.membershipTier === "honorary"
      ? settings.honorary_card_fee
      : settings.normal_card_fee;

  const merchSummaryCalc = useMemo(() => {
    const resolved = draft.selectedMerch
      .map((s) => {
        const item = merchById.get(s.merchItemId);
        return item ? { category: item.category, price: item.price, quantity: s.quantity } : null;
      })
      .filter(Boolean) as Array<{ category: "pin" | "tshirt" | "cap"; price: number; quantity: number }>;
    return computeMerchTotalWithBundle(resolved, settings);
  }, [draft.selectedMerch, merchById, settings]);

  const grandTotal = Math.round((cardFee + merchSummaryCalc.finalTotal) * 100) / 100;

  const selectedPinCount = draft.selectedMerch.filter(
    (s) => merchById.get(s.merchItemId)?.category === "pin"
  ).length;
  const hasAnyMerch = draft.selectedMerch.length > 0;

  const updateDraft = useCallback((patch: Partial<IdCardDraftState>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setStepError(null);
  }, []);

  const resolvedUniversity =
    draft.university === "Other Egyptian University / Institute"
      ? draft.universityOther.trim() || "Other Egyptian University / Institute"
      : draft.university;

  const validateCurrentStep = (): boolean => {
    setStepError(null);
    if (currentStep === "name") {
      if (draft.nameEnglish.trim().length < 2) {
        setStepError("Please enter your full name in English.");
        return false;
      }
      if (draft.nameArabic.trim().length < 2) {
        setStepError("Please enter your full name in Arabic (الاسم الكامل).");
        return false;
      }
    } else if (currentStep === "contact") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
        setStepError("Please enter a valid email address.");
        return false;
      }
      if (draft.phone.replace(/[^0-9]/g, "").length < 8) {
        setStepError("Please enter your active WhatsApp / phone number.");
        return false;
      }
    } else if (currentStep === "academic") {
      if (!resolvedUniversity) {
        setStepError("Please choose your university.");
        return false;
      }
      if (!draft.faculty.trim()) {
        setStepError("Please enter your faculty.");
        return false;
      }
    } else if (currentStep === "identity") {
      if (!draft.dateOfBirth) {
        setStepError("Please select your date of birth.");
        return false;
      }
      if (draft.passportNumber.trim().length < 5) {
        setStepError("Please enter your passport number.");
        return false;
      }
    } else if (currentStep === "student_proof") {
      if (!draft.uploadedFiles.eligibility_doc?.storagePath) {
        setStepError(
          "Please upload your University ID card or Attestation Letter (إفادة قيد دراسي)."
        );
        return false;
      }
    } else if (currentStep === "profile_photo") {
      if (!draft.uploadedFiles.profile_photo?.storagePath) {
        setStepError("Please upload a clean portrait photo for your ID card.");
        return false;
      }
    }
    return true;
  };

  const goNext = useCallback(
    (forceSkip = false) => {
      if (!forceSkip && !validateCurrentStep()) return;
      setStepError(null);
      setResumedNotice(false);
      setDraft((prev) => ({
        ...prev,
        step: Math.min(steps.length - 1, safeStepIndex + 1),
      }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentStep, draft, safeStepIndex, steps.length]
  );

  const goBack = useCallback(() => {
    setStepError(null);
    setDraft((prev) => ({
      ...prev,
      step: Math.max(0, safeStepIndex - 1),
    }));
  }, [safeStepIndex]);

  // Enter-key navigation for Typeform feel on desktop
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (currentStep === "done" || currentStep === "instapay" || currentStep === "summary") {
        return;
      }
      if (e.key === "Enter" && !e.shiftKey) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === "TEXTAREA" || tag === "BUTTON" || tag === "SELECT") return;
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentStep, goNext]);

  const handleFileUpload = async (slot: DraftFileSlot, file: File | null) => {
    if (!file) return;
    setStepError(null);
    setUploadingSlot(slot);

    // Save local backup immediately so app switching on iOS/Android never loses the file
    await saveDraftBlob(slot, file);
    if (slot === "profile_photo" && file.type.startsWith("image/")) {
      const u = URL.createObjectURL(file);
      previewUrlsRef.current.push(u);
      setPhotoPreviewUrl(u);
    } else if (slot === "eligibility_doc") {
      setProofPreviewName(file.name);
    } else if (slot === "payment_proof" && file.type.startsWith("image/")) {
      const u = URL.createObjectURL(file);
      previewUrlsRef.current.push(u);
      setReceiptPreviewUrl(u);
    }

    try {
      const fd = new FormData();
      fd.set("slot", slot);
      fd.set("draftId", draft.draftId);
      fd.set("file", file);
      const res = await fetch("/api/public/id-cards/draft-upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Upload failed");

      setDraft((prev) => ({
        ...prev,
        uploadedFiles: {
          ...prev.uploadedFiles,
          [slot]: {
            storagePath: json.storagePath,
            fileName: json.fileName,
            mimeType: json.mimeType,
          },
        },
      }));
    } catch (err) {
      setStepError(
        err instanceof Error
          ? err.message
          : "Upload failed. Check your connection and try again."
      );
    } finally {
      setUploadingSlot(null);
    }
  };

  const toggleMerchItem = (item: IdCardMerchItem, size: string | null = null) => {
    setDraft((prev) => {
      const exists = prev.selectedMerch.find((s) => s.merchItemId === item.id);
      if (exists && (!size || exists.selectedSize === size)) {
        return {
          ...prev,
          selectedMerch: prev.selectedMerch.filter((s) => s.merchItemId !== item.id),
        };
      }
      if (exists && size) {
        return {
          ...prev,
          selectedMerch: prev.selectedMerch.map((s) =>
            s.merchItemId === item.id ? { ...s, selectedSize: size } : s
          ),
        };
      }
      return {
        ...prev,
        selectedMerch: [
          ...prev.selectedMerch,
          { merchItemId: item.id, selectedSize: size, quantity: 1 },
        ],
      };
    });
  };

  const selectAllPins = () => {
    setDraft((prev) => {
      const nonPins = prev.selectedMerch.filter(
        (s) => merchById.get(s.merchItemId)?.category !== "pin"
      );
      return {
        ...prev,
        selectedMerch: [
          ...nonPins,
          ...pins.map((p) => ({ merchItemId: p.id, selectedSize: null, quantity: 1 })),
        ],
      };
    });
  };

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (modeOverride?: "pay_now_instapay" | "pay_later") => {
    const mode = modeOverride ?? draft.paymentMode;
    setStepError(null);
    if (
      mode === "pay_now_instapay" &&
      !draft.uploadedFiles.payment_proof?.storagePath &&
      !draft.instapayReference.trim()
    ) {
      setStepError("Please upload your InstaPay receipt screenshot before submitting.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/id-cards/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nameEnglish: draft.nameEnglish.trim(),
          nameArabic: draft.nameArabic.trim(),
          email: draft.email.trim().toLowerCase(),
          phone: draft.phone.trim(),
          university: resolvedUniversity,
          faculty: draft.faculty.trim(),
          department: draft.department.trim(),
          dateOfBirth: draft.dateOfBirth || null,
          passportNumber: draft.passportNumber.trim().toUpperCase(),
          membershipTier: draft.membershipTier,
          profilePhotoPath: draft.uploadedFiles.profile_photo?.storagePath ?? "",
          eligibilityDocPath: draft.uploadedFiles.eligibility_doc?.storagePath ?? "",
          paymentMode: mode,
          instapayReference: draft.instapayReference.trim(),
          proofStoragePath:
            mode === "pay_now_instapay"
              ? draft.uploadedFiles.payment_proof?.storagePath ?? ""
              : "",
          draftId: draft.draftId,
          merchItems: draft.selectedMerch,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not submit application.");

      const app = json.application as SubmittedResult;
      setSubmitted(app);
      saveLastSubmittedRef(app.reference_code, draft.email.trim().toLowerCase());
      clearDraftStorage();
    } catch (err) {
      setStepError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetDraft = () => {
    clearDraftStorage();
    setDraft(createEmptyDraft());
    setPhotoPreviewUrl(null);
    setProofPreviewName(null);
    setReceiptPreviewUrl(null);
    setResumedNotice(false);
    setStepError(null);
  };

  const stepNumberDisplay = Math.max(1, safeStepIndex);

  return (
    <div className="min-h-dvh bg-white text-[#121c16] flex flex-col">
      {/* Thin Top Progress Bar (Typeform-style) */}
      <div className="fixed top-0 left-0 right-0 z-30 h-[4px] bg-[#e6efe9]">
        <div
          className="h-full bg-[#008751] transition-all duration-500 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Minimal Header */}
      <header className="sticky top-[4px] z-20 bg-white/95 backdrop-blur px-4 sm:px-6 h-14 flex items-center justify-between border-b border-transparent">
        <div className="flex items-center gap-2">
          <img
            src="/assets/website/nsue-logo-192.png"
            alt="NSUE"
            className="h-7 w-7 object-contain"
          />
          <span className="text-[13px] font-bold tracking-tight text-[#0d1f16]">
            NSUE ID Card
          </span>
        </div>

        <div className="flex items-center gap-2">
          {resumedNotice && !submitted ? (
            <button
              type="button"
              onClick={resetDraft}
              className="inline-flex items-center gap-1 rounded-full border border-[#e2e7e4] px-2.5 py-1 text-[11px] font-medium text-[#5e6b64] hover:bg-[#f5f7f6] cursor-pointer"
            >
              <RotateCcw size={11} />
              <span>Start over</span>
            </button>
          ) : null}
          <Link
            href="/idcard/status"
            className="rounded-full border border-[#e2e7e4] px-3 py-1 text-[12px] font-semibold text-[#2a3630] hover:bg-[#f5f7f6]"
          >
            Track Status
          </Link>
        </div>
      </header>

      {/* Main Centered Stage */}
      <main className="flex-1 flex flex-col items-center justify-center px-5 py-6 pb-28 sm:pb-24">
        <div className="w-full max-w-[600px]">
          {resumedNotice && !submitted && currentStep !== "welcome" ? (
            <div className="mb-5 inline-flex items-center gap-1.5 rounded-full bg-[#eef8f2] px-3 py-1 text-[11.5px] font-medium text-[#0f6220]">
              <Check size={12} />
              <span>Welcome back — your progress was saved on this device</span>
            </div>
          ) : null}

          {/* STEP 0: WELCOME */}
          {currentStep === "welcome" ? (
            <div className="space-y-6 text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#eef8f2] px-3.5 py-1 text-[12px] font-semibold text-[#007144]">
                <Sparkles size={13} />
                <span>Official 2026 Student ID Portal</span>
              </div>
              <h1 className="text-[32px] sm:text-[42px] font-bold tracking-[-0.03em] leading-[1.1] text-[#0d1f16]">
                Get your official <span className="text-[#008751]">NSUE ID Card</span> in 2 minutes.
              </h1>
              <p className="text-[15.5px] leading-relaxed text-[#4f5d55] max-w-[520px]">
                Smooth step-by-step application built for your phone. Your progress saves
                automatically — even if you switch out to InstaPay and come right back.
              </p>

              <div className="rounded-2xl border border-[#e3eae5] bg-[#f8fbf9] p-4 grid gap-2.5 sm:grid-cols-2 text-left text-[13px] text-[#26382e]">
                <div className="flex items-center gap-2">
                  <Check size={15} className="text-[#008751] shrink-0" />
                  <span>School ID or Attestation Letter (قيد دراسي)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check size={15} className="text-[#008751] shrink-0" />
                  <span>Clean portrait photo for your card</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check size={15} className="text-[#008751] shrink-0" />
                  <span>Passport number &amp; university details</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check size={15} className="text-[#008751] shrink-0" />
                  <span>Pay now via InstaPay or pay later</span>
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="button"
                  onClick={() => goNext(true)}
                  className="w-full sm:w-auto h-13 px-8 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[16px] font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-[0.98] cursor-pointer"
                >
                  <span>Start Application</span>
                  <ArrowRight size={18} />
                </button>
                <span className="text-[12px] text-[#6d7a73]">
                  Takes ~2 minutes • Auto-saved
                </span>
              </div>

              {lastRef ? (
                <div className="pt-3 text-[12.5px] text-[#5e6b64]">
                  Already applied? Last code:{" "}
                  <Link
                    href={`/idcard/status?ref=${encodeURIComponent(lastRef.refCode)}&email=${encodeURIComponent(lastRef.email)}`}
                    className="font-mono font-bold text-[#008751] hover:underline"
                  >
                    {lastRef.refCode}
                  </Link>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* STEP 1: FULL NAME (ENGLISH + ARABIC) */}
          {currentStep === "name" ? (
            <div className="space-y-6">
              <StepHeader
                num={stepNumberDisplay}
                title="What's your full name?"
                subtitle="Enter it in both English and Arabic exactly as you want it printed on your ID card."
              />
              <div className="space-y-5">
                <TypeformField label="Full Name (English)">
                  <input
                    type="text"
                    autoFocus
                    value={draft.nameEnglish}
                    onChange={(e) => updateDraft({ nameEnglish: e.target.value })}
                    placeholder="e.g. Ibrahim Musa Adeyemi"
                    className="w-full border-0 border-b-2 border-[#d4ddd7] bg-transparent py-2.5 text-[20px] sm:text-[22px] text-[#0d1f16] placeholder:text-[#b4c0b8] outline-none focus:border-[#008751] transition-colors"
                  />
                </TypeformField>
                <TypeformField label="Full Name in Arabic (الاسم الكامل بالعربية)">
                  <input
                    type="text"
                    dir="rtl"
                    value={draft.nameArabic}
                    onChange={(e) => updateDraft({ nameArabic: e.target.value })}
                    placeholder="مثال: إبراهيم موسى أديمي"
                    className="w-full border-0 border-b-2 border-[#d4ddd7] bg-transparent py-2.5 text-[20px] sm:text-[22px] text-[#0d1f16] placeholder:text-[#b4c0b8] outline-none focus:border-[#008751] transition-colors"
                  />
                </TypeformField>
              </div>
              <OkRow error={stepError} onClick={() => goNext()} />
            </div>
          ) : null}

          {/* STEP 2: CONTACT */}
          {currentStep === "contact" ? (
            <div className="space-y-6">
              <StepHeader
                num={stepNumberDisplay}
                title="Where can we reach you?"
                subtitle="We'll use these for status updates, receipt verification, and pickup alerts."
              />
              <div className="space-y-5">
                <TypeformField label="Email Address">
                  <input
                    type="email"
                    autoFocus
                    value={draft.email}
                    onChange={(e) => updateDraft({ email: e.target.value })}
                    placeholder="you@example.com"
                    className="w-full border-0 border-b-2 border-[#d4ddd7] bg-transparent py-2.5 text-[20px] sm:text-[22px] text-[#0d1f16] placeholder:text-[#b4c0b8] outline-none focus:border-[#008751]"
                  />
                </TypeformField>
                <TypeformField label="WhatsApp / Phone Number">
                  <input
                    type="tel"
                    value={draft.phone}
                    onChange={(e) => updateDraft({ phone: e.target.value })}
                    placeholder="+20 100 000 0000"
                    className="w-full border-0 border-b-2 border-[#d4ddd7] bg-transparent py-2.5 text-[20px] sm:text-[22px] text-[#0d1f16] placeholder:text-[#b4c0b8] outline-none focus:border-[#008751]"
                  />
                </TypeformField>
              </div>
              <OkRow error={stepError} onClick={() => goNext()} />
            </div>
          ) : null}

          {/* STEP 3: ACADEMIC */}
          {currentStep === "academic" ? (
            <div className="space-y-6">
              <StepHeader
                num={stepNumberDisplay}
                title="Which school do you attend?"
                subtitle="Pick your institution, then add your faculty and department."
              />
              <div className="space-y-5">
                <TypeformField label="Institution / University">
                  <select
                    value={draft.university}
                    onChange={(e) => updateDraft({ university: e.target.value })}
                    className="w-full border-0 border-b-2 border-[#d4ddd7] bg-transparent py-2.5 text-[18px] text-[#0d1f16] outline-none focus:border-[#008751]"
                  >
                    {EGYPT_UNIVERSITIES.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </TypeformField>

                {draft.university === "Other Egyptian University / Institute" ? (
                  <TypeformField label="Write your institution name">
                    <input
                      type="text"
                      value={draft.universityOther}
                      onChange={(e) => updateDraft({ universityOther: e.target.value })}
                      placeholder="Enter university / school name"
                      className="w-full border-0 border-b-2 border-[#d4ddd7] bg-transparent py-2 text-[18px] outline-none focus:border-[#008751]"
                    />
                  </TypeformField>
                ) : null}

                <div className="grid gap-5 sm:grid-cols-2">
                  <TypeformField label="Faculty">
                    <input
                      type="text"
                      value={draft.faculty}
                      onChange={(e) => updateDraft({ faculty: e.target.value })}
                      placeholder="e.g. Medicine, Engineering"
                      className="w-full border-0 border-b-2 border-[#d4ddd7] bg-transparent py-2 text-[18px] placeholder:text-[#b4c0b8] outline-none focus:border-[#008751]"
                    />
                  </TypeformField>
                  <TypeformField label="Department (optional)">
                    <input
                      type="text"
                      value={draft.department}
                      onChange={(e) => updateDraft({ department: e.target.value })}
                      placeholder="e.g. Computer Science"
                      className="w-full border-0 border-b-2 border-[#d4ddd7] bg-transparent py-2 text-[18px] placeholder:text-[#b4c0b8] outline-none focus:border-[#008751]"
                    />
                  </TypeformField>
                </div>
              </div>
              <OkRow error={stepError} onClick={() => goNext()} />
            </div>
          ) : null}

          {/* STEP 4: IDENTITY */}
          {currentStep === "identity" ? (
            <div className="space-y-6">
              <StepHeader
                num={stepNumberDisplay}
                title="A couple of identity details"
                subtitle="Protected privately — visible only to authorized NSUE executives verifying your card."
              />
              <div className="space-y-5">
                <TypeformField label="Date of Birth">
                  <input
                    type="date"
                    value={draft.dateOfBirth}
                    onChange={(e) => updateDraft({ dateOfBirth: e.target.value })}
                    className="w-full border-0 border-b-2 border-[#d4ddd7] bg-transparent py-2.5 text-[19px] text-[#0d1f16] outline-none focus:border-[#008751]"
                  />
                </TypeformField>
                <TypeformField label="Passport Number">
                  <input
                    type="text"
                    value={draft.passportNumber}
                    onChange={(e) =>
                      updateDraft({ passportNumber: e.target.value.toUpperCase() })
                    }
                    placeholder="e.g. A12345678"
                    className="w-full border-0 border-b-2 border-[#d4ddd7] bg-transparent py-2.5 font-mono text-[20px] uppercase tracking-wider placeholder:font-sans placeholder:normal-case placeholder:text-[#b4c0b8] outline-none focus:border-[#008751]"
                  />
                </TypeformField>
                <div className="flex items-center gap-2 text-[12px] text-[#4c6155]">
                  <ShieldCheck size={15} className="text-[#008751] shrink-0" />
                  <span>Your passport number is never shown on the public status tracker.</span>
                </div>
              </div>
              <OkRow error={stepError} onClick={() => goNext()} />
            </div>
          ) : null}

          {/* STEP 5: STUDENT PROOF */}
          {currentStep === "student_proof" ? (
            <div className="space-y-6">
              <StepHeader
                num={stepNumberDisplay}
                title="Upload proof you're a student"
                subtitle="Either your University ID card or your Attestation / Enrollment Letter (إفادة قيد دراسي)."
              />
              <label className="block cursor-pointer rounded-3xl border-2 border-dashed border-[#008751]/45 bg-[#f4fbf7] hover:bg-[#eaf7f0] transition-colors p-8 text-center space-y-3">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#008751] text-white shadow-sm">
                  <FileText size={26} />
                </div>
                {uploadingSlot === "eligibility_doc" ? (
                  <div className="text-[14px] font-semibold text-[#008751]">
                    Uploading securely...
                  </div>
                ) : draft.uploadedFiles.eligibility_doc?.storagePath ? (
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#d0f4d8] px-3 py-1 text-[12.5px] font-bold text-[#0f6220]">
                      <Check size={14} />
                      <span>Uploaded!</span>
                    </div>
                    <div className="text-[13px] font-medium text-[#2c3b32] truncate max-w-[360px] mx-auto">
                      {proofPreviewName || draft.uploadedFiles.eligibility_doc.fileName}
                    </div>
                    <div className="text-[11.5px] text-[#5e6b64]">Tap to replace file</div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="text-[16px] font-bold text-[#0d1f16]">
                      Take a photo or choose a file
                    </div>
                    <div className="text-[12.5px] text-[#5e6b64]">
                      JPG, PNG, WebP, or PDF (max 8 MB)
                    </div>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) =>
                    void handleFileUpload("eligibility_doc", e.target.files?.[0] ?? null)
                  }
                />
              </label>
              <OkRow error={stepError} onClick={() => goNext()} />
            </div>
          ) : null}

          {/* STEP 6: PROFILE PHOTO */}
          {currentStep === "profile_photo" ? (
            <div className="space-y-6">
              <StepHeader
                num={stepNumberDisplay}
                title="Upload a clean profile photo"
                subtitle="This photo will be printed directly on your official NSUE ID card — next you'll see a live preview!"
              />
              <label className="block cursor-pointer rounded-3xl border-2 border-dashed border-[#008751]/45 bg-[#f4fbf7] hover:bg-[#eaf7f0] transition-colors p-6 text-center">
                {photoPreviewUrl ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className="h-36 w-28 overflow-hidden rounded-2xl border-2 border-[#008751] shadow-md bg-white">
                      <img
                        src={photoPreviewUrl}
                        alt="Profile preview"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#d0f4d8] px-3 py-1 text-[12px] font-bold text-[#0f6220]">
                      <Check size={13} />
                      <span>
                        {uploadingSlot === "profile_photo"
                          ? "Saving photo..."
                          : "Looking sharp! Tap to change"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="py-4 space-y-3">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#008751] text-white shadow-sm">
                      <Camera size={26} />
                    </div>
                    <div className="text-[16px] font-bold text-[#0d1f16]">
                      Snap a portrait or upload from gallery
                    </div>
                    <div className="flex flex-wrap justify-center gap-2 text-[11.5px] text-[#4c6155]">
                      <span className="rounded-full bg-white px-2.5 py-1 border border-[#dce7e0]">
                        Plain background
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-1 border border-[#dce7e0]">
                        Face centered &amp; bright
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-1 border border-[#dce7e0]">
                        No filters or caps
                      </span>
                    </div>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) =>
                    void handleFileUpload("profile_photo", e.target.files?.[0] ?? null)
                  }
                />
              </label>
              <OkRow
                label="See My Card Preview"
                error={stepError}
                onClick={() => goNext()}
              />
            </div>
          ) : null}

          {/* STEP 7: LIVE ID CARD PREVIEW + MEMBERSHIP TIER UPGRADE */}
          {currentStep === "tier_preview" ? (
            <div className="space-y-6">
              <div className="text-center space-y-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#fef3c7] px-3 py-0.5 text-[11px] font-bold text-[#92400e]">
                  <Sparkles size={11} />
                  Your live card preview
                </span>
                <h2 className="text-[24px] sm:text-[28px] font-bold tracking-tight text-[#0d1f16]">
                  Choose your membership level
                </h2>
                <p className="text-[13.5px] text-[#5e6b64]">
                  Tap below to watch your ID card update instantly.
                </p>
              </div>

              <LiveIdCardPreview
                nameEnglish={draft.nameEnglish}
                nameArabic={draft.nameArabic}
                university={resolvedUniversity}
                faculty={draft.faculty}
                department={draft.department}
                photoPreviewUrl={photoPreviewUrl}
                tier={draft.membershipTier}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => updateDraft({ membershipTier: "normal" })}
                  className={`rounded-2xl border-2 p-4 text-left transition-all cursor-pointer ${
                    draft.membershipTier === "normal"
                      ? "border-[#008751] bg-[#f3fbf6] shadow-sm"
                      : "border-[#e2e7e4] bg-white hover:border-[#b7d6c5]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-bold text-[#0d1f16]">Normal Member</span>
                    <span className="text-[15px] font-bold text-[#008751]">
                      {formatMoney(settings.normal_card_fee, settings.currency)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12px] text-[#5e6b64] leading-relaxed">
                    Official NSUE student ID card with full standard Union membership &amp; access.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => updateDraft({ membershipTier: "honorary" })}
                  className={`relative rounded-2xl border-2 p-4 text-left transition-all cursor-pointer ${
                    draft.membershipTier === "honorary"
                      ? "border-[#c99722] bg-[#fffbf0] shadow-md"
                      : "border-[#eadca9] bg-[#fffdf7] hover:border-[#c99722]"
                  }`}
                >
                  <span className="absolute -top-2.5 right-3 rounded-full bg-gradient-to-r from-[#d4af37] to-[#b8860b] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                    Recommended
                  </span>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-[14px] font-bold text-[#1f1606]">
                      <Sparkles size={14} className="text-[#c99722]" />
                      Honorary Member
                    </span>
                    <span className="text-[15px] font-bold text-[#a67608]">
                      {formatMoney(settings.honorary_card_fee, settings.currency)}
                    </span>
                  </div>
                  <ul className="mt-2 space-y-1 text-[11.5px] text-[#594417]">
                    <li>• High Table access &amp; closeness to Union leadership</li>
                    <li>• First-priority alerts for scholarships &amp; opportunities</li>
                    <li>• Direct mentorship opportunities &amp; gold card edition</li>
                  </ul>
                  <div className="mt-2 text-[11px] font-bold text-[#9a6c04]">
                    Just +
                    {formatMoney(
                      Math.max(0, settings.honorary_card_fee - settings.normal_card_fee),
                      settings.currency
                    )}{" "}
                    more
                  </div>
                </button>
              </div>

              <OkRow label="Continue" onClick={() => goNext(true)} />
            </div>
          ) : null}

          {/* STEP 8: OFFICIAL PINS (3 VARIANTS) */}
          {currentStep === "pins" ? (
            <div className="space-y-5">
              <StepHeader
                num={stepNumberDisplay}
                title="Pin your pride"
                subtitle="Official NSUE lapel pins — tap one, two, or collect all three for your blazer, thobe, or backpack."
              />

              {/* Hero lifestyle shot */}
              {pins[0]?.hero_image_url ? (
                <div className="relative overflow-hidden rounded-2xl border border-[#e3eae5] bg-[#f4f6f5] h-44 sm:h-52">
                  <img
                    src={pins[0].hero_image_url}
                    alt="NSUE Pin worn on jacket"
                    className="h-full w-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent flex items-end p-4">
                    <span className="text-[12.5px] font-semibold text-white">
                      Stand out at events, conferences &amp; campus meetings
                    </span>
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
                {pins.map((pin) => {
                  const selected = draft.selectedMerch.some((s) => s.merchItemId === pin.id);
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      onClick={() => toggleMerchItem(pin)}
                      className={`relative rounded-2xl border-2 p-2.5 sm:p-3 text-left transition-all cursor-pointer flex flex-col ${
                        selected
                          ? "border-[#008751] bg-[#f2fbf6] shadow-sm"
                          : "border-[#e3e8e5] bg-white hover:border-[#a7d2bb]"
                      }`}
                    >
                      {selected ? (
                        <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#008751] text-white">
                          <Check size={12} />
                        </span>
                      ) : null}
                      {pin.badge && !selected ? (
                        <span className="absolute top-2 left-2 rounded-full bg-[#0d1f16] px-2 py-0.5 text-[9px] font-bold text-white">
                          {pin.badge}
                        </span>
                      ) : null}
                      <div className="aspect-square w-full flex items-center justify-center p-1">
                        <img
                          src={pin.image_url}
                          alt={pin.name}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div className="mt-2 text-[11.5px] sm:text-[12.5px] font-bold text-[#0d1f16] leading-tight">
                        {pin.variant_label || pin.name}
                      </div>
                      <div className="mt-0.5 text-[11.5px] font-semibold text-[#008751]">
                        +{formatMoney(pin.price, settings.currency)}
                      </div>
                    </button>
                  );
                })}
              </div>

              {pins.length >= 3 ? (
                <button
                  type="button"
                  onClick={selectAllPins}
                  className="w-full h-11 rounded-2xl border border-[#008751]/40 bg-[#eef8f2] hover:bg-[#e1f4e9] text-[13px] font-bold text-[#0b5c34] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles size={15} />
                  <span>
                    {selectedPinCount >= 3
                      ? "All 3 Pins Added!"
                      : settings.pin_bundle_enabled && settings.pin_bundle_price !== null
                      ? `Get All 3 Collector's Pins for ${formatMoney(settings.pin_bundle_price, settings.currency)}`
                      : "Select All 3 Pins"}
                  </span>
                </button>
              ) : null}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => goNext(true)}
                  className="h-11 px-7 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14px] font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>{selectedPinCount > 0 ? "Next" : "Continue"}</span>
                  <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => goNext(true)}
                  className="text-[13px] font-medium text-[#66736c] hover:text-[#0d1f16] px-2 py-2 cursor-pointer"
                >
                  Skip for now
                </button>
              </div>
            </div>
          ) : null}

          {/* STEP 9: UNION T-SHIRTS (auto-appears when active t-shirts exist in DB!) */}
          {currentStep === "tshirts" ? (
            <div className="space-y-5">
              <StepHeader
                num={stepNumberDisplay}
                title="Grab the official NSUE Tee"
                subtitle="Tap a design to pick your size — wear the Union across campus."
              />
              <div className="grid gap-3.5 sm:grid-cols-2">
                {tshirts.map((shirt) => {
                  const sel = draft.selectedMerch.find((s) => s.merchItemId === shirt.id);
                  const sizes =
                    shirt.available_sizes && shirt.available_sizes.length > 0
                      ? shirt.available_sizes
                      : ["S", "M", "L", "XL", "XXL"];
                  const showSizes = Boolean(sel) || sizePickerForId === shirt.id;

                  return (
                    <div
                      key={shirt.id}
                      className={`rounded-2xl border-2 p-3.5 transition-all ${
                        sel
                          ? "border-[#008751] bg-[#f2fbf6]"
                          : "border-[#e3e8e5] bg-white hover:border-[#a7d2bb]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSizePickerForId(shirt.id)}
                        className="w-full text-left cursor-pointer"
                      >
                        <div className="aspect-[4/3] rounded-xl bg-[#f7f9f8] flex items-center justify-center p-2">
                          <img
                            src={shirt.image_url}
                            alt={shirt.name}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                        <div className="mt-2.5 flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[14px] font-bold text-[#0d1f16]">
                              {shirt.name}
                            </div>
                            <div className="text-[12px] text-[#5e6b64]">
                              {shirt.variant_label}
                            </div>
                          </div>
                          <span className="text-[13.5px] font-bold text-[#008751]">
                            +{formatMoney(shirt.price, settings.currency)}
                          </span>
                        </div>
                      </button>

                      {showSizes ? (
                        <div className="mt-3 pt-3 border-t border-[#e2eae5] space-y-2">
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#5e6b64]">
                            Pick your size
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {sizes.map((sz) => {
                              const active = sel?.selectedSize === sz;
                              return (
                                <button
                                  key={sz}
                                  type="button"
                                  onClick={() => toggleMerchItem(shirt, sz)}
                                  className={`h-8 min-w-[38px] px-2.5 rounded-lg text-[12px] font-bold border cursor-pointer ${
                                    active
                                      ? "bg-[#008751] border-[#008751] text-white"
                                      : "bg-white border-[#d6ddd8] text-[#1f2c24] hover:border-[#008751]"
                                  }`}
                                >
                                  {sz}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => goNext(true)}
                  className="h-11 px-7 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14px] font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Continue</span>
                  <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => goNext(true)}
                  className="text-[13px] font-medium text-[#66736c] hover:text-[#0d1f16] px-2 py-2 cursor-pointer"
                >
                  Skip for now
                </button>
              </div>
            </div>
          ) : null}

          {/* STEP 10: BASEBALL / FACE CAPS */}
          {currentStep === "caps" ? (
            <div className="space-y-5">
              <StepHeader
                num={stepNumberDisplay}
                title={hasAnyMerch ? "Top it off — complete your kit" : "Top off your NSUE look"}
                subtitle="Two embroidered editions across 5 colors — pick your favorite (or mix both styles)."
              />

              {caps[0]?.hero_image_url ? (
                <div className="relative overflow-hidden rounded-2xl border border-[#e3eae5] bg-[#f4f6f5] h-52 sm:h-60">
                  <img
                    src={caps[0].hero_image_url}
                    alt="NSUE Embroidered Cap"
                    className="h-full w-full object-contain bg-[#f7f8f7]"
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-[#0d1f16] px-3 py-1 text-[11px] font-bold text-white">
                    Embroidered • Adjustable Fit
                  </span>
                </div>
              ) : null}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
                {caps.map((cap) => {
                  const selected = draft.selectedMerch.some((s) => s.merchItemId === cap.id);
                  return (
                    <button
                      key={cap.id}
                      type="button"
                      onClick={() => toggleMerchItem(cap)}
                      className={`relative rounded-2xl border-2 p-2.5 sm:p-3 text-left transition-all cursor-pointer flex flex-col ${
                        selected
                          ? "border-[#008751] bg-[#f2fbf6] shadow-sm"
                          : "border-[#e3e8e5] bg-white hover:border-[#a7d2bb]"
                      }`}
                    >
                      {selected ? (
                        <span className="absolute top-2 right-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-[#008751] text-white shadow-sm">
                          <Check size={12} />
                        </span>
                      ) : null}
                      {cap.badge && !selected ? (
                        <span className="absolute top-2 left-2 z-10 rounded-full bg-[#008751] px-2 py-0.5 text-[9px] font-bold text-white">
                          {cap.badge}
                        </span>
                      ) : null}
                      <div className="aspect-square w-full overflow-hidden rounded-xl bg-white flex items-center justify-center p-1.5">
                        <img
                          src={cap.image_url}
                          alt={cap.variant_label}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div className="mt-2 text-[11.5px] sm:text-[12.5px] font-bold text-[#0d1f16] leading-tight">
                        {cap.variant_label || cap.name}
                      </div>
                      <div className="mt-0.5 text-[11.5px] font-semibold text-[#008751]">
                        +{formatMoney(cap.price, settings.currency)}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => goNext(true)}
                  className="h-11 px-7 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14px] font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Review &amp; Pay</span>
                  <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => goNext(true)}
                  className="text-[13px] font-medium text-[#66736c] hover:text-[#0d1f16] px-2 py-2 cursor-pointer"
                >
                  No thanks, skip
                </button>
              </div>
            </div>
          ) : null}

          {/* STEP 11: SUMMARY + PAYMENT CHOICE */}
          {currentStep === "summary" ? (
            <div className="space-y-5">
              <StepHeader
                num={stepNumberDisplay}
                title="Almost done! Review & choose how to pay"
                subtitle="One quick transfer covers your ID card and any merch you added."
              />

              <div className="rounded-3xl border border-[#dce4de] bg-[#fafcfb] p-5 space-y-4">
                <LiveIdCardPreview
                  nameEnglish={draft.nameEnglish}
                  nameArabic={draft.nameArabic}
                  university={resolvedUniversity}
                  faculty={draft.faculty}
                  department={draft.department}
                  photoPreviewUrl={photoPreviewUrl}
                  tier={draft.membershipTier}
                  compact
                />

                <div className="space-y-2 border-t border-[#e3eae5] pt-3 text-[13.5px]">
                  <div className="flex justify-between">
                    <span>
                      NSUE ID Card (
                      <strong>
                        {draft.membershipTier === "honorary" ? "Honorary" : "Normal"}
                      </strong>
                      )
                    </span>
                    <span className="font-semibold">
                      {formatMoney(cardFee, settings.currency)}
                    </span>
                  </div>

                  {draft.selectedMerch.map((s) => {
                    const item = merchById.get(s.merchItemId);
                    if (!item) return null;
                    return (
                      <div key={s.merchItemId} className="flex justify-between text-[#35443c]">
                        <span>
                          {item.variant_label || item.name}
                          {s.selectedSize ? ` (${s.selectedSize})` : ""}
                        </span>
                        <span className="font-medium">
                          {formatMoney(item.price * s.quantity, settings.currency)}
                        </span>
                      </div>
                    );
                  })}

                  {merchSummaryCalc.bundleApplied ? (
                    <div className="flex justify-between text-[#008751] text-[12.5px] font-semibold">
                      <span>Collector&apos;s 3-Pin Bundle Savings</span>
                      <span>-{formatMoney(merchSummaryCalc.bundleSavings, settings.currency)}</span>
                    </div>
                  ) : null}

                  <div className="flex justify-between items-center border-t border-[#d6e0d9] pt-3 text-[17px] font-bold text-[#0d1f16]">
                    <span>Total</span>
                    <span className="text-[#008751]">
                      {formatMoney(grandTotal, settings.currency)}
                    </span>
                  </div>
                </div>
              </div>

              {stepError ? (
                <div className="rounded-xl bg-[#fce8e6] border border-[#f5c6c2] px-4 py-2.5 text-[13px] text-[#b42318]">
                  {stepError}
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    updateDraft({ paymentMode: "pay_now_instapay" });
                    setDraft((prev) => ({
                      ...prev,
                      paymentMode: "pay_now_instapay",
                      step: safeStepIndex + 1,
                    }));
                  }}
                  className="h-14 rounded-2xl bg-[#008751] hover:bg-[#006b3f] text-white px-5 font-bold text-[14.5px] flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <span>Pay Now via InstaPay</span>
                  <ArrowRight size={17} />
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmit("pay_later")}
                  className="h-14 rounded-2xl border-2 border-[#d4ddd7] bg-white hover:bg-[#f4f7f5] text-[#17241c] px-5 font-bold text-[14.5px] cursor-pointer disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Pay Later & Submit"}
                </button>
              </div>
              <p className="text-center text-[11.5px] text-[#66736c]">
                Choosing Pay Later reserves your card &amp; reference code so you can upload your receipt anytime.
              </p>
            </div>
          ) : null}

          {/* STEP 11B: INSTAPAY TRANSFER & RECEIPT UPLOAD */}
          {currentStep === "instapay" ? (
            <div className="space-y-5">
              <StepHeader
                num={stepNumberDisplay}
                title="Send payment via InstaPay"
                subtitle="Switch to your InstaPay app, transfer the exact amount, and come back here — your progress is safely saved!"
              />

              <div className="rounded-3xl border border-[#cde6d7] bg-[#f1faf4] p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold uppercase tracking-wide text-[#0f6220]">
                    Exact Amount to Send
                  </span>
                  <span className="text-[22px] font-extrabold text-[#0d1f16]">
                    {formatMoney(grandTotal, settings.currency)}
                  </span>
                </div>

                <CopyRow
                  label="InstaPay Handle"
                  value={settings.instapay_handle}
                  copied={copiedField === "handle"}
                  onCopy={() => void handleCopy("handle", settings.instapay_handle)}
                />

                {settings.instapay_phone ? (
                  <CopyRow
                    label="InstaPay Phone"
                    value={settings.instapay_phone}
                    copied={copiedField === "phone"}
                    onCopy={() => void handleCopy("phone", settings.instapay_phone)}
                  />
                ) : null}

                <div className="text-[12px] text-[#325743]">
                  Account Name: <strong>{settings.instapay_account_name}</strong>
                </div>
                <div className="text-[12px] text-[#456854] leading-relaxed">
                  {settings.instapay_note}
                </div>
              </div>

              <label className="block cursor-pointer rounded-3xl border-2 border-dashed border-[#008751]/45 bg-white hover:bg-[#f6fbf8] p-6 text-center space-y-2.5 transition-colors">
                {receiptPreviewUrl ? (
                  <div className="flex flex-col items-center gap-2">
                    <img
                      src={receiptPreviewUrl}
                      alt="InstaPay receipt preview"
                      className="h-32 w-auto rounded-xl border border-[#dce4de] object-contain"
                    />
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#d0f4d8] px-3 py-0.5 text-[12px] font-bold text-[#0f6220]">
                      <Check size={13} /> Receipt attached! Tap to change
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#008751] text-white">
                      <Upload size={22} />
                    </div>
                    <div className="text-[15px] font-bold text-[#0d1f16]">
                      {uploadingSlot === "payment_proof"
                        ? "Uploading receipt..."
                        : draft.uploadedFiles.payment_proof?.storagePath
                        ? `Uploaded: ${draft.uploadedFiles.payment_proof.fileName}`
                        : "Upload InstaPay Receipt Screenshot"}
                    </div>
                    <div className="text-[12px] text-[#66736c]">
                      JPG, PNG, WebP, or PDF (max 8 MB)
                    </div>
                  </>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) =>
                    void handleFileUpload("payment_proof", e.target.files?.[0] ?? null)
                  }
                />
              </label>

              <TypeformField label="InstaPay Reference / Sender Name (optional)">
                <input
                  type="text"
                  value={draft.instapayReference}
                  onChange={(e) => updateDraft({ instapayReference: e.target.value })}
                  placeholder="e.g. Sender handle or transfer ref"
                  className="w-full border-0 border-b-2 border-[#d4ddd7] bg-transparent py-2 text-[17px] outline-none focus:border-[#008751]"
                />
              </TypeformField>

              {stepError ? (
                <div className="rounded-xl bg-[#fce8e6] border border-[#f5c6c2] px-4 py-2.5 text-[13px] text-[#b42318]">
                  {stepError}
                </div>
              ) : null}

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  disabled={submitting || uploadingSlot === "payment_proof"}
                  onClick={() => void handleSubmit("pay_now_instapay")}
                  className="flex-1 h-12 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white font-bold text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <span>{submitting ? "Submitting Application..." : "Submit Application"}</span>
                  <ArrowRight size={17} />
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmit("pay_later")}
                  className="h-12 px-5 rounded-full border border-[#d4ddd7] text-[13px] font-semibold text-[#47544d] hover:bg-[#f4f7f5] cursor-pointer"
                >
                  Pay later instead
                </button>
              </div>
            </div>
          ) : null}

          {/* DONE / CONFIRMATION */}
          {currentStep === "done" && submitted ? (
            <div className="space-y-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#d0f4d8] text-[#008751]">
                <PartyPopper size={30} />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#0d1f16]">
                  Application received!
                </h2>
                <p className="text-[14.5px] text-[#5e6b64]">
                  Save your reference code below to track every step of your card.
                </p>
              </div>

              <div className="inline-flex items-center gap-2.5 rounded-2xl border-2 border-[#008751] bg-[#f2fbf6] px-5 py-3">
                <span className="font-mono text-[22px] font-extrabold tracking-wider text-[#006b3f]">
                  {submitted.reference_code}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopy("ref", submitted.reference_code)}
                  className="rounded-lg p-1.5 hover:bg-[#d7f0e1] cursor-pointer"
                  title="Copy reference code"
                >
                  {copiedField === "ref" ? <Check size={16} /> : <Copy size={16} />}
                </button>
              </div>

              <LiveIdCardPreview
                nameEnglish={submitted.name_english}
                nameArabic={submitted.name_arabic ?? undefined}
                university={submitted.university}
                photoPreviewUrl={photoPreviewUrl}
                tier={submitted.membership_tier}
                referenceCode={submitted.reference_code}
                compact
              />

              <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
                <Link
                  href={`/idcard/status?ref=${encodeURIComponent(submitted.reference_code)}&email=${encodeURIComponent(draft.email)}`}
                  className="h-11 px-7 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14px] font-bold inline-flex items-center justify-center gap-2"
                >
                  <span>Track My Application</span>
                  <ArrowRight size={16} />
                </Link>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent("I just applied for my official NSUE Student ID Card! Get yours here: https://idcard.nsue.org/apply")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="h-11 px-6 rounded-full border border-[#dce2de] bg-white hover:bg-[#f4f7f5] text-[13.5px] font-semibold text-[#1f2c24] inline-flex items-center justify-center gap-2"
                >
                  <Share2 size={15} />
                  <span>Share with a friend</span>
                </a>
              </div>
            </div>
          ) : null}
        </div>
      </main>

      {/* Bottom Sticky Navigation & Live Total Bar (Typeform arrows + running total) */}
      {!submitted && currentStep !== "welcome" ? (
        <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-[#e5ebe7] bg-white/95 backdrop-blur px-4 sm:px-6 py-3">
          <div className="mx-auto max-w-[680px] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={goBack}
              className="inline-flex h-9 items-center gap-1 rounded-full border border-[#dce2de] px-3 text-[12.5px] font-semibold text-[#313e37] hover:bg-[#f3f6f4] cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Back</span>
            </button>

            {safeStepIndex >= steps.indexOf("tier_preview") ? (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#f0f7f3] px-3.5 py-1.5 text-[12px] font-bold text-[#0f5132]">
                <ShoppingBag size={13} className="text-[#008751]" />
                <span>
                  {formatMoney(grandTotal, settings.currency)}
                  {hasAnyMerch ? ` • ${draft.selectedMerch.length} merch` : ""}
                </span>
              </div>
            ) : (
              <div className="text-[11.5px] text-[#78857f]">
                Step {safeStepIndex} of {steps.length - 1}
              </div>
            )}

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goBack}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0d1f16] text-white hover:bg-[#1b3a2b] cursor-pointer"
                aria-label="Previous step"
              >
                <ChevronUp size={16} />
              </button>
              <button
                type="button"
                disabled={currentStep === "summary" || currentStep === "instapay"}
                onClick={() => goNext()}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0d1f16] text-white hover:bg-[#1b3a2b] disabled:opacity-30 cursor-pointer"
                aria-label="Next step"
              >
                <ChevronDown size={16} />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function StepHeader({
  num,
  title,
  subtitle,
}: {
  num: number;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-start gap-2.5">
        <span className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-bold text-[#008751] shrink-0">
          {num} <ArrowRight size={13} />
        </span>
        <h2 className="text-[23px] sm:text-[27px] font-bold tracking-[-0.02em] leading-[1.2] text-[#0d1f16]">
          {title}
        </h2>
      </div>
      {subtitle ? (
        <p className="pl-7 text-[14px] leading-relaxed text-[#5e6b64]">{subtitle}</p>
      ) : null}
    </div>
  );
}

function TypeformField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="block text-[12.5px] font-semibold text-[#008751]">{label}</span>
      {children}
    </label>
  );
}

function OkRow({
  label = "OK",
  error,
  onClick,
}: {
  label?: string;
  error?: string | null;
  onClick: () => void;
}) {
  return (
    <div className="space-y-2.5 pt-1">
      {error ? (
        <div className="text-[13px] font-medium text-[#b42318]">{error}</div>
      ) : null}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onClick}
          className="h-11 px-6 rounded-xl bg-[#008751] hover:bg-[#006b3f] text-white text-[14.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
        >
          <span>{label}</span>
          <Check size={16} />
        </button>
        <span className="hidden sm:inline text-[11.5px] text-[#78857f]">
          press <strong>Enter ↵</strong>
        </span>
      </div>
    </div>
  );
}

function CopyRow({
  label,
  value,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#cde6d7] px-3.5 py-2.5">
      <div className="min-w-0">
        <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[#5e6b64]">
          {label}
        </div>
        <div className="font-mono text-[14px] font-bold text-[#0d1f16] truncate">
          {value}
        </div>
      </div>
      <button
        type="button"
        onClick={onCopy}
        className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#eef8f2] px-3 py-1.5 text-[11.5px] font-bold text-[#007144] hover:bg-[#dcf2e6] cursor-pointer"
      >
        {copied ? <Check size={12} /> : <Copy size={12} />}
        <span>{copied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}
