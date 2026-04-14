import { supabase } from "@/integrations/supabase/client";

export async function uploadFile(file: File, folder: string): Promise<{ path: string; error: string | null }> {
  const ext = file.name.split(".").pop();
  const fileName = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("documents").upload(fileName, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) return { path: "", error: error.message };
  return { path: fileName, error: null };
}

export function getFileUrl(path: string): string {
  const { data } = supabase.storage.from("documents").getPublicUrl(path);
  return data.publicUrl;
}

export async function getSignedUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from("documents").createSignedUrl(path, 3600);
  if (error) return null;
  return data.signedUrl;
}

export async function downloadFile(path: string): Promise<void> {
  const url = await getSignedUrl(path);
  if (url) window.open(url, "_blank");
}
