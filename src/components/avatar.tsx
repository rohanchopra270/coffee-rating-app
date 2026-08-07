import { avatarColorForId, initialsFor } from "@/lib/avatar-color";

export function Avatar({
  userId,
  name,
  avatarUrl,
  size = 32,
}: {
  userId: string;
  name: string;
  avatarUrl?: string | null;
  size?: number;
}) {
  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={name}
        style={{ width: size, height: size }}
        className="flex-shrink-0 rounded-full object-cover"
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size, background: avatarColorForId(userId), fontSize: size * 0.4 }}
      className="flex flex-shrink-0 items-center justify-center rounded-full font-semibold text-background"
    >
      {initialsFor(name)}
    </div>
  );
}
