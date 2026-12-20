"use client";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { moderateProviderListingAction, type ListingModerationActionState } from "@/app/actions";
const initial:ListingModerationActionState={status:"idle",message:""};
export function ListingModerationForm({listingId,providerVerified,foodDetailsVerified}:{listingId:string;providerVerified:boolean;foodDetailsVerified:boolean}){
 const router=useRouter();
 const [state,action,pending]=useActionState(moderateProviderListingAction,initial);
 useEffect(()=>{if(state.status==="success")router.refresh();},[state,router]);
 return <form action={action} className="form-stack compact listing-moderation-form">
  <input type="hidden" name="listingId" value={listingId}/>
  <label>Decision<select name="decision" defaultValue="needs_changes">
   <option value="needs_changes">Request changes</option>
   <option value="reject">Reject listing</option>
   <option value="publish" disabled={!providerVerified||!foodDetailsVerified}>Approve and publish{!providerVerified?" (requires verified provider)":!foodDetailsVerified?" (requires independently verified food details)":""}</option>
  </select></label>
  <label>Message to provider<textarea name="reviewMessage" rows={3} maxLength={1000} placeholder="Explain what needs to change, or why the listing is rejected. Required for these decisions."/></label>
  {!providerVerified?<p className="notice notice-warning">The provider is not verified yet. Publication is locked until provider verification is complete.</p>:!foodDetailsVerified?<p className="notice notice-warning">Food details have not passed independent review. Complete the food-detail checklist above before publication.</p>:<p className="muted">Both provider verification and independent food-detail verification are current. Publishing makes this listing visible in public discovery.</p>}
  <button className="button button-primary" type="submit" disabled={pending}>{pending?"Saving moderation decision…":"Save moderation decision"}</button>
  {state.message?<p className={state.status==="error"?"notice notice-error":"notice notice-success"} role={state.status==="error"?"alert":"status"}>{state.message}</p>:null}
 </form>;
}
