import { connection } from "next/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProviderProfileForm } from "@/components/provider-profile-form";
import { ProviderListingForm } from "@/components/provider-listing-form";
import { ProviderVerificationForm } from "@/components/provider-verification-form";
import { ProviderAppealForm } from "@/components/provider-appeal-form";
export const metadata:Metadata={title:"Provider workspace"};
type Provider={id:string;legal_name:string;public_name:string;country_code:string;region:string|null;city:string|null;contact_email:string|null;contact_phone:string|null;status:string;verified_at:string|null;verification_status:string;verification_message:string|null;verification_expires_at:string|null};
type Membership={provider_id:string;membership_role:string};
type FoodDetails={listing_id:string;category:string;tags:string[];dietary_tags:string[];menu_summary:string|null;opening_hours:Record<string,{open:string;close:string}[]|{closed:true}>;average_visit_minutes:number;latitude:number|null;longitude:number|null;price_level:number|null;booking_required:boolean};
type Listing={id:string;provider_id:string;slug:string;title:string;description:string|null;region:string|null;city:string|null;address:string|null;currency:string;price_from_minor:number|null;status:string;review_message:string|null;reviewed_at:string|null;created_at:string;foodDetails?:FoodDetails|null};
const providerStatus:Record<string,string>={draft:"Workspace setup",pending_review:"Verification review",verified:"Verified provider",suspended:"Suspended",rejected:"Not approved"};
const listingStatus:Record<string,string>={draft:"Draft",pending_review:"Awaiting listing review",needs_changes:"Changes requested",rejected:"Not approved",published:"Published",hidden:"Hidden",archived:"Archived"};
export default function ProviderWorkspacePage(){return <Suspense fallback={<main className="member-page"><p className="muted">Loading provider workspace…</p></main>}><ProviderWorkspaceContent/></Suspense>}
async function ProviderWorkspaceContent(){
 await connection();
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/sign-in?next=%2Fprovider");
 const {data:memberships,error:membershipError}=await supabase.from("provider_memberships")
  .select("provider_id,membership_role").eq("user_id",user.id);
 if(membershipError)throw new Error("Could not load your provider memberships.");
 const providerIds=(memberships as Membership[]|null)?.map(m=>m.provider_id)||[];
 if(providerIds.length===0)return <main className="member-page">
  <div className="member-heading"><div><p className="eyebrow">Provider workspace</p><h1>No provider workspace yet.</h1><p className="muted">A provider workspace appears here after an administrator approves and activates your application.</p></div></div>
  <section className="member-section"><p><Link href="/provider/apply" className="text-button">View your provider application →</Link></p><p><Link href="/for-providers" className="text-button">Learn about becoming a provider →</Link></p></section>
 </main>;
 const [{data:providers,error:providerError},{data:listings,error:listingError},{data:submissions,error:submissionError}]=await Promise.all([
  supabase.from("providers").select("id,legal_name,public_name,country_code,region,city,contact_email,contact_phone,status,verified_at,verification_status,verification_message,verification_expires_at").in("id",providerIds),
  supabase.from("listings").select("id,provider_id,slug,title,description,region,city,address,currency,price_from_minor,status,review_message,reviewed_at,created_at").in("provider_id",providerIds).order("created_at",{ascending:false}),
  supabase.from("provider_verification_submissions").select("id,provider_id,status,review_message,created_at").in("provider_id",providerIds).order("created_at",{ascending:false})
 ]);
 if(providerError||listingError||submissionError)throw new Error("Could not load provider workspace data.");
 const allProviders=(providers||[]) as Provider[];
 const baseListings=(listings||[]) as Listing[];
 const {data:foodDetails,error:foodDetailsError}=baseListings.length?await supabase.from("food_listing_details").select("listing_id,category,tags,dietary_tags,menu_summary,opening_hours,average_visit_minutes,latitude,longitude,price_level,booking_required").in("listing_id",baseListings.map(item=>item.id)):{data:[],error:null};
 if(foodDetailsError)throw new Error("Could not load food listing details.");
 const detailsByListing=new Map(((foodDetails||[]) as FoodDetails[]).map(item=>[item.listing_id,item]));
 const allListings=baseListings.map(item=>({...item,foodDetails:detailsByListing.get(item.id)||null}));
 const allSubmissions=(submissions||[]) as {id:string;provider_id:string;status:string;review_message:string|null;created_at:string}[];
 const roleByProvider=new Map((memberships as Membership[]).map(m=>[m.provider_id,m.membership_role]));
 return <main className="member-page">
  <div className="member-heading"><div><p className="eyebrow">Grow with ZOVELI</p><h1>Provider workspace</h1><p className="muted">Manage your business details and prepare food listings for review.</p></div><Link href="/provider/apply" className="text-button">Applications →</Link></div>
  <div className="notice notice-info">Provider access does not mean your business is verified. New providers and listings stay unpublished until ZOVELI completes review.</div>
  {allProviders.map(provider=>{
   const myRole=roleByProvider.get(provider.id)||"member";
   const canManage=myRole==="owner"||myRole==="manager";
   const providerListings=allListings.filter(item=>item.provider_id===provider.id);
   return <section className="member-section" key={provider.id}>
    <div className="section-heading"><div><p className="eyebrow">{providerStatus[provider.status]||provider.status}</p><h2>{provider.public_name}</h2><p className="muted">{[provider.city,provider.region,provider.country_code].filter(Boolean).join(", ")} · {myRole}</p></div><span className="notice notice-warning">{provider.status==="verified"?"Verified": "Not yet verified"}</span></div>
    <div className="provider-workspace-grid">
     <div><h3>Business profile</h3>{canManage?<ProviderProfileForm provider={provider}/>:<p className="muted">You have view access to this provider workspace.</p>}
     <div className="trust-provider-panel"><ProviderVerificationForm providerId={provider.id} status={provider.verification_status||"not_submitted"} message={provider.verification_message}/></div>
     {allSubmissions.filter(s=>s.provider_id===provider.id&&s.status==="rejected").slice(0,1).map(s=><div key={s.id} className="trust-provider-panel"><h3>Appeal a verification decision</h3><p className="muted">You may submit an appeal for independent review.</p><ProviderAppealForm providerId={provider.id} submissionId={s.id}/></div>)}
    </div>
     <div><h3>Listings</h3><p className="muted">{providerListings.length} listing(s). Only admin-approved listings can appear in public discovery.</p>
      {providerListings.length?<div className="simple-list">{providerListings.map(item=><details className="provider-listing" key={item.id}><summary><span><b>{item.title}</b><small>{listingStatus[item.status]||item.status}</small></span></summary>{item.review_message?<p className="notice notice-warning">Admin feedback: {item.review_message}</p>:null}{item.reviewed_at?<small className="muted">Reviewed {new Date(item.reviewed_at).toLocaleDateString()}</small>:null}{canManage?<ProviderListingForm providerId={provider.id} listing={item}/>:null}</details>)}</div>:<div className="mini-empty">No food listings created yet.</div>}
      {canManage?<details className="provider-new-listing"><summary className="button button-primary">Create a food listing</summary><ProviderListingForm providerId={provider.id}/></details>:null}
     </div>
    </div>
   </section>;
  })}
 </main>;
}
