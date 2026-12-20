"use client";
import {useActionState} from "react";
import {submitProviderReportAction,type ProviderTrustActionState} from "@/app/actions";
const initial:ProviderTrustActionState={status:"idle",message:""};
export function ProviderReportForm({providerId,listingId}:{providerId:string;listingId?:string}){
 const [state,action,pending]=useActionState(submitProviderReportAction,initial);
 return <form action={action} className="form-stack compact">
  <input type="hidden" name="providerId" value={providerId}/>{listingId?<input type="hidden" name="listingId" value={listingId}/>:null}
  <label>What is the issue?<select name="category"><option value="misleading_listing">Misleading listing information</option><option value="business_closed">Business is closed</option><option value="wrong_location">Incorrect location</option><option value="safety_concern">Safety concern</option><option value="poor_hygiene">Hygiene concern</option><option value="fraud_or_impersonation">Fraud or impersonation</option><option value="harassment">Harassment</option><option value="other">Other</option></select></label>
  <label>Describe what happened<textarea name="description" minLength={15} maxLength={3000} rows={4} required/></label>
  <button className="button button-outline" disabled={pending}>{pending?"Sending report…":"Submit report"}</button>
  {state.message?<p className={state.status==="error"?"notice notice-error":"notice notice-success"} role="status">{state.message}</p>:null}
 </form>;
}
