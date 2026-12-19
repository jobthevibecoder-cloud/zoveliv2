"use client";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { reviewProviderApplication, type ProviderReviewActionState } from "@/app/actions";
const initialState:ProviderReviewActionState={status:"idle",message:""};
export function ProviderApplicationReviewForm({applicationId,status,reviewMessage}:{applicationId:string;status:string;reviewMessage:string|null}){
 const router=useRouter();
 const [state,formAction,pending]=useActionState(reviewProviderApplication,initialState);
 useEffect(()=>{if(state.status==="success")router.refresh();},[state.status,state.message,router]);
 return <form action={formAction} className="form-stack compact">
  <input type="hidden" name="applicationId" value={applicationId}/>
  <label>Message to applicant<textarea name="reviewMessage" rows={2} maxLength={1000} defaultValue={reviewMessage||""}/></label>
  <label>Decision<select name="status" defaultValue={status==="pending_review"?"needs_information":status}>
   <option value="needs_information">Request more information</option>
   <option value="approved">Approve application</option>
   <option value="rejected">Reject application</option>
  </select></label>
  <button type="submit" className="button button-outline" disabled={pending}>{pending?"Saving decision…":"Save review decision"}</button>
  {state.message?<p role={state.status==="error"?"alert":"status"} className={state.status==="error"?"notice notice-error":"notice notice-info"}>{state.message}</p>:null}
 </form>;
}
