"use client";

import type { Map as LeafletMap } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { LocateIcon } from "@/components/icons";

// Close enough to tell neighbouring shopfronts apart.
const HERE_ZOOM = 18;
// Leaflet's own choice depends on distance and can run to several seconds.
const FLY = { duration: 0.5 };

const MESSAGES = {
  denied: "Location is off. Allow it for this site in your browser settings.",
  unavailable: "Couldn't find your location. Try again.",
};

type Coords = [number, number];

// Zooms to where the user is standing; a second tap goes back to the view they
// came from. Dragging the map away ends that pairing, so the next tap finds
// them again rather than jumping to a view they've forgotten.
//
// A precise GPS fix can take seconds, so it never holds up the zoom: the map
// moves on the best position available now (`known`, or a quick rough fix) and
// shifts over if the precise one turns out to differ.
export function LocateButton({
  map,
  known,
  onLocated,
}: {
  map: LeafletMap | null;
  /** The last position found on this screen, if any. */
  known: Coords | null;
  onLocated: (coords: Coords) => void;
}) {
  const [status, setStatus] = useState<"idle" | "locating" | "zoomed">("idle");
  const [problem, setProblem] = useState<keyof typeof MESSAGES | null>(null);
  const previousView = useRef<{ center: Coords; zoom: number } | null>(null);
  // Goes up whenever the user moves on, so a late fix from an earlier tap
  // can't drag the map back.
  const attempt = useRef(0);

  useEffect(() => {
    if (!map) return;
    const release = () => {
      attempt.current += 1;
      setStatus("idle");
    };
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
    const thisAttempt = ++attempt.current;

    if (status === "zoomed" && previousView.current) {
      map.flyTo(previousView.current.center, previousView.current.zoom, FLY);
      setStatus("idle");
      return;
    }

    const { lat, lng } = map.getCenter();
    previousView.current = { center: [lat, lng], zoom: map.getZoom() };
    let arrived = false;
    let precise = false;

    const goTo = (coords: Coords) => {
      if (attempt.current !== thisAttempt) return;
      onLocated(coords);
      if (!arrived) {
        arrived = true;
        setStatus("zoomed");
        map.flyTo(coords, HERE_ZOOM, FLY);
      } else if (map.distance(map.getCenter(), coords) > 10) {
        map.flyTo(coords, HERE_ZOOM, FLY);
      }
    };

    if (known) goTo(known);
    else setStatus("locating");

    if (!("geolocation" in navigator)) {
      if (!arrived) {
        setStatus("idle");
        setProblem("unavailable");
      }
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        precise = true;
        goTo([pos.coords.latitude, pos.coords.longitude]);
      },
      (err) => {
        if (arrived || attempt.current !== thisAttempt) return;
        setStatus("idle");
        setProblem(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable");
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 10_000 },
    );
    if (!known) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!precise) goTo([pos.coords.latitude, pos.coords.longitude]);
        },
        () => {}, // the precise request reports any failure
        { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
      );
    }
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
