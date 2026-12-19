"use client";
import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { saveProviderListingAction, type ProviderWorkspaceActionState } from "@/app/actions";
type ListingData={id:string;title:string;description:string|null;region:string|null;city:string|null;address:string|null;currency:string;price_from_minor:number|null;status:string};
const initial:ProviderWorkspaceActionState={status:"idle",message:""};
export function ProviderListingForm({providerId,listing}:{providerId:string;listing?:ListingData}){
 const router=useRouter();const formRef=useRef<HTMLFormElement>(null);
 const [state,action,pending]=useActionState(saveProviderListingAction,initial);
 useEffect(()=>{if(state.status==="success"){if(!listing)formRef.current?.reset();router.refresh();}},[state,router,listing]);
 return <form ref={formRef} action={action} className="form-stack compact">
  <input type="hidden" name="providerId" value={providerId}/>
  {listing?<input type="hidden" name="listingId" value={listing.id}/>:null}
  <label>Listing title<input name="title" defaultValue={listing?.title||""} minLength={2} maxLength={160} required placeholder="e.g. Family restaurant and grill"/></label>
  <label>Description<textarea name="description" defaultValue={listing?.description||""} rows={4} maxLength={3000} placeholder="Describe the food and experience you offer."/></label>
  <label>Region / county<input name="region" defaultValue={listing?.region||""} maxLength={100}/></label>
  <label>City / town<input name="city" defaultValue={listing?.city||""} maxLength={100}/></label>
  <label>Street address (optional)<input name="address" defaultValue={listing?.address||""} maxLength={300}/></label>
  <label>Currency code<input name="currency" defaultValue={listing?.currency||"KES"} minLength={3} maxLength={3} pattern="[A-Za-z]{3}" required/></label>
  <label>Starting price in minor units (optional)<input name="priceFromMinor" type="number" min={0} step={1} defaultValue={listing?.price_from_minor??""} placeholder="Example: 50000"/></label>
  <label>Save as<select name="status" defaultValue={listing?.status==="pending_review"?"pending_review":"draft"}><option value="draft">Draft</option><option value="pending_review">Submit for admin review</option></select></label>
  <p className="muted">New and edited listings remain private until an administrator approves publication. Prices are stored as integer minor units, not floating-point values.</p>
  <button className="button button-outline" type="submit" disabled={pending}>{pending?"Saving listing…":listing?"Save listing changes":"Create listing"}</button>
  {state.message?<p className={state.status==="error"?"notice notice-error":"notice notice-success"} role={state.status==="error"?"alert":"status"}>{state.message}</p>:null}
 </form>;
}
