import { connection } from "next/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { reviewProviderApplication } from "@/app/actions";
export const metadata:Metadata={title:"Provider application review"};
type Application={id:string;applicant_user_id:string;legal_name:string;public_name:string;country_code:string;region:string|null;city:string|null;contact_email:string;contact_phone:string|null;website_url:string|null;business_summary:string|null;status:string;review_message:string|null;created_at:string};
export default function ProviderApplicationsAdminPage(){return <Suspense fallback={<main className="member-page"><p className="muted">Loading applications…</p></main>}><ProviderApplicationsContent/></Suspense>}
async function ProviderApplicationsContent(){
 await connection();
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next=%2Fadmin%2Fprovider-applications");
 const {data:role}=await supabase.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();if(!role)notFound();
 const {data:applications,error}=await supabase.from("provider_applications").select("id,applicant_user_id,legal_name,public_name,country_code,region,city,contact_email,contact_phone,website_url,business_summary,status,review_message,created_at").order("created_at",{ascending:true}).limit(100);
 if(error)throw new Error("Could not load provider applications.");
 return <main className="member-page"><div className="member-heading"><div><p className="eyebrow">ZOVELI operations</p><h1>Provider applications</h1><p className="muted">Review supplier applications before creating provider accounts or publishing listings.</p></div></div>
 {applications?.length?<div className="simple-list">{(applications as Application[]).map(a=><section className="member-section" key={a.id}><p className="eyebrow">{a.status.replaceAll("_"," ")}</p><h2>{a.public_name}</h2><p><b>Legal name:</b> {a.legal_name}</p><p><b>Location:</b> {[a.city,a.region,a.country_code].filter(Boolean).join(", ")}</p><p><b>Contact:</b> {a.contact_email}{a.contact_phone?" · "+a.contact_phone:""}</p>{a.website_url?<p><a href={a.website_url} target="_blank" rel="noreferrer">Business website</a></p>:null}{a.business_summary?<p>{a.business_summary}</p>:null}<small>Applicant {a.applicant_user_id} · {new Date(a.created_at).toLocaleString()}</small>{a.review_message?<p>{a.review_message}</p>:null}
 <form action={reviewProviderApplication} className="form-stack compact"><input type="hidden" name="applicationId" value={a.id}/><label>Message to applicant<textarea name="reviewMessage" rows={2} maxLength={1000} defaultValue={a.review_message||""}/></label><label>Decision<select name="status" defaultValue={a.status==="pending_review"?"needs_information":a.status}><option value="needs_information">Request more information</option><option value="approved">Approve application</option><option value="rejected">Reject application</option></select></label><button className="button button-outline">Save review decision</button></form>
 </section>)}</div>:<div className="mini-empty">No provider applications have been submitted.</div>}
 </main>;
}