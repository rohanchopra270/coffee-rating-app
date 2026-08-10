import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { ratingColor } from "@/lib/rating-color";
import { relativeTime } from "@/lib/relative-time";
import type { ClubOption, EntryWithCafe, WishlistWithCafe } from "@/lib/coffee-data";

// An empty clubs list is a personal-only entry, visible to nobody but its
// author — show it as "My Map" rather than as no attribution at all. A
// shared entry may carry several club pills at once (spec #map "My Map").
function ShareBadges({ clubs }: { clubs: ClubOption[] }) {
  if (clubs.length === 0) {
    return <span className="rounded-full bg-surface-sunken px-2 py-0.5">My Map</span>;
  }
  return (
    <>
      {clubs.map((c) => (
        <span key={c.id} className="rounded-full bg-surface-sunken px-2 py-0.5">
          {c.name}
        </span>
      ))}
    </>
  );
}

export function EntryFeedItem({ entry }: { entry: EntryWithCafe }) {
  return (
    <li>
      <Link href={`/cafes/${entry.cafe.id}`} className="flex gap-3 p-4 hover:bg-surface-sunken">
        {entry.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={entry.photoUrl}
            alt={entry.itemName}
            className="h-12 w-12 flex-shrink-0 rounded-xl object-cover"
          />
        ) : (
          <div
            className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl text-sm font-bold text-background"
            style={{ background: ratingColor(entry.rating) }}
          >
            {entry.rating}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-medium text-foreground">{entry.cafe.name}</p>
            <span
              className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-background"
              style={{ background: ratingColor(entry.rating) }}
            >
              {entry.rating}
            </span>
          </div>
          <p className="truncate text-sm text-muted">{entry.itemName}</p>
          {entry.comment && <p className="mt-1 line-clamp-2 text-xs text-muted">{entry.comment}</p>}
          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
            <Avatar userId={entry.authorId} name={entry.authorName} avatarUrl={entry.authorAvatarUrl} size={16} />
            <span>{entry.authorName}</span>
            <span>·</span>
            <ShareBadges clubs={entry.clubs} />
            <span>·</span>
            <span>{relativeTime(entry.createdAt)}</span>
          </div>
        </div>
      </Link>
    </li>
  );
}

export function WishlistFeedItem({ item }: { item: WishlistWithCafe }) {
  return (
    <li>
      <Link href={`/cafes/${item.cafe.id}`} className="flex gap-3 p-4 hover:bg-surface-sunken">
        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl border-2 border-dashed border-stone" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">
            <span className="font-medium text-foreground">{item.authorName}</span> added{" "}
            <span className="font-medium text-foreground">{item.cafe.name}</span> to the wishlist
            {item.note ? ` — "${item.note}"` : ""}
          </p>
          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
            <Avatar userId={item.authorId} name={item.authorName} avatarUrl={item.authorAvatarUrl} size={16} />
            <ShareBadges clubs={item.clubs} />
            <span>·</span>
            <span>{relativeTime(item.createdAt)}</span>
          </div>
        </div>
      </Link>
    </li>
  );
}
