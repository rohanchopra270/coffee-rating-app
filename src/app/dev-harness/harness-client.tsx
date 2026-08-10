"use client";

import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { Chip } from "@/components/chip";
import { PeriodPicker } from "@/components/period-picker";
import { RatingDial } from "@/components/rating-dial";
import { RatingTypeFilter, type EntryTypeFilter } from "@/components/rating-type-filter";
import { ShareTargetPicker } from "@/components/share-target-picker";
import { periodLabel, type PeriodFilter } from "@/lib/period-filter";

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
