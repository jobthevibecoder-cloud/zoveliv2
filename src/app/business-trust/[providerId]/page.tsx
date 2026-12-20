import {connection} from "next/server";
import type {Metadata} from "next";
import {Suspense} from "react";
import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
export const metadata:Metadata={title:"Business trust profile"};
export default function BusinessTrustPage({params}:{params:Promise<{providerId:string}>}){return <Suspense fallback={<main className="member-page"><p className="muted">Loading trust profile…</p></main>}><BusinessTrustContent params={params}/></Suspense>}
async function BusinessTrustContent({params}:{params:Promise<{providerId:string}>}){
 await connection();const {providerId}=await params;if(!/^[0-9a-f-]{36}$/i.test(providerId))notFound();
 const supabase=await createClient();
 const [{data:trust},{data:provider}]=await Promise.all([
  supabase.from("provider_trust_public").select("badge_status,verified_at,verified_until,last_inspected_at").eq("provider_id",providerId).maybeSingle(),
  supabase.from("providers").select("id,public_name,city,region,country_code").eq("id",providerId).maybeSingle()
 ]);
 if(!trust||!provider||(trust.verified_until&&new Date(trust.verified_until)<=new Date()))notFound();
 return <main className="member-page"><div className="member-heading"><div><p className="eyebrow">ZOVELI trust profile</p><h1>{provider.public_name}</h1><p className="muted">{[provider.city,provider.region,provider.country_code].filter(Boolean).join(", ")}</p></div><span className="trust-public-badge">✓ Verified business</span></div>
  <section className="member-section"><h2>What this verification means</h2><p>ZOVELI has reviewed business identity and supporting evidence for this provider. Verification is not a guarantee of every product, service or customer experience.</p><div className="trust-profile-facts"><div><b>Business identity</b><span>Reviewed by ZOVELI</span></div><div><b>Verification date</b><span>{new Date(trust.verified_at).toLocaleDateString()}</span></div><div><b>Valid until</b><span>{trust.verified_until?new Date(trust.verified_until).toLocaleDateString():"Not specified"}</span></div><div><b>Last inspection</b><span>{trust.last_inspected_at?new Date(trust.last_inspected_at).toLocaleDateString():"No inspection recorded"}</span></div></div><p className="muted">Private identity documents and personal details are never displayed here.</p><Link className="text-button" href={"/report-provider?providerId="+providerId}>Report a concern about this business →</Link></section>
 </main>;
}
