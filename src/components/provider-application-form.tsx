"use client";
import { useActionState } from "react";
import { createProviderApplicationAction, type ProviderApplicationActionState } from "@/app/actions";
const initial:ProviderApplicationActionState={status:"idle",message:""};
export function ProviderApplicationForm(){
 const [state,action,pending]=useActionState(createProviderApplicationAction,initial);
 return <form action={action} className="form-stack compact">
  <label>Legal business name<input name="legalName" minLength={2} maxLength={160} required autoComplete="organization"/></label>
  <label>Public business name<input name="publicName" minLength={2} maxLength={120} required/></label>
  <label>Country code (ISO alpha-2)<input name="countryCode" placeholder="KE" minLength={2} maxLength={2} pattern="[A-Za-z]{2}" required/></label>
  <label>Region / county<input name="region" maxLength={100}/></label>
  <label>City / town<input name="city" maxLength={100}/></label>
  <label>Business contact email<input name="contactEmail" type="email" maxLength={254} required autoComplete="email"/></label>
  <label>Business phone (optional)<input name="contactPhone" type="tel" maxLength={40} autoComplete="tel"/></label>
  <label>Website (optional)<input name="websiteUrl" type="url" maxLength={300} placeholder="https://"/></label>
  <label>Tell us about the place<textarea name="businessSummary" rows={4} maxLength={2000} placeholder="What food or experience do you offer?"/></label>
  <label><input type="checkbox" name="termsAccepted" required/> I have read and agree to the <a href="/provider-terms">provider terms</a> for submitting an application.</label>
  {state.message?<p className={state.status==="error"?"notice notice-error":"notice notice-success"} role={state.status==="error"?"alert":"status"}>{state.message}</p>:null}
  <button className="button button-primary" disabled={pending}>{pending?"Submitting…":"Submit provider application"}</button>
 </form>;
}
