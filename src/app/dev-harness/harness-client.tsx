"use client";

import { useState } from "react";
import { EditEntryForm } from "../entries/[id]/edit/edit-entry-form";
import { NearbyPanel, type NearbyState } from "../entries/new/nearby-panel";
import { Avatar } from "@/components/avatar";
import { Chip } from "@/components/chip";
import { ClubFilter } from "@/components/club-filter";
import { GrindingLoader } from "@/components/grinding-loader";
import { PeriodPicker } from "@/components/period-picker";
import { RatingDial } from "@/components/rating-dial";
import { RatingTypeFilter, type EntryTypeFilter } from "@/components/rating-type-filter";
import { ShareTargetPicker } from "@/components/share-target-picker";
import { periodLabel, type PeriodFilter } from "@/lib/period-filter";
import { useSubmitOnce } from "@/lib/use-submit-once";

export function DialHarness() {
  const [value, setValue] = useState(5);
  return (
    <section data-testid="dial-section">
      <h2>RatingDial</h2>
      <RatingDial value={value} onChange={setValue} />
      <output data-testid="dial-value">{value}</output>
    </section>
  );
}

export function ChipHarness() {
  const [active, setActive] = useState("all");
  return (
    <section data-testid="chip-section">
      <h2>Chips</h2>
      {["all", "club-a", "club-b"].map((id) => (
        <Chip key={id} active={active === id} onClick={() => setActive(id)}>
          {id}
        </Chip>
      ))}
      <output data-testid="chip-active">{active}</output>
    </section>
  );
}

export function FilterHarness() {
  const [state, setState] = useState<{ minRating: number; maxRating: number; type: EntryTypeFilter }>({
    minRating: 1,
    maxRating: 10,
    type: "all",
  });
  return (
    <section data-testid="filter-section">
      <h2>RatingTypeFilter</h2>
      <RatingTypeFilter
        minRating={state.minRating}
        maxRating={state.maxRating}
        type={state.type}
        onChange={(next) => setState((s) => ({ ...s, ...next }))}
      />
      <output data-testid="filter-state">{`${state.minRating}-${state.maxRating}-${state.type}`}</output>
    </section>
  );
}

export function PeriodHarness() {
  const [period, setPeriod] = useState<PeriodFilter>({ kind: "all" });
  return (
    <section data-testid="period-section">
      <h2>PeriodPicker</h2>
      <PeriodPicker value={period} onChange={setPeriod} />
      <output data-testid="period-label">{periodLabel(period)}</output>
    </section>
  );
}

export function ShareTargetHarness() {
  const clubs = [
    { id: "club-a", name: "Club A" },
    { id: "club-b", name: "Club B" },
  ];
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <section data-testid="share-target-section">
      <h2>ShareTargetPicker</h2>
      <ShareTargetPicker clubs={clubs} selected={selected} onChange={setSelected} />
    </section>
  );
}

export function AvatarHarness() {
  return (
    <section data-testid="avatar-section">
      <h2>Avatars</h2>
      <div data-testid="avatar-initials">
        <Avatar userId="aaaaaaaa-0000-4000-8000-000000000001" name="Rohan Chopra" size={40} />
      </div>
      <div data-testid="avatar-single-name">
        <Avatar userId="bbbbbbbb-0000-4000-8000-000000000002" name="Sam" size={40} />
      </div>
      <div data-testid="avatar-blank-name">
        <Avatar userId="cccccccc-0000-4000-8000-000000000003" name="" size={40} />
      </div>
    </section>
  );
}

// Cycles the nearby quick-pick through every outcome it can reach. The point
// of the harness copy is that each failure is *distinguishable*: the earlier
// build rendered nothing at all for denied/failed/empty alike, which is why
// the feature read as broken rather than as unavailable.
const NEARBY_STATES: { key: string; state: NearbyState }[] = [
  { key: "locating", state: { status: "locating" } },
  { key: "loading", state: { status: "loading" } },
  { key: "denied", state: { status: "denied" } },
  { key: "failed", state: { status: "failed" } },
  { key: "empty", state: { status: "ready", cafes: [] } },
  {
    key: "ready",
    state: {
      status: "ready",
      cafes: [
        {
          id: "osm:node/1",
          name: "Café Kino",
          lat: 51.4641,
          lng: -2.5894,
          address: "108 Stokes Croft, Bristol",
          distanceM: 42,
        },
        {
          id: "osm:way/2",
          name: "Elemental Collective",
          lat: 51.4641,
          lng: -2.5899,
          address: null,
          distanceM: 1240,
        },
      ],
    },
  },
];

export function NearbyHarness() {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState("");
  const [retries, setRetries] = useState(0);
  const current = NEARBY_STATES[index];

  return (
    <section data-testid="nearby-section">
      <h2>NearbyPanel</h2>
      <div>
        {NEARBY_STATES.map((s, i) => (
          <button key={s.key} type="button" data-testid={`nearby-state-${s.key}`} onClick={() => setIndex(i)}>
            {s.key}
          </button>
        ))}
      </div>
      <output data-testid="nearby-current">{current.key}</output>
      <output data-testid="nearby-picked">{picked}</output>
      <output data-testid="nearby-retries">{retries}</output>
      <NearbyPanel
        state={current.state}
        onPick={(c) => setPicked(c.name)}
        onRetry={() => setRetries((r) => r + 1)}
      />
    </section>
  );
}

export function GrindingLoaderHarness() {
  const [shown, setShown] = useState(false);
  return (
    <section data-testid="grinding-section">
      <h2>GrindingLoader</h2>
      <button type="button" data-testid="grinding-show" onClick={() => setShown(true)}>
        Show
      </button>
      <button type="button" data-testid="grinding-hide" onClick={() => setShown(false)}>
        Hide
      </button>
      {shown && <GrindingLoader />}
    </section>
  );
}

// The `inline` variant, as used by the Map's dynamic-import fallback: same
// beans, but filling its region instead of the viewport so the surrounding
// header and tab bar stay visible.
export function GrindingInlineHarness() {
  return (
    <section
      data-testid="grinding-inline-section"
      style={{ height: 320, display: "flex", flexDirection: "column" }}
    >
      <h2>GrindingLoader (inline)</h2>
      <GrindingLoader variant="inline" label="Loading the map…" />
    </section>
  );
}

// useSubmitOnce, driven against a stand-in for "server action, then a slow
// navigation". Both halves of its contract are observable here: the call
// counter proves two taps in one frame produce one submit, and `busy`
// staying set after a success proves the button is never handed back while
// the navigation it triggered is still in flight — which is the window that
// let a second tap write a duplicate entry.
export function SubmitOnceHarness() {
  const { busy, submit } = useSubmitOnce();
  const [calls, setCalls] = useState(0);
  const [succeeds, setSucceeds] = useState(true);

  const run = () =>
    submit(async () => {
      setCalls((c) => c + 1);
      await new Promise((resolve) => setTimeout(resolve, 250));
      return succeeds;
    });

  return (
    <section data-testid="submit-once-section">
      <h2>useSubmitOnce</h2>
      <button type="button" data-testid="submit-once-will-succeed" onClick={() => setSucceeds(true)}>
        will succeed
      </button>
      <button type="button" data-testid="submit-once-will-fail" onClick={() => setSucceeds(false)}>
        will fail
      </button>
      <button type="button" data-testid="submit-once-go" disabled={busy} onClick={run}>
        {busy ? "Saving…" : "Save"}
      </button>
      <output data-testid="submit-once-calls">{calls}</output>
      <output data-testid="submit-once-busy">{busy ? "busy" : "idle"}</output>
    </section>
  );
}

const FEW_CLUBS = ["Club A", "Club B"].map((name) => ({ id: name, name }));
const MANY_CLUBS = [
  "Bristol Coffee Crew",
  "SoS Coffee Club",
  "Stokes Croft Regulars",
  "Flat White Society",
  "Sunday Pastry Club",
  "The Early Grinders",
].map((name) => ({ id: name, name }));

export function ClubFilterHarness() {
  const [club, setClub] = useState("mine");
  const [many, setMany] = useState(false);
  return (
    <section data-testid="club-filter-section" style={{ width: 340 }}>
      <h2>ClubFilter</h2>
      <button type="button" onClick={() => setMany((v) => !v)}>
        toggle many
      </button>
      <ClubFilter clubs={many ? MANY_CLUBS : FEW_CLUBS} value={club} onChange={setClub}>
        <button type="button">Filters</button>
      </ClubFilter>
      <output data-testid="club-filter-value">{club}</output>
    </section>
  );
}

export function EditEntryHarness() {
  return (
    <section data-testid="edit-entry-section">
      <h2>EditEntryForm</h2>
      <EditEntryForm
        clubs={[]}
        entry={{
          id: "e1",
          cafeId: "cafe-high",
          cafeName: "Wrong Cafe",
          cafePoint: [51.4641, -2.5894],
          entryType: "coffee",
          itemName: "Flat white",
          rating: 8,
          comment: null,
          photoPath: null,
          photoUrl: null,
          loggedDate: "2026-08-01",
          clubIds: [],
        }}
      />
    </section>
  );
}
