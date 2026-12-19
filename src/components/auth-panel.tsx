"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function AuthPanel({ mode = "sign-in" }: { mode?: "sign-in" | "sign-up" }) {
  const [view, setView] = useState(mode);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(formData: FormData) {
    setBusy(true); setMessage(""); setError("");
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");
    const supabase = createClient();
    try {
      if (view === "sign-up") {
        const displayName = String(formData.get("displayName") || "").trim().slice(0, 80);
        if (!displayName) throw new Error("Enter your name.");
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: {
            data: { display_name: displayName },
            emailRedirectTo: window.location.origin + "/auth/callback?next=/member",
          },
        });
        if (error) throw error;
        setMessage(data.session ? "Your account is ready. Welcome to ZOVELI." : "Account created. Check your inbox for the verification link, then return here to sign in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push("/member");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    const email = window.prompt("Enter the email address for your ZOVELI account");
    if (!email) return;
    setBusy(true); setError(""); setMessage("");
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin + "/auth/callback?next=/update-password",
    });
    setMessage(error ? "We could not send the reset email. Check your address and retry." : "If that account exists, a password reset email is on its way.");
    setBusy(false);
  }

  return <div className="auth-card">
    <div className="eyebrow">Your ZOVELI account</div>
    <h1>{view === "sign-up" ? "Make room for good days." : "Welcome back."}</h1>
    <p className="muted">{view === "sign-up" ? "Save places, build your days and keep your bookings together." : "Sign in to see your saved places and plans."}</p>
    <form action={submit} className="form-stack">
      {view === "sign-up" && <label>Your name<input name="displayName" autoComplete="name" maxLength={80} required /></label>}
      <label>Email address<input name="email" type="email" autoComplete="email" required /></label>
      <label>Password<input name="password" type="password" minLength={8} autoComplete={view === "sign-up" ? "new-password" : "current-password"} required /></label>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {message && <p className="notice notice-success" role="status">{message}</p>}
      <button className="button button-primary button-wide" disabled={busy}>{busy ? "Please wait…" : view === "sign-up" ? "Create account" : "Sign in"}</button>
    </form>
    {view === "sign-in" && <button type="button" className="text-button" onClick={resetPassword} disabled={busy}>Forgot password?</button>}
    <p className="auth-switch">{view === "sign-up" ? "Already a member?" : "New to ZOVELI?"} <button type="button" className="text-button" onClick={() => { setView(view === "sign-up" ? "sign-in" : "sign-up"); setError(""); setMessage(""); }}>{view === "sign-up" ? "Sign in" : "Create an account"}</button></p>
    <p className="tiny muted">By continuing, you acknowledge our <Link href="/terms">Terms</Link> and have read our <Link href="/privacy">Privacy Notice</Link>.</p>
  </div>;
}
