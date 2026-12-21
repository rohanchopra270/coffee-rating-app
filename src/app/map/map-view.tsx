"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, startTransition, useEffect, useOptimistic, useRef, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, ZoomControl, useMap, useMapEvents } from "react-leaflet";
import { ClubFilter } from "@/components/club-filter";
import { PlusIcon } from "@/components/icons";
import { PeriodPicker } from "@/components/period-picker";
import { RatingTypeFilter } from "@/components/rating-type-filter";
import { beansBounds, beansKey } from "@/lib/map-bounds";
import { TILE_ATTRIBUTION, TILE_MAX_ZOOM, TILE_URL } from "@/lib/map-tiles";
import { periodToParams } from "@/lib/period-filter";
import { ratingColor } from "@/lib/rating-color";
import { LocateButton } from "./locate-button";
import type { CafeBean, ClubOption, EntrySummary, MapFilters } from "./types";

// Final fallback when GPS is denied and the profile has no home_city — London.
const DEFAULT_CENTER: [number, number] = [51.5074, -0.1278];

// Spec #beans "Photo orbit (zoomed-in map only)": plain beans below the
// threshold, up to 3 photo thumbnails above it, overflow collapses to "+N".
const ORBIT_ZOOM_THRESHOLD = 15;
const ORBIT_RADIUS_DEG = 0.00013;
const ORBIT_ANGLES = [90, 0, 270, 180]; // up, right, down, left — math convention, 0=east

function beanIcon(bean: CafeBean) {
  const filled = bean.avgRating !== null;
  const color = filled ? ratingColor(bean.avgRating as number) : "#B4B2A9";
  const label = filled ? Math.round(bean.avgRating as number).toString() : "";

  const html = `
    <div style="position:relative;width:34px;height:34px;">
      <svg width="34" height="34" viewBox="0 0 34 34">
        <ellipse cx="17" cy="17" rx="15" ry="11"
          fill="${filled ? color : "none"}"
          stroke="${filled ? "none" : color}"
          stroke-width="2.5"
          ${filled ? "" : 'stroke-dasharray="4 3"'}
          transform="rotate(-20 17 17)" />
        ${
          filled
            ? `<path d="M8 17 Q17 12 26 17" stroke="#FBFAF7" stroke-width="1.5" fill="none" transform="rotate(-20 17 17)" />`
            : ""
        }
      </svg>
      ${
        label
          ? // pointer-events:none so the score overlay doesn't swallow taps
            // meant for the bean underneath it. Black rather than the cream
            // #FBFAF7 used elsewhere for on-color text: this label sits
            // directly over the white crema-swirl path above, and two white
            // elements stacked were unreadable.
            `<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#2C2C2A;pointer-events:none;">${label}</span>`
          : ""
      }
    </div>
  `;

  return L.divIcon({ html, className: "", iconSize: [34, 34], iconAnchor: [17, 17] });
}

function hereIcon() {
  const html = `
    <div style="width:20px;height:20px;position:relative;">
      <div style="position:absolute;inset:-7px;border-radius:9999px;background:rgba(94,138,62,0.25);"></div>
      <div style="position:absolute;inset:0;border-radius:9999px;background:#5E8A3E;border:2px solid #FBFAF7;"></div>
    </div>
  `;
  return L.divIcon({ html, className: "", iconSize: [20, 20], iconAnchor: [10, 10] });
}

function thumbnailIcon(photoUrl: string, entryType: "coffee" | "pastry") {
  const badge = entryType === "coffee" ? "C" : "P";
  const html = `
    <div style="position:relative;width:26px;height:26px;">
      <img src="${photoUrl}" style="width:26px;height:26px;border-radius:9999px;object-fit:cover;border:2px solid #FBFAF7;box-shadow:0 1px 3px rgba(0,0,0,0.3);" />
      <span style="position:absolute;bottom:-3px;right:-3px;background:#2C2C2A;color:#FBFAF7;font-size:7px;font-weight:700;border-radius:9999px;width:13px;height:13px;display:flex;align-items:center;justify-content:center;border:1px solid #FBFAF7;">${badge}</span>
    </div>
  `;
  return L.divIcon({ html, className: "", iconSize: [26, 26], iconAnchor: [13, 13] });
}

function overflowIcon(count: number) {
  const html = `<div style="width:26px;height:26px;border-radius:9999px;background:#2C2C2A;color:#FBFAF7;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;border:2px solid #FBFAF7;box-shadow:0 1px 3px rgba(0,0,0,0.3);">+${count}</div>`;
  return L.divIcon({ html, className: "", iconSize: [26, 26], iconAnchor: [13, 13] });
}

// Fixed-degree offset around a center point, corrected for longitude
// compression at the given latitude so the ring looks circular rather than
// squished. Not zoom-responsive — at zoom levels beyond the orbit threshold
// the ring simply covers more screen pixels, which reads as the beans
// spreading apart as you zoom in further, not as a bug.
function orbitPosition(lat: number, lng: number, angleDeg: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  const dLat = ORBIT_RADIUS_DEG * Math.sin(rad);
  const dLng = (ORBIT_RADIUS_DEG * Math.cos(rad)) / Math.cos((lat * Math.PI) / 180);
  return [lat + dLat, lng + dLng];
}

function FlyTo({ target }: { target: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, 14);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return null;
}

// Frame the map on whatever beans are currently shown.
//
// This is what guarantees your entries are on screen. Previously the
// viewport came only from GPS, then a geocode of home_city, then a
// hardcoded London default — so a denied location permission or a failed
// geocode left the map over London while the beans sat in Bristol. Because
// the two cities share a latitude and differ only in longitude, that looked
// like a working map with no entries on it rather than like an error.
//
// Re-runs when the *set* of beans changes (i.e. the filter changed), so
// switching chips re-frames rather than stranding you over the last view's
// area — but not on unrelated re-renders, which would fight panning.
function FitToBeans({ beans }: { beans: CafeBean[] }) {
  const map = useMap();
  const key = beansKey(beans.map((b) => b.cafeId));

  useEffect(() => {
    const bounds = beansBounds(beans.map((b) => ({ lat: b.lat, lng: b.lng })));
    if (!bounds) return;
    // maxZoom stops a single bean (or several at one cafe) slamming to
    // maximum zoom, where you lose all sense of where you are.
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return null;
}

function ZoomWatcher({ onZoom }: { onZoom: (zoom: number) => void }) {
  const map = useMapEvents({
    zoomend: () => onZoom(map.getZoom()),
  });
  useEffect(() => {
    onZoom(map.getZoom());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

// Kept in step with the .long-press-ring animation in globals.css, so the
// ring finishes exactly as the bean drops.
const LONG_PRESS_MS = 500;
// A finger never holds perfectly still. Beyond this the press is a pan, not
// a hold, and the map should scroll instead of dropping a pin.
const LONG_PRESS_TOLERANCE_PX = 12;

// Long-press anywhere on the map to drop a bean there (spec #entry-flow
// "locate the cafe").
//
// This deliberately does NOT ride on Leaflet's `contextmenu` alone, which is
// what the first version did. Leaflet only synthesises contextmenu from a
// touch hold when `tapHold` is on, and that option defaults to
// `Browser.touchNative && Browser.safari && Browser.mobile` — mobile Safari
// and nothing else — so on most touch devices the gesture had no
// implementation at all. Owning it with pointer events makes it identical
// across iOS, Android and desktop, and lets the press give feedback while
// it's being held rather than only at the end.
//
// contextmenu is still handled, for two reasons: a desktop right-click
// should drop a bean, and the browser's own menu must be suppressed over the
// map. `suppressUntil` stops the platform's native long-press contextmenu
// (Android) or Leaflet's synthetic one (iOS) firing a second drop right
// after ours.
function LongPressToDropBean({
  onDrop,
  onHoldChange,
}: {
  onDrop: (lat: number, lng: number) => void;
  onHoldChange: (point: { x: number; y: number } | null) => void;
}) {
  const map = useMap();
  // Refs, so re-subscribing isn't tied to the parent's render cycle — the
  // listeners attach once per map instance and always see current callbacks.
  // Seeded with the initial values and refreshed in an effect rather than
  // during render, which react-hooks/refs rightly rejects.
  const onDropRef = useRef(onDrop);
  const onHoldChangeRef = useRef(onHoldChange);
  useEffect(() => {
    onDropRef.current = onDrop;
    onHoldChangeRef.current = onHoldChange;
  }, [onDrop, onHoldChange]);

  useEffect(() => {
    const container = map.getContainer();
    let timer: ReturnType<typeof setTimeout> | null = null;
    let start: { x: number; y: number } | null = null;
    let suppressUntil = 0;

    const toLatLng = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      return map.containerPointToLatLng(L.point(clientX - rect.left, clientY - rect.top));
    };

    const cancel = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      start = null;
      onHoldChangeRef.current(null);
    };

    const onPointerDown = (e: PointerEvent) => {
      // Right-click has its own route via contextmenu below.
      if (e.pointerType === "mouse" && e.button !== 0) return;
      // A press that lands on a bean, a popup or a zoom control belongs to
      // that thing, not to the map underneath it.
      if ((e.target as Element | null)?.closest?.(".leaflet-marker-icon, .leaflet-popup, .leaflet-control"))
        return;

      cancel();
      start = { x: e.clientX, y: e.clientY };
      onHoldChangeRef.current(start);

      timer = setTimeout(() => {
        const point = start;
        cancel();
        if (!point) return;
        suppressUntil = Date.now() + 1000;
        const latlng = toLatLng(point.x, point.y);
        onDropRef.current(latlng.lat, latlng.lng);
      }, LONG_PRESS_MS);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!start) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > LONG_PRESS_TOLERANCE_PX) cancel();
    };

    const onContextMenu = (e: MouseEvent) => {
      // Unconditional: the browser's own menu should never open over the
      // map, whether or not this press produced a drop.
      e.preventDefault();
      if (Date.now() < suppressUntil) return;
      const latlng = toLatLng(e.clientX, e.clientY);
      onDropRef.current(latlng.lat, latlng.lng);
    };

    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerup", cancel);
    container.addEventListener("pointercancel", cancel);
    container.addEventListener("pointerleave", cancel);
    container.addEventListener("contextmenu", onContextMenu);
    // Leaflet's own drag start means this is a pan, not a hold.
    map.on("movestart", cancel);

    return () => {
      cancel();
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerup", cancel);
      container.removeEventListener("pointercancel", cancel);
      container.removeEventListener("pointerleave", cancel);
      container.removeEventListener("contextmenu", onContextMenu);
      map.off("movestart", cancel);
    };
  }, [map]);

  return null;
}

async function geocode(query: string): Promise<[number, number] | null> {
  try {
    // Nominatim's usage policy caps this at ~1 req/sec, fine for a
    // two-person app; swap for a keyed geocoder if usage grows.
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`,
    );
    const data = (await res.json()) as { lat: string; lon: string }[];
    if (data[0]) return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
  } catch {
    // network/parse failure — caller falls back
  }
  return null;
}

export function MapView({
  beans,
  clubs,
  homeCity,
  filters: savedFilters,
  justSaved,
}: {
  beans: CafeBean[];
  clubs: ClubOption[];
  homeCity: string | null;
  filters: MapFilters;
  justSaved: boolean;
}) {
  const router = useRouter();
  // Applying a filter is a server round trip. Showing the choice immediately
  // is what tells the user their tap landed.
  const [filters, showFilters] = useOptimistic(savedFilters);
  const [map, setMap] = useState<L.Map | null>(null);
  const [here, setHere] = useState<[number, number] | null>(null);
  const [center, setCenter] = useState<[number, number] | null>(null);
  const [citySearch, setCitySearch] = useState("");
  const [flyTarget, setFlyTarget] = useState<[number, number] | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showSavedToast, setShowSavedToast] = useState(justSaved);
  const [zoom, setZoom] = useState(13);
  const [holdPoint, setHoldPoint] = useState<{ x: number; y: number } | null>(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (!justSaved) return;
    const timer = setTimeout(() => setShowSavedToast(false), 4000);
    return () => clearTimeout(timer);
  }, [justSaved]);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const fallbackToHomeCity = async () => {
      if (homeCity) {
        const coords = await geocode(homeCity);
        if (coords) {
          setCenter(coords);
          return;
        }
      }
      setCenter(DEFAULT_CENTER);
    };

    if (!("geolocation" in navigator)) {
      void fallbackToHomeCity();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        setHere(coords);
        setCenter(coords);
      },
      () => {
        void fallbackToHomeCity();
      },
      { timeout: 8000 },
    );
  }, [homeCity]);

  const updateFilters = (next: Partial<MapFilters>) => {
    const merged = { ...filters, ...next };
    const { period, periodValue } = periodToParams(merged.period);
    const qs = new URLSearchParams({
      club: merged.club,
      minRating: String(merged.minRating),
      maxRating: String(merged.maxRating),
      type: merged.type,
      period,
      ...(periodValue ? { periodValue } : {}),
    });
    startTransition(() => {
      showFilters(merged);
      router.push(`/?${qs.toString()}`);
    });
  };

  const handleCitySearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!citySearch.trim()) return;
    const coords = await geocode(citySearch.trim());
    if (coords) setFlyTarget(coords);
  };

  const showOrbit = zoom >= ORBIT_ZOOM_THRESHOLD;

  // MapContainer reads `center` once, at mount, and ignores later changes —
  // only FitToBeans/FlyTo move it afterwards. Seeding it from the beans (which
  // arrive as server props, so they're available immediately) means the very
  // first painted frame is already over the user's entries, instead of
  // showing London for however long geolocation takes to resolve.
  const initialCenter: [number, number] = beans.length
    ? [beans[0].lat, beans[0].lng]
    : (center ?? DEFAULT_CENTER);

  return (
    // data-zoom mirrors Leaflet's live zoom into the DOM. The photo orbit is
    // zoom-gated, and its browser tests previously assumed the map started at
    // a fixed zoom — an assumption that silently broke the moment the
    // viewport started being fitted to the beans. Reading the real value
    // keeps those tests honest about what the map is actually doing.
    <div className="relative flex-1" data-zoom={zoom}>
      {showSavedToast && (
        <div className="absolute inset-x-0 top-3 z-[1100] flex justify-center">
          <div className="rounded-full bg-foreground px-4 py-1.5 text-xs font-medium text-background shadow-lg">
            Added to your collection
          </div>
        </div>
      )}

      {/* The overlay itself ignores touches, so gaps between controls belong to
          the map; each control opts back in. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex flex-col gap-2 p-3 *:pointer-events-auto">
        <ClubFilter clubs={clubs} value={filters.club} onChange={(club) => updateFilters({ club })}>
          <Link
            href="/clubs"
            aria-label="Create or join a club"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-sunken text-foreground shadow-sm"
          >
            <PlusIcon className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className="ml-auto min-h-9 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-foreground shadow-sm"
          >
            Filters
          </button>
        </ClubFilter>

        <form onSubmit={handleCitySearch} className="flex items-center gap-2">
          <input
            value={citySearch}
            onChange={(e) => setCitySearch(e.target.value)}
            placeholder="Jump to a city…"
            className="w-full max-w-xs rounded-full border border-border bg-surface px-4 py-1.5 text-sm text-foreground shadow-sm focus:outline-none"
          />
          {/* Long-press is invisible without a prompt; this is the only cue
              that the gesture exists. Shown on touch too, not just at sm: and
              up — the phone is where the gesture is the primary way to add a
              bean, so hiding the hint there was exactly backwards. */}
          <span className="whitespace-nowrap rounded-full bg-surface/90 px-2.5 py-1 text-[11px] text-muted shadow-sm">
            <span className="sm:hidden">Hold to drop a bean</span>
            <span className="hidden sm:inline">Long-press the map to drop a bean</span>
          </span>
        </form>

        {filtersOpen && (
          <>
            <RatingTypeFilter
              minRating={filters.minRating}
              maxRating={filters.maxRating}
              type={filters.type}
              onChange={updateFilters}
            />
            <PeriodPicker value={filters.period} onChange={(period) => updateFilters({ period })} />
          </>
        )}
      </div>

      {/* `absolute inset-0` rather than `h-full`: this wrapper is a flex item
          whose height chain traces back to `min-height` on <body>, so a
          percentage height does not resolve and Leaflet collapses to ~18px —
          an invisible map. Absolute positioning against the `relative`
          wrapper sidesteps percentage resolution entirely. */}
      {/* zoomControl={false} + an explicit bottom-left ZoomControl: Leaflet
          puts its default control at top-left, directly underneath the club
          chips and search field, so taps meant for the map landed on +/−
          instead. */}
      {/* tapHold off: LongPressToDropBean owns the gesture on every platform
          now, and leaving Leaflet's mobile-Safari-only version on would fire
          a second synthetic contextmenu just after ours. */}
      <MapContainer
        ref={setMap}
        center={initialCenter}
        zoom={13}
        className="absolute inset-0"
        scrollWheelZoom
        zoomControl={false}
        tapHold={false}
      >
        <TileLayer
          attribution={TILE_ATTRIBUTION}
          url={TILE_URL}
          maxZoom={TILE_MAX_ZOOM}
        />
        <ZoomControl position="bottomleft" />
        {/* Priority order matters. Beans win: if there's anything to show,
            the viewport frames it. GPS/home-city only decide the view when
            there are no beans to frame — otherwise a slow location fix
            would drag the map off the user's entries seconds after load.
            An explicit jump-to-city search always wins, since that's the
            user asking to go somewhere. */}
        <FitToBeans beans={beans} />
        {beans.length === 0 && <FlyTo target={center} />}
        <FlyTo target={flyTarget} />
        <ZoomWatcher onZoom={setZoom} />
        <LongPressToDropBean
          onDrop={(lat, lng) => router.push(`/entries/new?lat=${lat}&lng=${lng}`)}
          onHoldChange={setHoldPoint}
        />

        {here && <Marker position={here} icon={hereIcon()} interactive={false} />}

        {beans.map((bean) => {
          const photoEntries: (EntrySummary & { photoUrl: string })[] = showOrbit
            ? bean.entries.filter((e): e is EntrySummary & { photoUrl: string } => e.photoUrl !== null)
            : [];
          const orbitEntries = photoEntries.slice(0, 3);
          const overflowCount = photoEntries.length - orbitEntries.length;

          return (
            <div key={bean.cafeId}>
              <Marker position={[bean.lat, bean.lng]} icon={beanIcon(bean)}>
                <Popup>
                  <div className="min-w-[200px]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold">{bean.name}</p>
                      <Link href={`/cafes/${bean.cafeId}`} className="text-xs text-rust underline">
                        View
                      </Link>
                    </div>
                    {bean.entries.length === 0 && bean.wishlist.length > 0 && (
                      <p className="mt-1 text-xs text-muted">On the wishlist</p>
                    )}
                    <ul className="mt-2 flex flex-col gap-1.5">
                      {bean.entries.map((e) => (
                        <li key={e.id} className="flex items-center gap-2 text-sm">
                          {e.photoUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={e.photoUrl}
                              alt={e.itemName}
                              className="h-8 w-8 flex-shrink-0 rounded-md object-cover"
                            />
                          )}
                          <span>
                            <span className="font-medium">{e.rating}</span> · {e.itemName}
                            <span className="text-xs text-muted"> — {e.authorName}</span>
                          </span>
                        </li>
                      ))}
                      {bean.wishlist.map((w) => (
                        <li key={w.id} className="text-xs text-muted">
                          {w.authorName} added this to the wishlist{w.note ? `: "${w.note}"` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                </Popup>
              </Marker>

              {orbitEntries.map((e, i) => (
                <Marker
                  key={e.id}
                  position={orbitPosition(bean.lat, bean.lng, ORBIT_ANGLES[i])}
                  icon={thumbnailIcon(e.photoUrl, e.entryType)}
                  eventHandlers={{ click: () => router.push(`/cafes/${bean.cafeId}#entry-${e.id}`) }}
                />
              ))}
              {overflowCount > 0 && (
                <Marker
                  position={orbitPosition(bean.lat, bean.lng, ORBIT_ANGLES[orbitEntries.length])}
                  icon={overflowIcon(overflowCount)}
                  eventHandlers={{ click: () => router.push(`/cafes/${bean.cafeId}`) }}
                />
              )}
            </div>
          );
        })}
      </MapContainer>

      {/* Held-press feedback, positioned against the viewport because the
          coordinates come straight off the pointer event. pointer-events-none
          so it never intercepts the gesture it's reporting on. */}
      {holdPoint && (
        <div
          aria-hidden
          className="long-press-ring pointer-events-none fixed z-[1200] h-14 w-14 rounded-full border-[3px] border-rust"
          style={{ left: holdPoint.x, top: holdPoint.y }}
        />
      )}

      <div className="absolute bottom-6 right-6 z-[1000] flex gap-3">
        <LocateButton map={map} known={here} onLocated={setHere} />
        <Link
          href="/entries/new"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-foreground text-background shadow-lg"
          aria-label="Add coffee"
        >
          <PlusIcon className="h-6 w-6" />
        </Link>
      </div>
    </div>
  );
}
