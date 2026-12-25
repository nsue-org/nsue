"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Loader2,
  MoveHorizontal,
  MoveVertical,
  RotateCcw,
  Share2,
  Trash2,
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
  honorary_card_fee: 200,
  instapay_handle: "nsue@instapay",
  instapay_account_name: "Nigerian Students' Union in Egypt",
  instapay_phone: "",
  instapay_note:
    "Open InstaPay, send the exact total, take a screenshot of the receipt, then return here to upload it. Your progress is saved automatically.",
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
    description: "Lapel pin featuring the NSUE seal, Nigeria map, and motto.",
    price: 25,
    available_sizes: [],
    image_url: "/assets/merch/pin-1.webp",
    hero_image_url: "/assets/merch/pin-hero.webp",
    badge: null,
    sort_order: 1,
    stock_qty: null,
  },
  {
    id: "fallback-pin-2",
    category: "pin",
    slug: "pin-nigeria-map",
    name: "Nigeria Map NSUE Pin",
    variant_label: "Map Edition",
    description: "Nigeria map lapel pin with NSUE lettering.",
    price: 25,
    available_sizes: [],
    image_url: "/assets/merch/pin-2.webp",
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
    description: "Glossy green-white-green Nigerian flag lapel pin.",
    price: 20,
    available_sizes: [],
    image_url: "/assets/merch/pin-3.webp",
    hero_image_url: null,
    badge: null,
    sort_order: 3,
    stock_qty: null,
  },
  {
    id: "fallback-shirt-1",
    category: "tshirt",
    slug: "polo-classic-white",
    name: "NSUE Tipped Polo Shirt",
    variant_label: "Classic White",
    description: 'White polo with tipped collar, embroidered crest, and "Be different" script.',
    price: 350,
    available_sizes: ["S", "M", "L", "XL", "XXL"],
    image_url: "/assets/merch/polo-white.webp",
    hero_image_url: "/assets/merch/polo-hero.webp",
    badge: null,
    sort_order: 1,
    stock_qty: null,
  },
  {
    id: "fallback-shirt-2",
    category: "tshirt",
    slug: "polo-stealth-black",
    name: "NSUE Tipped Polo Shirt",
    variant_label: "Stealth Black",
    description: 'Black polo with tipped collar, embroidered crest, and "Be different" script.',
    price: 350,
    available_sizes: ["S", "M", "L", "XL", "XXL"],
    image_url: "/assets/merch/polo-black.webp",
    hero_image_url: "/assets/merch/polo-hero.webp",
    badge: null,
    sort_order: 2,
    stock_qty: null,
  },
  {
    id: "fallback-shirt-3",
    category: "tshirt",
    slug: "polo-emerald-green",
    name: "NSUE Tipped Polo Shirt",
    variant_label: "Emerald Green",
    description: 'Green polo with tipped collar, embroidered crest, and "Be different" script.',
    price: 350,
    available_sizes: ["S", "M", "L", "XL", "XXL"],
    image_url: "/assets/merch/polo-green.webp",
    hero_image_url: "/assets/merch/polo-hero.webp",
    badge: null,
    sort_order: 3,
    stock_qty: null,
  },
  {
    id: "fallback-cap-1",
    category: "cap",
    slug: "cap-black-embroidered",
    name: "NSUE Embroidered Crest Cap",
    variant_label: "Crest (Black)",
    description: "Structured black cap with embroidered NSUE crest.",
    price: 120,
    available_sizes: [],
    image_url: "/assets/merch/cap-crest-black.webp",
    hero_image_url: "/assets/merch/cap-hero.webp",
    badge: null,
    sort_order: 1,
    stock_qty: null,
  },
  {
    id: "fallback-cap-2",
    category: "cap",
    slug: "cap-classic-white",
    name: "NSUE Embroidered Crest Cap",
    variant_label: "Crest (White)",
    description: "White cap with embroidered NSUE crest.",
    price: 120,
    available_sizes: [],
    image_url: "/assets/merch/cap-crest-white.webp",
    hero_image_url: "/assets/merch/cap-hero.webp",
    badge: null,
    sort_order: 2,
    stock_qty: null,
  },
  {
    id: "fallback-cap-3",
    category: "cap",
    slug: "cap-nigerian-green",
    name: "NSUE Embroidered Crest Cap",
    variant_label: "Crest (Green)",
    description: "Green cap with embroidered NSUE crest.",
    price: 120,
    available_sizes: [],
    image_url: "/assets/merch/cap-crest-green.webp",
    hero_image_url: "/assets/merch/cap-hero.webp",
    badge: null,
    sort_order: 3,
    stock_qty: null,
  },
  {
    id: "fallback-cap-4",
    category: "cap",
    slug: "cap-line-white",
    name: "NSUE Line Logo Cap",
    variant_label: "Line (White)",
    description: "White cap with embroidered NSUE oval line patch.",
    price: 120,
    available_sizes: [],
    image_url: "/assets/merch/cap-line-white.webp",
    hero_image_url: "/assets/merch/cap-hero.webp",
    badge: null,
    sort_order: 4,
    stock_qty: null,
  },
  {
    id: "fallback-cap-5",
    category: "cap",
    slug: "cap-line-black",
    name: "NSUE Line Logo Cap",
    variant_label: "Line (Black)",
    description: "Black cap with embroidered NSUE oval line patch.",
    price: 120,
    available_sizes: [],
    image_url: "/assets/merch/cap-line-black.webp",
    hero_image_url: "/assets/merch/cap-hero.webp",
    badge: null,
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
  const [showPhotoGuides, setShowPhotoGuides] = useState(false);

  const previewUrlsRef = useRef<string[]>([]);
  const guidesTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const PHOTO_OFFSET_LIMIT = 140;

  const triggerPhotoGuides = useCallback(() => {
    setShowPhotoGuides(true);
    if (guidesTimerRef.current) clearTimeout(guidesTimerRef.current);
    guidesTimerRef.current = setTimeout(() => {
      setShowPhotoGuides(false);
    }, 1200);
  }, []);

  const setPhotoAxisOffset = useCallback(
    (axis: "x" | "y", value: number) => {
      const clamped = Math.max(-PHOTO_OFFSET_LIMIT, Math.min(PHOTO_OFFSET_LIMIT, value));
      setDraft((prev) => ({
        ...prev,
        photoOffset: {
          ...prev.photoOffset,
          [axis]: clamped,
        },
      }));
      triggerPhotoGuides();
    },
    [triggerPhotoGuides]
  );

  const resetPhotoOffset = useCallback(() => {
    setDraft((prev) => ({
      ...prev,
      photoOffset: { x: 0, y: 0 },
    }));
    triggerPhotoGuides();
  }, [triggerPhotoGuides]);

  const hasPhotoOffset = draft.photoOffset.x !== 0 || draft.photoOffset.y !== 0;

  useEffect(() => {
    return () => {
      if (guidesTimerRef.current) clearTimeout(guidesTimerRef.current);
    };
  }, []);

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
              honorary_card_fee: Number(json.config.settings.honorary_card_fee ?? 200),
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
        // Fallback remains active seamlessly
      });
  }, []);

  useEffect(() => {
    const saved = loadDraftFromStorage();
    if (saved) {
      setDraft(saved);
      if (saved.step > 0 || saved.nameEnglish) setResumedNotice(true);
      if (saved.uploadedFiles.eligibility_doc?.fileName) {
        setProofPreviewName(saved.uploadedFiles.eligibility_doc.fileName);
      }
      void (async () => {
        const photoBlob = await loadDraftBlob("profile_photo");
        if (photoBlob && photoBlob.file.size > 0) {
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
      ? 0
      : Math.round((safeStepIndex / (steps.length - 1)) * 100);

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
        setStepError("Enter your full name in English.");
        return false;
      }
      if (draft.nameArabic.trim().length < 2) {
        setStepError("Enter your full name in Arabic.");
        return false;
      }
    } else if (currentStep === "contact") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
        setStepError("Enter a valid email address.");
        return false;
      }
      if (draft.phone.replace(/[^0-9]/g, "").length < 8) {
        setStepError("Enter an active WhatsApp or phone number.");
        return false;
      }
    } else if (currentStep === "academic") {
      if (!resolvedUniversity) {
        setStepError("Choose your institution.");
        return false;
      }
      if (!draft.faculty.trim()) {
        setStepError("Enter your faculty.");
        return false;
      }
    } else if (currentStep === "identity") {
      if (!draft.dateOfBirth) {
        setStepError("Select your date of birth.");
        return false;
      }
      if (draft.passportNumber.trim().length < 5) {
        setStepError("Enter your passport number.");
        return false;
      }
    } else if (currentStep === "student_proof") {
      if (!draft.uploadedFiles.eligibility_doc?.storagePath) {
        setStepError("UploadYour School ID or Attestation Letter (إفادة قيد دراسي).");
        return false;
      }
    } else if (currentStep === "profile_photo") {
      if (uploadingSlot === "profile_photo") {
        setStepError("Please wait until background removal finishes.");
        return false;
      }
      if (!draft.uploadedFiles.profile_photo?.storagePath) {
        setStepError("Upload a portrait photo for your ID card.");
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

  const handleRemoveProfilePhoto = () => {
    setPhotoPreviewUrl(null);
    setStepError(null);
    setDraft((prev) => {
      const nextFiles = { ...prev.uploadedFiles };
      delete nextFiles.profile_photo;
      return { ...prev, photoOffset: { x: 0, y: 0 }, uploadedFiles: nextFiles };
    });
    // Overwrite IndexedDB slot cleanly by clearing only after user removes photo
    void saveDraftBlob("profile_photo", new File([], "removed"));
  };

  const handleFileUpload = async (slot: DraftFileSlot, file: File | null) => {
    if (!file) return;
    setStepError(null);

    if (slot === "profile_photo") {
      const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
      if (file.type && !allowedTypes.has(file.type.toLowerCase())) {
        setStepError("Profile photo must be a JPG, PNG, or WebP image.");
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        setStepError("Profile photo must be 8 MB or smaller.");
        return;
      }
    }

    setUploadingSlot(slot);

    const previousPreviewUrl = slot === "profile_photo" ? photoPreviewUrl : null;
    const previousFileMeta =
      slot === "profile_photo" ? draft.uploadedFiles.profile_photo : undefined;

    if (slot === "profile_photo" && file.type.startsWith("image/")) {
      // Show original image immediately while Cloudflare removes the background
      const u = URL.createObjectURL(file);
      previewUrlsRef.current.push(u);
      setPhotoPreviewUrl(u);
      // Clear previous path so the user cannot advance/submit until new cutout succeeds
      setDraft((prev) => {
        const nextFiles = { ...prev.uploadedFiles };
        delete nextFiles.profile_photo;
        return { ...prev, uploadedFiles: nextFiles };
      });
    } else if (slot === "eligibility_doc") {
      await saveDraftBlob(slot, file);
      setProofPreviewName(file.name);
    } else if (slot === "payment_proof" && file.type.startsWith("image/")) {
      await saveDraftBlob(slot, file);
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

      if (slot === "profile_photo" && typeof json.previewDataUrl === "string") {
        // Convert processed transparent PNG data URL into a Blob/File for preview & IndexedDB
        const pngRes = await fetch(json.previewDataUrl);
        const pngBlob = await pngRes.blob();
        const pngFile = new File([pngBlob], json.fileName || "portrait.png", {
          type: "image/png",
        });
        await saveDraftBlob("profile_photo", pngFile);
        const processedUrl = URL.createObjectURL(pngBlob);
        previewUrlsRef.current.push(processedUrl);
        setPhotoPreviewUrl(processedUrl);
      }

      setDraft((prev) => ({
        ...prev,
        ...(slot === "profile_photo" ? { photoOffset: { x: 0, y: 0 } } : {}),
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
      if (slot === "profile_photo") {
        // Never silently keep or submit an unprocessed original photo
        if (previousFileMeta?.storagePath && previousPreviewUrl) {
          setPhotoPreviewUrl(previousPreviewUrl);
          setDraft((prev) => ({
            ...prev,
            uploadedFiles: {
              ...prev.uploadedFiles,
              profile_photo: previousFileMeta,
            },
          }));
        } else {
          setPhotoPreviewUrl(null);
          setDraft((prev) => {
            const nextFiles = { ...prev.uploadedFiles };
            delete nextFiles.profile_photo;
            return { ...prev, uploadedFiles: nextFiles };
          });
        }
      }
      setStepError(
        err instanceof Error ? err.message : "Upload failed. Check your connection and try again."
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
    if (uploadingSlot !== null) {
      setStepError("Please wait until your image finishes processing.");
      return;
    }
    if (
      mode === "pay_now_instapay" &&
      !draft.uploadedFiles.payment_proof?.storagePath &&
      !draft.instapayReference.trim()
    ) {
      setStepError("Upload your InstaPay receipt screenshot or choose Pay later.");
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

  const inputClass =
    "w-full border-0 border-b border-[rgba(0,0,0,0.18)] bg-transparent py-2.5 text-[20px] sm:text-[22px] font-normal text-[rgba(0,0,0,0.95)] placeholder:text-[rgba(0,0,0,0.28)] outline-none focus:border-[#008751] transition-colors rounded-none caret-[#008751]";

  return (
    <div
      data-design-system="notion-neue"
      className="min-h-dvh bg-white text-[rgba(0,0,0,0.95)] flex flex-col selection:bg-[#008751]/15 selection:text-[#006837]"
    >
      <div className="fixed top-0 left-0 right-0 z-30 h-[2px] bg-[rgba(0,0,0,0.06)]">
        <div
          className="h-full bg-[#008751] transition-all duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <header className="sticky top-[2px] z-20 h-[64px] bg-white px-5 sm:px-8 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-[14px] font-medium text-[rgba(0,0,0,0.95)] hover:opacity-75 transition-opacity"
          style={{ fontFamily: "var(--ds-font-display)" }}
        >
          <img
            src="/assets/website/nsue-logo-192.png"
            alt="NSUE"
            className="h-7 w-7 object-contain"
          />
          <span>NSUE ID Card</span>
        </Link>

        <div className="flex items-center gap-4">
          {resumedNotice && !submitted && currentStep !== "welcome" ? (
            <button
              type="button"
              onClick={resetDraft}
              className="inline-flex items-center gap-1.5 text-[13px] text-[#78736f] hover:text-[rgba(0,0,0,0.95)] transition-colors cursor-pointer"
            >
              <RotateCcw size={13} />
              <span className="hidden sm:inline">Start over</span>
            </button>
          ) : null}
          <Link
            href="/idcard/status"
            className="text-[13.5px] font-medium text-[rgba(0,0,0,0.75)] hover:text-[rgba(0,0,0,0.95)] transition-colors"
          >
            Track status
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-5 sm:px-8 py-8 pb-24">
        <div className="w-full max-w-[580px]">
          {resumedNotice && !submitted && currentStep !== "welcome" ? (
            <p className="mb-6 text-[13px] text-[#78736f]">
              Progress restored from this device.
            </p>
          ) : null}

          {currentStep === "welcome" ? (
            <div className="space-y-8">
              <div className="space-y-4">
                <h1
                  className="text-[36px] sm:text-[52px] font-medium tracking-[-0.03em] leading-[1.06] text-[rgba(0,0,0,0.95)]"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Apply for your official NSUE ID card.
                </h1>
                <p className="text-[16px] sm:text-[17px] leading-[1.55] text-[#78736f] max-w-[46ch]">
                  The faster, easier way to get your NSUE student ID card. Apply online in
                  moments, from anywhere.
                </p>
              </div>

              <div className="border-t border-[rgba(0,0,0,0.1)] pt-5 grid gap-2 sm:grid-cols-2 text-[14px] text-[rgba(0,0,0,0.75)]">
                <div>School ID or attestation letter (قيد دراسي)</div>
                <div>Clean portrait photo</div>
                <div>Date of birth and passport number</div>
                <div>Pay now on InstaPay or pay later</div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => goNext(true)}
                  className="h-[44px] px-7 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[15px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Start application</span>
                  <ArrowRight size={16} />
                </button>
                <span className="text-[13px] text-[#78736f]">About 1 minute</span>
              </div>

              {lastRef ? (
                <p className="text-[13px] text-[#78736f]">
                  Previous application:{" "}
                  <Link
                    href={`/idcard/status?ref=${encodeURIComponent(lastRef.refCode)}&email=${encodeURIComponent(lastRef.email)}`}
                    className="font-mono text-[rgba(0,0,0,0.9)] underline underline-offset-4 decoration-[rgba(0,0,0,0.25)] hover:decoration-[#008751]"
                  >
                    {lastRef.refCode}
                  </Link>
                </p>
              ) : null}
            </div>
          ) : null}

          {currentStep === "name" ? (
            <div className="space-y-8">
              <StepHeading
                title="What is your full name?"
                subtitle="Enter both English and Arabic exactly as they should appear on your card."
              />
              <div className="space-y-6">
                <Field label="Full name (English)">
                  <input
                    type="text"
                    autoFocus
                    value={draft.nameEnglish}
                    onChange={(e) => updateDraft({ nameEnglish: e.target.value })}
                    placeholder="Ibrahim Musa Adeyemi"
                    className={inputClass}
                  />
                </Field>
                <Field label="Full name (Arabic)">
                  <input
                    type="text"
                    dir="rtl"
                    value={draft.nameArabic}
                    onChange={(e) => updateDraft({ nameArabic: e.target.value })}
                    placeholder="إبراهيم موسى أديمي"
                    className={inputClass}
                  />
                </Field>
              </div>
              <ActionRow error={stepError} onClick={() => goNext()} />
            </div>
          ) : null}

          {currentStep === "contact" ? (
            <div className="space-y-8">
              <StepHeading
                title="How can we reach you?"
                subtitle="Used for status updates, corrections, and pickup coordination."
              />
              <div className="space-y-6">
                <Field label="Email address">
                  <input
                    type="email"
                    autoFocus
                    value={draft.email}
                    onChange={(e) => updateDraft({ email: e.target.value })}
                    placeholder="you@example.com"
                    className={inputClass}
                  />
                </Field>
                <Field label="WhatsApp / phone number">
                  <input
                    type="tel"
                    value={draft.phone}
                    onChange={(e) => updateDraft({ phone: e.target.value })}
                    placeholder="+20 100 000 0000"
                    className={inputClass}
                  />
                </Field>
              </div>
              <ActionRow error={stepError} onClick={() => goNext()} />
            </div>
          ) : null}

          {currentStep === "academic" ? (
            <div className="space-y-8">
              <StepHeading
                title="Where do you study?"
                subtitle="Select your institution, then enter your faculty and department."
              />
              <div className="space-y-6">
                <Field label="Institution">
                  <select
                    value={draft.university}
                    onChange={(e) => updateDraft({ university: e.target.value })}
                    className={`${inputClass} cursor-pointer`}
                  >
                    {EGYPT_UNIVERSITIES.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </Field>

                {draft.university === "Other Egyptian University / Institute" ? (
                  <Field label="Institution name">
                    <input
                      type="text"
                      value={draft.universityOther}
                      onChange={(e) => updateDraft({ universityOther: e.target.value })}
                      placeholder="University or school name"
                      className={inputClass}
                    />
                  </Field>
                ) : null}

                <div className="grid gap-6 sm:grid-cols-2">
                  <Field label="Faculty">
                    <input
                      type="text"
                      value={draft.faculty}
                      onChange={(e) => updateDraft({ faculty: e.target.value })}
                      placeholder="Medicine, Engineering..."
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Department (optional)">
                    <input
                      type="text"
                      value={draft.department}
                      onChange={(e) => updateDraft({ department: e.target.value })}
                      placeholder="Computer Science..."
                      className={inputClass}
                    />
                  </Field>
                </div>
              </div>
              <ActionRow error={stepError} onClick={() => goNext()} />
            </div>
          ) : null}

          {currentStep === "identity" ? (
            <div className="space-y-8">
              <StepHeading
                title="Identity details"
                subtitle="Private. Visible only to authorized NSUE reviewers and never shown publicly."
              />
              <div className="space-y-6">
                <Field label="Date of birth">
                  <input
                    type="date"
                    value={draft.dateOfBirth}
                    onChange={(e) => updateDraft({ dateOfBirth: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field label="Passport number">
                  <input
                    type="text"
                    value={draft.passportNumber}
                    onChange={(e) =>
                      updateDraft({ passportNumber: e.target.value.toUpperCase() })
                    }
                    placeholder="A12345678"
                    className={`${inputClass} font-mono uppercase tracking-[0.04em]`}
                  />
                </Field>
              </div>
              <ActionRow error={stepError} onClick={() => goNext()} />
            </div>
          ) : null}

          {currentStep === "student_proof" ? (
            <div className="space-y-8">
              <StepHeading
                title="Upload proof of enrollment"
                subtitle="Your university ID card or attestation letter (إفادة قيد دراسي)."
              />
              <label className="block cursor-pointer rounded-[12px] border border-[rgba(0,0,0,0.14)] bg-[#fafaf9] hover:bg-[#f3f3f1] transition-colors px-6 py-10 text-center space-y-2.5">
                <FileText size={24} className="mx-auto text-[rgba(0,0,0,0.65)]" strokeWidth={1.6} />
                {uploadingSlot === "eligibility_doc" ? (
                  <p className="text-[14px] text-[#78736f]">Uploading...</p>
                ) : draft.uploadedFiles.eligibility_doc?.storagePath ? (
                  <div className="space-y-1">
                    <p className="text-[14px] font-medium text-[#006837] inline-flex items-center gap-1.5">
                      <Check size={15} />
                      <span>Uploaded</span>
                    </p>
                    <p className="text-[13.5px] text-[rgba(0,0,0,0.8)] truncate max-w-[360px] mx-auto">
                      {proofPreviewName || draft.uploadedFiles.eligibility_doc.fileName}
                    </p>
                    <p className="text-[12px] text-[#78736f]">Tap to replace</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="text-[15px] font-medium text-[rgba(0,0,0,0.9)]">
                      Take a photo or choose a file
                    </p>
                    <p className="text-[12.5px] text-[#78736f]">JPG, PNG, WebP, or PDF up to 8 MB</p>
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
              <ActionRow error={stepError} onClick={() => goNext()} />
            </div>
          ) : null}

          {currentStep === "profile_photo" ? (
            <div className="space-y-8">
              <StepHeading
                title="Upload a portrait photo"
                subtitle="We automatically remove the background for a clean circular portrait on your ID card."
              />
              <div className="space-y-3">
                <label className="block cursor-pointer rounded-[12px] border border-[rgba(0,0,0,0.14)] bg-[#fafaf9] hover:bg-[#f3f3f1] transition-colors px-6 py-8 text-center">
                  {photoPreviewUrl ? (
                    <div className="flex flex-col items-center gap-3">
                      <div
                        className="relative h-36 w-36 overflow-hidden rounded-full border border-[rgba(0,0,0,0.12)]"
                        style={{
                          backgroundImage:
                            "linear-gradient(45deg, #ececec 25%, transparent 25%), linear-gradient(-45deg, #ececec 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ececec 75%), linear-gradient(-45deg, transparent 75%, #ececec 75%)",
                          backgroundSize: "16px 16px",
                          backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
                          backgroundColor: "#ffffff",
                        }}
                      >
                        <img
                          src={photoPreviewUrl}
                          alt="Portrait preview"
                          className={`h-full w-full object-cover object-top transition-opacity ${
                            uploadingSlot === "profile_photo" ? "opacity-45" : "opacity-100"
                          }`}
                        />
                        {uploadingSlot === "profile_photo" ? (
                          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/60 text-[rgba(0,0,0,0.85)] gap-1.5">
                            <Loader2 size={20} className="animate-spin text-[#008751]" />
                            <span className="text-[11px] font-medium">Removing...</span>
                          </div>
                        ) : null}
                      </div>
                      {uploadingSlot === "profile_photo" ? (
                        <p className="text-[13px] text-[#78736f] font-medium inline-flex items-center gap-1.5">
                          <Loader2 size={14} className="animate-spin text-[#008751]" />
                          <span>Removing background &amp; saving...</span>
                        </p>
                      ) : draft.uploadedFiles.profile_photo?.storagePath ? (
                        <p className="text-[13px] text-[#006837] font-medium inline-flex items-center gap-1.5">
                          <Check size={14} />
                          <span>Background removed. Tap to replace.</span>
                        </p>
                      ) : (
                        <p className="text-[13px] text-[#78736f]">Tap to choose a photo</p>
                      )}
                    </div>
                  ) : (
                    <div className="py-3 space-y-2.5">
                      <Camera size={24} className="mx-auto text-[rgba(0,0,0,0.65)]" strokeWidth={1.6} />
                      <p className="text-[15px] font-medium text-[rgba(0,0,0,0.9)]">
                        Take a portrait or choose from gallery
                      </p>
                      <p className="text-[12.5px] text-[#78736f]">JPG, PNG, or WebP up to 8 MB</p>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={uploadingSlot === "profile_photo"}
                    onChange={(e) => {
                      const picked = e.target.files?.[0] ?? null;
                      e.target.value = "";
                      void handleFileUpload("profile_photo", picked);
                    }}
                  />
                </label>

                {photoPreviewUrl && uploadingSlot !== "profile_photo" ? (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={handleRemoveProfilePhoto}
                      className="inline-flex items-center gap-1.5 text-[12.5px] text-[#78736f] hover:text-[#b42318] transition-colors cursor-pointer"
                    >
                      <Trash2 size={13} />
                      <span>Remove photo</span>
                    </button>
                  </div>
                ) : null}
              </div>
              <ActionRow
                label={uploadingSlot === "profile_photo" ? "Processing..." : "Preview card"}
                error={stepError}
                disabled={uploadingSlot === "profile_photo"}
                onClick={() => goNext()}
              />
            </div>
          ) : null}

          {currentStep === "tier_preview" ? (
            <div className="space-y-8">
              <StepHeading
                title="Choose your membership"
                subtitle="Tap an option below to preview your ID card."
              />

              <div className="space-y-4">
                <LiveIdCardPreview
                  nameEnglish={draft.nameEnglish}
                  nameArabic={draft.nameArabic}
                  university={resolvedUniversity}
                  faculty={draft.faculty}
                  department={draft.department}
                  dateOfBirth={draft.dateOfBirth}
                  passportNumber={draft.passportNumber}
                  photoPreviewUrl={photoPreviewUrl}
                  photoOffset={draft.photoOffset}
                  showGuides={showPhotoGuides}
                  tier={draft.membershipTier}
                />

                {photoPreviewUrl ? (
                  <div className="mx-auto w-full max-w-[490px] rounded-[16px] border border-[rgba(0,0,0,0.09)] bg-[#fafaf9] p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[13.5px] font-medium text-[rgba(0,0,0,0.88)]">
                          Align photo
                        </p>
                        <p className="text-[12px] text-[#78736f]">
                          Slide to center your face inside the circle.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={resetPhotoOffset}
                        disabled={!hasPhotoOffset}
                        aria-label="Reset photo position"
                        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition-all ${
                          hasPhotoOffset
                            ? "border-[rgba(0,0,0,0.14)] bg-white text-[rgba(0,0,0,0.85)] hover:border-[#008751] hover:text-[#006837] active:scale-95 cursor-pointer"
                            : "border-transparent bg-transparent text-[rgba(0,0,0,0.28)] cursor-not-allowed"
                        }`}
                      >
                        <RotateCcw size={12} />
                        <span>Reset</span>
                      </button>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <MaterialSlider
                        label="Horizontal"
                        icon={<MoveHorizontal size={14} strokeWidth={2} />}
                        value={draft.photoOffset.x}
                        min={-PHOTO_OFFSET_LIMIT}
                        max={PHOTO_OFFSET_LIMIT}
                        onChange={(v) => setPhotoAxisOffset("x", v)}
                        onInteractStart={() => setShowPhotoGuides(true)}
                        onInteractEnd={triggerPhotoGuides}
                      />
                      <MaterialSlider
                        label="Vertical"
                        icon={<MoveVertical size={14} strokeWidth={2} />}
                        value={draft.photoOffset.y}
                        min={-PHOTO_OFFSET_LIMIT}
                        max={PHOTO_OFFSET_LIMIT}
                        onChange={(v) => setPhotoAxisOffset("y", v)}
                        onInteractStart={() => setShowPhotoGuides(true)}
                        onInteractEnd={triggerPhotoGuides}
                      />
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => updateDraft({ membershipTier: "normal" })}
                  className={`rounded-[12px] border p-4 text-left transition-colors cursor-pointer ${
                    draft.membershipTier === "normal"
                      ? "border-[#008751] bg-[#f7faf8]"
                      : "border-[rgba(0,0,0,0.12)] bg-white hover:border-[rgba(0,0,0,0.28)]"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[15px] font-medium text-[rgba(0,0,0,0.95)]">
                      Normal Member
                    </span>
                    <span className="text-[14px] font-medium tabular-nums text-[rgba(0,0,0,0.8)]">
                      {formatMoney(settings.normal_card_fee, settings.currency)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13px] text-[#78736f] leading-[1.45]">
                    Official NSUE student ID card and standard Union access.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => updateDraft({ membershipTier: "honorary" })}
                  className={`rounded-[12px] border p-4 text-left transition-colors cursor-pointer ${
                    draft.membershipTier === "honorary"
                      ? "border-[#191714] bg-[#faf9f5]"
                      : "border-[rgba(0,0,0,0.12)] bg-white hover:border-[rgba(0,0,0,0.28)]"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[15px] font-medium text-[rgba(0,0,0,0.95)]">
                      Honorary Member
                    </span>
                    <span className="text-[14px] font-medium tabular-nums text-[rgba(0,0,0,0.9)]">
                      {formatMoney(settings.honorary_card_fee, settings.currency)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13px] text-[#78736f] leading-[1.45]">
                    Event high table access, early opportunity alerts, mentorship, and matte-black
                    edition card.
                  </p>
                </button>
              </div>

              <ActionRow label="Continue" onClick={() => goNext(true)} />
            </div>
          ) : null}

          {currentStep === "pins" ? (
            <div className="space-y-6">
              <StepHeading
                title="Add lapel pins"
                subtitle="Optional. Select one, two, or all three designs."
              />

              {pins[0]?.hero_image_url ? (
                <div className="overflow-hidden rounded-[12px] h-44 sm:h-52 bg-[#f5f5f4]">
                  <img
                    src={pins[0].hero_image_url}
                    alt="NSUE pin worn on lapel"
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : null}

              <div className="grid grid-cols-3 gap-2 sm:gap-4">
                {pins.map((pin) => {
                  const selected = draft.selectedMerch.some((s) => s.merchItemId === pin.id);
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      onClick={() => toggleMerchItem(pin)}
                      className="group text-left cursor-pointer space-y-1.5 sm:space-y-2 min-w-0"
                    >
                      <div
                        className={`relative aspect-square rounded-[10px] sm:rounded-[12px] bg-[#fafaf9] border flex items-center justify-center p-2 sm:p-3 transition-colors ${
                          selected
                            ? "border-[#008751]"
                            : "border-[rgba(0,0,0,0.08)] group-hover:border-[rgba(0,0,0,0.22)]"
                        }`}
                      >
                        {selected ? (
                          <span className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full bg-[#008751] text-white">
                            <Check size={10} strokeWidth={2.5} />
                          </span>
                        ) : null}
                        <img
                          src={pin.image_url}
                          alt={pin.name}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-[11px] sm:text-[12.5px] font-medium text-[rgba(0,0,0,0.92)] leading-tight">
                          {pin.variant_label || pin.name}
                        </div>
                        <div className="text-[10.5px] sm:text-[12px] tabular-nums text-[#78736f]">
                          {formatMoney(pin.price, settings.currency)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => goNext(true)}
                  className="h-[44px] px-6 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14.5px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>{selectedPinCount > 0 ? "Continue" : "Skip"}</span>
                  <ArrowRight size={15} />
                </button>
                {pins.length >= 3 && selectedPinCount < 3 ? (
                  <button
                    type="button"
                    onClick={selectAllPins}
                    className="text-[13.5px] font-medium text-[rgba(0,0,0,0.75)] underline underline-offset-4 decoration-[rgba(0,0,0,0.25)] hover:text-[#006837] hover:decoration-[#008751] cursor-pointer"
                  >
                    {settings.pin_bundle_enabled && settings.pin_bundle_price !== null
                      ? `Select all 3 (${formatMoney(settings.pin_bundle_price, settings.currency)})`
                      : "Select all 3"}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {currentStep === "tshirts" ? (
            <div className="space-y-6">
              <StepHeading
                title="Add the NSUE polo"
                subtitle="Optional. Tap a color to choose your size."
              />

              {tshirts[0]?.hero_image_url ? (
                <div className="overflow-hidden rounded-[12px] h-64 sm:h-[340px] bg-[#f5f5f4]">
                  <img
                    src={tshirts[0].hero_image_url}
                    alt="NSUE polo shirt"
                    className="h-full w-full object-cover object-[50%_22%]"
                  />
                </div>
              ) : null}

              <div className="grid grid-cols-3 gap-2 sm:gap-4">
                {tshirts.map((shirt) => {
                  const sel = draft.selectedMerch.find((s) => s.merchItemId === shirt.id);
                  const sizes =
                    shirt.available_sizes && shirt.available_sizes.length > 0
                      ? shirt.available_sizes
                      : ["S", "M", "L", "XL", "XXL"];
                  const showSizes = Boolean(sel) || sizePickerForId === shirt.id;

                  return (
                    <div key={shirt.id} className="space-y-1.5 sm:space-y-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => setSizePickerForId(shirt.id)}
                        className="w-full text-left cursor-pointer group space-y-1.5 sm:space-y-2"
                      >
                        <div
                          className={`relative aspect-[3/4] overflow-hidden rounded-[10px] sm:rounded-[12px] border transition-colors bg-[#f5f5f4] ${
                            sel
                              ? "border-[#008751]"
                              : sizePickerForId === shirt.id
                              ? "border-[rgba(0,0,0,0.35)] sm:border-[rgba(0,0,0,0.08)]"
                              : "border-[rgba(0,0,0,0.08)] group-hover:border-[rgba(0,0,0,0.22)]"
                          }`}
                        >
                          {sel ? (
                            <span className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 z-10 flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full bg-[#008751] text-white">
                              <Check size={10} strokeWidth={2.5} />
                            </span>
                          ) : null}
                          <img
                            src={shirt.image_url}
                            alt={shirt.variant_label || shirt.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2">
                          <span className="text-[11px] sm:text-[13px] font-medium text-[rgba(0,0,0,0.92)] leading-tight">
                            {shirt.variant_label || shirt.name}
                          </span>
                          <span className="text-[10.5px] sm:text-[12px] tabular-nums text-[#78736f]">
                            {formatMoney(shirt.price, settings.currency)}
                          </span>
                        </div>
                      </button>

                      {showSizes ? (
                        <div className="hidden sm:flex flex-wrap gap-1 pt-0.5">
                          {sizes.map((sz) => {
                            const active = sel?.selectedSize === sz;
                            return (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => toggleMerchItem(shirt, sz)}
                                className={`h-7 min-w-[34px] px-2 rounded-[6px] text-[11.5px] font-medium border transition-colors cursor-pointer ${
                                  active
                                    ? "bg-[#008751] border-[#008751] text-white"
                                    : "bg-white border-[rgba(0,0,0,0.14)] text-[rgba(0,0,0,0.8)] hover:border-[rgba(0,0,0,0.4)]"
                                }`}
                              >
                                {sz}
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {(() => {
                const activeShirt =
                  tshirts.find((s) => s.id === sizePickerForId) ??
                  tshirts.find((s) =>
                    draft.selectedMerch.some((m) => m.merchItemId === s.id)
                  );
                if (!activeShirt) return null;
                const sel = draft.selectedMerch.find(
                  (m) => m.merchItemId === activeShirt.id
                );
                const sizes =
                  activeShirt.available_sizes && activeShirt.available_sizes.length > 0
                    ? activeShirt.available_sizes
                    : ["S", "M", "L", "XL", "XXL"];
                return (
                  <div className="sm:hidden rounded-[10px] border border-[rgba(0,0,0,0.1)] bg-[#fafaf9] p-3 space-y-2">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-[rgba(0,0,0,0.9)]">
                        Size: {activeShirt.variant_label || activeShirt.name}
                      </span>
                      {sel?.selectedSize ? (
                        <span className="text-[#006837] font-medium">
                          {sel.selectedSize}
                        </span>
                      ) : (
                        <span className="text-[#78736f]">Tap to select</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {sizes.map((sz) => {
                        const active = sel?.selectedSize === sz;
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => toggleMerchItem(activeShirt, sz)}
                            className={`h-9 min-w-[44px] px-3 rounded-[8px] text-[12.5px] font-medium border transition-colors cursor-pointer ${
                              active
                                ? "bg-[#008751] border-[#008751] text-white"
                                : "bg-white border-[rgba(0,0,0,0.14)] text-[rgba(0,0,0,0.85)]"
                            }`}
                          >
                            {sz}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              <ActionRow label="Continue" onClick={() => goNext(true)} secondaryLabel="Skip" onSecondary={() => goNext(true)} />
            </div>
          ) : null}

          {currentStep === "caps" ? (
            <div className="space-y-6">
              <StepHeading
                title="Add an embroidered cap"
                subtitle="Optional. Crest and Line editions."
              />

              {caps[0]?.hero_image_url ? (
                <div className="overflow-hidden rounded-[12px] h-48 sm:h-56 bg-[#f7f7f6] flex items-center justify-center">
                  <img
                    src={caps[0].hero_image_url}
                    alt="NSUE embroidered cap"
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : null}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-4">
                {caps.map((cap) => {
                  const selected = draft.selectedMerch.some((s) => s.merchItemId === cap.id);
                  return (
                    <button
                      key={cap.id}
                      type="button"
                      onClick={() => toggleMerchItem(cap)}
                      className="group text-left cursor-pointer space-y-2"
                    >
                      <div
                        className={`relative aspect-square rounded-[12px] bg-[#fafaf9] border flex items-center justify-center p-2.5 transition-colors ${
                          selected
                            ? "border-[#008751]"
                            : "border-[rgba(0,0,0,0.08)] group-hover:border-[rgba(0,0,0,0.22)]"
                        }`}
                      >
                        {selected ? (
                          <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#008751] text-white">
                            <Check size={11} strokeWidth={2.5} />
                          </span>
                        ) : null}
                        <img
                          src={cap.image_url}
                          alt={cap.variant_label}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-[12.5px] font-medium text-[rgba(0,0,0,0.92)] leading-tight">
                          {cap.variant_label || cap.name}
                        </div>
                        <div className="text-[12px] tabular-nums text-[#78736f]">
                          {formatMoney(cap.price, settings.currency)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <ActionRow label="Review order" onClick={() => goNext(true)} secondaryLabel="Skip" onSecondary={() => goNext(true)} />
            </div>
          ) : null}

          {currentStep === "summary" ? (
            <div className="space-y-7">
              <StepHeading
                title="Review and pay"
                subtitle="Confirm your card and items, then choose to pay now or later."
              />

              <LiveIdCardPreview
                nameEnglish={draft.nameEnglish}
                nameArabic={draft.nameArabic}
                university={resolvedUniversity}
                faculty={draft.faculty}
                department={draft.department}
                dateOfBirth={draft.dateOfBirth}
                passportNumber={draft.passportNumber}
                photoPreviewUrl={photoPreviewUrl}
                photoOffset={draft.photoOffset}
                tier={draft.membershipTier}
                compact
              />

              <div className="border-t border-b border-[rgba(0,0,0,0.1)] divide-y divide-[rgba(0,0,0,0.07)] text-[14.5px]">
                <div className="py-3 flex justify-between">
                  <span className="text-[rgba(0,0,0,0.85)]">
                    NSUE ID card ({draft.membershipTier === "honorary" ? "Honorary" : "Normal"})
                  </span>
                  <span className="tabular-nums font-medium">
                    {formatMoney(cardFee, settings.currency)}
                  </span>
                </div>
                {draft.selectedMerch.map((s) => {
                  const item = merchById.get(s.merchItemId);
                  if (!item) return null;
                  return (
                    <div key={s.merchItemId} className="py-3 flex justify-between text-[#57534e]">
                      <span>
                        {item.variant_label || item.name}
                        {s.selectedSize ? ` · ${s.selectedSize}` : ""}
                      </span>
                      <span className="tabular-nums">
                        {formatMoney(item.price * s.quantity, settings.currency)}
                      </span>
                    </div>
                  );
                })}
                {merchSummaryCalc.bundleApplied ? (
                  <div className="py-3 flex justify-between text-[#006837] text-[13.5px]">
                    <span>All-3-pins discount</span>
                    <span className="tabular-nums">
                      -{formatMoney(merchSummaryCalc.bundleSavings, settings.currency)}
                    </span>
                  </div>
                ) : null}
                <div className="py-3.5 flex justify-between text-[16px] font-medium text-[rgba(0,0,0,0.95)]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatMoney(grandTotal, settings.currency)}</span>
                </div>
              </div>

              {stepError ? (
                <p className="text-[13.5px] text-[#b42318]">{stepError}</p>
              ) : null}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setDraft((prev) => ({
                      ...prev,
                      paymentMode: "pay_now_instapay",
                      step: safeStepIndex + 1,
                    }));
                  }}
                  className="h-[44px] px-7 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14.5px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Pay now via InstaPay</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmit("pay_later")}
                  className="h-[44px] px-6 rounded-full border border-[rgba(0,0,0,0.16)] bg-white hover:bg-[#f6f6f5] text-[rgba(0,0,0,0.88)] text-[14.5px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Pay later"}
                </button>
              </div>
            </div>
          ) : null}

          {currentStep === "instapay" ? (
            <div className="space-y-7">
              <StepHeading title="Pay via InstaPay" subtitle={settings.instapay_note} />

              <div className="border-t border-b border-[rgba(0,0,0,0.1)] divide-y divide-[rgba(0,0,0,0.07)]">
                <div className="py-3.5 flex items-center justify-between">
                  <span className="text-[13.5px] text-[#78736f]">Amount</span>
                  <span className="text-[18px] font-medium tabular-nums text-[rgba(0,0,0,0.95)]">
                    {formatMoney(grandTotal, settings.currency)}
                  </span>
                </div>
                <CopyLine
                  label="InstaPay handle"
                  value={settings.instapay_handle}
                  copied={copiedField === "handle"}
                  onCopy={() => void handleCopy("handle", settings.instapay_handle)}
                />
                {settings.instapay_phone ? (
                  <CopyLine
                    label="Phone"
                    value={settings.instapay_phone}
                    copied={copiedField === "phone"}
                    onCopy={() => void handleCopy("phone", settings.instapay_phone)}
                  />
                ) : null}
                <div className="py-3 flex items-center justify-between text-[13.5px]">
                  <span className="text-[#78736f]">Account</span>
                  <span className="text-[rgba(0,0,0,0.9)]">{settings.instapay_account_name}</span>
                </div>
              </div>

              <label className="block cursor-pointer rounded-[12px] border border-[rgba(0,0,0,0.14)] bg-[#fafaf9] hover:bg-[#f3f3f1] transition-colors px-6 py-7 text-center space-y-2">
                {receiptPreviewUrl ? (
                  <div className="flex flex-col items-center gap-2.5">
                    <img
                      src={receiptPreviewUrl}
                      alt="InstaPay receipt"
                      className="h-28 w-auto rounded-[8px] border border-[rgba(0,0,0,0.1)] object-contain bg-white"
                    />
                    <span className="text-[13px] font-medium text-[#006837]">
                      Receipt attached. Tap to replace.
                    </span>
                  </div>
                ) : (
                  <>
                    <Upload size={20} className="mx-auto text-[rgba(0,0,0,0.65)]" strokeWidth={1.6} />
                    <div className="text-[14.5px] font-medium text-[rgba(0,0,0,0.9)]">
                      {uploadingSlot === "payment_proof"
                        ? "Uploading receipt..."
                        : draft.uploadedFiles.payment_proof?.storagePath
                        ? draft.uploadedFiles.payment_proof.fileName
                        : "Upload InstaPay receipt"}
                    </div>
                    <div className="text-[12px] text-[#78736f]">Screenshot or PDF up to 8 MB</div>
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

              <Field label="InstaPay reference or sender handle (optional)">
                <input
                  type="text"
                  value={draft.instapayReference}
                  onChange={(e) => updateDraft({ instapayReference: e.target.value })}
                  placeholder="Optional reference"
                  className={inputClass}
                />
              </Field>

              {stepError ? <p className="text-[13.5px] text-[#b42318]">{stepError}</p> : null}

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  disabled={submitting || uploadingSlot === "payment_proof"}
                  onClick={() => void handleSubmit("pay_now_instapay")}
                  className="h-[44px] px-7 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14.5px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span>{submitting ? "Submitting..." : "Submit application"}</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmit("pay_later")}
                  className="text-[13.5px] text-[#78736f] hover:text-[rgba(0,0,0,0.95)] cursor-pointer"
                >
                  Pay later instead
                </button>
              </div>
            </div>
          ) : null}

          {currentStep === "done" && submitted ? (
            <div className="space-y-7 text-center">
              <div className="space-y-2">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#eef6f1] text-[#008751]">
                  <Check size={20} strokeWidth={2.2} />
                </div>
                <h2
                  className="text-[30px] sm:text-[36px] font-medium tracking-[-0.025em] text-[rgba(0,0,0,0.95)]"
                  style={{ fontFamily: "var(--ds-font-display)" }}
                >
                  Application submitted
                </h2>
                <p className="text-[15px] text-[#78736f]">
                  Keep this reference code to track progress or upload updates.
                </p>
              </div>

              <div className="inline-flex items-center gap-3 rounded-[10px] border border-[rgba(0,0,0,0.12)] px-4 py-2.5">
                <span className="font-mono text-[19px] font-medium tracking-[0.04em] text-[rgba(0,0,0,0.95)]">
                  {submitted.reference_code}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopy("ref", submitted.reference_code)}
                  className="text-[#78736f] hover:text-[rgba(0,0,0,0.95)] cursor-pointer"
                  aria-label="Copy reference code"
                >
                  {copiedField === "ref" ? <Check size={16} className="text-[#008751]" /> : <Copy size={16} />}
                </button>
              </div>

              <LiveIdCardPreview
                nameEnglish={submitted.name_english}
                nameArabic={submitted.name_arabic ?? undefined}
                university={submitted.university}
                faculty={draft.faculty}
                department={draft.department}
                dateOfBirth={draft.dateOfBirth}
                passportNumber={draft.passportNumber}
                photoPreviewUrl={photoPreviewUrl}
                tier={submitted.membership_tier}
                referenceCode={submitted.reference_code}
                compact
              />

              <div className="flex flex-wrap justify-center gap-3 pt-1">
                <Link
                  href={`/idcard/status?ref=${encodeURIComponent(submitted.reference_code)}&email=${encodeURIComponent(draft.email)}`}
                  className="h-[44px] px-7 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14.5px] font-medium inline-flex items-center gap-2"
                >
                  <span>Track status</span>
                  <ArrowRight size={15} />
                </Link>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent("Apply for your official NSUE Student ID card here: https://idcard.nsue.org/apply")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="h-[44px] px-6 rounded-full border border-[rgba(0,0,0,0.15)] text-[14px] font-medium text-[rgba(0,0,0,0.85)] hover:bg-[#f6f6f5] inline-flex items-center gap-2"
                >
                  <Share2 size={14} />
                  <span>Share</span>
                </a>
              </div>
            </div>
          ) : null}
        </div>
      </main>

      {!submitted && currentStep !== "welcome" ? (
        <div className="fixed bottom-0 left-0 right-0 z-20 bg-white border-t border-[rgba(0,0,0,0.08)] px-5 sm:px-8 h-[56px] flex items-center">
          <div className="mx-auto w-full max-w-[1080px] flex items-center justify-between gap-4">
            <span className="text-[12.5px] text-[#78736f] tabular-nums">
              {safeStepIndex >= steps.indexOf("tier_preview")
                ? `${formatMoney(grandTotal, settings.currency)}${
                    hasAnyMerch ? ` · ${draft.selectedMerch.length} selected` : ""
                  }`
                : `${safeStepIndex} / ${steps.length - 1}`}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goBack}
                className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[rgba(0,0,0,0.12)] text-[rgba(0,0,0,0.8)] hover:bg-[#f5f5f4] cursor-pointer transition-colors"
                aria-label="Previous step"
              >
                <ChevronUp size={16} />
              </button>
              <button
                type="button"
                disabled={
                  currentStep === "summary" ||
                  currentStep === "instapay" ||
                  uploadingSlot === "profile_photo"
                }
                onClick={() => goNext()}
                className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[rgba(0,0,0,0.12)] text-[rgba(0,0,0,0.8)] hover:bg-[#f5f5f4] disabled:opacity-30 cursor-pointer transition-colors"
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

function StepHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="space-y-2">
      <h2
        className="text-[28px] sm:text-[34px] font-medium tracking-[-0.025em] leading-[1.15] text-[rgba(0,0,0,0.95)]"
        style={{ fontFamily: "var(--ds-font-display)" }}
      >
        {title}
      </h2>
      {subtitle ? (
        <p className="text-[15px] leading-[1.5] text-[#78736f]">{subtitle}</p>
      ) : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-[13px] font-medium text-[#78736f]">{label}</span>
      {children}
    </label>
  );
}

function ActionRow({
  label = "Continue",
  error,
  disabled = false,
  onClick,
  secondaryLabel,
  onSecondary,
}: {
  label?: string;
  error?: string | null;
  disabled?: boolean;
  onClick: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  return (
    <div className="space-y-3 pt-1">
      {error ? <p className="text-[13.5px] text-[#b42318]">{error}</p> : null}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={disabled}
          onClick={onClick}
          className="h-[44px] px-7 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14.5px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
        >
          <span>{label}</span>
          <ArrowRight size={15} />
        </button>
        {secondaryLabel && onSecondary ? (
          <button
            type="button"
            onClick={onSecondary}
            className="text-[13.5px] text-[#78736f] hover:text-[rgba(0,0,0,0.95)] transition-colors cursor-pointer"
          >
            {secondaryLabel}
          </button>
        ) : (
          <span className="hidden sm:inline text-[12px] text-[#9b9691]">
            or press Enter
          </span>
        )}
      </div>
    </div>
  );
}

function CopyLine({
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
    <div className="py-3 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-[12px] text-[#78736f]">{label}</div>
        <div className="font-mono text-[14.5px] text-[rgba(0,0,0,0.95)] truncate">
          {value}
        </div>
      </div>
      <button
        type="button"
        onClick={onCopy}
        className="shrink-0 inline-flex items-center gap-1 text-[13px] font-medium text-[#006837] hover:underline cursor-pointer"
      >
        {copied ? <Check size={13} /> : <Copy size={13} />}
        <span>{copied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}

function MaterialSlider({
  label,
  icon,
  value,
  min,
  max,
  onChange,
  onInteractStart,
  onInteractEnd,
}: {
  label: string;
  icon: React.ReactNode;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  onInteractStart?: () => void;
  onInteractEnd?: () => void;
}) {
  const span = max - min;
  const pct = span > 0 ? ((value - min) / span) * 100 : 50;
  const activeLeft = Math.min(50, pct);
  const activeWidth = Math.abs(pct - 50);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[12.5px]">
        <span className="inline-flex items-center gap-1.5 font-medium text-[rgba(0,0,0,0.82)]">
          <span className="text-[#008751]">{icon}</span>
          <span>{label}</span>
        </span>
        <span className="tabular-nums text-[11.5px] font-medium text-[#78736f]">
          {value === 0 ? "Center" : value > 0 ? `+${value}` : `${value}`}
        </span>
      </div>

      <div className="relative flex h-9 items-center">
        {/* Track */}
        <div className="relative h-[6px] w-full rounded-full bg-[rgba(0,0,0,0.1)]">
          {/* Active fill from center */}
          <div
            className="absolute top-0 bottom-0 rounded-full bg-[#008751]"
            style={{
              left: `${activeLeft}%`,
              width: `${activeWidth}%`,
            }}
          />
          {/* Center tick marker */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 h-2 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.14)]"
          />
        </div>

        {/* Native accessible range input with Material 3 thumb styling */}
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={value}
          aria-label={`${label} photo position`}
          onPointerDown={onInteractStart}
          onPointerUp={onInteractEnd}
          onPointerCancel={onInteractEnd}
          onBlur={onInteractEnd}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent touch-none focus:outline-none [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-[#008751] [&::-webkit-slider-thumb]:shadow-[0_1px_4px_rgba(0,0,0,0.28)] [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-150 hover:[&::-webkit-slider-thumb]:scale-110 active:[&::-webkit-slider-thumb]:scale-115 active:[&::-webkit-slider-thumb]:shadow-[0_0_0_8px_rgba(0,135,81,0.14),0_1px_4px_rgba(0,0,0,0.28)] focus-visible:[&::-webkit-slider-thumb]:shadow-[0_0_0_8px_rgba(0,135,81,0.18),0_1px_4px_rgba(0,0,0,0.28)] [&::-moz-range-track]:bg-transparent [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-[#008751] [&::-moz-range-thumb]:shadow-[0_1px_4px_rgba(0,0,0,0.28)]"
        />
      </div>
    </div>
  );
}
