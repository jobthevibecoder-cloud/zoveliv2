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

function splitTags(raw:FormDataEntryValue|null,max=12):string[]{
 return [...new Set(String(raw||"").split(",").map(v=>clean(v,40).toLowerCase()).filter(Boolean))].slice(0,max);
}
function parseOpeningHours(raw:FormDataEntryValue|null):Record<string,{open:string;close:string}[]|{closed:true}>|null{
 const value=String(raw||"").trim();
 if(!value)return {};
 const aliases:Record<string,string>={mon:"mon",monday:"mon",tue:"tue",tues:"tue",tuesday:"tue",wed:"wed",wednesday:"wed",thu:"thu",thur:"thu",thurs:"thu",thursday:"thu",fri:"fri",friday:"fri",sat:"sat",saturday:"sat",sun:"sun",sunday:"sun"};
 const result:Record<string,{open:string;close:string}[]|{closed:true}>={};
 for(const line of value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean)){
  const match=line.match(/^([A-Za-z]+)\s*:\s*(closed|\d{2}:\d{2}\s*-\s*\d{2}:\d{2})$/i);
  if(!match)return null;
  const day=aliases[match[1].toLowerCase()];
  if(!day||result[day])return null;
  if(match[2].toLowerCase()==="closed"){result[day]={closed:true};continue;}
  const [open,close]=match[2].split("-").map(v=>v.trim());
  const valid=(v:string)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
  if(!valid(open)||!valid(close)||open>=close)return null;
  result[day]=[{open,close}];
 }
 return result;
}
function foodDetailsFromForm(formData:FormData){
 const category=String(formData.get("foodCategory")||"restaurant");
 const categories=["street_food","restaurant","cafe","bakery","market","food_experience","local_specialty"];
 const duration=Number(formData.get("averageVisitMinutes")||60);
 const priceLevelRaw=String(formData.get("priceLevel")||"");
 const priceLevel=priceLevelRaw?Number(priceLevelRaw):null;
 const latRaw=String(formData.get("latitude")||"").trim(),lngRaw=String(formData.get("longitude")||"").trim();
 const latitude=latRaw?Number(latRaw):null,longitude=lngRaw?Number(lngRaw):null;
 const openingHours=parseOpeningHours(formData.get("openingHours"));
 if(!categories.includes(category)||!Number.isInteger(duration)||duration<10||duration>360||openingHours===null)return null;
 if((latRaw&&!Number.isFinite(latitude))||(lngRaw&&!Number.isFinite(longitude))||(latitude!==null&&(latitude < -90||latitude>90))||(longitude!==null&&(longitude < -180||longitude>180))||((latitude===null)!==(longitude===null)))return null;
 if(priceLevel!==null&&(!Number.isInteger(priceLevel)||priceLevel<1||priceLevel>4))return null;
 return {category,tags:splitTags(formData.get("foodTags")),dietary_tags:splitTags(formData.get("dietaryTags")),menu_summary:clean(formData.get("menuSummary"),2000)||null,opening_hours:openingHours,average_visit_minutes:duration,latitude,longitude,price_level:priceLevel,booking_required:formData.get("bookingRequired")==="on",updated_at:new Date().toISOString()};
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
 const foodDetails=foodDetailsFromForm(formData);
 if(!foodDetails)return {status:"error",message:"Check the food category, opening-hours lines, visit duration, price level and map coordinates."};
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
  const {error:detailsError}=await supabase.from("food_listing_details").upsert({listing_id:listingId,...foodDetails},{onConflict:"listing_id"});
  if(detailsError)return {status:"error",message:"The listing details were saved, but food information could not be saved. Refresh and retry."};
  revalidatePath("/provider");revalidatePath("/");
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
 const {error:detailsError}=await supabase.from("food_listing_details").insert({listing_id:created.id,...foodDetails});
 if(detailsError)return {status:"error",message:"The listing was created, but its food details could not be saved. Edit the listing and retry."};
 revalidatePath("/provider");revalidatePath("/");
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
  if(error.code==="23514"&&decision==="publish")return {status:"error",message:"Current provider verification, clear compliance and independent food-detail verification are all required before publication."};
  if(error.code==="22023")return {status:"error",message:"Check the moderation decision and ensure a message is supplied for requested changes or rejection."};
  if(error.code==="42501")return {status:"error",message:"Administrator permission is required for this action."};
  if(error.code==="P0002")return {status:"error",message:"The listing could not be found. Refresh the queue."};
  return {status:"error",message:"The moderation decision could not be saved. Refresh and retry."};
 }
 const label=newStatus==="published"?"published":newStatus==="needs_changes"?"returned to the provider for changes":"rejected";
 revalidatePath("/admin/listings");revalidatePath("/provider");revalidatePath("/");
 return {status:"success",message:"Listing "+label+"."};
}


export async function saveFoodCollectionAction(formData:FormData):Promise<void>{
 const id=String(formData.get("collectionId")||"").trim()||null;
 const title=clean(formData.get("title"),100),slug=clean(formData.get("slug"),120).toLowerCase().replaceAll(" ","-");
 const description=clean(formData.get("description"),500),status=String(formData.get("status")||"draft");
 const sortOrder=Number(formData.get("sortOrder")||0);
 if((id&&!validUuid(id))||title.length<3||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||!["draft","published","archived"].includes(status)||!Number.isInteger(sortOrder)||sortOrder<0||sortOrder>10000)throw new Error("Check the collection title, URL slug, status and order.");
 const supabase=await createClient(),{data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in");
 const {data:role}=await supabase.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();if(!role)throw new Error("Administrator access is required.");
 const {data,error}=await supabase.rpc("save_food_collection",{p_collection_id:id,p_title:title,p_slug:slug,p_description:description||null,p_status:status,p_sort_order:sortOrder});
 if(error||!data)throw new Error(error?.message||"Could not save the food collection.");
 revalidatePath("/");revalidatePath("/admin/food-collections");revalidatePath("/food-collections/"+slug);
 redirect("/admin/food-collections");
}
export async function addFoodCollectionItemAction(formData:FormData):Promise<void>{
 const collectionId=String(formData.get("collectionId")||""),listingId=String(formData.get("listingId")||""),sortOrder=Number(formData.get("sortOrder")||0);
 if(!validUuid(collectionId)||!validUuid(listingId)||!Number.isInteger(sortOrder)||sortOrder<0||sortOrder>10000)throw new Error("Choose a collection and eligible food place.");
 const supabase=await createClient(),{data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in");
 const {data:role}=await supabase.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();if(!role)throw new Error("Administrator access is required.");
 const {error}=await supabase.rpc("add_food_collection_item",{p_collection_id:collectionId,p_listing_id:listingId,p_sort_order:sortOrder});
 if(error)throw new Error(error.message||"Could not add the food place to this collection.");
 revalidatePath("/");revalidatePath("/admin/food-collections");
}
export async function removeFoodCollectionItemAction(formData:FormData):Promise<void>{
 const collectionId=String(formData.get("collectionId")||""),listingId=String(formData.get("listingId")||"");
 if(!validUuid(collectionId)||!validUuid(listingId))throw new Error("Invalid collection item.");
 const supabase=await createClient(),{data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in");
 const {data:role}=await supabase.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();if(!role)throw new Error("Administrator access is required.");
 const {error}=await supabase.from("food_collection_items").delete().eq("collection_id",collectionId).eq("listing_id",listingId);if(error)throw new Error("Could not remove the collection item.");
 revalidatePath("/");revalidatePath("/admin/food-collections");
}

export type FoodListingVerificationActionState={status:"idle"|"success"|"error";message:string};
export async function reviewFoodListingDetailsAction(_previousState:FoodListingVerificationActionState,formData:FormData):Promise<FoodListingVerificationActionState>{
 const listingId=String(formData.get("listingId")||"");
 const decision=String(formData.get("decision")||"");
 const notes=clean(formData.get("reviewNotes"),2000);
 if(!validUuid(listingId))return {status:"error",message:"Invalid listing reference. Refresh and retry."};
 if(!["verified","needs_changes","rejected"].includes(decision))return {status:"error",message:"Choose a valid verification decision."};
 if(notes.length<10)return {status:"error",message:"Record what evidence you checked and the outcome."};
 const checks={
  business_identity:formData.get("checkBusinessIdentity")==="on",
  physical_location:formData.get("checkPhysicalLocation")==="on",
  food_menu:formData.get("checkFoodMenu")==="on",
  operating_hours:formData.get("checkOperatingHours")==="on",
  price_accuracy:formData.get("checkPriceAccuracy")==="on",
  visit_duration:formData.get("checkVisitDuration")==="on",
  food_safety:formData.get("checkFoodSafety")==="on"
 };
 if(decision==="verified"&&Object.values(checks).some(value=>!value))return {status:"error",message:"All seven independent checks must be completed before verification."};
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return {status:"error",message:"Your session has expired. Sign in again."};
 const {data:role,error:roleError}=await supabase.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();
 if(roleError||!role)return {status:"error",message:"Administrator access is required to verify food details."};
 const {data,error}=await supabase.rpc("review_food_listing_details",{p_listing_id:listingId,p_decision:decision,p_checks:checks,p_notes:notes});
 if(error){
  if(error.code==="23514")return {status:"error",message:"The listing must be awaiting review and every independent check must pass before verification."};
  if(error.code==="42501")return {status:"error",message:"Administrator permission is required."};
  if(error.code==="P0002")return {status:"error",message:"The listing could not be found."};
  return {status:"error",message:"Food-detail verification could not be saved. Refresh and retry."};
 }
 revalidatePath("/admin/listings");revalidatePath("/provider");revalidatePath("/");
 return {status:"success",message:"Food details review recorded: "+String(data)+"."};
}

export type ProviderTrustActionState={status:"idle"|"success"|"error";message:string};
const trustError=(message:string):ProviderTrustActionState=>({status:"error",message});
const trustSuccess=(message:string):ProviderTrustActionState=>({status:"success",message});

export async function submitProviderVerificationAction(
 _previousState:ProviderTrustActionState,formData:FormData
):Promise<ProviderTrustActionState>{
 const providerId=String(formData.get("providerId")||"");
 const representativeName=clean(formData.get("representativeName"),160);
 const representativeRole=clean(formData.get("representativeRole"),100);
 const businessType=String(formData.get("businessType")||"sole_proprietor");
 const operatingAddress=clean(formData.get("operatingAddress"),500);
 const operatingSummary=clean(formData.get("operatingSummary"),2000);
 const registrationNumber=clean(formData.get("registrationNumber"),100)||null;
 const website=clean(formData.get("website"),300)||null;
 const evidenceInputs=[
  {key:"identityDocument",type:"identity"},{key:"businessDocument",type:"business_registration"},
  {key:"operatingPermit",type:"operating_permit"},{key:"foodSafetyPermit",type:"food_safety_permit"},
  {key:"proofOfAddress",type:"proof_of_address"},{key:"authorizationLetter",type:"authorization_letter"}
 ];
 const evidence=evidenceInputs.map(item=>({type:item.type,file:formData.get(item.key)}))
  .filter(item=>item.file instanceof File&&(item.file as File).size>0) as {type:string;file:File}[];
 const issuer=clean(formData.get("issuer"),160)||null;
 const referenceLast4=clean(formData.get("referenceLast4"),4)||null;
 const issuedOn=String(formData.get("issuedOn")||"")||null;
 const expiresOn=String(formData.get("expiresOn")||"")||null;
 if(!validUuid(providerId))return trustError("Invalid provider workspace. Refresh and retry.");
 if(representativeName.length<3||representativeRole.length<2||operatingAddress.length<5||operatingSummary.length<20)return trustError("Complete the representative, role, business address and business summary.");
 if(evidence.length===0)return trustError("Upload at least one identity, business, permit or address document.");
 if(evidence.length>6)return trustError("Upload no more than six documents at once.");
 for(const item of evidence){
  if(item.file.size>10*1024*1024)return trustError("Each evidence file must be 10 MB or smaller.");
  if(!["application/pdf","image/jpeg","image/png","image/webp"].includes(item.file.type))return trustError("Upload PDF, JPG, PNG or WEBP documents only.");
 }
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return trustError("Your session expired. Sign in again.");
 if(!await hasProviderManagementAccess(supabase,providerId,user.id))return trustError("Only the provider owner or manager can submit verification.");
 const uploadedPaths:string[]=[];
 for(const item of evidence){
  const file=item.file;const ext=file.type==="application/pdf"?"pdf":file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
  const path=providerId+"/"+user.id+"/"+randomUUID()+"."+ext;
  const {error:uploadError}=await supabase.storage.from("provider-verification").upload(path,file,{contentType:file.type,upsert:false});
  if(uploadError){if(uploadedPaths.length)await supabase.storage.from("provider-verification").remove(uploadedPaths);return trustError("Evidence upload failed. Check the file and try again.");}
  uploadedPaths.push(path);
  const {error:registerError}=await supabase.rpc("register_provider_verification_document",{
   p_provider_id:providerId,p_storage_path:path,p_filename:file.name,p_mime_type:file.type,p_size:file.size,
   p_document_type:item.type,p_issuer:issuer,p_reference_last4:referenceLast4,p_issued_on:issuedOn,p_expires_on:expiresOn
  });
  if(registerError){await supabase.storage.from("provider-verification").remove(uploadedPaths);return trustError("The uploaded files could not be registered. Please retry.");}
 }
 const {error:submitError}=await supabase.rpc("submit_provider_verification",{
  p_provider_id:providerId,p_representative_name:representativeName,p_representative_role:representativeRole,
  p_operating_address:operatingAddress,p_operating_summary:operatingSummary,p_business_type:businessType,
  p_registration_number:registrationNumber,p_website:website
 });
 if(submitError)return trustError(submitError.code==="23514"?"Upload your required evidence before submitting.":"Your evidence is saved, but the verification submission failed. Please refresh and retry.");
 revalidatePath("/provider");revalidatePath("/admin/trust");
 return trustSuccess("Verification submitted. Your evidence is stored privately and is now awaiting review.");
}

export async function manageProviderTrustAction(
 _previousState:ProviderTrustActionState,formData:FormData
):Promise<ProviderTrustActionState>{
 const action=String(formData.get("action")||"");
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return trustError("Your session expired. Sign in again.");
 const {data:role,error:roleError}=await supabase.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();
 if(roleError||!role)return trustError("Administrator access is required.");
 const id=String(formData.get("id")||"");
 let result:{error:{code?:string;message:string}|null}={error:null};
 if(action==="review_document"){
  if(!validUuid(id))return trustError("Invalid document reference.");
  result=await supabase.rpc("review_provider_document",{p_document_id:id,p_decision:String(formData.get("decision")||""),p_message:clean(formData.get("message"),1000)||null});
 }else if(action==="review_verification"){
  if(!validUuid(id))return trustError("Invalid submission reference.");
  result=await supabase.rpc("review_provider_verification",{p_submission_id:id,p_decision:String(formData.get("decision")||""),p_message:clean(formData.get("message"),1000)||null,p_valid_days:Number(formData.get("validDays")||365)});
 }else if(action==="create_inspection"){
  if(!validUuid(String(formData.get("providerId")||"")))return trustError("Invalid provider reference.");
  result=await supabase.rpc("create_provider_inspection",{p_provider_id:String(formData.get("providerId")),p_type:String(formData.get("inspectionType")||"remote"),p_scheduled_at:String(formData.get("scheduledAt")||"")||null,p_findings:clean(formData.get("findings"),2000)||null,p_status:String(formData.get("inspectionStatus")||"scheduled"),p_corrective_actions:clean(formData.get("correctiveActions"),2000)||null,p_next_review_at:String(formData.get("nextReviewAt")||"")||null});
 }else if(action==="resolve_compliance"){
  if(!validUuid(id))return trustError("Invalid compliance event.");
  result=await supabase.rpc("resolve_provider_compliance",{p_event_id:id,p_status:String(formData.get("status")||"resolved"),p_note:clean(formData.get("message"),2000)||null,p_restriction:String(formData.get("restriction")||"")||null});
 }else if(action==="review_report"){
  if(!validUuid(id))return trustError("Invalid report reference.");
  result=await supabase.rpc("review_provider_report",{p_report_id:id,p_status:String(formData.get("status")||"investigating"),p_severity:String(formData.get("severity")||"medium"),p_admin_notes:clean(formData.get("message"),3000)||null,p_create_compliance_event:formData.get("createComplianceEvent")==="on"});
 }else if(action==="review_appeal"){
  if(!validUuid(id))return trustError("Invalid appeal reference.");
  result=await supabase.rpc("review_provider_appeal",{p_appeal_id:id,p_decision:String(formData.get("decision")||""),p_response:clean(formData.get("message"),3000)});
 }else if(action==="resolve_duplicate"){
  if(!validUuid(id))return trustError("Invalid duplicate flag.");
  result=await supabase.rpc("resolve_provider_duplicate_flag",{p_flag_id:id,p_status:String(formData.get("decision")||""),p_note:clean(formData.get("message"),1000)||null});
 }else if(action==="reinstate_provider"){
  const providerId=String(formData.get("providerId")||"");
  if(!validUuid(providerId))return trustError("Invalid provider reference.");
  result=await supabase.rpc("reinstate_provider",{p_provider_id:providerId,p_note:clean(formData.get("message"),1000)||null});
 }else if(action==="compliance_sweep"){
  const sweep=await supabase.rpc("run_provider_compliance_sweep");
  if(sweep.error)return trustError("The compliance sweep failed. Please retry.");
  revalidatePath("/admin/trust");return trustSuccess("Compliance sweep completed. "+String(sweep.data??0)+" new expiry events recorded.");
 }else return trustError("Unknown trust action.");
 if(result.error){
  if(result.error.code==="42501")return trustError("Administrator permission is required.");
  if(result.error.code==="23514"||result.error.code==="22023")return trustError(result.error.message||"The requested decision is not valid.");
  return trustError("The trust decision could not be saved. Refresh and retry.");
 }
 revalidatePath("/admin/trust");revalidatePath("/provider");revalidatePath("/");revalidatePath("/admin/listings");
 return trustSuccess("Trust record updated successfully.");
}

export async function submitProviderAppealAction(
 _previousState:ProviderTrustActionState,formData:FormData
):Promise<ProviderTrustActionState>{
 const providerId=String(formData.get("providerId")||"");const submissionId=String(formData.get("submissionId")||"");
 const reason=clean(formData.get("reason"),3000);
 if(!validUuid(providerId)||!validUuid(submissionId)||reason.length<20)return trustError("Add a clear appeal explanation of at least 20 characters.");
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return trustError("Your session expired. Sign in again.");
 const {error}=await supabase.rpc("submit_provider_appeal",{p_provider_id:providerId,p_submission_id:submissionId,p_reason:reason});
 if(error)return trustError(error.message||"Appeal could not be submitted.");
 revalidatePath("/provider");revalidatePath("/admin/trust");return trustSuccess("Appeal submitted for independent review.");
}

export async function submitProviderReportAction(
 _previousState:ProviderTrustActionState,formData:FormData
):Promise<ProviderTrustActionState>{
 const providerId=String(formData.get("providerId")||"");const listingId=String(formData.get("listingId")||"")||null;
 const category=String(formData.get("category")||"other");const description=clean(formData.get("description"),3000);
 if(!validUuid(providerId)||(listingId&&!validUuid(listingId))||description.length<15)return trustError("Choose a valid provider and describe the issue in at least 15 characters.");
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return trustError("Sign in to submit a report.");
 const {error}=await supabase.rpc("create_provider_report",{p_provider_id:providerId,p_listing_id:listingId,p_category:category,p_description:description});
 if(error)return trustError("Your report could not be submitted. Please check the details and retry.");
 revalidatePath("/admin/trust");return trustSuccess("Thank you. Your report has been sent to the ZOVELI trust team.");
}

export async function updateDayPlanningAction(formData:FormData){
 const itineraryId=String(formData.get("itineraryId")||"");
 if(!validUuid(itineraryId))throw new Error("Invalid day reference.");
 const startLocation=clean(formData.get("startLocation"),200)||null;
 const startTime=String(formData.get("startTime")||"09:00");
 const availableMinutes=Number(formData.get("availableMinutes")||480);
 const budgetRaw=String(formData.get("budget")||"").trim();
 const budgetMinor=budgetRaw?Math.round(Number(budgetRaw)*100):null;
 const travelBuffer=Number(formData.get("travelBufferMinutes")||15);
 const travelMode=String(formData.get("travelMode")||"walking");
 const walkingTolerance=String(formData.get("walkingTolerance")||"moderate");
 const interests=splitTags(formData.get("interests"),12);
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)||!Number.isInteger(availableMinutes)||availableMinutes<30||availableMinutes>1440||!Number.isInteger(travelBuffer)||travelBuffer<0||travelBuffer>180)throw new Error("Check the start time, available time and travel buffer.");
 if(budgetMinor!==null&&(!Number.isSafeInteger(budgetMinor)||budgetMinor<0))throw new Error("Enter a valid budget amount.");
 if(!["walking","cycling","driving","public_transport"].includes(travelMode)||!["low","moderate","high"].includes(walkingTolerance))throw new Error("Choose valid travel preferences.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next=%2Fmember");
 const {data:updated,error}=await supabase.from("itineraries").update({start_location:startLocation,start_time:startTime+":00",available_minutes:availableMinutes,budget_minor:budgetMinor,travel_buffer_minutes:travelBuffer,travel_mode:travelMode,walking_tolerance:walkingTolerance,interests,updated_at:new Date().toISOString()}).eq("id",itineraryId).eq("user_id",user.id).select("id").maybeSingle();
 if(error||!updated)throw new Error("Could not save the day-planning preferences.");
 revalidatePath("/member/day");revalidatePath("/member");
}

export async function addItineraryStopAction(formData:FormData){
 const itineraryId=String(formData.get("itineraryId")||""),listingId=String(formData.get("listingId")||"");
 if(!validUuid(itineraryId)||!validUuid(listingId))throw new Error("Choose a valid day and place.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next=%2Fmember");
 const {data:day,error:dayError}=await supabase.from("itineraries").select("id,currency").eq("id",itineraryId).eq("user_id",user.id).maybeSingle();
 if(dayError||!day)throw new Error("This day could not be found.");
 const localDemo=Boolean(user.email?.endsWith("@demo.zoveli.invalid")&&/localhost|127\.0\.0\.1/.test(process.env.NEXT_PUBLIC_SUPABASE_URL||""));
 const {data:listing,error:listingError}=await supabase.from("listings").select("id,provider_id,currency,price_from_minor,status,is_demo").eq("id",listingId).eq("status","published").eq("is_demo",localDemo).maybeSingle();
 if(listingError||!listing)throw new Error("Only eligible published places can be added to a day.");
 if(!localDemo){
  const {data:provider,error:providerError}=await supabase.from("providers").select("status,verification_status,verification_expires_at,compliance_status").eq("id",listing.provider_id).maybeSingle();
  if(providerError||!provider||provider.status!=="verified"||provider.verification_status!=="verified"||!provider.verification_expires_at||new Date(provider.verification_expires_at)<=new Date()||provider.compliance_status!=="clear")throw new Error("This provider's current verification could not be confirmed.");
 }
 if(listing.currency!==day.currency)throw new Error("This place uses a different currency from your day. Create a separate day for that currency.");
 const {data:details,error:detailsError}=await supabase.from("food_listing_details").select("average_visit_minutes,booking_required").eq("listing_id",listingId).maybeSingle();
 if(detailsError||!details)throw new Error("This place's food details are not currently verified for planning.");
 const {data:existing,error:itemsError}=await supabase.from("itinerary_items").select("id").eq("itinerary_id",itineraryId).eq("listing_id",listingId).maybeSingle();
 if(itemsError)throw new Error("Could not check the existing stops.");
 if(existing)throw new Error("This place is already in your day.");
 const {data:items}=await supabase.from("itinerary_items").select("position").eq("itinerary_id",itineraryId).order("position",{ascending:false}).limit(1);
 const position=(items?.[0]?.position??-1)+1;
 const {error}=await supabase.from("itinerary_items").insert({itinerary_id:itineraryId,listing_id:listingId,position,quantity:1,duration_minutes:details?.average_visit_minutes??60,planned_cost_minor:listing.price_from_minor,booking_required:Boolean(details?.booking_required),stop_status:"planned"});
 if(error)throw new Error("Could not add this place to your day.");
 revalidatePath("/member/day");revalidatePath("/member");
}

export async function removeItineraryStopAction(formData:FormData){
 const itineraryId=String(formData.get("itineraryId")||""),itemId=String(formData.get("itemId")||"");
 if(!validUuid(itineraryId)||!validUuid(itemId))throw new Error("Invalid stop reference.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next=%2Fmember");
 const {error}=await supabase.from("itinerary_items").delete().eq("id",itemId).eq("itinerary_id",itineraryId);
 if(error)throw new Error("Could not remove this stop.");
 revalidatePath("/member/day");
}

export async function moveItineraryStopAction(formData:FormData){
 const itineraryId=String(formData.get("itineraryId")||""),itemId=String(formData.get("itemId")||""),direction=String(formData.get("direction")||"");
 if(!validUuid(itineraryId)||!validUuid(itemId)||!["up","down"].includes(direction))throw new Error("Invalid stop movement.");
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect("/sign-in?next=%2Fmember");
 const {error}=await supabase.rpc("move_itinerary_stop",{p_itinerary_id:itineraryId,p_item_id:itemId,p_direction:direction});
 if(error)throw new Error("Could not reorder this stop. Refresh and try again.");
 revalidatePath("/member/days/"+itineraryId);
}
