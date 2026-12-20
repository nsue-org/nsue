"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!isSupabaseConfigured()) {
      setError("Supabase credentials are not configured.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (mode === "magic") {
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: `${window.location.origin}/workspace` },
        });
        if (otpErr) throw otpErr;
        setMessage("Check your email for your Notion login link.");
      } else {
        const { error: signErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signErr) throw signErr;
        router.push("/workspace");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      data-ws-root
      className="min-h-dvh bg-[#ffffff] text-[#2c2c2b] flex flex-col items-center justify-center px-5 py-8 ws-main-safe ws-safe-bottom"
    >
      <div className="w-full max-w-[340px] space-y-6">
        <div className="space-y-1">
          <div className="text-[24px] font-bold tracking-[-0.02em]">
            Log in
          </div>
          <div className="text-[20px] font-semibold text-[#787774]">
            NSUE Executive Workspace
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label
              htmlFor="login-email"
              className="block text-[12px] text-[#787774]"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              placeholder="Enter your official email address..."
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-[36px] px-2.5 text-[14px] rounded-[4px] border border-[#e3e2e0] bg-[#ffffff] text-[#2c2c2b] outline-none focus:border-[#008751]"
            />
          </div>

          {mode === "password" ? (
            <div className="space-y-1">
              <label
                htmlFor="login-password"
                className="block text-[12px] text-[#787774]"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                placeholder="Enter your password..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-[36px] px-2.5 text-[14px] rounded-[4px] border border-[#e3e2e0] bg-[#ffffff] text-[#2c2c2b] outline-none focus:border-[#008751]"
              />
            </div>
          ) : null}

          {error ? (
            <p className="m-0 text-[13px] text-[#cf5148]">{error}</p>
          ) : null}
          {message ? (
            <p className="m-0 text-[13px] text-[#008751]">{message}</p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-[36px] rounded-[4px] bg-[#008751] hover:bg-[#006b3f] text-white text-[14px] font-medium border-0 cursor-pointer disabled:opacity-50"
          >
            {loading
              ? "Continuing..."
              : mode === "magic"
              ? "Send login link"
              : "Continue"}
          </button>
        </form>

        <div className="pt-2 border-t border-[#e3e2e0] text-center">
          <button
            type="button"
            onClick={() =>
              setMode((m) => (m === "password" ? "magic" : "password"))
            }
            className="text-[13px] text-[#787774] hover:text-[#2c2c2b] bg-transparent border-0 cursor-pointer underline"
          >
            {mode === "password"
              ? "Sign in with email link instead"
              : "Sign in with password instead"}
          </button>
        </div>
      </div>
    </main>
  );
}
