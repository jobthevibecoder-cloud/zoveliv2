"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function optionalServiceDate(formData: FormData): string | null {
 const raw=String(formData.get("serviceDate")||"").trim();
 if(!raw)return null;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(raw))throw new Error("Choose a valid calendar date.");
 const parsed=new Date(raw+"T00:00:00.000Z");
 if(Number.isNaN(parsed.getTime())||parsed.toISOString().slice(0,10)!==raw)throw new Error("Choose a valid calendar date.");
 return raw;
}
type ProfileActionState={status:"idle"|"success"|"error";message:string};
export type ProviderApplicationActionState={status:"idle"|"success"|"error";message:string};
export type ProviderReviewActionState={status:"idle"|"success"|"error";message:string};
function clean(value:FormDataEntryValue|null,max:number){return String(value||"").normalize("NFKC").replace(/\s+/g," ").trim().slice(0,max);}

export async function savePlace(formData:FormData){
 const listingId=String(formData.get("listingId")||"");
 if(!/^[0-9a-f-]{36}$/i.test(listingId))throw new Error("Invalid listing reference.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next=%2Fmember");
 const {error}=await supabase.from("saved_places").upsert({user_id:user.id,listing_id:listingId},{onConflict:"user_id,listing_id",ignoreDuplicates:true});
 if(error)throw new Error("Could not save this place. Please retry.");revalidatePath("/");revalidatePath("/member");
}
export async function createDay(formData:FormData){
 const title=clean(formData.get("title"),80)||"My day";const serviceDate=optionalServiceDate(formData);
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next=%2Fmember");
 const {error}=await supabase.from("itineraries").insert({user_id:user.id,title,service_date:serviceDate});if(error)throw new Error("Could not create your day. Please retry.");revalidatePath("/member");
}
export async function updateDay(formData:FormData){
 const itineraryId=String(formData.get("itineraryId")||"");if(!/^[0-9a-f-]{36}$/i.test(itineraryId))throw new Error("Invalid day reference.");
 const title=clean(formData.get("title"),80);if(title.length<2)throw new Error("Use a day name between 2 and 80 characters.");
 const serviceDate=optionalServiceDate(formData);const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next=%2Fmember");
 const {data:updated,error}=await supabase.from("itineraries").update({title,service_date:serviceDate,updated_at:new Date().toISOString()}).eq("id",itineraryId).eq("user_id",user.id).select("id").maybeSingle();
 if(error||!updated)throw new Error("Could not update this day. Refresh and try again.");revalidatePath("/member");
}
export async function requestPrivacyAction(formData:FormData){
 const type=String(formData.get("requestType")||"access");const allowed=new Set(["access","export","rectification","erasure","objection","restriction","portability","complaint"]);if(!allowed.has(type))throw new Error("Invalid request type.");
 const details=clean(formData.get("details"),3000);const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next=%2Fmember");
 const {error}=await supabase.from("privacy_requests").insert({user_id:user.id,request_type:type,details,status:"received"});if(error)throw new Error("Could not submit your privacy request. Please retry.");revalidatePath("/member");
}
export async function createSupportCase(formData:FormData){
 const subject=clean(formData.get("subject"),120);const message=clean(formData.get("message"),3000);if(subject.length<3||message.length<10)throw new Error("Please add a subject and more detail.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next=%2Fmember");
 const {error}=await supabase.from("support_cases").insert({user_id:user.id,category:"general",subject,message,status:"open"});if(error)throw new Error("Could not send your message. Please retry.");revalidatePath("/member");
}
export async function updateProfileAction(_previousState:ProfileActionState,formData:FormData):Promise<ProfileActionState>{
 const displayName=clean(formData.get("displayName"),80);if(displayName.length<2)return {status:"error",message:"Use a display name between 2 and 80 characters."};
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)return {status:"error",message:"Your session has expired. Sign in again before saving."};
 const {data:profile,error}=await supabase.from("profiles").update({display_name:displayName,updated_at:new Date().toISOString()}).eq("user_id",user.id).select("user_id").maybeSingle();
 if(error||!profile)return {status:"error",message:"We could not save your profile. Refresh the page and try again."};revalidatePath("/member");return {status:"success",message:"Your profile has been updated."};
}
export async function createProviderApplicationAction(_previousState:ProviderApplicationActionState,formData:FormData):Promise<ProviderApplicationActionState>{
 const legalName=clean(formData.get("legalName"),160);const publicName=clean(formData.get("publicName"),120);const countryCode=clean(formData.get("countryCode"),2).toUpperCase();
 const region=clean(formData.get("region"),100)||null;const city=clean(formData.get("city"),100)||null;const contactEmail=clean(formData.get("contactEmail"),254).toLowerCase();
 const contactPhone=clean(formData.get("contactPhone"),40)||null;const websiteRaw=clean(formData.get("websiteUrl"),300);const summary=clean(formData.get("businessSummary"),2000)||null;
 if(legalName.length<2||publicName.length<2)return {status:"error",message:"Enter both the legal business name and public name."};
 if(!/^[A-Z]{2}$/.test(countryCode))return {status:"error",message:"Enter a valid two-letter ISO country code, such as KE or GB."};
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))return {status:"error",message:"Enter a valid business contact email."};
 let websiteUrl:string|null=null;if(websiteRaw){try{const parsed=new URL(websiteRaw);if(parsed.protocol!=="https:")throw new Error();websiteUrl=parsed.toString();}catch{return {status:"error",message:"Website must be a valid HTTPS URL."};}}
 if(formData.get("termsAccepted")!=="on")return {status:"error",message:"Please accept the provider application terms to continue."};
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)return {status:"error",message:"Your session has expired. Sign in again before applying."};
 const {error}=await supabase.from("provider_applications").insert({applicant_user_id:user.id,legal_name:legalName,public_name:publicName,country_code:countryCode,region,city,contact_email:contactEmail,contact_phone:contactPhone,website_url:websiteUrl,business_summary:summary,status:"pending_review",terms_version:"provider-terms-v1",terms_accepted_at:new Date().toISOString()});
 if(error?.code==="23505")return {status:"error",message:"You already have an application awaiting review. Check its status below."};
 if(error)return {status:"error",message:"We could not submit your application. Please try again."};revalidatePath("/provider/apply");return {status:"success",message:"Application submitted. Our team will review it and update its status here."};
}
export async function reviewProviderApplication(_previousState:ProviderReviewActionState,formData:FormData):Promise<ProviderReviewActionState>{
 const applicationId=String(formData.get("applicationId")||"");const status=String(formData.get("status")||"");const reviewMessage=clean(formData.get("reviewMessage"),1000)||null;
 if(!/^[0-9a-f-]{36}$/i.test(applicationId))return {status:"error",message:"This application reference is invalid. Refresh and try again."};
 if(!["needs_information","approved","rejected"].includes(status))return {status:"error",message:"Choose a valid review decision."};
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return {status:"error",message:"Your session has expired. Sign in again."};
 const {data:role,error:roleError}=await supabase.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();
 if(roleError||!role)return {status:"error",message:"Administrator access is required to review applications."};
 const reviewedAt=new Date().toISOString();
 const {data:updated,error}=await supabase.from("provider_applications").update({status,review_message:reviewMessage,reviewed_at:reviewedAt,reviewed_by:user.id,updated_at:reviewedAt}).eq("id",applicationId).select("id").maybeSingle();
 if(error)return {status:"error",message:"The decision could not be saved. Check your connection and try again."};
 if(!updated)return {status:"error",message:"No application was updated. Refresh the queue and check whether it still exists."};
 revalidatePath("/admin/provider-applications");revalidatePath("/provider/apply");
 const label=status==="approved"?"approved":status==="rejected"?"rejected":"marked as needing more information";
 return {status:"success",message:"Decision saved. This application is now "+label+"."};
}
