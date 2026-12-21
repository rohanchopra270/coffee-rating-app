import { createClient } from "@/lib/supabase/client";

type UploadResult = { path: string } | { error: string };

/** Uploads into the signed-in user's own folder, the only place they may write. */
export async function uploadPhoto(
  bucket: "entry-photos" | "avatars",
  file: File,
  { name, replace = false }: { name?: string; replace?: boolean } = {},
): Promise<UploadResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You've been signed out. Sign in and try again." };
  // The database refuses these too; this is so the message makes sense.
  if (user.is_anonymous) return { error: "Photo uploads are switched off in the demo." };

  const ext = file.name.split(".").pop() || "jpg";
  const path = `${user.id}/${name ?? crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { contentType: file.type, upsert: replace });
  return error ? { error: error.message } : { path };
}
