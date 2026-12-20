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
  vertical: string; provider_id: string; food_details: {category:string;tags:string[];dietary_tags:string[];menu_summary:string|null;opening_hours:Record<string,{open:string;close:string}[]|{closed:true}>;average_visit_minutes:number;latitude:number|null;longitude:number|null;price_level:number|null;booking_required:boolean;last_confirmed_at:string|null}|null;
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
    .select("id,slug,title,description,city,region,address,country_code,currency,price_from_minor,vertical,provider_id,food_details:food_listing_details(category,tags,dietary_tags,menu_summary,opening_hours,average_visit_minutes,latitude,longitude,price_level,booking_required,last_confirmed_at),provider:providers!inner(id,public_name,status,verification_status,verified_at)")
    .eq("slug", slug).eq("status", "published").eq("is_demo", false)
    .eq("provider.status", "verified").eq("provider.verification_status", "verified")
    .maybeSingle();
  if (error || !data) notFound();
  const place = data as unknown as Place;
  const provider = Array.isArray(place.provider) ? place.provider[0] : place.provider;
  const food = Array.isArray(place.food_details) ? place.food_details[0] : place.food_details;
  if (!provider || provider.status !== "verified" || provider.verification_status !== "verified") notFound();
  if (!food) notFound();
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
          <div><dt>Food category</dt><dd>{food?.category?.replaceAll("_"," ")||place.vertical}</dd></div>
          <div><dt>Typical visit</dt><dd>{food?.average_visit_minutes||"Not supplied"}{food?.average_visit_minutes?" minutes":""}</dd></div>
          <div><dt>Price level</dt><dd>{food?.price_level?["","Budget","Moderate","Higher","Premium"][food.price_level]:"Not supplied"}</dd></div>
          <div><dt>Advance booking</dt><dd>{food?.booking_required?"Required — contact the business":"Not specified"}</dd></div>
        </dl>
        {food?.menu_summary?<section className="place-detail-extra"><h2>Food and menu</h2><p>{food.menu_summary}</p></section>:null}
        {food?.tags?.length?<p className="food-detail-tags">{food.tags.join(" · ")}</p>:null}
        {food?.dietary_tags?.length?<p className="muted">Dietary information: {food.dietary_tags.join(" · ")}</p>:null}
        {food?.last_confirmed_at?<p className="muted">Food details independently checked {new Date(food.last_confirmed_at).toLocaleDateString()}.</p>:null}
        <section className="place-detail-extra"><h2>Opening hours</h2>{food?.opening_hours&&Object.keys(food.opening_hours).length?<ul className="hours-list">{Object.entries(food.opening_hours as Record<string,{open:string;close:string}[]|{closed:true}>).map(([day,value])=><li key={day}><b>{day.toUpperCase()}</b><span>{Array.isArray(value)?value.map((slot:{open:string;close:string})=>slot.open+"–"+slot.close).join(", "):"Closed"}</span></li>)}</ul>:<p className="muted">Opening hours have not yet been confirmed. Contact the business before travelling.</p>}</section>
        {food?.latitude!==null&&food?.longitude!==null&&food?<p><a className="text-button" href={"https://www.google.com/maps/dir/?api=1&destination="+food.latitude+","+food.longitude} target="_blank" rel="noreferrer">Get directions ↗</a></p>:null}
        <div className="notice notice-info">ZOVELI is currently in preview. Bookings and payments are not enabled. Opening hours, prices and availability can change; confirm them directly with the business before travelling.</div>
        <p><Link href="/member/day" className="button button-primary">Add this place to a day plan</Link></p>
        <Link href={"/report-provider?providerId=" + place.provider_id + "&listingId=" + place.id} className="text-button">Report incorrect information or a concern</Link>
      </div>
    </article>
  </main>;
}
