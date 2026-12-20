import {connection} from "next/server";
import {Suspense} from "react";
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {addItineraryStopAction,moveItineraryStopAction,removeItineraryStopAction,updateDayPlanningAction} from "@/app/actions";
type Hours=Record<string,{open:string;close:string}[]|{closed:true}>;
const dayNames=["sun","mon","tue","wed","thu","fri","sat"];
const money=(n:number|null,c:string)=>n===null?"Price not supplied":new Intl.NumberFormat("en",{style:"currency",currency:c,maximumFractionDigits:0}).format(n/100);
const fmt=(n:number)=>String(Math.floor(n/60)%24).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
const duration=(n:number)=>Math.floor(n/60)+"h "+n%60+"m";
function openDuring(hours:Hours|undefined,key:string,start:number,end:number):boolean|null{if(!hours?.[key])return null;const v=hours[key];if("closed" in v)return false;return v.some(x=>start>=Number(x.open.slice(0,2))*60+Number(x.open.slice(3,5))&&end<=Number(x.close.slice(0,2))*60+Number(x.close.slice(3,5)));}
export default function DayPlannerPage({searchParams}:{searchParams:Promise<{dayId?:string}>}){return <Suspense fallback={<main className="member-page"><p>Loading your planner…</p></main>}><Planner searchParams={searchParams}/></Suspense>}
async function Planner({searchParams}:{searchParams:Promise<{dayId?:string}>}){
 await connection();const {dayId}=await searchParams;
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next=%2Fmember%2Fday");
 if(!dayId){
  const {data:days,error:daysError}=await supabase.from("itineraries").select("id,title,service_date,status").eq("user_id",user.id).order("created_at",{ascending:false}).limit(30);
  if(daysError)throw new Error("Could not load your days.");
  return <main className="member-page"><p><Link href="/member" className="text-button">← My ZOVELI</Link></p><div className="member-heading"><div><p className="eyebrow">Your journey starts here</p><h1>Choose a day to plan.</h1><p className="muted">Add real food places, set your time and budget, then arrange the stops in your preferred order.</p></div></div><section className="member-section"><h2>Your days</h2>{days?.length?<div className="simple-list">{days.map(day=><div className="simple-list-row" key={day.id}><div><b>{day.title}</b><small>{day.service_date||"Date not selected"} · {day.status}</small><Link className="text-button" href={"/member/day?dayId="+day.id}>Open planner →</Link></div></div>)}</div>:<div className="mini-empty">Create your first day from My days, then return here to plan it.</div>}<p><Link className="button button-outline" href="/member">Create or edit a day</Link></p></section></main>;
 }
 if(!/^[0-9a-f-]{36}$/i.test(dayId))notFound();
 const {data:day,error}=await supabase.from("itineraries").select("id,title,service_date,currency,start_location,start_time,available_minutes,budget_minor,travel_buffer_minutes,travel_mode,walking_tolerance,interests").eq("id",dayId).eq("user_id",user.id).maybeSingle();
 if(error||!day)notFound();
 const demo=Boolean(user.email?.endsWith("@demo.zoveli.invalid")&&/localhost|127\.0\.0\.1/.test(process.env.NEXT_PUBLIC_SUPABASE_URL||""));
 const [{data:items,error:itemError},{data:places,error:placeError}]=await Promise.all([
  supabase.from("itinerary_items").select("id,listing_id,position,duration_minutes,planned_cost_minor,booking_required,stop_status").eq("itinerary_id",dayId).order("position"),
  supabase.from("listings").select("id,title,city,currency,price_from_minor,food_details:food_listing_details!inner(listing_id)").eq("status","published").eq("is_demo",demo).not("food_details.listing_id","is",null).order("title").limit(100)
 ]);
 if(itemError||placeError)throw new Error("Could not load your day plan.");
 const ids=(items||[]).map(x=>x.listing_id);
 const {data:rows}=ids.length?await supabase.from("listings").select("id,title,city,address,currency,food_details:food_listing_details(category,menu_summary,opening_hours,average_visit_minutes,latitude,longitude,booking_required)").in("id",ids):{data:[]};
 const byId=new Map((rows||[]).map(x=>[x.id,x] as const));
 const stops=(items||[]).map(x=>({...x,listing:byId.get(x.listing_id)||null}));
 const start=Number(day.start_time.slice(0,2))*60+Number(day.start_time.slice(3,5));
 const dayKey=day.service_date?dayNames[new Date(day.service_date+"T00:00:00Z").getUTCDay()]:null;
 let cursor=start+(day.start_location&&stops.length?day.travel_buffer_minutes:0),totalCost=0,unknownCost=false;
 const schedule=stops.map(stop=>{const listing:any=stop.listing;const food=Array.isArray(listing?.food_details)?listing.food_details[0]:listing?.food_details;const mins=stop.duration_minutes??food?.average_visit_minutes??60;const from=cursor,to=from+mins;const open=dayKey&&food?openDuring(food.opening_hours,dayKey,from,to):null;if(stop.planned_cost_minor===null)unknownCost=true;else totalCost+=stop.planned_cost_minor;cursor=to+day.travel_buffer_minutes;return {...stop,listing,food,from,to,mins,open};});
 const totalMinutes=schedule.reduce((n,x)=>n+x.mins,0)+Math.max(0,stops.length-1)*day.travel_buffer_minutes+(day.start_location&&stops.length?day.travel_buffer_minutes:0);
 const overBudget=day.budget_minor!==null&&totalCost>day.budget_minor,overTime=totalMinutes>day.available_minutes,overMidnight=start+totalMinutes>1440;
 const coords=schedule.map(x=>x.food&&x.food.latitude!==null&&x.food.longitude!==null?x.food.latitude+","+x.food.longitude:null).filter(Boolean) as string[];
 const routeOrigin=day.start_location||(coords.length>1?coords[0]:null);
 const routeWaypoints=day.start_location?coords.slice(0,-1):coords.slice(1,-1);
 const routeUrl=coords.length?"https://www.google.com/maps/dir/?api=1"+(routeOrigin?"&origin="+encodeURIComponent(routeOrigin):"")+"&destination="+encodeURIComponent(coords[coords.length-1])+(routeWaypoints.length?"&waypoints="+encodeURIComponent(routeWaypoints.join("|")):"")+"&travelmode="+(day.travel_mode==="driving"?"driving":day.travel_mode==="cycling"?"bicycling":day.travel_mode==="public_transport"?"transit":"walking"):null;
 const options=(places||[]) as {id:string;title:string;city:string|null;currency:string;price_from_minor:number|null}[];
 return <main className="member-page day-planner-page">
  <p><Link href="/member" className="text-button">← My days</Link></p>
  <div className="member-heading"><div><p className="eyebrow">Plan at your own pace</p><h1>{day.title}</h1><p className="muted">{day.service_date||"Date not selected"} · {day.currency}</p></div><span className="count-pill">{stops.length} stops</span></div>
  <p className="muted">Budget totals use published starting prices, not final menu totals. Transfer times are estimates you set; confirm opening hours and current prices before travelling.</p>
  <div className="planner-overview"><div><span>Visit + transfer time</span><b>{duration(totalMinutes)}</b></div><div><span>Estimated starting prices</span><b>{money(totalCost,day.currency)}{unknownCost?" + unknown":""}</b></div><div><span>Time available</span><b>{duration(day.available_minutes)}</b></div><div><span>Budget</span><b>{day.budget_minor===null?"Not set":money(day.budget_minor,day.currency)}</b></div></div>
  {overBudget?<p className="notice notice-warning">Estimated starting prices exceed your budget. Final menu costs may differ; confirm prices directly with each business.</p>:null}{overTime?<p className="notice notice-warning">Your stops and transfer buffers exceed the available time.</p>:null}{overMidnight?<p className="notice notice-warning">This plan runs past midnight. Shorten the day or move some stops to another date.</p>:null}
  <section className="member-section"><p className="eyebrow">01 · Your preferences</p><h2>Set the day</h2>
   <form action={updateDayPlanningAction} className="form-stack planner-settings"><input type="hidden" name="itineraryId" value={dayId}/>
    <label>Starting location<input name="startLocation" defaultValue={day.start_location||""} maxLength={200} placeholder="Hotel, landmark or neighbourhood"/></label>
    <div className="form-two-column"><label>Start time<input name="startTime" type="time" defaultValue={day.start_time.slice(0,5)}/></label><label>Available time (minutes)<input name="availableMinutes" type="number" min={30} max={1440} step={15} defaultValue={day.available_minutes}/></label></div>
    <div className="form-two-column"><label>Food budget ({day.currency})<input name="budget" type="number" min={0} step="0.01" defaultValue={day.budget_minor===null?"":(day.budget_minor/100).toFixed(2)}/></label><label>Transfer buffer (minutes)<input name="travelBufferMinutes" type="number" min={0} max={180} step={5} defaultValue={day.travel_buffer_minutes}/></label></div>
    <div className="form-two-column"><label>Travel mode<select name="travelMode" defaultValue={day.travel_mode}><option value="walking">Walking</option><option value="cycling">Cycling</option><option value="driving">Driving</option><option value="public_transport">Public transport</option></select></label><label>Walking tolerance<select name="walkingTolerance" defaultValue={day.walking_tolerance}><option value="low">Keep walking low</option><option value="moderate">Moderate</option><option value="high">Longer walks are fine</option></select></label></div>
    <label>Interests<input name="interests" defaultValue={day.interests?.join(", ")||""} maxLength={500} placeholder="street food, coffee, local specialties"/></label>
    <button className="button button-outline">Save day preferences</button>
   </form>
  </section>
  <section className="member-section"><p className="eyebrow">02 · Choose places</p><h2>Add a stop</h2>
   {options.length?<form action={addItineraryStopAction} className="inline-form planner-add-stop"><input type="hidden" name="itineraryId" value={dayId}/><select name="listingId" required defaultValue=""><option value="" disabled>Choose a published food place…</option>{options.map(p=><option key={p.id} value={p.id}>{p.title}{p.city?" · "+p.city:""} · {money(p.price_from_minor,p.currency)}</option>)}</select><button className="button button-primary">Add stop</button></form>:<div className="mini-empty">No eligible published food places yet. Genuine providers must complete verification and listing review before appearing here.</div>}
   {schedule.length?<div className="planner-stop-list">{schedule.map((stop,index)=><article className="planner-stop" key={stop.id}><div className="planner-stop-number">{index+1}</div><div className="planner-stop-body"><p className="eyebrow">{stop.food?.category?.replaceAll("_"," ")||"Food stop"} · {stop.stop_status}</p><h3>{stop.listing?.title||"Place no longer available"}</h3><p className="muted">{[stop.listing?.city,stop.listing?.address].filter(Boolean).join(" · ")}</p><div className="planner-stop-facts"><span>{fmt(stop.from)}–{fmt(stop.to)}</span><span>{duration(stop.mins)}</span><span>{stop.planned_cost_minor===null?"Price not supplied":"From "+money(stop.planned_cost_minor,stop.listing?.currency||day.currency)}</span></div>{dayKey&&stop.open===false?<p className="notice notice-warning">This planned visit falls outside the recorded opening hours.</p>:null}{!stop.food?<p className="notice notice-warning">Food details are no longer publicly verified. Remove this stop and choose a currently verified place.</p>:dayKey&&stop.open===null?<p className="muted">Opening hours are not confirmed for this day.</p>:null}{stop.food?.menu_summary?<p>{stop.food.menu_summary}</p>:null}{stop.booking_required?<p className="notice notice-info">Advance booking is indicated. Contact the business directly; ZOVELI checkout is not active.</p>:null}</div><div className="planner-stop-actions"><form action={moveItineraryStopAction}><input type="hidden" name="itineraryId" value={dayId}/><input type="hidden" name="itemId" value={stop.id}/><input type="hidden" name="direction" value="up"/><button className="save-button" disabled={index===0}>↑</button></form><form action={moveItineraryStopAction}><input type="hidden" name="itineraryId" value={dayId}/><input type="hidden" name="itemId" value={stop.id}/><input type="hidden" name="direction" value="down"/><button className="save-button" disabled={index===stops.length-1}>↓</button></form><form action={removeItineraryStopAction}><input type="hidden" name="itineraryId" value={dayId}/><input type="hidden" name="itemId" value={stop.id}/><button className="save-button">Remove</button></form></div></article>)}</div>:<div className="mini-empty">Your day is empty. Add a genuine published place to begin.</div>}
   {routeUrl?<p><a className="button button-outline" href={routeUrl} target="_blank" rel="noreferrer">Open stop route in maps ↗</a></p>:null}
   <p className="muted">Visit duration comes from provider-supplied details. Transfer buffers are your own planning allowance, not live traffic or verified travel-time estimates. Check directions and hours before departure.</p>
  </section>
  <section className="member-section"><p className="eyebrow">03 · Before you go</p><h2>Day checklist</h2><ul className="planner-checklist"><li>{day.service_date?"Date selected":"Choose a date to check opening hours."}</li><li>{day.start_location?"Starting point saved":"Add your starting point."}</li><li>{stops.length?"Stops saved in order":"Add at least one stop."}</li><li>{unknownCost?"Some prices are not supplied; confirm the total directly.":"Published starting prices are included in the budget estimate; confirm final menu prices directly."}</li><li>Confirm current opening hours, availability and any advance booking directly with each business.</li></ul></section>
 </main>;
}
