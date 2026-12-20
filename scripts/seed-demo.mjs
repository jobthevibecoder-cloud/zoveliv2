import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const confirmed = process.argv.includes("--confirm-local-demo-seed");
const url = process.env.LOCAL_SUPABASE_URL;
const serviceKey = process.env.LOCAL_SUPABASE_SERVICE_ROLE_KEY;
const seedSecret = process.env.DEMO_SEED_SECRET;

if (!confirmed) throw new Error("Refusing to seed. Re-run with --confirm-local-demo-seed.");
if (!url || !serviceKey || !seedSecret || seedSecret.length < 24) {
  throw new Error("Set LOCAL_SUPABASE_URL, LOCAL_SUPABASE_SERVICE_ROLE_KEY and a DEMO_SEED_SECRET of at least 24 characters.");
}
const parsed = new URL(url);
if (!["localhost", "127.0.0.1", "::1"].includes(parsed.hostname) || parsed.port !== "54321") {
  throw new Error("Safety stop: demo fixtures may only be seeded into local Supabase at localhost:54321.");
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const accountKeys = ["admin", "alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "traveller"];
const providerIds = {
  alpha: "d3000000-0000-4000-8000-000000000001",
  bravo: "d3000000-0000-4000-8000-000000000002",
  charlie: "d3000000-0000-4000-8000-000000000003",
  delta: "d3000000-0000-4000-8000-000000000004",
  echo: "d3000000-0000-4000-8000-000000000005",
  foxtrot: "d3000000-0000-4000-8000-000000000006",
};
const listingIds = {
  alpha: "d4000000-0000-4000-8000-000000000001",
  bravo: "d4000000-0000-4000-8000-000000000002",
  charliePending: "d4000000-0000-4000-8000-000000000003",
  charliePublishedDemo: "d4000000-0000-4000-8000-000000000004",
  delta: "d4000000-0000-4000-8000-000000000005",
  echo: "d4000000-0000-4000-8000-000000000006",
  foxtrot: "d4000000-0000-4000-8000-000000000007",
};
const now = new Date();
const iso = (days) => new Date(now.getTime() + days * 86400000).toISOString();
const day = (days) => new Date(now.getTime() + days * 86400000).toISOString().slice(0, 10);
const emailFor = (key) => `demo-${key}@demo.zoveli.invalid`;
const passwordFor = (email) => createHash("sha256").update(`${seedSecret}:${email}`).digest("hex").slice(0, 32) + "Aa1!";
const users = {};

async function ensureUsers() {
  const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;
  const existing = new Map((data.users || []).map((u) => [u.email, u]));
  for (const key of accountKeys) {
    const email = emailFor(key);
    let user = existing.get(email);
    if (!user) {
      const created = await supabase.auth.admin.createUser({
        email,
        password: passwordFor(email),
        email_confirm: true,
        user_metadata: { display_name: `DEMO ${key[0].toUpperCase() + key.slice(1)}`, demo: true },
      });
      if (created.error) throw created.error;
      user = created.data.user;
    } else {
      const updated = await supabase.auth.admin.updateUserById(user.id, { password: passwordFor(email) });
      if (updated.error) throw updated.error;
      user = updated.data.user;
    }
    if (!user?.id) throw new Error(`Could not resolve local demo Auth user ${email}`);
    users[key] = { id: user.id, email };
    console.log(`DEMO account ${key}: ${email} / ${passwordFor(email)}`);
  }
}

async function upsert(table, rows, onConflict = "id") {
  const { error } = await supabase.from(table).upsert(rows, { onConflict });
  if (error) throw new Error(`Seed failed for ${table}: ${error.message}`);
}

function demoPdf() {
  const stream = "BT /F1 22 Tf 52 700 Td (DEMO ONLY - SYNTHETIC TEST DOCUMENT) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf);
}

async function uploadEvidence(providerKey, documentType, status, submissionId, expiresOn = day(365)) {
  const providerId = providerIds[providerKey];
  const user = users[providerKey];
  const filename = `DEMO-only-${providerKey}-${documentType}.pdf`;
  const path = `demo/${providerId}/${documentType}.pdf`;
  const bytes = demoPdf();
  const { error: uploadError } = await supabase.storage.from("provider-verification").upload(path, bytes, {
    contentType: "application/pdf",
    upsert: true,
  });
  if (uploadError) throw new Error(`Local evidence upload failed: ${uploadError.message}`);
  const documentId = `d6000000-0000-4000-8000-${String(Object.keys(providerIds).indexOf(providerKey) * 10 + (documentType === "identity" ? 1 : 2)).padStart(12, "0")}`;
  await upsert("provider_verification_documents", [{
    id: documentId, submission_id: submissionId, provider_id: providerId,
    uploaded_by: user.id, document_type: documentType, storage_path: path,
    original_filename: filename, mime_type: "application/pdf", file_size_bytes: bytes.length,
    issuing_authority: "DEMO TEST AUTHORITY", document_reference_last4: "0000",
    issued_on: day(-30), expires_on: expiresOn, review_status: status,
    review_message: status === "rejected" ? "DEMO: synthetic document rejected to test resubmission." : null,
    reviewed_by: status === "pending" ? null : users.admin.id,
    reviewed_at: status === "pending" ? null : iso(-1),
  }]);
}

async function main() {
  await ensureUsers();
  await upsert("profiles", Object.entries(users).map(([key, user]) => ({
    user_id: user.id, email: user.email, display_name: `DEMO ${key}`,
  })), "user_id");
  const roles = [{ user_id: users.admin.id, role: "admin", granted_by: users.admin.id }];
  for (const key of ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot"]) {
    roles.push({ user_id: users[key].id, role: "provider", granted_by: users.admin.id });
  }
  await upsert("user_roles", roles, "user_id,role");

  const providerStates = {
    alpha: ["pending_review", "submitted", "clear", 1],
    bravo: ["pending_review", "needs_information", "clear", 1],
    charlie: ["verified", "verified", "clear", 1],
    delta: ["suspended", "suspended", "suspended", 1],
    echo: ["draft", "not_submitted", "clear", 0],
    foxtrot: ["pending_review", "expired", "clear", 1],
  };
  const providers = Object.entries(providerStates).map(([key, [status, verification, compliance, version]]) => ({
    id: providerIds[key],
    legal_name: `DEMO ${key[0].toUpperCase() + key.slice(1)} Food Services Ltd`,
    public_name: `DEMO ${key[0].toUpperCase() + key.slice(1)} Kitchen`,
    country_code: "KE", region: "DEMO Region", city: "DEMO City",
    contact_email: emailFor(key), contact_phone: "+00000000000",
    status, verified_at: verification === "verified" ? iso(-10) : null,
    verification_status: verification,
    verification_submitted_at: version ? iso(-3) : null,
    verification_reviewed_at: ["verified", "needs_information", "rejected", "expired", "suspended"].includes(verification) ? iso(-1) : null,
    verification_reviewed_by: verification === "submitted" || verification === "not_submitted" ? null : users.admin.id,
    verification_message: verification === "needs_information" ? "DEMO: please provide a clearer synthetic business permit." : null,
    verification_expires_at: verification === "expired" ? iso(-2) : verification === "verified" ? iso(365) : null,
    verification_version: version, compliance_status: compliance,
  }));
  await upsert("providers", providers);

  await upsert("provider_memberships", Object.entries(providerIds).map(([key, provider_id]) => ({
    provider_id, user_id: users[key].id, membership_role: "owner",
  })), "provider_id,user_id");

  const applicationStatuses = {
    alpha: "pending_review", bravo: "needs_information", charlie: "approved",
    delta: "rejected", echo: "pending_review", foxtrot: "approved",
  };
  await upsert("provider_applications", Object.entries(applicationStatuses).map(([key, status]) => ({
    id: `d5000000-0000-4000-8000-${String(Object.keys(providerIds).indexOf(key) + 1).padStart(12, "0")}`,
    applicant_user_id: users[key].id, legal_name: `DEMO ${key} Food Services Ltd`,
    public_name: `DEMO ${key[0].toUpperCase() + key.slice(1)} Kitchen`, country_code: "KE",
    region: "DEMO Region", city: "DEMO City", contact_email: emailFor(key),
    contact_phone: "+00000000000", business_summary: "DEMO synthetic provider application for isolated workflow testing.",
    status, terms_version: "provider-terms-v1", terms_accepted_at: iso(-4),
    review_message: status === "needs_information" ? "DEMO: attach a readable synthetic operating permit." : null,
    reviewed_at: status === "pending_review" ? null : iso(-2),
    reviewed_by: status === "pending_review" ? null : users.admin.id,
    provider_id: ["approved"].includes(status) ? providerIds[key] : null,
    provisioned_at: status === "approved" ? iso(-1) : null,
    provisioned_by: status === "approved" ? users.admin.id : null,
  })));

  const listings = [
    { id: listingIds.alpha, provider_id: providerIds.alpha, slug: "demo-alpha-draft", title: "DEMO Alpha Draft Listing", status: "draft", published_at: null },
    { id: listingIds.bravo, provider_id: providerIds.bravo, slug: "demo-bravo-needs-changes", title: "DEMO Bravo Changes Requested", status: "needs_changes", published_at: null },
    { id: listingIds.charliePending, provider_id: providerIds.charlie, slug: "demo-charlie-pending-review", title: "DEMO Charlie Awaiting Review", status: "pending_review", published_at: null },
    { id: listingIds.charliePublishedDemo, provider_id: providerIds.charlie, slug: "demo-charlie-published-fixture", title: "DEMO Charlie Published Fixture", status: "published", published_at: iso(-1) },
    { id: listingIds.delta, provider_id: providerIds.delta, slug: "demo-delta-hidden", title: "DEMO Delta Hidden Listing", status: "hidden", published_at: null },
    { id: listingIds.echo, provider_id: providerIds.echo, slug: "demo-echo-rejected", title: "DEMO Echo Rejected Listing", status: "rejected", published_at: null },
    { id: listingIds.foxtrot, provider_id: providerIds.foxtrot, slug: "demo-foxtrot-archived", title: "DEMO Foxtrot Archived Listing", status: "archived", published_at: null },
  ].map((row) => ({
    ...row, vertical: "food", description: "DEMO ONLY — synthetic record for local acceptance tests.",
    country_code: "KE", region: "DEMO Region", city: "DEMO City", address: "DEMO TEST LOCATION",
    currency: "KES", price_from_minor: 25000, is_demo: true,
  }));
  await upsert("listings", listings);
  await upsert("food_listing_details", listings.map((listing,index)=>({
    listing_id:listing.id,
    category:["street_food","restaurant","cafe","bakery","market","food_experience","local_specialty"][index%7],
    tags:["DEMO only","synthetic fixture"],
    dietary_tags:index===2?["DEMO vegetarian option"]:[],
    menu_summary:"DEMO ONLY — synthetic menu for local day-planner acceptance.",
    opening_hours:{mon:[{open:"08:00",close:"18:00"}],tue:[{open:"08:00",close:"18:00"}],wed:[{open:"08:00",close:"18:00"}],thu:[{open:"08:00",close:"18:00"}],fri:[{open:"08:00",close:"18:00"}],sat:[{open:"09:00",close:"16:00"}],sun:{closed:true}},
    average_visit_minutes:60+(index%3)*15,
    latitude:-1.286389+index*0.001,
    longitude:36.817223+index*0.001,
    price_level:(index%4)+1,
    booking_required:index===5,
    last_confirmed_at:null,
  })), "listing_id");

  const submissionIds = {
    alpha: "d7000000-0000-4000-8000-000000000001",
    bravo: "d7000000-0000-4000-8000-000000000002",
    charlie: "d7000000-0000-4000-8000-000000000003",
    delta: "d7000000-0000-4000-8000-000000000004",
    foxtrot: "d7000000-0000-4000-8000-000000000005",
  };
  const submissionStates = { alpha: "submitted", bravo: "needs_information", charlie: "verified", delta: "rejected", foxtrot: "verified" };
  await upsert("provider_verification_submissions", Object.entries(submissionStates).map(([key, status], index) => ({
    id: submissionIds[key], provider_id: providerIds[key], submitted_by: users[key].id,
    version: 1, business_type: "sole_proprietor", representative_name: `DEMO ${key}`,
    representative_role: "owner", business_registration_number: `DEMO-REG-${index + 1}`,
    operating_address: "DEMO TEST ADDRESS", operating_summary: "Synthetic local-only provider profile used to validate the trust workflow.",
    declaration_accepted_at: iso(-3), status, review_message: status === "needs_information" ? "DEMO: provide clearer permit evidence." : null,
    reviewed_by: status === "submitted" ? null : users.admin.id,
    reviewed_at: status === "submitted" ? null : iso(-1),
    verified_until: key === "foxtrot" ? iso(-2) : status === "verified" ? iso(365) : null,
  })));

  await uploadEvidence("alpha", "identity", "pending", submissionIds.alpha);
  await uploadEvidence("bravo", "identity", "accepted", submissionIds.bravo);
  await uploadEvidence("bravo", "business_registration", "rejected", submissionIds.bravo);
  await uploadEvidence("charlie", "identity", "accepted", submissionIds.charlie);
  await uploadEvidence("charlie", "business_registration", "accepted", submissionIds.charlie);
  await uploadEvidence("delta", "identity", "accepted", submissionIds.delta);
  await uploadEvidence("delta", "business_registration", "accepted", submissionIds.delta);
  await uploadEvidence("foxtrot", "identity", "accepted", submissionIds.foxtrot, day(-2));
  await uploadEvidence("foxtrot", "business_registration", "accepted", submissionIds.foxtrot, day(-2));

  await upsert("provider_trust_public", [{
    provider_id: providerIds.charlie, badge_status: "verified", verified_at: iso(-10),
    verified_until: iso(365), last_inspected_at: iso(-5), updated_at: iso(-1),
  }], "provider_id");
  await upsert("provider_duplicate_flags", [{
    id: "d8000000-0000-4000-8000-000000000001",
    provider_id: providerIds.echo, matched_provider_id: providerIds.alpha,
    match_type: "business_name", match_value_hash: "d".repeat(64),
    status: "open", created_at: iso(-1),
  }]);
  await upsert("provider_inspections", [
    { id: "d9000000-0000-4000-8000-000000000001", provider_id: providerIds.charlie, inspection_type: "onsite", status: "passed", scheduled_at: iso(-8), completed_at: iso(-5), inspector_user_id: users.admin.id, findings: "DEMO: synthetic inspection passed.", next_review_at: iso(90) },
    { id: "d9000000-0000-4000-8000-000000000002", provider_id: providerIds.delta, inspection_type: "onsite", status: "failed", scheduled_at: iso(-4), completed_at: iso(-3), inspector_user_id: users.admin.id, findings: "DEMO: synthetic critical findings.", corrective_actions: "DEMO: remediation required." },
  ]);
  await upsert("provider_compliance_events", [{
    id: "da000000-0000-4000-8000-000000000001", provider_id: providerIds.delta,
    event_type: "inspection_failed", severity: "high", status: "open",
    summary: "DEMO: synthetic open compliance event for enforcement workflow.",
    due_at: iso(7), created_by: users.admin.id,
  }]);
  await upsert("provider_customer_reports", [{
    id: "db000000-0000-4000-8000-000000000001", provider_id: providerIds.delta,
    listing_id: listingIds.delta, reporter_user_id: users.traveller.id,
    category: "misleading_listing", description: "DEMO report: synthetic listing details are intentionally inaccurate for moderation testing.",
    status: "open", severity: "high",
  }]);
  await upsert("provider_verification_appeals", [{
    id: "dc000000-0000-4000-8000-000000000001", provider_id: providerIds.delta,
    submission_id: submissionIds.delta, appellant_user_id: users.delta.id,
    reason: "DEMO appeal: this synthetic application challenges a fictional rejection for workflow testing.",
    status: "submitted",
  }]);

  const itineraryId = "dd000000-0000-4000-8000-000000000001";
  const bookingId = "de000000-0000-4000-8000-000000000001";
  const bookingItemId = "df000000-0000-4000-8000-000000000001";
  await upsert("itineraries", [{
    id: itineraryId, user_id: users.traveller.id, title: "DEMO Local Food Day",
    service_date: day(7), currency: "KES", status: "draft",
  }]);
  await upsert("itinerary_items", [{
    id: "dd100000-0000-4000-8000-000000000001", itinerary_id: itineraryId,
    listing_id: listingIds.charliePublishedDemo, position: 0, quantity: 1,
    note: "DEMO: synthetic saved stop.",
  }]);
  await upsert("saved_places", [{ user_id: users.traveller.id, listing_id: listingIds.charliePublishedDemo }], "user_id,listing_id");
  await upsert("consent_receipts", [{
    id: "dd200000-0000-4000-8000-000000000001", user_id: users.traveller.id,
    purpose: "analytics", granted: false, notice_version: "DEMO-v1",
  }]);
  await upsert("privacy_requests", [{
    id: "dd300000-0000-4000-8000-000000000001", user_id: users.traveller.id,
    request_type: "export", details: "DEMO: synthetic privacy export request.", status: "received",
  }]);
  await upsert("support_cases", [{
    id: "dd400000-0000-4000-8000-000000000001", user_id: users.traveller.id,
    category: "general", subject: "DEMO support request",
    message: "DEMO: synthetic support case for local traveller workflow testing.", status: "open",
  }]);
  await upsert("bookings", [{
    id: bookingId, booking_reference: "DEMO-LOCAL-0001", user_id: users.traveller.id,
    itinerary_id: itineraryId, status: "completed", currency: "KES",
    subtotal_minor: 25000, fee_minor: 0, total_minor: 25000,
    service_date: day(-1), terms_version: "DEMO-booking-terms-v1",
  }]);
  await upsert("booking_items", [{
    id: bookingItemId, booking_id: bookingId, listing_id: listingIds.charliePublishedDemo,
    provider_id: providerIds.charlie, title_snapshot: "DEMO Charlie Published Fixture",
    quantity: 1, unit_price_minor: 25000, line_total_minor: 25000,
  }]);
  await upsert("payment_attempts", [{
    id: "df100000-0000-4000-8000-000000000001", booking_id: bookingId,
    provider: "demo_sandbox", provider_reference: "DEMO-SANDBOX-NO-REAL-CHARGE",
    status: "confirmed", amount_minor: 25000, currency: "KES",
    idempotency_key: "DEMO-LOCAL-PAYMENT-0001", confirmed_at: iso(-1),
  }]);
  await upsert("reviews", [{
    id: "df200000-0000-4000-8000-000000000001", booking_item_id: bookingItemId,
    user_id: users.traveller.id, listing_id: listingIds.charliePublishedDemo,
    rating: 5, body: "DEMO ONLY: synthetic review used to test eligibility and moderation.",
    status: "published",
  }]);

  console.log("Local DEMO fixture seed complete. All provider/listing/review records are synthetic; every listing has is_demo=true.");
  console.log("No real payment, booking fulfilment, payout or external processor call was made.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
