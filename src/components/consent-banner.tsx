"use client";
import { useSyncExternalStore } from "react";
const KEY = "zoveli-consent-v1";
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("zoveli-consent-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("zoveli-consent-change", callback);
  };
}
function getSnapshot() { try { return !localStorage.getItem(KEY); } catch { return false; } }
function getServerSnapshot() { return false; }
export function ConsentBanner() {
  const show = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  function choose(analytics: boolean) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ necessary: true, analytics, version: "2026-12-19-v1", capturedAt: new Date().toISOString() }));
      window.dispatchEvent(new Event("zoveli-consent-change"));
    } catch { /* Essential service remains usable. */ }
  }
  if (!show) return null;
  return <aside className="consent-banner" aria-label="Privacy choices">
    <div><b>Your privacy choices</b><p>Essential storage keeps sign-in and account security working. Optional analytics is off unless you choose it. No advertising trackers are active in this preview.</p></div>
    <div className="consent-actions"><button className="button button-quiet" onClick={() => choose(false)}>Necessary only</button><button className="button button-primary" onClick={() => choose(true)}>Allow analytics</button></div>
  </aside>;
}
