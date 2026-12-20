import { connection } from "next/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/profile-form";
import { createDay, updateDay, requestPrivacyAction, createSupportCase } from "@/app/actions";
export const metadata: Metadata = { title: "My days" };
type SavedItem = { created_at: string; listing: { id: string; title: string; city: string | null; country_code: string | null }[] };
type DayItem = { id: string; title: string; service_date: string | null; status: string; created_at: string };
type PrivacyItem = { id: string; request_type: string; status: string; created_at: string };
export default function MemberPage(){
 return <Suspense fallback={<main className="member-page"><p className="muted">Loading your ZOVELI space…</p></main>}><MemberContent/></Suspense>;
}
async function MemberContent(){
 await connection();
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next=%2Fmember");
 const [{data:profile},{data:saved},{data:days},{data:requests}]=await Promise.all([
  supabase.from("profiles").select("display_name").eq("user_id",user.id).maybeSingle(),
  supabase.from("saved_places").select("created_at,listing:listings(id,title,city,country_code)").eq("user_id",user.id).order("created_at",{ascending:false}).limit(30),
  supabase.from("itineraries").select("id,title,service_date,status,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(20),
  supabase.from("privacy_requests").select("id,request_type,status,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(10)
 ]);
 return <main className="member-page"><div className="member-heading"><div><p className="eyebrow">Your ZOVELI space</p><h1>Welcome{profile?.display_name ? ", "+profile.display_name : ""}.</h1><p className="muted">{user.email}</p></div><form action="/auth/sign-out" method="post"><button className="button button-outline">Sign out</button></form></div>
 <section className="member-section"><p className="eyebrow">Account settings</p><h2>Your details</h2><p className="muted">Keep the name shown in your ZOVELI space up to date.</p><ProfileForm displayName={profile?.display_name ?? String(user.user_metadata?.display_name ?? "")}/></section>
 <section className="member-section"><div className="section-heading"><div><p className="eyebrow">Your little collection</p><h2>Saved places</h2></div><Link href="/#discover" className="text-button">Find more →</Link></div>{saved?.length?<div className="simple-list">{(saved as SavedItem[]).map((row)=><div className="simple-list-row" key={row.listing?.[0]?.id||row.created_at}><span className="row-icon">✳</span><div><b>{row.listing?.[0]?.title||"Place no longer listed"}</b><small>{[row.listing?.[0]?.city,row.listing?.[0]?.country_code].filter(Boolean).join(", ")}</small></div></div>)}</div>:<div className="mini-empty">You have not saved any places yet. <Link href="/#discover">Explore the catalogue.</Link></div>}</section>
 <section className="member-section"><div className="section-heading"><div><p className="eyebrow">Make a plan</p><h2>My days</h2></div></div>
  <form action={createDay} className="form-stack compact">
   <label>Day name<input name="title" placeholder="Give your day a name…" maxLength={80} required/></label>
   <label>Date (optional)<input name="serviceDate" type="date"/></label>
   <button className="button button-primary">Create a day</button>
  </form>
  {days?.length?<div className="simple-list">{(days as DayItem[]).map((day)=><div key={day.id}>
   <div className="simple-list-row"><span className="row-icon">☼</span><div><b>{day.title}</b><small>{day.service_date||"Date not chosen"} · {day.status}</small><Link className="text-button" href={"/member/day?dayId="+day.id}>Open day planner →</Link></div></div>
   <details className="day-editor"><summary>Edit day details</summary>
    <form action={updateDay} className="form-stack compact">
     <input type="hidden" name="itineraryId" value={day.id}/>
     <label>Day name<input name="title" defaultValue={day.title} minLength={2} maxLength={80} required/></label>
     <label>Date (optional)<input name="serviceDate" type="date" defaultValue={day.service_date||""}/></label>
     <button className="button button-outline">Save changes</button>
    </form>
   </details>
  </div>)}</div>:<div className="mini-empty">Your first day is waiting to be planned.</div>}
 </section>
 <section className="member-section"><p className="eyebrow">Your data, your choice</p><h2>Privacy requests</h2><p className="muted">Request access, correction, export or deletion review. Requests are recorded for follow-up; they are not automatically fulfilled by submitting this form.</p><form action={requestPrivacyAction} className="form-stack compact"><label>What would you like to do?<select name="requestType"><option value="access">Access my data</option><option value="export">Export my data</option><option value="rectification">Correct my data</option><option value="erasure">Request account/data deletion</option><option value="objection">Object to processing</option><option value="restriction">Restrict processing</option><option value="portability">Data portability</option><option value="complaint">Raise a privacy concern</option></select></label><label>Details (optional)<textarea name="details" rows={3} maxLength={3000}/></label><button className="button button-outline">Submit privacy request</button></form>{requests?.length?<div className="simple-list">{(requests as PrivacyItem[]).map((r)=><div className="simple-list-row" key={r.id}><div><b>{r.request_type}</b><small>{r.status} · {new Date(r.created_at).toLocaleDateString()}</small></div></div>)}</div>:null}</section>
 <section className="member-section"><p className="eyebrow">We are listening</p><h2>Contact support</h2><form action={createSupportCase} className="form-stack compact"><label>Subject<input name="subject" required minLength={3} maxLength={120}/></label><label>How can we help?<textarea name="message" required minLength={10} maxLength={3000} rows={4}/></label><button className="button button-primary">Send support request</button></form></section></main>;
}
