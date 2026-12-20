"use client";
import {useActionState,useEffect} from "react";
import {useRouter} from "next/navigation";
import {manageProviderTrustAction,type ProviderTrustActionState} from "@/app/actions";
const initial:ProviderTrustActionState={status:"idle",message:""};
export function TrustAdminActionForm({action,id,providerId}:{action:string;id?:string;providerId?:string}){
 const router=useRouter();const [state,formAction,pending]=useActionState(manageProviderTrustAction,initial);
 useEffect(()=>{if(state.status==="success")router.refresh();},[state,router]);
 return <form action={formAction} className="form-stack compact trust-admin-form">
  <input type="hidden" name="action" value={action}/>
  {id?<input type="hidden" name="id" value={id}/>:null}
  {providerId?<input type="hidden" name="providerId" value={providerId}/>:null}
  {action==="review_document"?<>
   <label>Document decision<select name="decision"><option value="accepted">Accept document</option><option value="rejected">Reject document</option></select></label>
   <label>Reviewer note<textarea name="message" rows={2} maxLength={1000}/></label>
  </>:null}
  {action==="review_verification"?<>
   <label>Verification decision<select name="decision"><option value="verify">Verify business</option><option value="needs_information">Request more information</option><option value="reject">Reject verification</option><option value="suspend">Suspend provider</option></select></label>
   <label>Validity period in days<input name="validDays" type="number" min={30} max={1095} defaultValue={365}/></label>
   <label>Message to provider<textarea name="message" rows={3} maxLength={1000} placeholder="Required for information requests, rejection or suspension."/></label>
  </>:null}
  {action==="create_inspection"?<>
   <label>Inspection type<select name="inspectionType"><option value="remote">Remote</option><option value="onsite">On-site</option><option value="follow_up">Follow-up</option></select></label>
   <label>Scheduled date<input name="scheduledAt" type="datetime-local"/></label>
   <label>Inspection result<select name="inspectionStatus"><option value="scheduled">Schedule inspection</option><option value="passed">Passed</option><option value="conditional">Conditional</option><option value="failed">Failed</option></select></label>
   <label>Findings<textarea name="findings" rows={3} maxLength={2000}/></label>
   <label>Corrective actions<textarea name="correctiveActions" rows={2} maxLength={2000}/></label>
   <label>Next review date<input name="nextReviewAt" type="datetime-local"/></label>
  </>:null}
  {action==="resolve_compliance"?<>
   <label>Event status<select name="status"><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option></select></label>
   <label>Provider restriction<select name="restriction"><option value="">Do not change restriction</option><option value="clear">Clear</option><option value="watch">Watch</option><option value="review_required">Review required</option><option value="restricted">Restricted</option><option value="suspended">Suspend provider</option></select></label>
   <label>Resolution note<textarea name="message" rows={2} maxLength={2000}/></label>
  </>:null}
  {action==="review_report"?<>
   <label>Report status<select name="status"><option value="investigating">Investigating</option><option value="action_taken">Action taken</option><option value="dismissed">Dismiss</option></select></label>
   <label>Severity<select name="severity"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></label>
   <label>Admin notes<textarea name="message" rows={2} maxLength={3000}/></label>
   <label className="check-line"><input type="checkbox" name="createComplianceEvent"/> Create a provider compliance event</label>
  </>:null}
  {action==="review_appeal"?<>
   <label>Appeal decision<select name="decision"><option value="upheld">Uphold original decision</option><option value="overturned">Overturn decision</option></select></label>
   <label>Response to provider<textarea name="message" rows={3} minLength={10} maxLength={3000} required/></label>
  </>:null}
  {action==="resolve_duplicate"?<>
   <label>Duplicate review<select name="decision"><option value="dismissed">Not a duplicate</option><option value="confirmed">Confirm duplicate</option></select></label>
   <label>Resolution note<textarea name="message" rows={2} maxLength={1000}/></label>
  </>:null}
  {action==="reinstate_provider"?<label>Reinstatement note<textarea name="message" rows={2} maxLength={1000} required/></label>:null}
  <button className="button button-outline" type="submit" disabled={pending}>{pending?"Saving…":"Save trust decision"}</button>
  {state.message?<p className={state.status==="error"?"notice notice-error":"notice notice-success"} role={state.status==="error"?"alert":"status"}>{state.message}</p>:null}
 </form>;
}
