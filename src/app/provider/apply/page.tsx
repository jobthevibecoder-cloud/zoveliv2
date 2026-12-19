import { connection } from "next/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProviderApplicationForm } from "@/components/provider-application-form";
export const metadata:Metadata={title:"Provider application"};
type Application={id:string;public_name:string;status:string;review_message:string|null;created_at:string};
const labels:Record<string,string>={pending_review:"Awaiting review",needs_information:"More information requested",approved:"Application approved",rejected:"Application not approved"};
export default function ProviderApplyPage(){return <Suspense fallback={<main className="member-page"><p className="muted">Loading provider application…</p></main>}><ProviderApplyContent/></Suspense>}
async function ProviderApplyContent(){
 await connection();
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next=%2Fprovider%2Fapply");
 const {data:applications,error}=await supabase.from("provider_applications").select("id,public_name,status,review_message,created_at").eq("applicant_user_id",user.id).order("created_at",{ascending:false}).limit(10);
 if(error)throw new Error("Could not load your provider applications.");
 const hasPending=applications?.some((a:Application)=>a.status==="pending_review");
 return <main className="member-page"><div className="member-heading"><div><p className="eyebrow">Grow with ZOVELI</p><h1>Provider application</h1><p className="muted">Tell us about your food business. Applications are reviewed before a provider account or public listing is created.</p></div></div>
 {applications?.length?<section className="member-section"><h2>Your applications</h2><div className="simple-list">{(applications as Application[]).map(a=><div className="simple-list-row" key={a.id}><div><b>{a.public_name}</b><small>{labels[a.status]||a.status} · {new Date(a.created_at).toLocaleDateString()}</small>{a.review_message?<small>{a.review_message}</small>:null}</div></div>)}</div></section>:null}
 {!hasPending?<section className="member-section"><h2>Tell us about your business</h2><p className="muted">We collect only initial business contact details at this stage. Do not submit identity documents, bank details or payment information through this form.</p><ProviderApplicationForm/></section>:<div className="notice notice-info">You already have an application awaiting review. We will show updates here.</div>}
 </main>;
}