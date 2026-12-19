"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

function optionalServiceDate(formData: FormData): string | null {
  const raw = String(formData.get("serviceDate") || "").trim();
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new Error("Choose a valid calendar date.");
  const parsed = new Date(raw + "T00:00:00.000Z");
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== raw) {
    throw new Error("Choose a valid calendar date.");
  }
  return raw;
}

export async function savePlace(formData: FormData) {
  const listingId = String(formData.get("listingId") || "");
  if (!/^[0-9a-f-]{36}$/i.test(listingId)) throw new Error("Invalid listing reference.");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fmember");
  const { error } = await supabase.from("saved_places").upsert(
    { user_id: user.id, listing_id: listingId },
    { onConflict: "user_id,listing_id", ignoreDuplicates: true }
  );
  if (error) throw new Error("Could not save this place. Please retry.");
  revalidatePath("/");
  revalidatePath("/member");
}

export async function createDay(formData: FormData) {
  const title = String(formData.get("title") || "My day")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80) || "My day";
  const serviceDate = optionalServiceDate(formData);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fmember");
  const { error } = await supabase.from("itineraries").insert({
    user_id: user.id,
    title,
    service_date: serviceDate
  });
  if (error) throw new Error("Could not create your day. Please retry.");
  revalidatePath("/member");
}

export async function updateDay(formData: FormData) {
  const itineraryId = String(formData.get("itineraryId") || "");
  if (!/^[0-9a-f-]{36}$/i.test(itineraryId)) throw new Error("Invalid day reference.");

  const title = String(formData.get("title") || "")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim();
  if (title.length < 2 || title.length > 80) {
    throw new Error("Use a day name between 2 and 80 characters.");
  }
  const serviceDate = optionalServiceDate(formData);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fmember");

  const { data: updated, error } = await supabase
    .from("itineraries")
    .update({ title, service_date: serviceDate, updated_at: new Date().toISOString() })
    .eq("id", itineraryId)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error || !updated) throw new Error("Could not update this day. Refresh and try again.");
  revalidatePath("/member");
}

export async function requestPrivacyAction(formData: FormData) {
  const type = String(formData.get("requestType") || "access");
  const allowed = new Set(["access", "export", "rectification", "erasure", "objection", "restriction", "portability", "complaint"]);
  if (!allowed.has(type)) throw new Error("Invalid request type.");
  const details = String(formData.get("details") || "").trim().slice(0, 3000);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fmember");
  const { error } = await supabase.from("privacy_requests").insert({ user_id: user.id, request_type: type, details, status: "received" });
  if (error) throw new Error("Could not submit your privacy request. Please retry.");
  revalidatePath("/member");
}

export async function createSupportCase(formData: FormData) {
  const subject = String(formData.get("subject") || "").trim().slice(0, 120);
  const message = String(formData.get("message") || "").trim().slice(0, 3000);
  if (subject.length < 3 || message.length < 10) throw new Error("Please add a subject and more detail.");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=%2Fmember");
  const { error } = await supabase.from("support_cases").insert({ user_id: user.id, category: "general", subject, message, status: "open" });
  if (error) throw new Error("Could not send your message. Please retry.");
  revalidatePath("/member");
}

type ProfileActionState = {
  status: "idle" | "success" | "error";
  message: string;
};

export async function updateProfileAction(
  _previousState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const displayName = String(formData.get("displayName") || "")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim();

  if (displayName.length < 2 || displayName.length > 80) {
    return { status: "error", message: "Use a display name between 2 and 80 characters." };
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return { status: "error", message: "Your session has expired. Sign in again before saving." };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .update({ display_name: displayName, updated_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .select("user_id")
    .maybeSingle();

  if (error || !profile) {
    return { status: "error", message: "We could not save your profile. Refresh the page and try again." };
  }

  revalidatePath("/member");
  return { status: "success", message: "Your profile has been updated." };
}
