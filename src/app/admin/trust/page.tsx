import {connection} from "next/server";
import type {Metadata} from "next";
import {Suspense} from "react";
import Link from "next/link";
import {redirect,notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {TrustAdminActionForm} from "@/components/trust-admin-action-form";
export const metadata:Metadata={title:"Provider trust and safety"};
type Provider={id:string;public_name:string;legal_name:string;status:string;verification_status:string;compliance_status:string;verification_expires_at:string|null};
export default function AdminTrustPage(){return <Suspense fallback={<main className="member-page"><p className="muted">Loading trust operations…</p></main>}><AdminTrustContent/></Suspense>}
async function AdminTrustContent(){
 await connection();const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next=%2Fadmin%2Ftrust");
 const {data:role}=await supabase.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();if(!role)notFound();
 const [providersQ,submissionsQ,documentsQ,duplicatesQ,reportsQ,inspectionsQ,eventsQ,appealsQ]=await Promise.all([
  supabase.from("providers").select("id,public_name,legal_name,status,verification_status,compliance_status,verification_expires_at").order("created_at",{ascending:false}),
  supabase.from("provider_verification_submissions").select("id,provider_id,submitted_by,version,business_type,representative_name,representative_role,business_registration_number,business_website,operating_address,operating_summary,status,review_message,created_at").order("created_at",{ascending:false}).limit(100),
  supabase.from("provider_verification_documents").select("id,provider_id,submission_id,document_type,storage_path,original_filename,mime_type,file_size_bytes,issuing_authority,expires_on,review_status,review_message,created_at").order("created_at",{ascending:false}).limit(150),
  supabase.from("provider_duplicate_flags").select("id,provider_id,matched_provider_id,match_type,status,resolution_note,created_at").eq("status","open").order("created_at",{ascending:false}).limit(100),
  supabase.from("provider_customer_reports").select("id,provider_id,listing_id,category,description,status,severity,created_at").in("status",["open","investigating"]).order("created_at",{ascending:false}).limit(100),
  supabase.from("provider_inspections").select("id,provider_id,inspection_type,status,scheduled_at,completed_at,findings,next_review_at").order("created_at",{ascending:false}).limit(100),
  supabase.from("provider_compliance_events").select("id,provider_id,event_type,severity,status,summary,due_at,created_at").in("status",["open","in_progress"]).order("created_at",{ascending:false}).limit(100),
  supabase.from("provider_verification_appeals").select("id,provider_id,submission_id,reason,status,created_at").eq("status","submitted").order("created_at",{ascending:false}).limit(100)
 ]);
 for(const q of [providersQ,submissionsQ,documentsQ,duplicatesQ,reportsQ,inspectionsQ,eventsQ,appealsQ])if(q.error)throw new Error("Could not load the provider trust queue.");
 const providers=(providersQ.data||[]) as Provider[];const byId=new Map(providers.map(p=>[p.id,p]));
 const docs=await Promise.all((documentsQ.data||[]).map(async d=>{
  const {data}=await supabase.storage.from("provider-verification").createSignedUrl(d.storage_path,300);
  return {...d,previewUrl:data?.signedUrl||null};
 }));
 const pending=(submissionsQ.data||[]).filter(s=>["submitted","under_review","needs_information"].includes(s.status));
 const count=(arr:unknown[])=>arr.length;
 return <main className="member-page trust-admin-page">
  <div className="member-heading"><div><p className="eyebrow">ZOVELI operations</p><h1>Provider trust & safety</h1><p className="muted">Verify real businesses, review evidence, track compliance and respond to customer concerns.</p><p><Link className="text-button" href="/admin/provider-applications">Provider applications →</Link> · <Link className="text-button" href="/admin/listings">Listing moderation →</Link></p></div></div>
  <div className="trust-metrics">
   <div><b>{count(pending)}</b><span>Verification reviews</span></div><div><b>{count(duplicatesQ.data||[])}</b><span>Duplicate flags</span></div><div><b>{count(reportsQ.data||[])}</b><span>Customer reports</span></div><div><b>{count(eventsQ.data||[])}</b><span>Open compliance events</span></div><div><b>{count(appealsQ.data||[])}</b><span>Appeals</span></div>
  </div>
  <section className="member-section"><p className="eyebrow">Phase 1 · Business identity</p><h2>Verification queue</h2>
   {pending.length?<div className="simple-list">{pending.map(s=>{const p=byId.get(s.provider_id);const submissionDocs=docs.filter(d=>d.submission_id===s.id);return <article className="trust-review-card" key={s.id}>
    <div className="section-heading"><div><p className="eyebrow">Version {s.version} · {s.status.replaceAll("_"," ")}</p><h3>{p?.public_name||"Unknown business"}</h3><p className="muted">{p?.legal_name} · {p?.status} · {p?.compliance_status}</p></div><span className="count-pill">{submissionDocs.length} evidence file(s)</span></div>
    <div className="trust-facts"><p><b>Representative:</b> {s.representative_name} ({s.representative_role})</p><p><b>Business type:</b> {s.business_type}</p><p><b>Registration:</b> {s.business_registration_number||"Not supplied"}</p><p><b>Operating address:</b> {s.operating_address}</p><p><b>Business summary:</b> {s.operating_summary}</p>{s.business_website?<p><a href={s.business_website} target="_blank" rel="noreferrer">Business website ↗</a></p>:null}</div>
    <div className="trust-documents">{submissionDocs.map(d=><div className="trust-document" key={d.id}><div><b>{d.document_type.replaceAll("_"," ")}</b><small>{d.original_filename} · {(d.file_size_bytes/1024/1024).toFixed(2)} MB · {d.review_status}</small>{d.expires_on?<small>Expires {d.expires_on}</small>:null}{d.review_message?<small>{d.review_message}</small>:null}</div>{d.previewUrl?<a className="text-button" href={d.previewUrl} target="_blank" rel="noreferrer">Open private evidence ↗</a>:<span className="muted">Preview unavailable</span>}<TrustAdminActionForm action="review_document" id={d.id}/></div>)}</div>
    {s.review_message?<p className="notice notice-warning">Previous message: {s.review_message}</p>:null}
    <TrustAdminActionForm action="review_verification" id={s.id}/>
   </article>})}</div>:<div className="mini-empty">No verification submissions are awaiting review.</div>}
  </section>
  <section className="member-section"><p className="eyebrow">Phase 2 · Duplicate and expiry controls</p><h2>Duplicate business flags</h2>
   {duplicatesQ.data?.length?<div className="simple-list">{duplicatesQ.data.map(f=><article className="trust-review-card" key={f.id}><b>{byId.get(f.provider_id)?.public_name||f.provider_id} ↔ {byId.get(f.matched_provider_id)?.public_name||f.matched_provider_id}</b><p className="muted">Potential match: {f.match_type.replaceAll("_"," ")} · {new Date(f.created_at).toLocaleString()}</p><TrustAdminActionForm action="resolve_duplicate" id={f.id}/></article>)}</div>:<div className="mini-empty">No unresolved duplicate flags.</div>}
   <div className="trust-sweep"><p className="muted">Check accepted documents for expiry within 30 days and expire overdue provider verification records.</p><TrustAdminActionForm action="compliance_sweep"/></div>
  </section>
  <section className="member-section"><p className="eyebrow">Phase 3 · Field quality</p><h2>Inspections</h2>
   <div className="trust-review-card"><h3>Record an inspection</h3>{providers.map(p=><details className="trust-provider-inspection" key={p.id}><summary>{p.public_name} · {p.status}</summary><TrustAdminActionForm action="create_inspection" providerId={p.id}/></details>)}</div>
   {inspectionsQ.data?.length?<div className="simple-list">{inspectionsQ.data.map(i=><article className="simple-list-row" key={i.id}><div><b>{byId.get(i.provider_id)?.public_name||i.provider_id} · {i.inspection_type} · {i.status}</b><small>{i.findings||"No findings recorded"}{i.next_review_at?" · Next review "+new Date(i.next_review_at).toLocaleDateString():""}</small></div></article>)}</div>:<div className="mini-empty">No inspections recorded.</div>}
  </section>
  <section className="member-section"><p className="eyebrow">Phase 3 · Customer safety</p><h2>Customer reports</h2>
   {reportsQ.data?.length?<div className="simple-list">{reportsQ.data.map(r=><article className="trust-review-card" key={r.id}><p className="eyebrow">{r.category.replaceAll("_"," ")} · {r.severity} · {r.status}</p><h3>{byId.get(r.provider_id)?.public_name||"Unknown provider"}</h3><p>{r.description}</p><small>{new Date(r.created_at).toLocaleString()}</small><TrustAdminActionForm action="review_report" id={r.id}/></article>)}</div>:<div className="mini-empty">No open customer reports.</div>}
  </section>
  <section className="member-section"><p className="eyebrow">Phase 2 · Ongoing compliance</p><h2>Compliance events</h2>
   {eventsQ.data?.length?<div className="simple-list">{eventsQ.data.map(e=><article className="trust-review-card" key={e.id}><p className="eyebrow">{e.event_type.replaceAll("_"," ")} · {e.severity}</p><b>{byId.get(e.provider_id)?.public_name||e.provider_id}</b><p>{e.summary}</p><small>{e.due_at?"Due "+new Date(e.due_at).toLocaleDateString():"No due date"} · {new Date(e.created_at).toLocaleString()}</small><TrustAdminActionForm action="resolve_compliance" id={e.id}/></article>)}</div>:<div className="mini-empty">No open compliance events.</div>}
  </section>
  <section className="member-section"><p className="eyebrow">Phase 3 · Appeals</p><h2>Provider appeals</h2>
   {appealsQ.data?.length?<div className="simple-list">{appealsQ.data.map(a=><article className="trust-review-card" key={a.id}><b>{byId.get(a.provider_id)?.public_name||a.provider_id}</b><p>{a.reason}</p><TrustAdminActionForm action="review_appeal" id={a.id}/></article>)}</div>:<div className="mini-empty">No verification appeals awaiting review.</div>}
  </section>
  <section className="member-section"><p className="eyebrow">All providers</p><h2>Trust register</h2>
   <div className="simple-list">{providers.map(p=><article className="simple-list-row" key={p.id}><div><b>{p.public_name}</b><small>Verification: {p.verification_status} · Compliance: {p.compliance_status} · Account: {p.status}{p.verification_expires_at?" · Expires "+new Date(p.verification_expires_at).toLocaleDateString():""}</small>{p.verification_status==="suspended"?<TrustAdminActionForm action="reinstate_provider" providerId={p.id}/>:null}</div></article>)}</div>
  </section>
 </main>;
}
