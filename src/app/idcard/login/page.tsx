"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
    <main
      data-design-system="workspace-light"
      className="min-h-dvh bg-white text-[#2c2c2b] flex flex-col items-center justify-center px-5 py-10"
    >
      <div className="w-full max-w-[340px] space-y-6">
        <div className="space-y-1.5">
          <img
            src="/assets/website/nsue-logo-192.png"
            alt="NSUE"
            className="h-9 w-9 object-contain mb-3"
          />
          <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-[#2c2c2b]">
            ID Card Portal
          </h1>
          <p className="text-[14px] text-[#7d7a75]">
            Sign in with your NSUE Workspace email and password.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label htmlFor="idcard-email" className="block text-[12px] text-[#7d7a75]">
              Email
            </label>
            <input
              id="idcard-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@nsue.org"
              className="w-full h-[38px] px-3 rounded-[6px] border border-[#e6e5e3] bg-white text-[14px] text-[#2c2c2b] outline-none focus:border-[#008751]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="idcard-password" className="block text-[12px] text-[#7d7a75]">
              Password
            </label>
            <input
              id="idcard-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full h-[38px] px-3 rounded-[6px] border border-[#e6e5e3] bg-white text-[14px] text-[#2c2c2b] outline-none focus:border-[#008751]"
            />
          </div>

          {error ? <p className="text-[13px] text-[#cf5148]">{error}</p> : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-[38px] rounded-[6px] bg-[#008751] hover:bg-[#006b3f] text-white text-[14px] font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? "Signing in..." : "Continue"}
          </button>
        </form>

        <div className="border-t border-[#f0efed] pt-4 flex items-center justify-between text-[13px]">
          <Link href="/idcard/apply" className="text-[#006837] hover:underline">
            Student application
          </Link>
          <Link href="/idcard/status" className="text-[#7d7a75] hover:text-[#2c2c2b]">
            Track status
          </Link>
        </div>
      </div>
    </main>
  );
}
