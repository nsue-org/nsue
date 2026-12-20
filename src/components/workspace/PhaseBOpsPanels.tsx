"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Briefcase, Building2, CheckCircle2, CreditCard, ExternalLink, Plus, ShieldCheck } from "lucide-react";
import { getButtonClasses, useToast } from "@/components/ui";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";

interface IdCardApp {
  id: string;
  reference_code: string;
  full_name: string;
  email: string;
  phone: string | null;
  university: string;
  faculty_or_level: string | null;
  passport_or_iqama_last4: string | null;
  card_fee_egp: number;
  payment_mode: string;
  instapay_reference: string | null;
  proof_storage_path: string | null;
  payment_status: string;
  card_status: string;
  admin_notes: string | null;
  created_at: string;
}

interface SecretariatRental {
  id: string;
  organizer_name: string;
  organizer_type: string;
  contact_name: string | null;
  contact_phone: string | null;
  event_title: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  hours_booked: number;
  monthly_slot_number: number;
  is_free_quota_slot: boolean;
  rental_fee_egp: number;
  refundable_deposit_egp: number;
  deposit_status: string;
  payment_status: string;
  booking_status: string;
  notes: string | null;
}

interface DirectoryListingRow {
  id: string;
  business_name: string;
  owner_name: string;
  category: string;
  city_or_campus: string;
  description: string;
  whatsapp_or_phone: string;
  instagram_or_website: string | null;
  monthly_fee_egp: number;
  instapay_reference: string | null;
  subscription_status: string;
  paid_until: string | null;
  is_approved: boolean;
  created_at: string;
}

interface FreelanceProfileRow {
  id: string;
  full_name: string;
  headline: string;
  skill_category: string;
  skills: string[];
  university: string;
  rate_egp_or_note: string | null;
  availability: string;
  portfolio_url: string | null;
  contact_whatsapp_or_email: string;
  bio: string;
  is_approved: boolean;
  status: string;
  created_at: string;
}

export function IdCardManagementPanel({ workspaceId }: { workspaceId: string }) {
  const { showToast } = useToast();
  const [apps, setApps] = useState<IdCardApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [payFilter, setPayFilter] = useState("ALL");
  const [cardFilter, setCardFilter] = useState("ALL");

  const loadApps = useCallback(async () => {
    if (!isSupabaseConfigured() || !workspaceId) return;
    setLoading(true);
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("id_card_applications")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });
    if (error) showToast(error.message);
    setApps((data ?? []) as IdCardApp[]);
    setLoading(false);
  }, [workspaceId, showToast]);

  useEffect(() => {
    void loadApps();
  }, [loadApps]);

  const handleViewProof = async (storagePath: string) => {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase.storage
      .from("nsue-id-proofs")
      .createSignedUrl(storagePath, 300);
    if (error || !data?.signedUrl) {
      showToast(error?.message || "Could not open receipt preview");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  };

  const handleUpdatePayment = async (app: IdCardApp, nextStatus: string) => {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const payload: Record<string, unknown> = {
      payment_status: nextStatus,
      updated_at: new Date().toISOString(),
    };
    if (nextStatus === "Verified by Treasurer") {
      payload.verified_by = user?.id ?? null;
      payload.verified_at = new Date().toISOString();
    }
    const { error } = await supabase
      .from("id_card_applications")
      .update(payload)
      .eq("id", app.id);
    if (error) {
      showToast(error.message);
      return;
    }
    showToast(`Payment updated: ${nextStatus}`);
    void loadApps();
  };

  const handleUpdateCardStatus = async (app: IdCardApp, nextCardStatus: string) => {
    if (
      nextCardStatus !== "Registered" &&
      app.payment_status !== "Verified by Treasurer"
    ) {
      showToast("Verify InstaPay payment (Treasurer) before queuing or printing this card.");
      return;
    }
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase
      .from("id_card_applications")
      .update({
        card_status: nextCardStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", app.id);
    if (error) {
      showToast(error.message);
      return;
    }
    showToast(`Card stage: ${nextCardStatus}`);
    void loadApps();
  };

  const counts = useMemo(() => {
    return {
      total: apps.length,
      proofSubmitted: apps.filter((a) => a.payment_status === "Proof Submitted").length,
      verified: apps.filter((a) => a.payment_status === "Verified by Treasurer").length,
      issued: apps.filter((a) => a.card_status === "Issued").length,
    };
  }, [apps]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return apps.filter((a) => {
      if (payFilter !== "ALL" && a.payment_status !== payFilter) return false;
      if (cardFilter !== "ALL" && a.card_status !== cardFilter) return false;
      if (!query) return true;
      return (
        a.full_name.toLowerCase().includes(query) ||
        a.reference_code.toLowerCase().includes(query) ||
        a.email.toLowerCase().includes(query) ||
        a.university.toLowerCase().includes(query)
      );
    });
  }, [apps, q, payFilter, cardFilter]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
          <div className="text-[12px] text-[var(--ds-text-muted)]">Total Applications</div>
          <div className="mt-1 text-[22px] font-semibold tabular-nums">{counts.total}</div>
        </div>
        <div className="p-4 rounded-[14px] border border-[#f59e0b]/40 bg-[#fffbeb]">
          <div className="text-[12px] text-[#92400e]">Proofs Pending Verify</div>
          <div className="mt-1 text-[22px] font-semibold text-[#92400e] tabular-nums">
            {counts.proofSubmitted}
          </div>
        </div>
        <div className="p-4 rounded-[14px] border border-[#097fe8]/30 bg-[#eef6ff]">
          <div className="text-[12px] text-[#1e40af]">Treasurer Verified</div>
          <div className="mt-1 text-[22px] font-semibold text-[#1e40af] tabular-nums">
            {counts.verified}
          </div>
        </div>
        <div className="p-4 rounded-[14px] border border-[#2a9d8f]/30 bg-[#eef9f5]">
          <div className="text-[12px] text-[#134e4a]">Cards Issued</div>
          <div className="mt-1 text-[22px] font-semibold text-[#134e4a] tabular-nums">
            {counts.issued}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search student, ref code, university..."
          className="h-[36px] w-full sm:w-[220px] px-3.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
        />
        <select
          aria-label="Filter ID cards by payment status"
          value={payFilter}
          onChange={(e) => setPayFilter(e.target.value)}
          className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
        >
          <option value="ALL">All payment states</option>
          <option value="Awaiting Payment">Awaiting Payment</option>
          <option value="Proof Submitted">Proof Submitted</option>
          <option value="Verified by Treasurer">Verified by Treasurer</option>
          <option value="Rejected">Rejected</option>
        </select>
        <select
          aria-label="Filter ID cards by print status"
          value={cardFilter}
          onChange={(e) => setCardFilter(e.target.value)}
          className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
        >
          <option value="ALL">All card stages</option>
          <option value="Registered">Registered</option>
          <option value="In Print Queue">In Print Queue</option>
          <option value="Printed">Printed</option>
          <option value="Issued">Issued</option>
        </select>
      </div>

      {loading ? (
        <div className="text-[13px] text-[var(--ds-text-muted)]">Loading ID card queue...</div>
      ) : filtered.length === 0 ? (
        <div className="p-6 rounded-[14px] border border-dashed border-[var(--ds-border-hairline)] text-center text-[13px] text-[var(--ds-text-muted)]">
          No ID card applications yet. Students apply via the public{" "}
          <code>/id-card</code> portal.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((app) => (
            <div
              key={app.id}
              className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="font-semibold text-[var(--ds-text-active)]">
                      {app.reference_code}
                    </span>
                    <span className="text-[var(--ds-text-muted)]">· {app.university}</span>
                    {app.faculty_or_level ? (
                      <span className="text-[var(--ds-text-muted)]">
                        · {app.faculty_or_level}
                      </span>
                    ) : null}
                  </div>
                  <div className="text-[16px] font-medium text-[var(--ds-text-primary)] mt-0.5">
                    {app.full_name}
                  </div>
                  <div className="text-[12px] text-[var(--ds-text-muted)]">
                    {app.email}
                    {app.phone ? ` · ${app.phone}` : ""}
                    {app.passport_or_iqama_last4 ? ` · ID ****${app.passport_or_iqama_last4}` : ""}
                    {app.instapay_reference ? ` · InstaPay Ref: ${app.instapay_reference}` : ""}
                  </div>
                </div>
                {app.proof_storage_path ? (
                  <button
                    type="button"
                    onClick={() => void handleViewProof(app.proof_storage_path!)}
                    className={getButtonClasses({ variant: "outline", size: "sm" })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    <ExternalLink size={13} />
                    <span>View InstaPay Proof</span>
                  </button>
                ) : (
                  <span className="text-[11px] px-2.5 py-1 rounded-full bg-[var(--ds-bg-hover)] text-[var(--ds-text-muted)]">
                    No receipt file uploaded
                  </span>
                )}
              </div>

              <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CreditCard size={13} className="text-[var(--ds-text-muted)]" />
                  <span className="text-[12px] text-[var(--ds-text-muted)]">Payment:</span>
                  <select
                    aria-label="Update ID card payment verification"
                    value={app.payment_status}
                    onChange={(e) => void handleUpdatePayment(app, e.target.value)}
                    className="h-[30px] px-2.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px]"
                  >
                    <option value="Awaiting Payment">Awaiting Payment</option>
                    <option value="Proof Submitted">Proof Submitted</option>
                    <option value="Verified by Treasurer">Verified by Treasurer</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <ShieldCheck size={13} className="text-[var(--ds-text-muted)]" />
                  <span className="text-[12px] text-[var(--ds-text-muted)]">Card Stage:</span>
                  <select
                    aria-label="Update ID card print status"
                    value={app.card_status}
                    onChange={(e) => void handleUpdateCardStatus(app, e.target.value)}
                    className="h-[30px] px-2.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px]"
                  >
                    <option value="Registered">Registered</option>
                    <option value="In Print Queue">In Print Queue</option>
                    <option value="Printed">Printed</option>
                    <option value="Issued">Issued</option>
                  </select>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SecretariatRentalsPanel({ workspaceId }: { workspaceId: string }) {
  const { showToast } = useToast();
  const [rentals, setRentals] = useState<SecretariatRental[]>([]);
  const [loading, setLoading] = useState(true);

  const [organizerName, setOrganizerName] = useState("");
  const [organizerType, setOrganizerType] = useState<
    "Nigerian State Union" | "External Union / Organization" | "NSUE Committee"
  >("Nigerian State Union");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [bookingDate, setBookingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("13:00");
  const [hoursBooked, setHoursBooked] = useState("3");
  const [customFee, setCustomFee] = useState("");
  const [depositEgp, setDepositEgp] = useState("500");

  const loadRentals = useCallback(async () => {
    if (!isSupabaseConfigured() || !workspaceId) return;
    setLoading(true);
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("secretariat_rentals")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("booking_date", { ascending: false });
    if (error) showToast(error.message);
    setRentals((data ?? []) as SecretariatRental[]);
    setLoading(false);
  }, [workspaceId, showToast]);

  useEffect(() => {
    void loadRentals();
  }, [loadRentals]);

  const monthKey = bookingDate.slice(0, 7);
  const existingSlotsForOrganizerThisMonth = useMemo(() => {
    const target = organizerName.trim().toLowerCase();
    if (!target) return 0;
    return rentals.filter(
      (r) =>
        r.booking_status !== "Cancelled" &&
        r.booking_date.slice(0, 7) === monthKey &&
        r.organizer_name.trim().toLowerCase() === target
    ).length;
  }, [rentals, organizerName, monthKey]);

  const quotaPreview = useMemo(() => {
    const slotNum = existingSlotsForOrganizerThisMonth + 1;
    if (organizerType === "NSUE Committee") {
      return {
        slotNum,
        isFree: true,
        fee: 0,
        deposit: 0,
        depositStatus: "Not Required",
        payStatus: "Waived (Free Quota)",
        label: "Internal NSUE Committee — Free Secretariat Use",
      };
    }
    if (organizerType === "Nigerian State Union") {
      const isFree = slotNum <= 2;
      return {
        slotNum,
        isFree,
        fee: isFree ? 0 : 200,
        deposit: 0,
        depositStatus: "Not Required",
        payStatus: isFree ? "Waived (Free Quota)" : "Pending",
        label: isFree
          ? `Slot ${slotNum} of 2 free monthly slots (${organizerName || "State Union"}) — 0 EGP`
          : `Slot #${slotNum} in ${monthKey} exceeds 2 free monthly slots — 200 EGP applies`,
      };
    }
    const hrs = Math.max(1, Number(hoursBooked) || 2);
    const calculatedFee = customFee.trim() ? Number(customFee) : hrs * 150;
    const dep = Math.max(0, Number(depositEgp) || 0);
    return {
      slotNum,
      isFree: false,
      fee: Number.isFinite(calculatedFee) ? calculatedFee : hrs * 150,
      deposit: dep,
      depositStatus: dep > 0 ? "Held" : "Not Required",
      payStatus: "Pending",
      label: `External booking (${hrs} hrs @ 150 EGP/hr default = ${hrs * 150} EGP + ${dep} EGP refundable deposit)`,
    };
  }, [
    existingSlotsForOrganizerThisMonth,
    organizerType,
    organizerName,
    monthKey,
    hoursBooked,
    customFee,
    depositEgp,
  ]);

  const handleBookRental = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizerName.trim() || !eventTitle.trim()) return;
    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error } = await supabase.from("secretariat_rentals").insert({
      workspace_id: workspaceId,
      organizer_name: organizerName.trim(),
      organizer_type: organizerType,
      contact_name: contactName.trim() || null,
      contact_phone: contactPhone.trim() || null,
      event_title: eventTitle.trim(),
      booking_date: bookingDate,
      start_time: startTime,
      end_time: endTime,
      hours_booked: Math.max(0.5, Number(hoursBooked) || 2),
      monthly_slot_number: quotaPreview.slotNum,
      is_free_quota_slot: quotaPreview.isFree,
      rental_fee_egp: quotaPreview.fee,
      refundable_deposit_egp: quotaPreview.deposit,
      deposit_status: quotaPreview.depositStatus,
      payment_status: quotaPreview.payStatus,
      booking_status: "Confirmed",
      logged_by: user?.id ?? null,
    });

    if (error) {
      showToast(error.message);
      return;
    }

    setOrganizerName("");
    setContactName("");
    setContactPhone("");
    setEventTitle("");
    setCustomFee("");
    showToast("Secretariat rental logged with quota rules applied");
    void loadRentals();
  };

  const handleUpdateRental = async (id: string, patch: Record<string, unknown>, msg: string) => {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase
      .from("secretariat_rentals")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      showToast(error.message);
      return;
    }
    showToast(msg);
    void loadRentals();
  };

  const currentMonth = new Date().toISOString().slice(0, 7);
  const summary = useMemo(() => {
    const active = rentals.filter((r) => r.booking_status !== "Cancelled");
    const thisMonthFree = active.filter(
      (r) => r.booking_date.slice(0, 7) === currentMonth && r.is_free_quota_slot
    ).length;
    const totalFees = active.reduce((s, r) => s + Number(r.rental_fee_egp || 0), 0);
    const heldDeposits = active
      .filter((r) => r.deposit_status === "Held")
      .reduce((s, r) => s + Number(r.refundable_deposit_egp || 0), 0);
    return {
      total: active.length,
      thisMonthFree,
      totalFees,
      heldDeposits,
    };
  }, [rentals, currentMonth]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
          <div className="text-[12px] text-[var(--ds-text-muted)]">Active Bookings</div>
          <div className="mt-1 text-[22px] font-semibold tabular-nums">{summary.total}</div>
        </div>
        <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
          <div className="text-[12px] text-[var(--ds-text-muted)]">Free Quota Slots ({currentMonth})</div>
          <div className="mt-1 text-[22px] font-semibold text-[#134e4a] tabular-nums">
            {summary.thisMonthFree}
          </div>
        </div>
        <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
          <div className="text-[12px] text-[var(--ds-text-muted)]">Rental Fees Logged</div>
          <div className="mt-1 text-[22px] font-semibold tabular-nums">
            EGP {summary.totalFees.toLocaleString()}
          </div>
        </div>
        <div className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)]">
          <div className="text-[12px] text-[var(--ds-text-muted)]">Held Deposits</div>
          <div className="mt-1 text-[22px] font-semibold text-[#92400e] tabular-nums">
            EGP {summary.heldDeposits.toLocaleString()}
          </div>
        </div>
      </div>

      <form
        onSubmit={handleBookRental}
        className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[14px] font-medium flex items-center gap-1.5">
            <Building2 size={15} />
            Log Secretariat Hall / Room Booking
          </span>
          <span
            className={`text-[12px] px-2.5 py-0.5 rounded-full font-medium ${
              quotaPreview.isFree
                ? "bg-[#eef9f5] text-[#134e4a]"
                : "bg-[#fffbeb] text-[#92400e]"
            }`}
          >
            {quotaPreview.label}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            aria-label="Booking organizer type"
            value={organizerType}
            onChange={(e) =>
              setOrganizerType(
                e.target.value as
                  | "Nigerian State Union"
                  | "External Union / Organization"
                  | "NSUE Committee"
              )
            }
            className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
          >
            <option value="Nigerian State Union">Nigerian State Union (2 Free/Mo, then 200 EGP)</option>
            <option value="External Union / Organization">External Union / Org (Hourly + Deposit)</option>
            <option value="NSUE Committee">NSUE Internal Committee</option>
          </select>
          <input
            type="text"
            required
            value={organizerName}
            onChange={(e) => setOrganizerName(e.target.value)}
            placeholder="State Union or Organization name"
            className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
          />
          <input
            type="text"
            required
            value={eventTitle}
            onChange={(e) => setEventTitle(e.target.value)}
            placeholder="Event / meeting title"
            className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <input
            type="date"
            required
            value={bookingDate}
            onChange={(e) => setBookingDate(e.target.value)}
            className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
          />
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
          />
          <input
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
          />
          <input
            type="text"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Rep name"
            className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
          />
          <input
            type="text"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            placeholder="Rep phone"
            className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
          />
        </div>

        {organizerType === "External Union / Organization" ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="number"
              min="1"
              step="0.5"
              value={hoursBooked}
              onChange={(e) => setHoursBooked(e.target.value)}
              placeholder="Hours booked"
              className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
            />
            <input
              type="number"
              min="0"
              value={customFee}
              onChange={(e) => setCustomFee(e.target.value)}
              placeholder={`Rental fee EGP (auto ${Math.max(1, Number(hoursBooked) || 2) * 150})`}
              className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
            />
            <input
              type="number"
              min="0"
              value={depositEgp}
              onChange={(e) => setDepositEgp(e.target.value)}
              placeholder="Refundable deposit (EGP)"
              className="h-[36px] px-3 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[13px]"
            />
          </div>
        ) : null}

        <button
          type="submit"
          className={getButtonClasses({ variant: "primary", size: "sm" })}
          style={{ borderRadius: "var(--ds-btn-radius)" }}
        >
          <Plus size={14} />
          <span>Confirm Booking (Fee: EGP {quotaPreview.fee})</span>
        </button>
      </form>

      {loading ? (
        <div className="text-[13px] text-[var(--ds-text-muted)]">Loading rental bookings...</div>
      ) : rentals.length === 0 ? (
        <div className="p-6 rounded-[14px] border border-dashed border-[var(--ds-border-hairline)] text-center text-[13px] text-[var(--ds-text-muted)]">
          No secretariat bookings recorded yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {rentals.map((r) => (
            <div
              key={r.id}
              className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] text-[var(--ds-text-muted)]">
                    {r.organizer_type} · Slot #{r.monthly_slot_number} ({r.booking_date.slice(0, 7)}) ·{" "}
                    {r.booking_date} {r.start_time}–{r.end_time}
                  </div>
                  <div className="text-[15px] font-medium text-[var(--ds-text-primary)]">
                    {r.organizer_name} — {r.event_title}
                  </div>
                </div>
                <div className="text-right text-[12px]">
                  <div className="font-semibold">
                    {r.is_free_quota_slot ? "FREE QUOTA (0 EGP)" : `EGP ${Number(r.rental_fee_egp)}`}
                  </div>
                  {Number(r.refundable_deposit_egp) > 0 ? (
                    <div className="text-[var(--ds-text-muted)]">
                      Deposit: EGP {Number(r.refundable_deposit_egp)} ({r.deposit_status})
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--ds-border-hairline)] flex flex-wrap items-center gap-2">
                <select
                  aria-label="Rental payment status"
                  value={r.payment_status}
                  onChange={(e) =>
                    void handleUpdateRental(
                      r.id,
                      { payment_status: e.target.value },
                      "Payment status updated"
                    )
                  }
                  className="h-[30px] px-2.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px]"
                >
                  <option value="Waived (Free Quota)">Waived (Free Quota)</option>
                  <option value="Pending">Pending</option>
                  <option value="Paid">Paid</option>
                </select>
                {Number(r.refundable_deposit_egp) > 0 ? (
                  <select
                    aria-label="Rental deposit status"
                    value={r.deposit_status}
                    onChange={(e) =>
                      void handleUpdateRental(
                        r.id,
                        { deposit_status: e.target.value },
                        "Deposit status updated"
                      )
                    }
                    className="h-[30px] px-2.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px]"
                  >
                    <option value="Held">Deposit Held</option>
                    <option value="Refunded">Deposit Refunded</option>
                    <option value="Forfeited">Deposit Forfeited</option>
                  </select>
                ) : null}
                <select
                  aria-label="Booking status"
                  value={r.booking_status}
                  onChange={(e) =>
                    void handleUpdateRental(
                      r.id,
                      { booking_status: e.target.value },
                      "Booking status updated"
                    )
                  }
                  className="h-[30px] px-2.5 rounded-full border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-canvas)] text-[12px]"
                >
                  <option value="Pending">Pending</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DirectoryAndFreelancePanel({ workspaceId }: { workspaceId: string }) {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<"directory" | "freelance">("directory");
  const [listings, setListings] = useState<DirectoryListingRow[]>([]);
  const [profiles, setProfiles] = useState<FreelanceProfileRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    if (!isSupabaseConfigured() || !workspaceId) return;
    setLoading(true);
    const supabase = createSupabaseBrowserClient();
    const [bRes, fRes] = await Promise.all([
      supabase
        .from("business_directory_listings")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false }),
      supabase
        .from("freelance_profiles")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false }),
    ]);
    setListings((bRes.data ?? []) as DirectoryListingRow[]);
    setProfiles((fRes.data ?? []) as FreelanceProfileRow[]);
    setLoading(false);
  }, [workspaceId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleBusinessAction = async (
    id: string,
    subscriptionStatus: string,
    isApproved: boolean
  ) => {
    const paidUntil = isApproved
      ? new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10)
      : null;
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase
      .from("business_directory_listings")
      .update({
        subscription_status: subscriptionStatus,
        is_approved: isApproved,
        paid_until: paidUntil,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) {
      showToast(error.message);
      return;
    }
    showToast(`Business listing updated: ${subscriptionStatus}`);
    void loadAll();
  };

  const handleFreelanceAction = async (id: string, status: string, isApproved: boolean) => {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase
      .from("freelance_profiles")
      .update({
        status,
        is_approved: isApproved,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) {
      showToast(error.message);
      return;
    }
    showToast(`Freelancer profile ${status}`);
    void loadAll();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab("directory")}
          className={`h-[34px] px-4 rounded-full text-[13px] font-medium border cursor-pointer ${
            subTab === "directory"
              ? "bg-[var(--ds-text-primary)] text-white border-[var(--ds-text-primary)]"
              : "bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)] border-[var(--ds-border-hairline)]"
          }`}
        >
          Business Directory ({listings.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("freelance")}
          className={`h-[34px] px-4 rounded-full text-[13px] font-medium border cursor-pointer ${
            subTab === "freelance"
              ? "bg-[var(--ds-text-primary)] text-white border-[var(--ds-text-primary)]"
              : "bg-[var(--ds-bg-canvas)] text-[var(--ds-text-primary)] border-[var(--ds-border-hairline)]"
          }`}
        >
          Freelancing Hub ({profiles.length})
        </button>
      </div>

      {loading ? (
        <div className="text-[13px] text-[var(--ds-text-muted)]">Loading moderation queue...</div>
      ) : subTab === "directory" ? (
        listings.length === 0 ? (
          <div className="p-6 rounded-[14px] border border-dashed border-[var(--ds-border-hairline)] text-center text-[13px] text-[var(--ds-text-muted)]">
            No business listings submitted yet via <code>/directory</code>.
          </div>
        ) : (
          <div className="space-y-2.5">
            {listings.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[11px] text-[var(--ds-text-muted)]">
                    {item.category} · {item.city_or_campus}
                    {item.instapay_reference ? ` · InstaPay: ${item.instapay_reference}` : ""}
                  </div>
                  <div className="text-[15px] font-medium text-[var(--ds-text-primary)]">
                    {item.business_name} ({item.owner_name})
                  </div>
                  <div className="text-[12px] text-[var(--ds-text-muted)]">
                    {item.whatsapp_or_phone}
                    {item.paid_until ? ` · Paid until ${item.paid_until}` : ""}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {item.subscription_status !== "Active (100 EGP/mo)" ? (
                    <button
                      type="button"
                      onClick={() =>
                        void handleBusinessAction(item.id, "Active (100 EGP/mo)", true)
                      }
                      className={getButtonClasses({ variant: "primary", size: "sm" })}
                      style={{ borderRadius: "var(--ds-btn-radius)" }}
                    >
                      <CheckCircle2 size={13} />
                      <span>Verify 100 EGP &amp; Publish</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleBusinessAction(item.id, "Paused", false)}
                      className={getButtonClasses({ variant: "outline", size: "sm" })}
                      style={{ borderRadius: "var(--ds-btn-radius)" }}
                    >
                      Pause Listing
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : profiles.length === 0 ? (
        <div className="p-6 rounded-[14px] border border-dashed border-[var(--ds-border-hairline)] text-center text-[13px] text-[var(--ds-text-muted)]">
          No freelancer profiles submitted yet via <code>/freelance</code>.
        </div>
      ) : (
        <div className="space-y-2.5">
          {profiles.map((p) => (
            <div
              key={p.id}
              className="p-4 rounded-[14px] border border-[var(--ds-border-hairline)] bg-[var(--ds-bg-surface)] flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[11px] text-[var(--ds-text-muted)] flex items-center gap-1.5">
                  <Briefcase size={12} />
                  <span>
                    {p.skill_category} · {p.university} · {p.availability}
                  </span>
                </div>
                <div className="text-[15px] font-medium text-[var(--ds-text-primary)]">
                  {p.full_name} — {p.headline}
                </div>
                <div className="text-[12px] text-[var(--ds-text-muted)]">
                  {p.contact_whatsapp_or_email}
                  {p.rate_egp_or_note ? ` · ${p.rate_egp_or_note}` : ""}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {p.status !== "Approved" ? (
                  <button
                    type="button"
                    onClick={() => void handleFreelanceAction(p.id, "Approved", true)}
                    className={getButtonClasses({ variant: "primary", size: "sm" })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    <CheckCircle2 size={13} />
                    <span>Approve Profile</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleFreelanceAction(p.id, "Paused", false)}
                    className={getButtonClasses({ variant: "outline", size: "sm" })}
                    style={{ borderRadius: "var(--ds-btn-radius)" }}
                  >
                    Pause Profile
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
