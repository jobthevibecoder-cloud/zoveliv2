"use client";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { updateProviderProfileAction, type ProviderWorkspaceActionState } from "@/app/actions";
const initial:ProviderWorkspaceActionState={status:"idle",message:""};
export function ProviderProfileForm({provider}:{provider:{id:string;legal_name:string;public_name:string;region:string|null;city:string|null;contact_email:string|null;contact_phone:string|null}}){
 const router=useRouter();
 const [state,action,pending]=useActionState(updateProviderProfileAction,initial);
 useEffect(()=>{if(state.status==="success")router.refresh();},[state,router]);
 return <form action={action} className="form-stack compact">
  <input type="hidden" name="providerId" value={provider.id}/>
  <label>Legal business name<input name="legalName" defaultValue={provider.legal_name} minLength={2} maxLength={160} required/></label>
  <label>Public business name<input name="publicName" defaultValue={provider.public_name} minLength={2} maxLength={120} required/></label>
  <label>Region / county<input name="region" defaultValue={provider.region||""} maxLength={100}/></label>
  <label>City / town<input name="city" defaultValue={provider.city||""} maxLength={100}/></label>
  <label>Business contact email<input name="contactEmail" type="email" defaultValue={provider.contact_email||""} maxLength={254} required/></label>
  <label>Business phone<input name="contactPhone" type="tel" defaultValue={provider.contact_phone||""} maxLength={40}/></label>
  <button className="button button-outline" type="submit" disabled={pending}>{pending?"Saving profile…":"Save business profile"}</button>
  {state.message?<p className={state.status==="error"?"notice notice-error":"notice notice-success"} role={state.status==="error"?"alert":"status"}>{state.message}</p>:null}
 </form>;
}
