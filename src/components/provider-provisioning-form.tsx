"use client";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { provisionApprovedProviderAction, type ProviderWorkspaceActionState } from "@/app/actions";
const initial:ProviderWorkspaceActionState={status:"idle",message:""};
export function ProviderProvisioningForm({applicationId}:{applicationId:string}){
 const router=useRouter();
 const [state,action,pending]=useActionState(provisionApprovedProviderAction,initial);
 useEffect(()=>{if(state.status==="success")router.refresh();},[state,router]);
 return <form action={action} className="form-stack compact">
  <input type="hidden" name="applicationId" value={applicationId}/>
  <p className="muted">Activation creates a draft provider workspace and grants the applicant owner access. It does not verify the business or publish listings.</p>
  <button className="button button-primary" type="submit" disabled={pending}>{pending?"Activating workspace…":"Activate provider workspace"}</button>
  {state.message?<p className={state.status==="error"?"notice notice-error":"notice notice-success"} role={state.status==="error"?"alert":"status"}>{state.message}</p>:null}
 </form>;
}
