"use client";
import {useActionState,useEffect} from "react";
import {useRouter} from "next/navigation";
import {submitProviderAppealAction,type ProviderTrustActionState} from "@/app/actions";
const initial:ProviderTrustActionState={status:"idle",message:""};
export function ProviderAppealForm({providerId,submissionId}:{providerId:string;submissionId:string}){
 const router=useRouter();const [state,action,pending]=useActionState(submitProviderAppealAction,initial);
 useEffect(()=>{if(state.status==="success")router.refresh();},[state,router]);
 return <form action={action} className="form-stack compact">
  <input type="hidden" name="providerId" value={providerId}/><input type="hidden" name="submissionId" value={submissionId}/>
  <label>Why should this decision be reconsidered?<textarea name="reason" minLength={20} maxLength={3000} rows={4} required/></label>
  <button className="button button-outline" disabled={pending}>{pending?"Submitting appeal…":"Submit an appeal"}</button>
  {state.message?<p className={state.status==="error"?"notice notice-error":"notice notice-success"} role="status">{state.message}</p>:null}
 </form>;
}
