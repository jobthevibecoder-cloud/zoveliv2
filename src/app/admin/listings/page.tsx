import { connection } from "next/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ListingModerationForm } from "@/components/listing-moderation-form";
import { FoodListingVerificationForm } from "@/components/food-listing-verification-form";
export const metadata:Metadata={title:"Listing moderation"};
type Provider={id:string;public_name:string;status:string;verified_at:string|null;verification_status:string;verification_expires_at:string|null;compliance_status:string};
type FoodDetails={listing_id:string;category:string;tags:string[];dietary_tags:string[];menu_summary:string|null;opening_hours:Record<string,{open:string;close:string}[]|{closed:true}>;average_visit_minutes:number;latitude:number|null;longitude:number|null;price_level:number|null;booking_required:boolean;last_confirmed_at:string|null};
type FoodVerification={listing_id:string;status:string;review_notes:string;reviewed_at:string;verified_at:string|null;checks:Record<string,boolean>};
type Listing={id:string;provider_id:string;title:string;description:string|null;country_code:string;region:string|null;city:string|null;address:string|null;currency:string;price_from_minor:number|null;status:string;review_message:string|null;reviewed_at:string|null;reviewed_by:string|null;created_at:string;provider:Provider|Provider[]|null;foodDetails?:FoodDetails|null;foodVerification?:FoodVerification|null};
const labels:Record<string,string>={draft:"Draft",pending_review:"Awaiting review",published:"Published",needs_changes:"Changes requested",rejected:"Rejected",hidden:"Hidden",archived:"Archived"};
export default function AdminListingModerationPage(){return <Suspense fallback={<main className="member-page"><p className="muted">Loading listing queue…</p></main>}><ListingModerationContent/></Suspense>}
async function ListingModerationContent(){
 await connection();
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/sign-in?next=%2Fadmin%2Flistings");
 const {data:role}=await supabase.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();
 if(!role)notFound();
 const {data:listings,error}=await supabase.from("listings")
  .select("id,provider_id,title,description,country_code,region,city,address,currency,price_from_minor,status,review_message,reviewed_at,reviewed_by,created_at,provider:providers(id,public_name,status,verified_at,verification_status,verification_expires_at,compliance_status)")
  .order("created_at",{ascending:false}).limit(100);
 if(error)throw new Error("Could not load listing moderation queue.");
 const baseRows=(listings||[]) as Listing[];
 const ids=baseRows.map(item=>item.id);
 const [{data:foodRows,error:foodError},{data:verificationRows,error:verificationError}]=await Promise.all([
  ids.length?supabase.from("food_listing_details").select("listing_id,category,tags,dietary_tags,menu_summary,opening_hours,average_visit_minutes,latitude,longitude,price_level,booking_required,last_confirmed_at").in("listing_id",ids):Promise.resolve({data:[],error:null}),
  ids.length?supabase.from("food_listing_verifications").select("listing_id,status,review_notes,reviewed_at,verified_at,checks").in("listing_id",ids):Promise.resolve({data:[],error:null})
 ]);
 if(foodError||verificationError)throw new Error("Could not load food verification details.");
 const foodById=new Map(((foodRows||[]) as FoodDetails[]).map(item=>[item.listing_id,item] as const));
 const verificationById=new Map(((verificationRows||[]) as FoodVerification[]).map(item=>[item.listing_id,item] as const));
 const rows=baseRows.map(item=>({...item,foodDetails:foodById.get(item.id)||null,foodVerification:verificationById.get(item.id)||null}));
 const pending=rows.filter(item=>item.status==="pending_review");
 const reviewed=rows.filter(item=>item.status!=="pending_review");
 return <main className="member-page">
  <div className="member-heading"><div><p className="eyebrow">ZOVELI operations</p><h1>Listing moderation</h1><p className="muted">Review provider-submitted food listings before public discovery.</p><p><Link href="/admin/provider-applications" className="text-button">Provider applications →</Link> · <Link href="/admin/trust" className="text-button">Provider trust & safety →</Link> · <Link href="/admin/food-collections" className="text-button">Food collections →</Link></p></div></div>
  <div className="notice notice-info">Only published, non-demo listings appear in public discovery. Publishing is locked until the associated provider is verified.</div>
  <section className="member-section"><p className="eyebrow">Needs attention</p><h2>Submitted for review</h2>
   {pending.length?<div className="simple-list">{pending.map(item=>{
    const provider=Array.isArray(item.provider)?item.provider[0]:item.provider;
    const verified=provider?.status==="verified"&&provider.verification_status==="verified"&&Boolean(provider.verified_at)&&Boolean(provider.verification_expires_at)&&new Date(provider.verification_expires_at!)>new Date()&&provider.compliance_status==="clear";
    const foodVerification=item.foodVerification;
    const foodDetailsVerified=foodVerification?.status==="verified"&&Boolean(foodVerification.verified_at)&&new Date(foodVerification.verified_at!)>new Date(Date.now()-180*24*60*60*1000);
    const food=item.foodDetails;
    return <article className="listing-review-card" key={item.id}>
     <div className="section-heading"><div><p className="eyebrow">{labels[item.status]||item.status}</p><h3>{item.title}</h3><p className="muted">{provider?.public_name||"Unknown provider"} · {provider?.status||"Provider not found"}</p></div><span className="notice notice-warning">{verified?"Provider verified":"Provider not verified"}</span></div>
     {item.description?<p>{item.description}</p>:<p className="muted">No description supplied.</p>}
     <p><b>Location:</b> {[item.address,item.city,item.region,item.country_code].filter(Boolean).join(", ")}</p>
     <p><b>Starting price:</b> {item.price_from_minor===null?"Not supplied":item.currency+" "+item.price_from_minor+" minor units"}</p>
     <div className="trust-facts"><p><b>Food category:</b> {food?.category||"Not supplied"}</p><p><b>Menu:</b> {food?.menu_summary||"Not supplied"}</p><p><b>Tags:</b> {food?.tags?.join(", ")||"Not supplied"}</p><p><b>Dietary claims:</b> {food?.dietary_tags?.join(", ")||"Not supplied"}</p><p><b>Opening hours:</b> {food?.opening_hours&&Object.keys(food.opening_hours).length?Object.entries(food.opening_hours).map(([d,v])=>d.toUpperCase()+": "+("closed" in v?"closed":v.map(x=>x.open+"-"+x.close).join(", "))).join(" · "):"Not supplied"}</p><p><b>Typical visit:</b> {food?.average_visit_minutes||"Not supplied"} minutes · <b>Price level:</b> {food?.price_level||"Not supplied"}</p><p><b>Coordinates:</b> {food&&food.latitude!==null&&food.longitude!==null?food.latitude+", "+food.longitude:"Not supplied"}</p><p><b>Advance booking:</b> {food?.booking_required?"Required":"Not indicated"}</p><p><b>Independent food review:</b> {foodVerification?.status||"Not reviewed"} {foodVerification?.verified_at?"· verified "+new Date(foodVerification.verified_at).toLocaleDateString():""}</p></div>
     <p className="notice notice-warning">Provider-entered facts are claims, not proof. Verify business identity, physical location, menu, opening hours, price accuracy and applicable food-safety requirements independently.</p>
     <FoodListingVerificationForm listingId={item.id} status={foodVerification?.status||null}/>
     <small>Submitted {new Date(item.created_at).toLocaleString()} · Listing ID {item.id}</small>
     <ListingModerationForm listingId={item.id} providerVerified={verified} foodDetailsVerified={foodDetailsVerified}/>
    </article>;
   })}</div>:<div className="mini-empty">No listings are awaiting review.</div>}
  </section>
  <section className="member-section"><p className="eyebrow">Decision history</p><h2>Recently reviewed</h2>
   {reviewed.length?<div className="simple-list">{reviewed.slice(0,30).map(item=><article className="simple-list-row listing-review-history" key={item.id}><div><b>{item.title}</b><small>{labels[item.status]||item.status} · {new Date(item.created_at).toLocaleDateString()}</small>{item.review_message?<small>{item.review_message}</small>:null}{item.reviewed_at?<small>Reviewed {new Date(item.reviewed_at).toLocaleString()}</small>:null}</div></article>)}</div>:<div className="mini-empty">No listing decisions have been recorded yet.</div>}
  </section>
 </main>;
}
