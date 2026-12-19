"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function SiteHeader({ initiallySignedIn }: { initiallySignedIn: boolean }) {
  const [isSignedIn, setIsSignedIn] = useState(initiallySignedIn);

  useEffect(() => {
    const supabase = createClient();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsSignedIn(Boolean(session?.user));
    });

    return () => subscription.unsubscribe();
  }, []);

  return (
    <header className="site-header">
      <Link href="/" className="brand"><span className="brand-mark">Z</span><span>ZOVELI</span></Link>
      <nav aria-label="Main navigation">
        <Link href="/#discover">Discover</Link>
        <Link href={isSignedIn ? "/member" : "/sign-in?next=%2Fmember"}>My days</Link>
        <Link href="/for-providers">For providers</Link>
      </nav>
      <div className="header-actions">
        {isSignedIn ? (
          <>
            <span className="muted">Signed in</span>
            <form action="/auth/sign-out" method="post">
              <button type="submit" className="button button-primary">Sign out</button>
            </form>
          </>
        ) : (
          <>
            <Link className="button button-quiet" href="/sign-in">Sign in</Link>
            <Link className="button button-primary" href="/sign-up">Join ZOVELI</Link>
          </>
        )}
      </div>
    </header>
  );
}
