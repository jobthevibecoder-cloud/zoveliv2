"use client";
import {useActionState,useEffect} from "react";
import {useRouter} from "next/navigation";
import {reviewFoodListingDetailsAction,type FoodListingVerificationActionState} from "@/app/actions";
const initial:FoodListingVerificationActionState={status:"idle",message:""};
const checks=[
 ["checkBusinessIdentity","Business identity and authorised operator checked against genuine evidence."],
 ["checkPhysicalLocation","Physical business location checked, not just copied from the provider form."],
 ["checkFoodMenu","Menu, food category and dietary claims checked against current evidence."],
 ["checkOperatingHours","Operating hours independently confirmed with the business."],
 ["checkPriceAccuracy","Published price information checked and currency/minor units confirmed."],
 ["checkVisitDuration","Typical visit duration independently checked for realistic day planning."],
 ["checkFoodSafety","Applicable food-safety permits and operating requirements reviewed."]
] as const;
export function FoodListingVerificationForm({listingId,status}:{listingId:string;status:string|null}){
 const router=useRouter();
 const [state,action,pending]=useActionState(reviewFoodListingDetailsAction,initial);
 useEffect(()=>{if(state.status==="success")router.refresh();},[state,router]);
 return <form action={action} className="form-stack compact listing-moderation-form">
  <input type="hidden" name="listingId" value={listingId}/>
  <p className="eyebrow">Independent food-detail review · Current: {status||"not reviewed"}</p>
  <p className="muted">Provider-entered information is a claim, not proof. Complete these checks only after reviewing independent evidence or confirming the fact directly.</p>
  {checks.map(([name,label])=><label className="check-line" key={name}><input type="checkbox" name={name}/>{label}</label>)}
  <label>Verification decision<select name="decision" defaultValue="needs_changes"><option value="needs_changes">Request more information</option><option value="verified">Verify all food details</option><option value="rejected">Reject the supplied details</option></select></label>
  <label>Evidence checked and review notes<textarea name="reviewNotes" rows={3} minLength={10} maxLength={2000} required placeholder="Record the sources/documents checked, dates and any limitations."/></label>
  <button className="button button-outline" type="submit" disabled={pending}>{pending?"Recording review…":"Record food-detail review"}</button>
  {state.message?<p className={state.status==="error"?"notice notice-error":"notice notice-success"} role={state.status==="error"?"alert":"status"}>{state.message}</p>:null}
 </form>;
}
