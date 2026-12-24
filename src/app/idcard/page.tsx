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
      <main
        data-design-system="workspace-light"
        className="min-h-dvh bg-white text-[#2c2c2b] flex items-center justify-center p-6"
      >
        <div className="max-w-[380px] w-full space-y-4">
          <img src="/assets/website/nsue-logo-192.png" alt="NSUE" className="h-9 w-9 object-contain" />
          <h1 className="text-[22px] font-semibold tracking-[-0.02em]">No role assigned</h1>
          <p className="text-[14px] text-[#7d7a75] leading-relaxed">
            {error ||
              "Your account does not have an ID Card Portal role yet. Ask the General Secretary to assign you from /workspace."}
          </p>
          <div className="flex items-center gap-3 pt-1">
            <Link
              href="/idcard/apply"
              className="h-[36px] px-4 rounded-[6px] bg-[#008751] text-white text-[13.5px] font-medium inline-flex items-center"
            >
              Student form
            </Link>
            <Link
              href="/idcard/login"
              className="h-[36px] px-4 rounded-[6px] border border-[#e6e5e3] text-[13.5px] font-medium text-[#2c2c2b] inline-flex items-center hover:bg-[#f4f3f3]"
            >
              Switch account
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const sp = await searchParams;
  return <IdCardPortalDashboard initialStage={sp.stage} />;
}
