"use client";
import {useActionState,useEffect} from "react";
import {useRouter} from "next/navigation";
import {submitProviderVerificationAction,type ProviderTrustActionState} from "@/app/actions";
const initial:ProviderTrustActionState={status:"idle",message:""};
export function ProviderVerificationForm({providerId,status,message}:{providerId:string;status:string;message:string|null}){
 const router=useRouter();const [state,action,pending]=useActionState(submitProviderVerificationAction,initial);
 useEffect(()=>{if(state.status==="success")router.refresh();},[state,router]);
 const label:Record<string,string>={not_submitted:"Not submitted",submitted:"Submitted",under_review:"Under review",needs_information:"More information required",verified:"Verified",rejected:"Not approved",suspended:"Suspended",expired:"Expired"};
 return <div className="trust-provider-panel">
  <div className="section-heading"><div><p className="eyebrow">Business verification</p><h3>{label[status]||status.replaceAll("_"," ")}</h3></div></div>
  {message?<p className="notice notice-warning">{message}</p>:null}
  {status==="verified"?<p className="notice notice-success">Your business verification is active. Keep required permits current and notify ZOVELI if your business details change.</p>:null}
  {status==="submitted"||status==="under_review"?<p className="notice notice-info">Your evidence has been received. The ZOVELI team is reviewing it. You can submit more information if requested.</p>:null}
  {status!=="verified"&&status!=="suspended"&&status!=="submitted"&&status!=="under_review"?<form action={action} className="form-stack trust-form">
   <input type="hidden" name="providerId" value={providerId}/>
   <p className="muted">Tell us who operates the business and upload the evidence that applies. Files are stored in a private bucket; customers cannot access them.</p>
   <label>Representative full name<input name="representativeName" minLength={3} maxLength={160} required/></label>
   <label>Relationship to business<input name="representativeRole" placeholder="Owner, director, authorized manager…" minLength={2} maxLength={100} required/></label>
   <label>Business structure<select name="businessType" defaultValue="sole_proprietor"><option value="sole_proprietor">Sole proprietor</option><option value="partnership">Partnership</option><option value="limited_company">Limited company</option><option value="community_organization">Community organization</option><option value="other">Other</option></select></label>
   <label>Business registration number (if applicable)<input name="registrationNumber" maxLength={100}/></label>
   <label>Business website (optional)<input name="website" type="url" placeholder="https://…" maxLength={300}/></label>
   <label>Operating address<input name="operatingAddress" minLength={5} maxLength={500} required/></label>
   <label>What does the business do?<textarea name="operatingSummary" minLength={20} maxLength={2000} rows={4} required placeholder="Describe your products, services and normal operating activity."/></label>
   <div className="trust-upload-grid">
    <label>Owner / representative ID<input type="file" name="identityDocument" accept=".pdf,.jpg,.jpeg,.png,.webp"/></label>
    <label>Business registration document<input type="file" name="businessDocument" accept=".pdf,.jpg,.jpeg,.png,.webp"/></label>
    <label>Operating permit<input type="file" name="operatingPermit" accept=".pdf,.jpg,.jpeg,.png,.webp"/></label>
    <label>Food safety permit (where applicable)<input type="file" name="foodSafetyPermit" accept=".pdf,.jpg,.jpeg,.png,.webp"/></label>
    <label>Proof of business address<input type="file" name="proofOfAddress" accept=".pdf,.jpg,.jpeg,.png,.webp"/></label>
    <label>Authorization letter (if representative)<input type="file" name="authorizationLetter" accept=".pdf,.jpg,.jpeg,.png,.webp"/></label>
   </div>
   <label>Issuing authority (if shown)<input name="issuer" maxLength={160}/></label>
   <label>Last four characters of document reference (optional)<input name="referenceLast4" maxLength={4}/></label>
   <div className="trust-upload-grid"><label>Issue date<input name="issuedOn" type="date"/></label><label>Expiry date<input name="expiresOn" type="date"/></label></div>
   <p className="muted">Maximum 10 MB per file. PDF, JPG, PNG and WEBP accepted. Only upload documents relevant to your business. Do not upload unrelated personal information.</p>
   <button className="button button-primary" type="submit" disabled={pending}>{pending?"Uploading and submitting…":"Submit verification for review"}</button>
   {state.message?<p className={state.status==="error"?"notice notice-error":"notice notice-success"} role={state.status==="error"?"alert":"status"}>{state.message}</p>:null}
  </form>:null}
 </div>;
}
