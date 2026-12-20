import Link from "next/link";
import {notFound} from "next/navigation";
import {connection} from "next/server";
import {createClient} from "@/lib/supabase/server";
export const instant = false;
type PageProps={params:Promise<{slug:string}>};
type CollectionPlace={slug:string;title:string;city:string|null;country_code:string;currency:string;price_from_minor:number|null;food_details:{category:string;menu_summary:string|null;average_visit_minutes:number}|{category:string;menu_summary:string|null;average_visit_minutes:number}[]|null};
type CollectionItem={listing_id:string;sort_order:number;listing:CollectionPlace|CollectionPlace[]|null};
export default async function FoodCollectionPage({params}:PageProps){
 await connection();
 const {slug}=await params;
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))notFound();
 const supabase=await createClient();
 const {data:collection,error}=await supabase.from("food_collections").select("id,slug,title,description,food_collection_items(listing_id,sort_order,listing:listings(id,slug,title,city,country_code,currency,price_from_minor,food_details:food_listing_details!inner(category,menu_summary,average_visit_minutes)))").eq("slug",slug).eq("status","published").maybeSingle();
 if(error||!collection)notFound();
 const items=(collection.food_collection_items||[]) as CollectionItem[];
 if(!items.length)notFound();
 return <main className="member-page collection-public-page">
  <p><Link href="/#discover" className="text-button">← Discover food places</Link></p>
  <header className="collection-public-heading"><p className="eyebrow">ZOVELI food collection</p><h1>{collection.title}</h1>{collection.description?<p className="muted">{collection.description}</p>:null}<p className="muted">{items.length} currently eligible places</p></header>
  <section className="listing-grid collection-listing-grid">
   {items.map((item,index)=>{const place=Array.isArray(item.listing)?item.listing[0]:item.listing;if(!place)return null;const food=Array.isArray(place.food_details)?place.food_details[0]:place.food_details;return <article className="listing-card collection-place-card" key={item.listing_id}>
    <div className="collection-place-number">{String(index+1).padStart(2,"0")}</div>
    <p className="eyebrow">{food?.category?.replaceAll("_"," ")||"Food place"}</p>
    <h2><Link href={"/places/"+place.slug}>{place.title}</Link></h2>
    <p className="listing-location">{[place.city,place.country_code].filter(Boolean).join(", ")}</p>
    {food?.menu_summary?<p className="listing-description">{food.menu_summary}</p>:null}
    <div className="food-card-meta"><span>{food?.average_visit_minutes||60} min visit</span>{place.price_from_minor!==null?<span>From {new Intl.NumberFormat("en",{style:"currency",currency:place.currency,maximumFractionDigits:0}).format(place.price_from_minor/100)}</span>:null}</div>
    <Link className="text-button" href={"/places/"+place.slug}>Explore place →</Link>
   </article>;})}
  </section>
 </main>;
}
