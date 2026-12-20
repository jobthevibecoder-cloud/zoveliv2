import {connection} from "next/server";
import type {Metadata} from "next";
import {Suspense} from "react";
import {notFound,redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {ProviderReportForm} from "@/components/provider-report-form";
export const metadata:Metadata={title:"Report a business"};
export default function ReportProviderPage({searchParams}:{searchParams:Promise<{providerId?:string;listingId?:string}>}){return <Suspense fallback={<main className="member-page"><p className="muted">Loading report form…</p></main>}><ReportProviderContent searchParams={searchParams}/></Suspense>}
async function ReportProviderContent({searchParams}:{searchParams:Promise<{providerId?:string;listingId?:string}>}){
 await connection();const params=await searchParams;const providerId=params.providerId||"";const listingId=params.listingId;
 if(!/^[0-9a-f-]{36}$/i.test(providerId))notFound();
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next="+encodeURIComponent("/report-provider?providerId="+providerId+(listingId?"&listingId="+listingId:"")));
 const {data:provider}=await supabase.from("providers").select("id,public_name").eq("id",providerId).maybeSingle();if(!provider)notFound();
 return <main className="member-page"><div className="member-heading"><div><p className="eyebrow">Community safety</p><h1>Report a business</h1><p className="muted">Your report about {provider.public_name} will be reviewed by the ZOVELI trust team.</p></div></div><section className="member-section"><p className="muted">Use this form for misleading information, closed businesses, safety concerns or suspected impersonation. Do not include passwords, payment card details or unnecessary personal information.</p><ProviderReportForm providerId={providerId} listingId={listingId}/></section></main>;
}
