import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { savePlace } from "./actions";

type Listing = { id: string; provider_id:string; title: string; description: string | null; city: string | null; country_code: string; currency: string; price_from_minor: number | null; vertical: string };
function money(value: number | null, currency: string) {
  if (value === null) return "Ask for details";
  return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(value / 100);
}
function DiscoveryFallback() {
  return <section id="discover" className="section section-discover"><div className="section-heading"><div><p className="eyebrow">Start with something delicious</p><h2>Discover local food.</h2><p className="muted">Loading the latest places…</p></div></div><div className="empty-state"><span className="empty-icon">✳</span><h3>Finding places nearby.</h3><p>Loading the verified catalogue.</p></div></section>;
}
async function DiscoverySection() {
  await connection();
  const supabase = await createClient();
  const { data: listings, error } = await supabase.from("listings")
    .select("id,provider_id,title,description,city,country_code,currency,price_from_minor,vertical")
    .eq("status", "published").eq("is_demo", false).order("published_at", { ascending: false }).limit(12);
  const { data: { user } } = await supabase.auth.getUser();
  const providerIds=[...new Set((listings||[]).map((item:Listing)=>item.provider_id))];
  const {data:trustRows}=providerIds.length?await supabase.from("provider_trust_public").select("provider_id,badge_status,verified_at,verified_until,last_inspected_at").in("provider_id",providerIds):{data:[] as {provider_id:string;badge_status:string;verified_at:string;verified_until:string|null}[]};
  const trusted=new Set((trustRows||[]).filter(t=>!t.verified_until||new Date(t.verified_until)>new Date()).map(t=>t.provider_id));
  return <section id="discover" className="section section-discover">
    <div className="section-heading"><div><p className="eyebrow">Start with something delicious</p><h2>Discover local food.</h2><p className="muted">A growing collection of independent places, beginning in East Africa.</p></div><span className="count-pill">{listings?.length ?? 0} places live</span></div>
    {error ? <div className="empty-state"><span className="empty-icon">◌</span><h3>Places are taking a moment.</h3><p>We could not load the catalogue. Please refresh and try again.</p></div>
    : listings?.length ? <div className="listing-grid">{(listings as Listing[]).map(item => <article className="listing-card" key={item.id}><div className="listing-visual"><span className="listing-category">{item.vertical}</span><span className="listing-illustration">✳</span><span className="listing-location">{[item.city, item.country_code].filter(Boolean).join(", ")}</span></div><div className="listing-content"><h3>{item.title}</h3><p>{item.description || "A local place worth discovering."}</p>{trusted.has(item.provider_id)?<Link className="trust-public-badge" href={"/business-trust/"+item.provider_id}>✓ Verified business · Trust profile</Link>:<span className="trust-unverified-label">Business details are not yet verified</span>}<div className="listing-meta"><b>{money(item.price_from_minor, item.currency)}</b>{user ? <form action={savePlace}><input type="hidden" name="listingId" value={item.id}/><button className="save-button">♡ Save</button></form> : <Link href="/sign-in" className="save-button">♡ Save</Link>}</div><Link href={"/report-provider?providerId="+item.provider_id+"&listingId="+item.id} className="text-button listing-report-link">Report this business</Link></div></article>)}</div>
    : <div className="empty-state"><span className="empty-icon">✳</span><h3>The first places are being welcomed.</h3><p>Our catalogue is empty right now. Verified provider listings will appear here as they are approved. We do not invent businesses or reviews to fill the page.</p><Link href="/for-providers" className="text-button">Are you a local provider? Start here →</Link></div>}
  </section>;
}
export default function HomePage() {
  return <main>
    <section className="hero"><div className="hero-copy"><p className="eyebrow">A good day starts somewhere</p><h1>Find your next<br/><em>favourite place.</em></h1><p className="hero-intro">Discover the places locals love. Save what catches your eye. Put together days that feel like yours.</p><div className="hero-actions"><Link className="button button-primary" href="#discover">Explore food places <span>↗</span></Link><Link className="button button-outline" href="/sign-up">Create your free account</Link></div><div className="hero-note"><span className="status-dot"/> Preview launch · Food is our first chapter</div></div>
      <div className="hero-art" aria-label="Illustration of a table set for a shared meal"><div className="sun-disc"/><div className="art-card"><span className="art-label">THE ZOVELI TABLE</span><div className="plate"><div className="meal"><i/><i/><i/><i/><b/></div></div><div className="art-caption"><span>Make time<br/>for good food.</span><span className="art-stamp">01<br/>/ 05</span></div></div><div className="floating-note">A little local<br/>goes a long way <span>✳</span></div></div>
    </section>
    <section className="trust-strip"><div><b>Local first</b><span>Places with a story</span></div><div><b>Your day, your pace</b><span>Build a plan that fits</span></div><div><b>People before clicks</b><span>Clear details, no surprises</span></div></section>
    <Suspense fallback={<DiscoveryFallback/>}><DiscoverySection/></Suspense>
    <section className="section how-section"><div className="section-heading"><div><p className="eyebrow">Simple by design</p><h2>From “somewhere”<br/>to “that was lovely”.</h2></div></div><div className="steps-grid"><article><span>01</span><h3>Find a place</h3><p>Browse local food spots and read the details before you go.</p></article><article><span>02</span><h3>Keep your favourites</h3><p>Save the places you love and return to them whenever you are ready.</p></article><article><span>03</span><h3>Build a day</h3><p>Collect places into a simple plan. Your day belongs to you.</p></article></div></section>
    <section className="closing-cta"><div><p className="eyebrow">A seat is waiting</p><h2>Make a little room<br/>for somewhere new.</h2></div><Link href="/sign-up" className="button button-light">Join ZOVELI <span>↗</span></Link></section>
  </main>;
}
