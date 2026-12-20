"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { randomUUID } from "node:crypto";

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

export type ProviderWorkspaceActionState={status:"idle"|"success"|"error";message:string};

function validUuid(value:string){return /^[0-9a-f-]{36}$/i.test(value);}
function priceFromForm(raw:string):number|null|undefined{
 const value=raw.trim();
 if(!value)return null;
 if(!/^\d{1,14}$/.test(value))return undefined;
 const parsed=Number(value);
 return Number.isSafeInteger(parsed)&&parsed>=0?parsed:undefined;
}

async function hasProviderManagementAccess(supabase:Awaited<ReturnType<typeof createClient>>,providerId:string,userId:string){
 const {data,error}=await supabase.from("provider_memberships")
  .select("membership_role").eq("provider_id",providerId).eq("user_id",userId)
  .in("membership_role",["owner","manager"]).maybeSingle();
 return !error&&Boolean(data);
}

export async function provisionApprovedProviderAction(
 _previousState:ProviderWorkspaceActionState,
 formData:FormData
):Promise<ProviderWorkspaceActionState>{
 const applicationId=String(formData.get("applicationId")||"");
 if(!validUuid(applicationId))return {status:"error",message:"Invalid application reference. Refresh the queue and retry."};
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return {status:"error",message:"Your session has expired. Sign in again."};
 const {data:role,error:roleError}=await supabase.from("user_roles").select("role")
  .eq("user_id",user.id).eq("role","admin").maybeSingle();
 if(roleError||!role)return {status:"error",message:"Only an administrator can activate an approved application."};
 const {data:providerId,error}=await supabase.rpc("provision_approved_provider_application",{p_application_id:applicationId});
 if(error){
  if(error.code==="23514")return {status:"error",message:"This application must be approved before it can be activated."};
  if(error.code==="P0002")return {status:"error",message:"The application could not be found. Refresh the queue."};
  return {status:"error",message:"Provider activation failed. No partial workspace was created; check the application and retry."};
 }
 if(typeof providerId!=="string"||!validUuid(providerId))return {status:"error",message:"Activation returned an unexpected result. Refresh and check the application before retrying."};
 revalidatePath("/admin/provider-applications");revalidatePath("/provider/apply");revalidatePath("/provider");
 return {status:"success",message:"Provider workspace activated. The applicant now has an owner membership and can open the provider dashboard."};
}

export async function updateProviderProfileAction(
 _previousState:ProviderWorkspaceActionState,
 formData:FormData
):Promise<ProviderWorkspaceActionState>{
 const providerId=String(formData.get("providerId")||"");
 if(!validUuid(providerId))return {status:"error",message:"Invalid provider workspace. Refresh and retry."};
 const legalName=clean(formData.get("legalName"),160);
 const publicName=clean(formData.get("publicName"),120);
 const region=clean(formData.get("region"),100)||null;
 const city=clean(formData.get("city"),100)||null;
 const contactEmail=clean(formData.get("contactEmail"),254).toLowerCase();
 const contactPhone=clean(formData.get("contactPhone"),40)||null;
 if(legalName.length<2||publicName.length<2)return {status:"error",message:"Legal and public business names must contain at least two characters."};
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))return {status:"error",message:"Enter a valid business contact email."};
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return {status:"error",message:"Your session has expired. Sign in again."};
 if(!await hasProviderManagementAccess(supabase,providerId,user.id))return {status:"error",message:"Only this provider's owner or manager can edit its profile."};
 const {data:updated,error}=await supabase.from("providers").update({
  legal_name:legalName,public_name:publicName,region,city,contact_email:contactEmail,
  contact_phone:contactPhone,updated_at:new Date().toISOString()
 }).eq("id",providerId).select("id").maybeSingle();
 if(error||!updated)return {status:"error",message:"The business profile could not be saved. Check your details and retry."};
 revalidatePath("/provider");
 return {status:"success",message:"Business profile saved."};
}

export async function saveProviderListingAction(
 _previousState:ProviderWorkspaceActionState,
 formData:FormData
):Promise<ProviderWorkspaceActionState>{
 const providerId=String(formData.get("providerId")||"");
 const listingId=String(formData.get("listingId")||"");
 const title=clean(formData.get("title"),160);
 const description=clean(formData.get("description"),3000)||null;
 const region=clean(formData.get("region"),100)||null;
 const city=clean(formData.get("city"),100)||null;
 const address=clean(formData.get("address"),300)||null;
 const currency=clean(formData.get("currency"),3).toUpperCase();
 const price=priceFromForm(String(formData.get("priceFromMinor")||""));
 const status=String(formData.get("status")||"draft");
 if(!validUuid(providerId))return {status:"error",message:"Invalid provider workspace. Refresh and retry."};
 if(listingId&&!validUuid(listingId))return {status:"error",message:"Invalid listing reference. Refresh and retry."};
 if(title.length<2)return {status:"error",message:"A listing title must contain at least two characters."};
 if(!/^[A-Z]{3}$/.test(currency))return {status:"error",message:"Enter a valid three-letter currency code, such as KES or USD."};
 if(price===undefined)return {status:"error",message:"Starting price must be a whole number in the currency's minor units, or left blank."};
 if(!["draft","pending_review"].includes(status))return {status:"error",message:"Choose either draft or submit for review."};
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return {status:"error",message:"Your session has expired. Sign in again."};
 if(!await hasProviderManagementAccess(supabase,providerId,user.id))return {status:"error",message:"Only this provider's owner or manager can manage listings."};
 const {data:provider,error:providerError}=await supabase.from("providers").select("country_code,status")
  .eq("id",providerId).maybeSingle();
 if(providerError||!provider)return {status:"error",message:"The provider workspace could not be loaded."};
 if(["suspended","rejected"].includes(provider.status))return {status:"error",message:"This provider workspace cannot submit listings while its status is suspended or rejected."};
 const updatedAt=new Date().toISOString();
 if(listingId){
  const {data:updated,error}=await supabase.from("listings").update({
   title,description,region,city,address,currency,price_from_minor:price,status,
   published_at:null,updated_at:updatedAt
  }).eq("id",listingId).eq("provider_id",providerId).select("id").maybeSingle();
  if(error||!updated)return {status:"error",message:"The listing could not be updated. It may not belong to this provider or may no longer be editable."};
  revalidatePath("/provider");
  return {status:"success",message:status==="pending_review"?"Listing changes submitted for admin review.":"Listing draft saved."};
 }
 const slugBase=title.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
  .replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70)||"food-place";
 const slug=slugBase+"-"+randomUUID().slice(0,8);
 const {data:created,error}=await supabase.from("listings").insert({
  provider_id:providerId,slug,title,vertical:"food",description,country_code:provider.country_code,
  region,city,address,currency,price_from_minor:price,status,is_demo:false,published_at:null
 }).select("id").maybeSingle();
 if(error||!created)return {status:"error",message:"The listing could not be created. Check the details and retry."};
 revalidatePath("/provider");
 return {status:"success",message:status==="pending_review"?"Listing submitted for admin review.":"Listing draft created."};
}



export type ListingModerationActionState={status:"idle"|"success"|"error";message:string};

export async function moderateProviderListingAction(
 _previousState:ListingModerationActionState,
 formData:FormData
):Promise<ListingModerationActionState>{
 const listingId=String(formData.get("listingId")||"");
 const decision=String(formData.get("decision")||"");
 const reviewMessage=clean(formData.get("reviewMessage"),1000)||null;
 if(!validUuid(listingId))return {status:"error",message:"Invalid listing reference. Refresh the queue and retry."};
 if(!["publish","needs_changes","reject"].includes(decision))return {status:"error",message:"Choose a valid moderation decision."};
 if(decision!=="publish"&&!reviewMessage)return {status:"error",message:"Add a message explaining the requested changes or rejection."};
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return {status:"error",message:"Your session has expired. Sign in again."};
 const {data:role,error:roleError}=await supabase.from("user_roles").select("role")
  .eq("user_id",user.id).eq("role","admin").maybeSingle();
 if(roleError||!role)return {status:"error",message:"Administrator access is required to moderate listings."};
 const {data:newStatus,error}=await supabase.rpc("moderate_provider_listing",{
  p_listing_id:listingId,p_decision:decision,p_review_message:reviewMessage
 });
 if(error){
  if(error.code==="23514"&&decision==="publish")return {status:"error",message:"This provider is not verified yet. Complete provider verification before publishing its listing."};
  if(error.code==="22023")return {status:"error",message:"Check the moderation decision and ensure a message is supplied for requested changes or rejection."};
  if(error.code==="42501")return {status:"error",message:"Administrator permission is required for this action."};
  if(error.code==="P0002")return {status:"error",message:"The listing could not be found. Refresh the queue."};
  return {status:"error",message:"The moderation decision could not be saved. Refresh and retry."};
 }
 const label=newStatus==="published"?"published":newStatus==="needs_changes"?"returned to the provider for changes":"rejected";
 revalidatePath("/admin/listings");revalidatePath("/provider");revalidatePath("/");
 return {status:"success",message:"Listing "+label+"."};
}
