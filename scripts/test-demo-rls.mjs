import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.LOCAL_SUPABASE_URL;
const anonKey = process.env.LOCAL_SUPABASE_ANON_KEY;
const serviceKey = process.env.LOCAL_SUPABASE_SERVICE_ROLE_KEY;
const seedSecret = process.env.DEMO_SEED_SECRET;
if (!url || !anonKey || !serviceKey || !seedSecret || seedSecret.length < 24) {
  throw new Error("Set LOCAL_SUPABASE_URL, LOCAL_SUPABASE_ANON_KEY, LOCAL_SUPABASE_SERVICE_ROLE_KEY and DEMO_SEED_SECRET.");
}
const parsed = new URL(url);
if (!["localhost", "127.0.0.1", "::1"].includes(parsed.hostname) || parsed.port !== "54321") {
  throw new Error("Safety stop: RLS tests may only run against local Supabase at localhost:54321.");
}
const passwordFor = (email) => createHash("sha256").update(`${seedSecret}:${email}`).digest("hex").slice(0, 32) + "Aa1!";

async function signedIn(key) {
  const email = `demo-${key}@demo.zoveli.invalid`;
  const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password: passwordFor(email) });
  if (error || !data.user) throw new Error(`Could not sign in local demo account ${key}: ${error?.message || "missing user"}`);
  return { client, userId: data.user.id };
}

async function rows(client, table, select) {
  const { data, error } = await client.from(table).select(select);
  if (error) throw new Error(`RLS query failed for ${table}: ${error.message}`);
  return data || [];
}

async function main() {
  const anon = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const service = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const publicDemoListings = await rows(anon, "listings", "id,slug").then((items) => items.filter((item) => item.slug.startsWith("demo-")));
  assert.equal(publicDemoListings.length, 0, "anonymous discovery must not expose synthetic demo listings");

  const admin = await signedIn("admin");
  const pendingDemoListingId = "d4000000-0000-4000-8000-000000000003";
  const blockedPublish = await admin.client.rpc("moderate_provider_listing",{p_listing_id:pendingDemoListingId,p_decision:"publish",p_review_message:null});
  assert.equal(blockedPublish.error?.code,"23514","admin cannot publish a listing before independent food-detail verification");
  const incompleteVerification = await admin.client.rpc("review_food_listing_details",{
    p_listing_id:pendingDemoListingId,p_decision:"verified",
    p_checks:{business_identity:true,physical_location:true,food_menu:true,operating_hours:true,price_accuracy:true,visit_duration:true,food_safety:false},
    p_notes:"DEMO ONLY: food safety check intentionally incomplete."
  });
  assert.equal(incompleteVerification.error?.code,"23514","food verification cannot pass with an incomplete checklist");
  const verifiedDetails = await admin.client.rpc("review_food_listing_details",{
    p_listing_id:pendingDemoListingId,p_decision:"verified",
    p_checks:{business_identity:true,physical_location:true,food_menu:true,operating_hours:true,price_accuracy:true,visit_duration:true,food_safety:true},
    p_notes:"DEMO ONLY: synthetic documents and fixture values checked to test the admin workflow."
  });
  assert.equal(verifiedDetails.error,null,"local admin can record a completed food-detail review");
  const publishedDemo = await admin.client.rpc("moderate_provider_listing",{p_listing_id:pendingDemoListingId,p_decision:"publish",p_review_message:null});
  assert.equal(publishedDemo.error,null,"verified demo provider and food details can pass the isolated moderation flow");
  assert.equal(publishedDemo.data,"published","moderation returns the published state");
  const changedListing = await service.from("listings").update({price_from_minor:26000,status:"pending_review",published_at:null}).eq("id",pendingDemoListingId);
  assert.equal(changedListing.error,null,"local service test can simulate a listing metadata change");
  const invalidatedListing = await service.from("listings").select("status").eq("id",pendingDemoListingId).single();
  assert.equal(invalidatedListing.data?.status,"pending_review","changing a published listing's price returns it to review");
  const invalidatedReview = await rows(admin.client,"food_listing_verifications","listing_id").then(items=>items.filter(item=>item.listing_id===pendingDemoListingId));
  assert.equal(invalidatedReview.length,0,"changing a verified listing invalidates its food review");
  const resetConfirmation = await admin.client.from("food_listing_details").select("last_confirmed_at").eq("listing_id",pendingDemoListingId).single();
  assert.equal(resetConfirmation.data?.last_confirmed_at,null,"listing edits clear the independent confirmation timestamp");

  const traveller = await signedIn("traveller");
  const demoListings = await rows(traveller.client,"listings","id,slug,is_demo").then(items=>items.filter(item=>item.slug==="demo-charlie-published-fixture"));
  assert.equal(demoListings.length,1,"local demo traveller can inspect the synthetic published listing");
  assert.equal(demoListings[0].is_demo,true,"the planner fixture remains explicitly marked demo");
  const plannerChoice = await traveller.client.from("listings").select("id,provider_id,currency,price_from_minor,status,is_demo").eq("id",demoListings[0].id).eq("status","published").eq("is_demo",true).maybeSingle();
  assert.equal(plannerChoice.error,null,"local demo traveller can query a published synthetic planner choice");
  assert.equal(plannerChoice.data?.id,demoListings[0].id,"the synthetic planner choice is selectable by its id");
  const demoDetails = await rows(traveller.client,"food_listing_details","listing_id,menu_summary").then(items=>items.filter(item=>item.listing_id===demoListings[0].id));
  assert.equal(demoDetails.length,1,"local demo traveller can read synthetic food details for planner acceptance");
  assert.match(demoDetails[0].menu_summary,/DEMO ONLY/,"synthetic menu content is visibly marked DEMO");
  const hiddenReviews = await rows(traveller.client,"food_listing_verifications","listing_id");
  assert.equal(hiddenReviews.length,0,"non-admin demo traveller cannot read private food verification reviews");

  const alpha = await signedIn("alpha");
  const bravo = await signedIn("bravo");
  for (const [name, session] of [["alpha", alpha], ["bravo", bravo]]) {
    const profiles = await rows(session.client, "profiles", "user_id");
    assert(profiles.length > 0, `${name} can read their own profile`);
    assert(profiles.every((row) => row.user_id === session.userId), `${name} cannot read another account's profile`);

    const applications = await rows(session.client, "provider_applications", "applicant_user_id");
    assert(applications.length > 0, `${name} can read their own provider application`);
    assert(applications.every((row) => row.applicant_user_id === session.userId), `${name} cannot read another provider's application`);

    const documents = await rows(session.client, "provider_verification_documents", "provider_id");
    const expectedProvider = name === "alpha"
      ? "d3000000-0000-4000-8000-000000000001"
      : "d3000000-0000-4000-8000-000000000002";
    assert(documents.length > 0, `${name} can read their own synthetic evidence metadata`);
    assert(documents.every((row) => row.provider_id === expectedProvider), `${name} cannot read another provider's private evidence`);
  }
  const publicAfterPublish = await rows(anon,"listings","id,slug").then(items=>items.filter(item=>item.slug.startsWith("demo-")));
  assert.equal(publicAfterPublish.length,0,"even a locally approved demo listing stays hidden from anonymous discovery");
  console.log("Local RLS acceptance passed: independent food review, publication gate, local planner fixtures, public demo isolation, private review isolation and alpha/bravo account boundaries.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
