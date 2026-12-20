import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { savePlace } from "./actions";
import { NearbyDiscoveryButton } from "@/components/nearby-discovery-button";

type FoodDetails={category:string;tags:string[];dietary_tags:string[];average_visit_minutes:number;price_level:number|null;latitude:number|null;longitude:number|null};
type Listing = { id: string; provider_id: string; slug: string; title: string; description: string | null; city: string | null; country_code: string; currency: string; price_from_minor: number | null; vertical: string; food_details:FoodDetails|FoodDetails[]|null };
type SearchParams = Promise<{ q?: string; city?: string; sort?: string; category?: string; priceLevel?: string; lat?:string; lng?:string }>;
type ListingWithDistance=Listing&{distanceKm:number|null};
type FoodCollectionPreview={id:string;slug:string;title:string;description:string|null;food_collection_items:{listing_id:string}[]};
function distanceKm(lat1:number,lng1:number,lat2:number,lng2:number){const rad=(n:number)=>n*Math.PI/180;const dLat=rad(lat2-lat1),dLng=rad(lng2-lng1);const a=Math.sin(dLat/2)**2+Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dLng/2)**2;return 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));}
function money(value: number | null, currency: string) {
  if (value === null) return "Ask for details";
  return "From "+new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(value / 100);
}
function DiscoveryFallback() {
  return <section id="discover" className="section section-discover"><div className="section-heading"><div><p className="eyebrow">Start with something delicious</p><h2>Discover local food.</h2><p className="muted">Loading the latest places…</p></div></div><div className="empty-state"><span className="empty-icon">✳</span><h3>Finding places nearby.</h3><p>Loading the verified catalogue.</p></div></section>;
}
async function DiscoverySection({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  const q = (params.q || "").trim().slice(0, 80);
  const city = (params.city || "").trim().slice(0, 80);
  const latitude=typeof params.lat==="string"&&params.lat.trim()!==""?Number(params.lat):NaN;
  const longitude=typeof params.lng==="string"&&params.lng.trim()!==""?Number(params.lng):NaN;
  const nearby=Number.isFinite(latitude)&&latitude>=-90&&latitude<=90&&Number.isFinite(longitude)&&longitude>=-180&&longitude<=180;
  const sort=params.sort==="name"?"name":params.sort==="recent"?"recent":nearby?"nearby":"recent";
  const categories=["street_food","restaurant","cafe","bakery","market","food_experience","local_specialty"];
  const category=categories.includes(params.category||"")?params.category!:"";
  const priceLevel=/^[1-4]$/.test(params.priceLevel||"")?Number(params.priceLevel):null;
  const supabase = await createClient();
  let query = supabase.from("listings")
    .select("id,provider_id,slug,title,description,city,country_code,currency,price_from_minor,vertical,food_details:food_listing_details!inner(category,tags,dietary_tags,average_visit_minutes,price_level,latitude,longitude)")
    .eq("status", "published").eq("is_demo", false).not("food_details.listing_id","is",null);
  if (q) query = query.ilike("title", `%${q.replace(/[,%_]/g, " ")}%`);
  if (city) query = query.ilike("city", `%${city.replace(/[,%_]/g, " ")}%`);
  if(category)query=query.eq("food_details.category",category);
  if(priceLevel)query=query.eq("food_details.price_level",priceLevel);
  query = sort === "name" ? query.order("title", { ascending: true }) : query.order("published_at", { ascending: false });
  const { data: listings, error } = await query.limit(nearby?100:24);
  const visibleListings:ListingWithDistance[]=(listings||[]).map((item:Listing)=>{
    const details=Array.isArray(item.food_details)?item.food_details[0]:item.food_details;
    return {...item,distanceKm:nearby&&details?.latitude!==null&&details?.latitude!==undefined&&details?.longitude!==null&&details?.longitude!==undefined?distanceKm(latitude,longitude,details.latitude,details.longitude):null};
  });
  if(sort==="nearby")visibleListings.sort((a,b)=>(a.distanceKm??Number.POSITIVE_INFINITY)-(b.distanceKm??Number.POSITIVE_INFINITY));
  if(sort==="name")visibleListings.sort((a,b)=>a.title.localeCompare(b.title));
  const shownListings=visibleListings.slice(0,24);
  const {data:collections,error:collectionError}=await supabase.from("food_collections").select("id,slug,title,description,food_collection_items(listing_id)").eq("status","published").order("sort_order").limit(6);
  const visibleCollections=collectionError?[]:((collections||[]) as FoodCollectionPreview[]).filter(collection=>collection.food_collection_items?.length);
  const { data: { user } } = await supabase.auth.getUser();
  const providerIds = [...new Set((listings || []).map((item: Listing) => item.provider_id))];
  const { data: trustRows } = providerIds.length ? await supabase.from("provider_trust_public").select("provider_id,badge_status,verified_at,verified_until,last_inspected_at").in("provider_id", providerIds) : { data: [] as { provider_id: string; badge_status: string; verified_at: string; verified_until: string | null }[] };
  const trusted = new Set((trustRows || []).filter(t => !t.verified_until || new Date(t.verified_until) > new Date()).map(t => t.provider_id));
  return <section id="discover" className="section section-discover">
    <div className="section-heading"><div><p className="eyebrow">Start with something delicious</p><h2>Discover local food.</h2><p className="muted">Search genuine published places. Demo records are never shown here.{nearby?" Results are ordered by straight-line distance from your approximate location. Coordinates are rounded and used only for this search.":""}</p></div><span className="count-pill">{shownListings.length} places</span></div>
    <form action="#discover" method="get" className="discovery-filters" role="search" aria-label="Search food places">
      {nearby?<><input type="hidden" name="lat" value={latitude}/><input type="hidden" name="lng" value={longitude}/></>:null}
      <label>Place name<input name="q" type="search" maxLength={80} placeholder="Search places…" defaultValue={q}/></label>
      <label>City or town<input name="city" type="search" maxLength={80} placeholder="Any city" defaultValue={city}/></label>
      <label>Food type<select name="category" defaultValue={category}><option value="">All food</option><option value="street_food">Street food</option><option value="restaurant">Restaurants</option><option value="cafe">Cafés</option><option value="bakery">Bakeries</option><option value="market">Food markets</option><option value="food_experience">Food experiences</option><option value="local_specialty">Local specialties</option></select></label>
      <label>Price level<select name="priceLevel" defaultValue={priceLevel?.toString()||""}><option value="">Any price</option><option value="1">Budget</option><option value="2">Moderate</option><option value="3">Higher</option><option value="4">Premium</option></select></label>
      <label>Sort<select name="sort" defaultValue={sort}><option value="recent">Recently published</option><option value="name">Name A–Z</option><option value="nearby" disabled={!nearby}>Nearest first</option></select></label>
      <button className="button button-primary" type="submit">Search places</button><NearbyDiscoveryButton active={nearby}/>
      {q || city || category || priceLevel ? <Link href={nearby?"/?lat="+latitude+"&lng="+longitude+"&sort=nearby#discover":"/#discover"} className="text-button">Clear filters</Link> : null}{nearby?<Link href="/#discover" className="text-button">Clear nearby</Link>:null}
    </form>
    {visibleCollections.length?<section className="food-collections-strip"><div className="section-heading"><div><p className="eyebrow">A little local inspiration</p><h3>Curated food collections.</h3><p className="muted">Thoughtful groups of places that have passed current trust and food-detail checks.</p></div></div><div className="food-collection-cards">{visibleCollections.map(collection=><Link href={"/food-collections/"+collection.slug} className="food-collection-card" key={collection.id}><span className="eyebrow">{collection.food_collection_items.length} verified places</span><h4>{collection.title}</h4><p>{collection.description||"Explore this curated group of local food places."}</p><span className="text-button">Explore collection →</span></Link>)}</div></section>:null}
    {error ? <div className="empty-state"><span className="empty-icon">◌</span><h3>Places are taking a moment.</h3><p>We could not load the catalogue. Please refresh and try again.</p></div>
    : shownListings.length ? <div className="listing-grid">{shownListings.map(item => <article className="listing-card" key={item.id}><div className="listing-visual"><span className="listing-category">{(Array.isArray(item.food_details)?item.food_details[0]:item.food_details)?.category?.replaceAll("_"," ")||item.vertical}</span><span className="listing-illustration">✳</span><span className="listing-location">{[item.city, item.country_code].filter(Boolean).join(", ")}{item.distanceKm!==null?" · "+item.distanceKm.toFixed(1)+" km away":""}</span></div><div className="listing-content"><h3><Link href={"/places/" + encodeURIComponent(item.slug)}>{item.title}</Link></h3><p>{item.description || "A local place worth discovering."}</p>{trusted.has(item.provider_id) ? <Link className="trust-public-badge" href={"/business-trust/" + item.provider_id}>✓ Verified business · Trust profile</Link> : <span className="trust-unverified-label">Business details are not yet verified</span>}<div className="listing-meta"><b>{money(item.price_from_minor, item.currency)}</b>{user ? <form action={savePlace}><input type="hidden" name="listingId" value={item.id}/><button className="save-button">♡ Save</button></form> : <Link href="/sign-in" className="save-button">♡ Save</Link>}</div><Link href={"/report-provider?providerId=" + item.provider_id + "&listingId=" + item.id} className="text-button listing-report-link">Report this business</Link></div></article>)}</div>
    : <div className="empty-state"><span className="empty-icon">✳</span><h3>{q || city || category || priceLevel || nearby ? "No places match those filters." : "The first places are being welcomed."}</h3><p>{q || city || category || priceLevel || nearby ? "Try a different name, city, food type, price level or location. Nearby sorting uses straight-line distance, not road travel time." : "Our catalogue is empty right now. Verified provider listings will appear here as they are approved. We do not invent businesses or reviews to fill the page."}</p>{q || city || nearby ? <Link href="/#discover" className="text-button">Clear search →</Link> : <Link href="/for-providers" className="text-button">Are you a local provider? Start here →</Link>}</div>}
  </section>;
}
export default function HomePage({ searchParams }: { searchParams: SearchParams }) {
  return <main>
    <section className="hero"><div className="hero-copy"><p className="eyebrow">A good day starts somewhere</p><h1>Find your next<br/><em>favourite place.</em></h1><p className="hero-intro">Discover the places locals love. Save what catches your eye. Put together days that feel like yours.</p><div className="hero-actions"><Link className="button button-primary" href="#discover">Explore food places <span>↗</span></Link><Link className="button button-outline" href="/sign-up">Create your free account</Link></div><div className="hero-note"><span className="status-dot"/> Preview launch · Food is our first chapter</div></div>
      <div className="hero-art" aria-label="Illustration of a table set for a shared meal"><div className="sun-disc"/><div className="art-card"><span className="art-label">THE ZOVELI TABLE</span><div className="plate"><div className="meal"><i/><i/><i/><i/><b/></div></div><div className="art-caption"><span>Make time<br/>for good food.</span><span className="art-stamp">01<br/>/ 05</span></div></div><div className="floating-note">A little local<br/>goes a long way <span>✳</span></div></div>
    </section>
    <section className="trust-strip"><div><b>Local first</b><span>Places with a story</span></div><div><b>Your day, your pace</b><span>Build a plan that fits</span></div><div><b>People before clicks</b><span>Clear details, no surprises</span></div></section>
    <Suspense fallback={<DiscoveryFallback/>}><DiscoverySection searchParams={searchParams}/></Suspense>
    <section className="section how-section"><div className="section-heading"><div><p className="eyebrow">Simple by design</p><h2>From “somewhere”<br/>to “that was lovely”.</h2></div></div><div className="steps-grid"><article><span>01</span><h3>Find a place</h3><p>Browse local food spots and read the details before you go.</p></article><article><span>02</span><h3>Keep your favourites</h3><p>Save the places you love and return to them whenever you are ready.</p></article><article><span>03</span><h3>Build a day</h3><p>Collect places into a simple plan. Your day belongs to you.</p></article></div></section>
    <section className="closing-cta"><div><p className="eyebrow">A seat is waiting</p><h2>Make a little room<br/>for somewhere new.</h2></div><Link href="/sign-up" className="button button-light">Join ZOVELI <span>↗</span></Link></section>
  </main>;
}
