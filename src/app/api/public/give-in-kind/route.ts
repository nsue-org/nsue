import { NextRequest, NextResponse } from "next/server";
import { sendNsueEmail } from "@/lib/notifications/send-alert";

const GIVE_IN_KIND_RECIPIENT = "nsuegypt@gmail.com";

const ALLOWED_CATEGORIES = new Set([
  "Clothes & Essentials",
  "Books & Study Materials",
  "Food & Welfare Supplies",
  "Professional Service / Skills",
  "Equipment & Electronics",
  "Housing / Temporary Support",
  "Other",
]);

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const phone = String(body.phone ?? "").trim();
    const rawCategory = String(body.category ?? "Other").trim();
    const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : "Other";
    const location = String(body.location ?? "").trim();
    const details = String(body.details ?? "").trim();

    if (name.length < 2) {
      return NextResponse.json(
        { error: "Please enter your name." },
        { status: 400 }
      );
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }
    if (details.length < 5) {
      return NextResponse.json(
        { error: "Please describe what you would like to give." },
        { status: 400 }
      );
    }

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; color: #191918;">
        <h2 style="margin: 0 0 12px; color: #006b3f;">New Give in Kind Offer — NSUE</h2>
        <p style="margin: 0 0 16px; color: #52524e;">Someone submitted a non-monetary contribution offer on <strong>nsue.org/give-in-kind</strong>.</p>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #e5e5e3; color: #615d59; width: 140px;"><strong>Category</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #e5e5e3;">${escapeHtml(category)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #e5e5e3; color: #615d59;"><strong>Name</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #e5e5e3;">${escapeHtml(name)}</td></tr>
          <tr><td style="padding: 8px 0; border-bottom: 1px solid #e5e5e3; color: #615d59;"><strong>Email</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #e5e5e3;"><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td></tr>
          ${phone ? `<tr><td style="padding: 8px 0; border-bottom: 1px solid #e5e5e3; color: #615d59;"><strong>Phone / WhatsApp</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #e5e5e3;">${escapeHtml(phone)}</td></tr>` : ""}
          ${location ? `<tr><td style="padding: 8px 0; border-bottom: 1px solid #e5e5e3; color: #615d59;"><strong>Location</strong></td><td style="padding: 8px 0; border-bottom: 1px solid #e5e5e3;">${escapeHtml(location)}</td></tr>` : ""}
        </table>
        <div style="margin-top: 18px; padding: 14px 16px; border-radius: 10px; background: #f6f8f7; border: 1px solid #dce6e0;">
          <div style="font-size: 12px; font-weight: 600; color: #006b3f; margin-bottom: 6px; text-transform: uppercase;">Details</div>
          <div style="font-size: 14px; line-height: 1.6; white-space: pre-wrap;">${escapeHtml(details)}</div>
        </div>
      </div>
    `;

    const sent = await sendNsueEmail({
      to: [GIVE_IN_KIND_RECIPIENT],
      subject: `[NSUE Give in Kind] ${category} — ${name}`,
      html,
    });

    if (!sent) {
      return NextResponse.json(
        {
          error:
            "We could not deliver your email right now. Please email us directly at nsuegypt@gmail.com.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit offer" },
      { status: 500 }
    );
  }
}
