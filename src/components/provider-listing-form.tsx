"use client";
import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { saveProviderListingAction, type ProviderWorkspaceActionState } from "@/app/actions";
type FoodDetails={category:string;tags:string[];dietary_tags:string[];menu_summary:string|null;opening_hours:Record<string,{open:string;close:string}[]|{closed:true}>;average_visit_minutes:number;latitude:number|null;longitude:number|null;price_level:number|null;booking_required:boolean};
type ListingData={id:string;title:string;description:string|null;region:string|null;city:string|null;address:string|null;currency:string;price_from_minor:number|null;status:string;foodDetails?:FoodDetails|null};
const initial:ProviderWorkspaceActionState={status:"idle",message:""};
function hoursToText(hours?:FoodDetails["opening_hours"]){
 if(!hours)return "";
 return Object.entries(hours).map(([day,value])=>day+": "+("closed" in value?"closed":value.map(slot=>slot.open+"-"+slot.close).join(", "))).join("\n");
}
export function ProviderListingForm({providerId,listing}:{providerId:string;listing?:ListingData}){
 const router=useRouter();const formRef=useRef<HTMLFormElement>(null);
 const [state,action,pending]=useActionState(saveProviderListingAction,initial);
 useEffect(()=>{if(state.status==="success"){if(!listing)formRef.current?.reset();router.refresh();}},[state,router,listing]);
 const details=listing?.foodDetails;
 return <form ref={formRef} action={action} className="form-stack compact">
  <input type="hidden" name="providerId" value={providerId}/>
  {listing?<input type="hidden" name="listingId" value={listing.id}/>:null}
  <label>Listing title<input name="title" defaultValue={listing?.title||""} minLength={2} maxLength={160} required placeholder="e.g. Family restaurant and grill"/></label>
  <label>Description<textarea name="description" defaultValue={listing?.description||""} rows={4} maxLength={3000} placeholder="Describe the food and experience you offer."/></label>
  <label>Food category<select name="foodCategory" defaultValue={details?.category||"restaurant"}><option value="street_food">Street food</option><option value="restaurant">Restaurant</option><option value="cafe">Café</option><option value="bakery">Bakery</option><option value="market">Food market</option><option value="food_experience">Food experience</option><option value="local_specialty">Local specialty</option></select></label>
  <label>Food tags<input name="foodTags" defaultValue={details?.tags?.join(", ")||""} maxLength={500} placeholder="e.g. nyama choma, coastal, family friendly"/></label>
  <label>Dietary information<input name="dietaryTags" defaultValue={details?.dietary_tags?.join(", ")||""} maxLength={500} placeholder="e.g. vegetarian options, halal (only if accurate)"/></label>
  <label>Menu / what visitors can expect<textarea name="menuSummary" defaultValue={details?.menu_summary||""} rows={3} maxLength={2000} placeholder="Describe dishes, typical portions and menu highlights."/></label>
  <label>Opening hours (one day per line)<textarea name="openingHours" defaultValue={hoursToText(details?.opening_hours)} rows={5} maxLength={1000} placeholder={"Mon: 08:00-18:00\nTue: 08:00-18:00\nWed: 08:00-18:00\nThu: 08:00-18:00\nFri: 08:00-18:00\nSat: 09:00-16:00\nSun: closed"}/></label>
  <p className="muted">Use 24-hour time. Enter only hours the business has confirmed. Leave blank if they are not yet known.</p>
  <div className="form-two-column">
   <label>Typical visit duration (minutes)<input name="averageVisitMinutes" type="number" min={10} max={360} step={5} defaultValue={details?.average_visit_minutes||60} required/></label>
   <label>Price level<select name="priceLevel" defaultValue={details?.price_level?.toString()||""}><option value="">Not supplied</option><option value="1">1 · Budget</option><option value="2">2 · Moderate</option><option value="3">3 · Higher</option><option value="4">4 · Premium</option></select></label>
  </div>
  <div className="form-two-column">
   <label>Latitude<input name="latitude" type="number" step="0.000001" min={-90} max={90} defaultValue={details?.latitude??""} placeholder="-1.286389"/></label>
   <label>Longitude<input name="longitude" type="number" step="0.000001" min={-180} max={180} defaultValue={details?.longitude??""} placeholder="36.817223"/></label>
  </div>
  <label className="check-line"><input name="bookingRequired" type="checkbox" defaultChecked={details?.booking_required||false}/> This food experience requires advance booking</label>
  <label>Region / county<input name="region" defaultValue={listing?.region||""} maxLength={100}/></label>
  <label>City / town<input name="city" defaultValue={listing?.city||""} maxLength={100}/></label>
  <label>Street address<input name="address" defaultValue={listing?.address||""} maxLength={300}/></label>
  <label>Currency code<input name="currency" defaultValue={listing?.currency||"KES"} minLength={3} maxLength={3} pattern="[A-Za-z]{3}" required/></label>
  <label>Starting price in minor units (optional)<input name="priceFromMinor" type="number" min={0} step={1} defaultValue={listing?.price_from_minor??""} placeholder="Example: 50000"/></label>
  <label>Save as<select name="status" defaultValue={listing?.status==="pending_review"?"pending_review":"draft"}><option value="draft">Draft</option><option value="pending_review">Submit for admin review</option></select></label>
  <p className="muted">All food details are provider-supplied and remain unpublished until reviewed. ZOVELI must independently verify critical facts. Prices are stored as integer minor units.</p>
  <button className="button button-outline" type="submit" disabled={pending}>{pending?"Saving listing…":listing?"Save listing changes":"Create listing"}</button>
  {state.message?<p className={state.status==="error"?"notice notice-error":"notice notice-success"} role={state.status==="error"?"alert":"status"}>{state.message}</p>:null}
 </form>;
}
