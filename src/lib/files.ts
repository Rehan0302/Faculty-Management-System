import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** Opens a private document with a short-lived signed link. */
export async function openAttachment(path: string) {
  const { data, error } = await supabase.storage.from("documents").createSignedUrl(path, 300);
  if (error || !data) {
    toast.error("Could not open the attachment");
    return;
  }
  window.open(data.signedUrl, "_blank", "noopener");
}
