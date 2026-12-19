import { createClient } from "@/lib/supabase/server";
import { SiteHeader } from "@/components/site-header";

export async function SiteHeaderServer() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return <SiteHeader initiallySignedIn={Boolean(user)} />;
}
