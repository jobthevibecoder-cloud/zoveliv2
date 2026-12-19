"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function UpdatePasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (password.length < 10) { setError("Use at least 10 characters for your new password."); return; }
    if (password !== confirm) { setError("The passwords do not match."); return; }
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) { setError("The reset link may have expired. Request a new one and try again."); return; }
    setDone(true);
  }
  return <main className="auth-page"><section className="auth-card"><p className="eyebrow">Account security</p><h1>Choose a new password.</h1>
    {done ? <><p className="notice notice-success" role="status">Your password has been updated.</p><button className="button button-primary button-wide" onClick={() => router.push("/member")}>Continue to your account</button></> :
    <form className="form-stack" onSubmit={submit}><label>New password<input type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} minLength={10} required /></label><label>Confirm new password<input type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} minLength={10} required /></label>{error&&<p className="notice notice-error" role="alert">{error}</p>}<button className="button button-primary button-wide" disabled={busy}>{busy?"Updating…":"Update password"}</button></form>}
  </section></main>;
}
