"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { updateProfile } from "./actions";

type Initial = {
  displayName: string;
  homeCity: string | null;
  bio: string | null;
  goToOrder: string | null;
  avatarUrl: string | null;
};

export function ProfileEditForm({ userId, initial }: { userId: string; initial: Initial }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initial.displayName);
  const [homeCity, setHomeCity] = useState(initial.homeCity ?? "");
  const [bio, setBio] = useState(initial.bio ?? "");
  const [goToOrder, setGoToOrder] = useState(initial.goToOrder ?? "");
  const [avatarUrl, setAvatarUrl] = useState(initial.avatarUrl);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const handleAvatarChange = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    const supabase = createClient();
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${userId}/avatar.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(path, file, { contentType: file.type, upsert: true });
    setUploading(false);
    if (uploadError) {
      setError(uploadError.message);
      return;
    }
    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    // cache-bust so the new image shows immediately instead of a stale cached one
    setAvatarUrl(`${data.publicUrl}?t=${Date.now()}`);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    const result = await updateProfile({
      displayName,
      homeCity: homeCity.trim() || null,
      bio: bio.trim() || null,
      goToOrder: goToOrder.trim() || null,
      avatarUrl,
    });
    setSaving(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setSaved(true);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <Avatar userId={userId} name={displayName || "?"} avatarUrl={avatarUrl} size={64} />
        <label className="cursor-pointer text-sm text-foreground underline underline-offset-2">
          {uploading ? "Uploading…" : "Change photo"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleAvatarChange(e.target.files?.[0] ?? null)}
          />
        </label>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="display_name" className="text-sm font-medium text-foreground">
          Display name
        </label>
        <Input id="display_name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="home_city" className="text-sm font-medium text-foreground">
          Home city
        </label>
        <Input
          id="home_city"
          value={homeCity}
          onChange={(e) => setHomeCity(e.target.value)}
          placeholder="Optional"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="bio" className="text-sm font-medium text-foreground">
          Bio
        </label>
        <Input id="bio" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Optional, one short line" />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="go_to_order" className="text-sm font-medium text-foreground">
          Go-to order
        </label>
        <Input
          id="go_to_order"
          value={goToOrder}
          onChange={(e) => setGoToOrder(e.target.value)}
          placeholder="e.g. oat cortado (optional)"
        />
      </div>

      {error && <p className="text-sm text-rust">{error}</p>}
      {saved && <p className="text-sm text-moss">Saved.</p>}

      <Button type="button" disabled={saving || uploading} onClick={handleSave}>
        {saving ? "Saving…" : "Save changes"}
      </Button>
    </div>
  );
}
