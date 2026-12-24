"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function IdCardPortalLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isSupabaseConfigured()) {
      setError("Supabase credentials are not configured.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signErr) throw signErr;
      router.push("/idcard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f5f7f6] flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-[390px] rounded-3xl border border-[#e2e7e4] bg-white p-7 shadow-sm space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <img
            src="/assets/website/nsue-logo-192.png"
            alt="NSUE"
            className="h-12 w-12 object-contain"
          />
          <h1 className="text-[22px] font-bold tracking-tight text-[#0d1f16]">
            ID Card Portal Login
          </h1>
          <p className="text-[13px] text-[#5e6b64]">
            Sign in using your existing <strong>NSUE Workspace</strong> email and password.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="idcard-email" className="block text-[12px] font-semibold text-[#3a4540]">
              Executive Email
            </label>
            <input
              id="idcard-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@nsue.org"
              className="w-full h-11 rounded-xl border border-[#d6ddd8] bg-white px-3.5 text-[14px] outline-none focus:border-[#008751]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="idcard-password" className="block text-[12px] font-semibold text-[#3a4540]">
              Password
            </label>
            <input
              id="idcard-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your workspace password"
              className="w-full h-11 rounded-xl border border-[#d6ddd8] bg-white px-3.5 text-[14px] outline-none focus:border-[#008751]"
            />
          </div>

          {error ? (
            <div className="rounded-xl bg-[#fce8e6] border border-[#f5c6c2] px-3.5 py-2.5 text-[12.5px] text-[#b42318]">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-full bg-[#008751] hover:bg-[#006b3f] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <span>{loading ? "Signing in..." : "Sign in to Portal"}</span>
            <ArrowRight size={15} />
          </button>
        </form>

        <div className="flex items-center justify-center gap-1.5 text-[11.5px] text-[#66736c] pt-1">
          <ShieldCheck size={14} className="text-[#008751]" />
          <span>Role access managed by the General Secretary</span>
        </div>

        <div className="border-t border-[#eef1ef] pt-4 flex items-center justify-between text-[12.5px]">
          <Link href="/idcard/apply" className="font-semibold text-[#008751] hover:underline">
            Apply for ID Card →
          </Link>
          <Link href="/idcard/status" className="text-[#5e6b64] hover:underline">
            Track Status
          </Link>
        </div>
      </div>
    </main>
  );
}
