import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { ConsentBanner } from "@/components/consent-banner";
import { SiteHeader } from "@/components/site-header";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: { default: "ZOVELI — Discover a place. Build your day.", template: "%s · ZOVELI" },
  description: "Discover local food places, save favourites and plan days worth remembering.",
  applicationName: "ZOVELI",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f6f3ec" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return <html lang="en"><body>
    <SiteHeader initiallySignedIn={Boolean(user)} />
    {children}
    <footer className="site-footer">
      <div className="footer-main">
        <div><Link href="/" className="brand"><span className="brand-mark">Z</span><span>ZOVELI</span></Link><p>Local places. Better days. A world of good experiences, starting with food.</p></div>
        <div><b>Explore</b><Link href="/#discover">Discover</Link><Link href="/member">My days</Link><Link href="/for-providers">For providers</Link></div>
        <div><b>Policies</b><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/cookies">Cookies</Link><Link href="/provider-terms">Provider terms</Link><Link href="/cancellations">Cancellations</Link></div>
      </div>
      <div className="footer-bottom"><span>© 2026 ZOVELI.</span><span>Preview environment · bookings and payments are not enabled.</span></div>
    </footer>
    <ConsentBanner />
  </body></html>;
}
