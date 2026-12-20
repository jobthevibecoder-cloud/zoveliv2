import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ slug: string }> };
type Place = {
  id: string; slug: string; title: string; description: string | null;
  city: string | null; region: string | null; address: string | null;
  country_code: string; currency: string; price_from_minor: number | null;
  vertical: string; provider_id: string;
  provider: { id: string; public_name: string; status: string; verification_status: string; verified_at: string | null } | null;
};
export const metadata: Metadata = {
  title: "Food place | ZOVELI",
  description: "Discover a local food place with ZOVELI.",
};

function PlaceDetailFallback() {
  return <main className="member-page place-detail-page"><div className="empty-state"><h1>Loading place details…</h1><p>Finding verified listing information.</p></div></main>;
}

export default function PlaceDetailPage({ params }: Props) {
  return <Suspense fallback={<PlaceDetailFallback />}><PlaceDetailContent params={params} /></Suspense>;
}

async function PlaceDetailContent({ params }: Props) {

  const { slug } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.from("listings")
    .select("id,slug,title,description,city,region,address,country_code,currency,price_from_minor,vertical,provider_id,provider:providers!inner(id,public_name,status,verification_status,verified_at)")
    .eq("slug", slug).eq("status", "published").eq("is_demo", false)
    .eq("provider.status", "verified").eq("provider.verification_status", "verified")
    .maybeSingle();
  if (error || !data) notFound();
  const place = data as unknown as Place;
  const provider = Array.isArray(place.provider) ? place.provider[0] : place.provider;
  if (!provider || provider.status !== "verified" || provider.verification_status !== "verified") notFound();
  const { data: trust } = await supabase.from("provider_trust_public")
    .select("badge_status,verified_at,verified_until,last_inspected_at")
    .eq("provider_id", place.provider_id).maybeSingle();
  const currentlyVerified = Boolean(trust && (!trust.verified_until || new Date(trust.verified_until) > new Date()));
  const price = place.price_from_minor === null ? "Ask the provider for current pricing" : new Intl.NumberFormat("en", { style: "currency", currency: place.currency, maximumFractionDigits: 0 }).format(place.price_from_minor / 100);
  return <main className="member-page place-detail-page">
    <p><Link href="/#discover" className="text-button">← Back to discovery</Link></p>
    <article className="place-detail-card">
      <div className="listing-visual place-detail-visual"><span className="listing-category">{place.vertical}</span><span className="listing-illustration">✳</span><span className="listing-location">{[place.city, place.region, place.country_code].filter(Boolean).join(", ")}</span></div>
      <div className="place-detail-content">
        <p className="eyebrow">A local place to explore</p><h1>{place.title}</h1>
        <p className="place-provider-name">Provided by {provider.public_name}</p>
        {currentlyVerified ? <Link className="trust-public-badge" href={"/business-trust/" + place.provider_id}>✓ Verified business · View trust profile</Link> : <p className="notice notice-warning">Provider trust status is being reviewed. Contact details are not shown.</p>}
        <p className="place-description">{place.description || "More details about this place will be added soon."}</p>
        <dl className="place-facts">
          <div><dt>Location</dt><dd>{[place.address, place.city, place.region, place.country_code].filter(Boolean).join(", ") || "Location details coming soon"}</dd></div>
          <div><dt>Starting price</dt><dd>{price}</dd></div>
          <div><dt>Experience</dt><dd>{place.vertical}</dd></div>
        </dl>
        <div className="notice notice-info">ZOVELI is currently in preview. Bookings and payments are not enabled; confirm current opening hours and availability directly with the business before travelling.</div>
        <Link href={"/report-provider?providerId=" + place.provider_id + "&listingId=" + place.id} className="text-button">Report incorrect information or a concern</Link>
      </div>
    </article>
  </main>;
}
