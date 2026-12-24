import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getIdCardCallerContext } from "@/lib/id-cards/auth";
import { IdCardPortalDashboard } from "@/components/id-cards/IdCardPortalDashboard";

export const dynamic = "force-dynamic";

export default async function IdCardPortalPage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string }>;
}) {
  const { caller, status, error } = await getIdCardCallerContext();
  if (!caller && status === 401) {
    redirect("/idcard/login");
  }
  if (!caller) {
    return (
      <main className="min-h-screen bg-[#f5f7f6] flex items-center justify-center p-5">
        <div className="max-w-[440px] w-full rounded-3xl border border-[#e2e7e4] bg-white p-7 text-center space-y-4 shadow-sm">
          <img
            src="/assets/website/nsue-logo-192.png"
            alt="NSUE"
            className="mx-auto h-12 w-12 object-contain"
          />
          <h1 className="text-[20px] font-bold text-[#0d1f16]">
            Access Not Assigned Yet
          </h1>
          <p className="text-[13.5px] text-[#5e6b64] leading-relaxed">
            {error ||
              "Your account does not have an ID Card Portal role assigned. Please contact the General Secretary."}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Link
              href="/idcard/apply"
              className="rounded-full bg-[#008751] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#006b3f]"
            >
              Student Application Form
            </Link>
            <Link
              href="/idcard/login"
              className="rounded-full border border-[#dce2de] px-4 py-2 text-[13px] font-semibold text-[#2a3630] hover:bg-[#f2f5f3]"
            >
              Switch Account
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const sp = await searchParams;
  return <IdCardPortalDashboard initialStage={sp.stage} />;
}
