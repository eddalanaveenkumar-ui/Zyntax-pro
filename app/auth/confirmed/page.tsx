"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, LoaderCircle } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function EmailConfirmedPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);

  useEffect(() => {
    let active = true;
    const supabase = createSupabaseBrowserClient();
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setHasSession(Boolean(data.session));
      setChecking(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setHasSession(Boolean(session));
      setChecking(false);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function enterDashboard() {
    if (checking) return;
    if (!hasSession) {
      router.push("/auth?next=%2Feditor");
      return;
    }
    router.push("/editor");
    router.refresh();
  }

  return <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
    <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-200/60 sm:p-10">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <CheckCircle2 size={38} strokeWidth={1.8} />
      </div>
      <p className="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-indigo-600">Zyntax account</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">Your email is confirmed</h1>
      <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-600">
        Thanks for verifying your email address. Your account is ready. Continue to your dashboard to start building.
      </p>
      <button onClick={enterDashboard} disabled={checking} className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-70">
        {checking ? <LoaderCircle size={18} className="animate-spin" /> : null}
        {checking ? "Checking your account…" : "Enter dashboard"}
      </button>
      <p className="mt-5 text-sm text-slate-500">
        {hasSession ? "You’re signed in and ready to continue." : "If you’re not signed in yet, you’ll be taken to the sign-in page."}
      </p>
      <Link href="/auth" className="mt-6 inline-block text-sm font-medium text-indigo-600 hover:underline">Back to sign in</Link>
    </section>
  </main>;
}
