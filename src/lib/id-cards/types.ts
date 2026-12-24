export type IdCardPortalRole =
  | "admin"
  | "intake"
  | "verifier"
  | "finance"
  | "printer"
  | "delivery";

export type IdCardWorkflowStage =
  | "intake_review"
  | "eligibility_review"
  | "payment_review"
  | "print_queue"
  | "ready_for_delivery"
  | "delivered"
  | "needs_correction"
  | "rejected";

export type IdCardMembershipTier = "normal" | "honorary";
export type IdCardMerchCategory = "pin" | "tshirt" | "cap";

export interface IdCardRoleDefinition {
  role: IdCardPortalRole;
  label: string;
  shortLabel: string;
  description: string;
  stage?: IdCardWorkflowStage;
}

export const ID_CARD_ROLES: IdCardRoleDefinition[] = [
  {
    role: "admin",
    label: "Admin / Coordinator",
    shortLabel: "Admin",
    description:
      "Full oversight across all stages, assigns executives to roles, and manages merch & pricing.",
  },
  {
    role: "intake",
    label: "Intake Reviewer",
    shortLabel: "Intake",
    description:
      "First check: verifies English & Arabic names, passport number, completeness, and profile photo.",
    stage: "intake_review",
  },
  {
    role: "verifier",
    label: "Eligibility Verifier",
    shortLabel: "Eligibility",
    description:
      "Reviews uploaded University ID or Attestation Letter (إفادة قيد دراسي) to confirm student status.",
    stage: "eligibility_review",
  },
  {
    role: "finance",
    label: "Payment Verifier",
    shortLabel: "Payment",
    description:
      "Confirms InstaPay receipt covers card tier + merch total and follows up on unpaid applicants.",
    stage: "payment_review",
  },
  {
    role: "printer",
    label: "Print Coordinator",
    shortLabel: "Print Queue",
    description:
      "Generates printable PDF batches (Normal vs. Honorary) and marks printed cards ready for delivery.",
    stage: "print_queue",
  },
  {
    role: "delivery",
    label: "Delivery Coordinator",
    shortLabel: "Delivery",
    description:
      "Hands over the printed ID card along with any ordered merch items and marks delivered.",
    stage: "ready_for_delivery",
  },
];

export const ASSIGNABLE_ID_CARD_ROLES = ID_CARD_ROLES.filter(
  (r) => r.role !== "admin"
);

export interface IdCardStageMeta {
  stage: IdCardWorkflowStage;
  label: string;
  shortLabel: string;
  ownerRole?: IdCardPortalRole;
  nextStage?: IdCardWorkflowStage;
  nextLabel?: string;
  badgeClass: string;
}

export const ID_CARD_STAGES: IdCardStageMeta[] = [
  {
    stage: "intake_review",
    label: "Intake Review",
    shortLabel: "Intake",
    ownerRole: "intake",
    nextStage: "eligibility_review",
    nextLabel: "Approve & Send to Eligibility",
    badgeClass: "bg-[#e8f0fe] text-[#174ea6] border-[#d2e3fc]",
  },
  {
    stage: "eligibility_review",
    label: "Eligibility Review",
    shortLabel: "Eligibility",
    ownerRole: "verifier",
    nextStage: "payment_review",
    nextLabel: "Confirm Eligible & Send to Payment",
    badgeClass: "bg-[#f3e8fd] text-[#681da8] border-[#e9d2fd]",
  },
  {
    stage: "payment_review",
    label: "Payment Verification",
    shortLabel: "Payment",
    ownerRole: "finance",
    nextStage: "print_queue",
    nextLabel: "Confirm Payment & Send to Print",
    badgeClass: "bg-[#fef7e0] text-[#b06000] border-[#fde293]",
  },
  {
    stage: "print_queue",
    label: "Print Queue",
    shortLabel: "Print Queue",
    ownerRole: "printer",
    nextStage: "ready_for_delivery",
    nextLabel: "Mark Printed & Send to Delivery",
    badgeClass: "bg-[#e4f7fb] text-[#007b83] border-[#cbf0f8]",
  },
  {
    stage: "ready_for_delivery",
    label: "Ready for Delivery",
    shortLabel: "Delivery",
    ownerRole: "delivery",
    nextStage: "delivered",
    nextLabel: "Mark Delivered",
    badgeClass: "bg-[#e6f4ea] text-[#137333] border-[#ceead6]",
  },
  {
    stage: "delivered",
    label: "Delivered",
    shortLabel: "Delivered",
    badgeClass: "bg-[#d0f4d8] text-[#0f6220] border-[#a8e6b5]",
  },
  {
    stage: "needs_correction",
    label: "Needs Correction",
    shortLabel: "Needs Fix",
    badgeClass: "bg-[#fef0e7] text-[#b84a00] border-[#f9d1b4]",
  },
  {
    stage: "rejected",
    label: "Rejected",
    shortLabel: "Rejected",
    badgeClass: "bg-[#fce8e6] text-[#c5221f] border-[#f5c6c2]",
  },
];

export const STAGE_ORDER_FOR_TRACKER: IdCardWorkflowStage[] = [
  "intake_review",
  "eligibility_review",
  "payment_review",
  "print_queue",
  "ready_for_delivery",
  "delivered",
];

export function getStageMeta(stage: string): IdCardStageMeta {
  return (
    ID_CARD_STAGES.find((s) => s.stage === stage) ?? ID_CARD_STAGES[0]
  );
}

export function getRoleLabel(role: IdCardPortalRole): string {
  return ID_CARD_ROLES.find((r) => r.role === role)?.label ?? role;
}

export const CORRECTION_PRESETS: Array<{
  id: string;
  label: string;
  fields: string[];
}> = [
  {
    id: "blurry_photo",
    label: "Profile photo is blurry, dark, or has a hat/filter",
    fields: ["profile_photo"],
  },
  {
    id: "missing_eligibility",
    label: "Student ID or Attestation Letter (إفادة قيد دراسي) is unclear or invalid",
    fields: ["eligibility_doc"],
  },
  {
    id: "unclear_payment",
    label: "InstaPay payment screenshot is unclear or missing",
    fields: ["payment_proof"],
  },
  {
    id: "payment_mismatch",
    label: "Payment amount does not match ID card tier + merch total",
    fields: ["payment_proof"],
  },
  {
    id: "not_paid_yet",
    label: "Payment not yet received — please pay via InstaPay and upload receipt",
    fields: ["payment_proof"],
  },
];

export const EGYPT_UNIVERSITIES = [
  "Al-Azhar University",
  "Cairo University",
  "Ain Shams University",
  "Alexandria University",
  "Mansoura University",
  "Zagazig University",
  "Tanta University",
  "Helwan University",
  "Assiut University",
  "Benha University",
  "Beni-Suef University",
  "Minia University",
  "Fayoum University",
  "Suez Canal University",
  "Menoufia University",
  "Kafr El-Sheikh University",
  "Sohag University",
  "South Valley University",
  "Aswan University",
  "Port Said University",
  "Damietta University",
  "The British University in Egypt (BUE)",
  "American University in Cairo (AUC)",
  "German University in Cairo (GUC)",
  "October 6 University (O6U)",
  "Misr University for Science & Technology (MUST)",
  "Other Egyptian University / Institute",
];

export interface IdCardSettings {
  currency: string;
  normal_card_fee: number;
  honorary_card_fee: number;
  instapay_handle: string;
  instapay_account_name: string;
  instapay_phone: string;
  instapay_note: string;
  pin_bundle_enabled: boolean;
  pin_bundle_price: number | null;
  applications_open: boolean;
}

export interface IdCardMerchItem {
  id: string;
  category: IdCardMerchCategory;
  slug: string;
  name: string;
  variant_label: string;
  description: string;
  price: number;
  available_sizes: string[];
  image_url: string;
  hero_image_url: string | null;
  badge: string | null;
  sort_order: number;
  is_active?: boolean;
  stock_qty: number | null;
}

export interface IdCardOrderItem {
  id?: string;
  merch_item_id?: string | null;
  category: IdCardMerchCategory;
  item_name: string;
  variant_label: string;
  selected_size: string | null;
  quantity: number;
  unit_price: number;
  image_url: string | null;
}

export interface IdCardApplicationRecord {
  id: string;
  workspace_id: string;
  reference_code: string;
  full_name: string;
  name_english: string | null;
  name_arabic: string | null;
  email: string;
  phone: string | null;
  university: string;
  faculty: string | null;
  department: string | null;
  date_of_birth: string | null;
  passport_number: string | null;
  membership_tier: IdCardMembershipTier;
  card_fee: number;
  merch_total: number;
  total_amount: number;
  currency: string;
  profile_photo_path: string | null;
  eligibility_doc_path: string | null;
  proof_storage_path: string | null;
  payment_mode: string;
  instapay_reference: string | null;
  payment_status: string;
  workflow_stage: IdCardWorkflowStage;
  correction_return_stage: string | null;
  correction_reason: string | null;
  correction_note: string | null;
  correction_fields: string[];
  correction_token: string | null;
  rejection_reason: string | null;
  print_batch_id: string | null;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  order_items?: IdCardOrderItem[];
}

export interface IdCardEventRecord {
  id: string;
  application_id: string;
  actor_name: string;
  from_stage: string | null;
  to_stage: string | null;
  action: string;
  note: string | null;
  created_at: string;
}

export function formatMoney(amount: number, currency = "EGP"): string {
  const clean = Number.isFinite(amount) ? amount : 0;
  return `${clean.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

export function computeMerchTotalWithBundle(
  selections: Array<{ category: IdCardMerchCategory; price: number; quantity: number }>,
  settings: Pick<IdCardSettings, "pin_bundle_enabled" | "pin_bundle_price">
): { rawTotal: number; finalTotal: number; bundleApplied: boolean; bundleSavings: number } {
  let rawTotal = 0;
  let pinCount = 0;
  let pinSubtotal = 0;
  for (const s of selections) {
    const qty = Math.max(1, s.quantity);
    const sub = s.price * qty;
    rawTotal += sub;
    if (s.category === "pin") {
      pinCount += qty;
      pinSubtotal += sub;
    }
  }

  let finalTotal = rawTotal;
  let bundleApplied = false;
  if (
    settings.pin_bundle_enabled &&
    settings.pin_bundle_price !== null &&
    settings.pin_bundle_price >= 0 &&
    pinCount >= 3 &&
    settings.pin_bundle_price < pinSubtotal
  ) {
    const extraPinsCost =
      Math.max(0, pinCount - 3) * (pinSubtotal / Math.max(1, pinCount));
    finalTotal = rawTotal - pinSubtotal + settings.pin_bundle_price + extraPinsCost;
    bundleApplied = true;
  }

  const roundedRaw = Math.round(rawTotal * 100) / 100;
  const roundedFinal = Math.round(finalTotal * 100) / 100;
  return {
    rawTotal: roundedRaw,
    finalTotal: roundedFinal,
    bundleApplied,
    bundleSavings: Math.max(0, Math.round((roundedRaw - roundedFinal) * 100) / 100),
  };
}

export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string | null {
  if (!phone) return null;
  let digits = phone.replace(/[^0-9]/g, "");
  if (!digits) return null;
  if (digits.startsWith("01") && digits.length === 11) {
    digits = `20${digits.slice(1)}`;
  } else if (digits.startsWith("0") && digits.length === 11) {
    digits = `234${digits.slice(1)}`;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function daysWaiting(isoDate: string): number {
  const diff = Date.now() - new Date(isoDate).getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}
