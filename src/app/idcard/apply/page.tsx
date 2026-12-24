import type { Metadata } from "next";
import { IdCardApplyWizard } from "@/components/id-cards/IdCardApplyWizard";

export const metadata: Metadata = {
  title: "Apply for NSUE ID Card",
  description:
    "Official Nigerian Students' Union in Egypt (NSUE) ID card application form. Mobile-first, auto-saved, with Normal & Honorary memberships and official Union merch.",
};

export default function IdCardApplyPage() {
  return <IdCardApplyWizard />;
}
