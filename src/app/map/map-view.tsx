"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { ratingColor } from "@/lib/rating-color";
import type { CafeBean, ClubOption, MapFilters } from "./types";

// Final fallback when GPS is denied and the profile has no home_city — London.
const DEFAULT_CENTER: [number, number] = [51.5074, -0.1278];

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
          ? `<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#FBFAF7;">${label}</span>`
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

function FlyTo({ target }: { target: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, 14);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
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
  filters,
  justSaved,
}: {
  beans: CafeBean[];
  clubs: ClubOption[];
  homeCity: string | null;
  filters: MapFilters;
  justSaved: boolean;
}) {
  const router = useRouter();
  const [here, setHere] = useState<[number, number] | null>(null);
  const [center, setCenter] = useState<[number, number] | null>(null);
  const [citySearch, setCitySearch] = useState("");
  const [flyTarget, setFlyTarget] = useState<[number, number] | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showSavedToast, setShowSavedToast] = useState(justSaved);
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
    const qs = new URLSearchParams({
      club: merged.club,
      minRating: String(merged.minRating),
      maxRating: String(merged.maxRating),
      type: merged.type,
    });
    router.push(`/?${qs.toString()}`);
  };

  const handleCitySearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!citySearch.trim()) return;
    const coords = await geocode(citySearch.trim());
    if (coords) setFlyTarget(coords);
  };

  return (
    <div className="relative flex-1">
      {showSavedToast && (
        <div className="absolute inset-x-0 top-3 z-[1100] flex justify-center">
          <div className="rounded-full bg-foreground px-4 py-1.5 text-xs font-medium text-background shadow-lg">
            Saved to the map
          </div>
        </div>
      )}

      <div className="absolute inset-x-0 top-0 z-[1000] flex flex-col gap-2 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Chip active={filters.club === "all"} onClick={() => updateFilters({ club: "all" })}>
            All clubs
          </Chip>
          {clubs.map((c) => (
            <Chip key={c.id} active={filters.club === c.id} onClick={() => updateFilters({ club: c.id })}>
              {c.name}
            </Chip>
          ))}
          <Link
            href="/clubs"
            className="rounded-full bg-surface-sunken px-3 py-1.5 text-xs font-medium text-foreground shadow-sm"
          >
            +
          </Link>
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className="ml-auto rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground shadow-sm"
          >
            Filters
          </button>
        </div>

        <form onSubmit={handleCitySearch} className="flex gap-2">
          <input
            value={citySearch}
            onChange={(e) => setCitySearch(e.target.value)}
            placeholder="Jump to a city…"
            className="w-full max-w-xs rounded-full border border-border bg-surface px-4 py-1.5 text-sm text-foreground shadow-sm focus:outline-none"
          />
        </form>

        {filtersOpen && (
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Rating range</p>
            <div className="mt-2 flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={10}
                value={filters.minRating}
                onChange={(e) =>
                  updateFilters({ minRating: Math.min(Number(e.target.value), filters.maxRating) })
                }
                className="w-full"
              />
              <input
                type="range"
                min={1}
                max={10}
                value={filters.maxRating}
                onChange={(e) =>
                  updateFilters({ maxRating: Math.max(Number(e.target.value), filters.minRating) })
                }
                className="w-full"
              />
            </div>
            <p className="mt-1 text-xs text-muted">
              {filters.minRating} – {filters.maxRating}
            </p>

            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Type</p>
            <div className="mt-2 flex gap-2">
              {(["all", "coffee", "pastry"] as const).map((t) => (
                <Chip key={t} active={filters.type === t} onClick={() => updateFilters({ type: t })}>
                  {t === "all" ? "Both" : t}
                </Chip>
              ))}
            </div>
          </div>
        )}
      </div>

      <MapContainer center={center ?? DEFAULT_CENTER} zoom={13} className="h-full w-full" scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FlyTo target={center} />
        <FlyTo target={flyTarget} />

        {here && <Marker position={here} icon={hereIcon()} interactive={false} />}

        {beans.map((bean) => (
          <Marker key={bean.cafeId} position={[bean.lat, bean.lng]} icon={beanIcon(bean)}>
            <Popup>
              <div className="min-w-[200px]">
                <p className="font-semibold">{bean.name}</p>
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
        ))}
      </MapContainer>

      <Link
        href="/entries/new"
        className="absolute bottom-6 right-6 z-[1000] flex h-14 w-14 items-center justify-center rounded-full bg-foreground text-2xl text-background shadow-lg"
        aria-label="Add coffee"
      >
        +
      </Link>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-xs font-medium shadow-sm transition-colors ${
        active ? "bg-foreground text-background" : "bg-surface-sunken text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
