"use client";

import type { Map as LeafletMap } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { LocateIcon } from "@/components/icons";

// Close enough to tell neighbouring shopfronts apart.
const HERE_ZOOM = 18;

const MESSAGES = {
  denied: "Location is off. Allow it for this site in your browser settings.",
  unavailable: "Couldn't find your location. Try again.",
};

// Zooms to where the user is standing; a second tap goes back to the view they
// came from. Dragging the map away ends that pairing, so the next tap finds
// them again rather than jumping to a view they've forgotten.
export function LocateButton({
  map,
  onLocated,
}: {
  map: LeafletMap | null;
  onLocated: (coords: [number, number]) => void;
}) {
  const [status, setStatus] = useState<"idle" | "locating" | "zoomed">("idle");
  const [problem, setProblem] = useState<keyof typeof MESSAGES | null>(null);
  const previousView = useRef<{ center: [number, number]; zoom: number } | null>(null);

  useEffect(() => {
    if (!map) return;
    const release = () => setStatus((s) => (s === "zoomed" ? "idle" : s));
    map.on("dragstart", release);
    return () => {
      map.off("dragstart", release);
    };
  }, [map]);

  useEffect(() => {
    if (!problem) return;
    const timer = setTimeout(() => setProblem(null), 5000);
    return () => clearTimeout(timer);
  }, [problem]);

  const handleClick = () => {
    if (!map || status === "locating") return;
    setProblem(null);

    if (status === "zoomed" && previousView.current) {
      map.flyTo(previousView.current.center, previousView.current.zoom);
      setStatus("idle");
      return;
    }
    if (!("geolocation" in navigator)) {
      setProblem("unavailable");
      return;
    }

    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        const { lat, lng } = map.getCenter();
        previousView.current = { center: [lat, lng], zoom: map.getZoom() };
        onLocated(coords);
        map.flyTo(coords, HERE_ZOOM);
        setStatus("zoomed");
      },
      (err) => {
        setStatus("idle");
        setProblem(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable");
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 10_000 },
    );
  };

  return (
    <>
      {problem && (
        <p
          role="alert"
          className="absolute bottom-full right-0 mb-3 w-60 rounded-2xl bg-foreground px-4 py-2.5 text-xs text-background shadow-lg"
        >
          {MESSAGES[problem]}
        </p>
      )}
      <button
        type="button"
        onClick={handleClick}
        aria-label={status === "zoomed" ? "Zoom back out" : "Zoom to my location"}
        aria-busy={status === "locating"}
        className={`flex h-14 w-14 items-center justify-center rounded-full border shadow-lg transition-colors ${
          status === "zoomed"
            ? "border-foreground bg-surface-sunken text-foreground"
            : "border-border bg-surface text-foreground"
        }`}
      >
        <LocateIcon className={`h-6 w-6 ${status === "locating" ? "animate-pulse" : ""}`} />
      </button>
    </>
  );
}
