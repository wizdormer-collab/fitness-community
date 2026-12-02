"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Chip, SegmentedControl, Toggle } from "@/components/ui/controls";
import { List, ListRow, SectionHeader } from "@/components/ui/card";
import { ScreenHeader } from "@/components/ui/header";
import { usePrototype } from "@/lib/prototype-state";
import {
  baselineFor,
  normalizeExercise,
  recordEvents,
  type RecordEvent,
} from "@/lib/selectors";
import { activityOf, pace } from "@/lib/format";
import { ACTIVITIES, WEARABLES, type ActivityId } from "@/lib/types";
import { Glyph } from "@/components/ui/glyph";

type Mode = "strength" | "run" | "other";

interface SetRow {
  id: number;
  exercise: string;
  sets: number;
  reps: number;
  weightKg: number;
}

let uid = 0;

export default function LogWorkout() {
  const router = useRouter();
  const { addWorkout, profile, state } = usePrototype();

  const [mode, setMode] = useState<Mode>("strength");
  const [rows, setRows] = useState<SetRow[]>([
    { id: uid++, exercise: "Bench Press", sets: 4, reps: 6, weightKg: 55 },
  ]);
  const [durationMin, setDuration] = useState(60);
  const [distanceKm, setDistance] = useState(5);
  const [activity, setActivity] = useState<ActivityId>("running");
  const [location, setLocation] = useState(profile.currentGym || "");
  const [shared, setShared] = useState(true);
  const [saved, setSaved] = useState(false);

  const updateRow = (id: number, patch: Partial<SetRow>) =>
    setRows((r) => r.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const addRow = () =>
    setRows((r) => [
      ...r,
      { id: uid++, exercise: "", sets: 3, reps: 10, weightKg: 40 },
    ]);

  const removeRow = (id: number) =>
    setRows((r) => (r.length > 1 ? r.filter((row) => row.id !== id) : r));

  // A PR is a comparison, not a threshold. The rule this replaces — any
  // strength set ≥ 55 kg — stamped "NEW PR" on the same 60 kg bench every
  // time it was logged. Each row is now measured against that exercise's
  // recorded best (the seed record table plus every lift logged since, walked
  // in order by the selectors), and only a real improvement counts; an
  // exercise with no recorded history cannot claim one. Run and "other" logs
  // never flag a PR, exactly as before.
  const prEvents =
    mode === "strength" ? recordEvents(rows, state.extraWorkouts) : [];

  // The saved workout names the event with the biggest weight gain — that is
  // the record worth putting in prNote.
  const topEvent = prEvents.reduce<RecordEvent | null>(
    (best, e) =>
      !best ||
      e.to - e.from > best.to - best.from ||
      (e.to - e.from === best.to - best.from && e.to > best.to)
        ? e
        : best,
    null,
  );

  // Live per-row "PR" pills, judged with the same walk that will judge the
  // workout on save, so the hint on a row can never disagree with the result.
  const rowBeatsRecord = new Map<number, boolean>();
  if (mode === "strength") {
    const seen = new Map<string, number>();
    for (const r of rows) {
      const name = normalizeExercise(r.exercise);
      const base = name
        ? (seen.get(name) ?? baselineFor(r.exercise, state.extraWorkouts))
        : null;
      rowBeatsRecord.set(r.id, base !== null && r.weightKg > base);
      if (name && (base === null || r.weightKg > base))
        seen.set(name, r.weightKg);
    }
  }

  // Redirect timer, held in a ref so it can be cancelled: choosing "Log
  // another" on the saved screen used to leave the push armed, and the user
  // was navigated to Progress moments after asking to stay and log again.
  const navTimer = useRef<number | null>(null);
  const cancelNav = () => {
    if (navTimer.current !== null) {
      window.clearTimeout(navTimer.current);
      navTimer.current = null;
    }
  };
  useEffect(
    () => () => {
      if (navTimer.current !== null) window.clearTimeout(navTimer.current);
    },
    [],
  );

  // Strength needs at least one named exercise — otherwise every row is saved
  // under the fallback name "Exercise", which is placeholder content in a log.
  const needsName =
    mode === "strength" && rows.every((r) => !r.exercise.trim());

  const save = () => {
    const isRun = mode === "run";
    const isStrength = mode === "strength";
    const summary = isRun
      ? `${distanceKm.toFixed(2)} km · ${durationMin} min · ${pace(durationMin, distanceKm)}`
      : isStrength
        ? `${rows.length} exercise${rows.length === 1 ? "" : "s"} · ${durationMin} min`
        : `${durationMin} min · ${activityOf(activity).label}`;

    addWorkout({
      activity: isRun ? "running" : isStrength ? "gym" : activity,
      dayLabel: "Today",
      date: new Date().toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      }),
      time: new Date().toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      durationMin,
      location: location || undefined,
      sharedToFeed: shared,
      isPR: prEvents.length > 0,
      prNote: topEvent ? `${topEvent.exercise} ${topEvent.to}kg` : undefined,
      strength: isStrength
        ? rows.map((r) => ({
            exercise: r.exercise || "Exercise",
            sets: r.sets,
            reps: r.reps,
            weightKg: r.weightKg,
          }))
        : undefined,
      run: isRun ? { distanceKm, pacePerKm: pace(durationMin, distanceKm).split(" ")[0]! } : undefined,
      summary,
    });

    setSaved(true);
    cancelNav();
    navTimer.current = window.setTimeout(
      () => router.push("/app/progress"),
      1100,
    );
  };

  // Wearable status (Phase 1): connections are saved, nothing is read — the
  // subtitle and the chip below both say so, and both link to the screen
  // where the connection is managed.
  const connectedWearables = state.connectedWearables
    .map((id) => WEARABLES.find((w) => w.id === id)?.label)
    .filter(Boolean) as string[];

  // Real export: download everything this prototype has recorded for the
  // current profile as JSON. The old control was a Tag that did nothing.
  const exportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      workouts: state.extraWorkouts,
      joinedSessions: state.joinedSessions,
      connectedWearables: state.connectedWearables,
      communities: state.joinedCommunities,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "show-up-data.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (saved) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center text-center animate-pop">
        <span className="inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-volt-400/25 text-volt-800">
          <Glyph name="trophy" size={32} />
        </span>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-ink-50">
          Workout logged
        </h1>
        <p className="mt-2 max-w-[28ch] text-sm text-ink-400">
          Your week, streak and progress are updated. Taking you there now.
        </p>
        <div className="mt-6 flex gap-2.5">
          <Button onClick={() => router.push("/app/progress")}>See progress</Button>
          <Button
            variant="secondary"
            onClick={() => {
              cancelNav();
              setSaved(false);
            }}
          >
            Log another
          </Button>
        </div>
      </div>
    );
  }

  return (
    // Desktop uses the session-detail split: mode fields left, shared details
    // and the save action in a 320px right rail — the primary action sits
    // beside the form instead of stretching across the full 1120px frame.
    // Below lg both wrappers are plain blocks, so the mobile reading order is
    // exactly what it was.
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-x-8">
      <div className="lg:col-span-2">
        <ScreenHeader
          title="Log workout"
          subtitle={
            connectedWearables.length > 0
              ? `Manual entry in v1 — ${connectedWearables.join(", ")} ${connectedWearables.length === 1 ? "is" : "are"} connected, but no data is read from ${connectedWearables.length === 1 ? "it" : "them"} yet.`
              : "Manual entry in v1 — pair a wearable below; nothing is read from it yet."
          }
          backHref="/app"
          backLabel="Home"
        />
      </div>

      <SegmentedControl<Mode>
        className="mb-6 lg:col-span-2 lg:max-w-lg"
        value={mode}
        onChange={setMode}
        options={[
          { id: "strength", label: "Strength" },
          { id: "run", label: "Run" },
          { id: "other", label: "Other" },
        ]}
      />

      {mode === "strength" && (
        <section className="mb-7">
          <SectionHeader
            label="Exercises"
            action={{ label: "+ Add", onClick: addRow }}
          />
          <List variant="surface">
            {rows.map((r) => (
              <ListRow key={r.id} layout="block" className="py-4">
                {/* Capped at lg: in a 688px column a full-width name field
                    reads as a text area rather than a form control. */}
                <div className="flex gap-2 lg:max-w-[520px]">
                  <input
                    value={r.exercise}
                    onChange={(e) => updateRow(r.id, { exercise: e.target.value })}
                    placeholder="Exercise name"
                    aria-label="Exercise name"
                    className="min-w-0 flex-1 rounded-lg border border-ink-700 bg-ink-850 px-3 py-2 text-sm font-semibold text-ink-100 outline-none placeholder:font-normal placeholder:text-ink-600 focus:border-volt-400"
                  />
                  {rowBeatsRecord.get(r.id) && (
                    // Volt-on-dark pill, not <Badge>: the tone badges are
                    // tuned for the cream surfaces and this row sits on the
                    // dark Log card. It appears the moment the weight beats
                    // this exercise's recorded best. The explanation sits
                    // outside the pill so the pill stays a leaf "PR" (the
                    // verify suite counts leaf spans) while a screen reader
                    // still hears what it means.
                    <>
                      <span className="sr-only">
                        Beats your recorded best for this exercise:{" "}
                      </span>
                      <span
                        title="Beats your recorded best for this exercise"
                        className="inline-flex shrink-0 items-center self-center rounded-full bg-volt-400 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-onvolt"
                      >
                        PR
                      </span>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => removeRow(r.id)}
                    aria-label={`Remove ${r.exercise.trim() || "exercise"}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-ink-700 text-ink-500 transition hover:border-bad-500/50 hover:text-bad-400"
                  >
                    ✕
                  </button>
                </div>

                {/* One field per row on phones — three columns at 390px left
                    the number input ~26px wide, which is unusable. sm+ (640px,
                    where the column is finally wide enough) returns to the
                    compact 3-up grid. */}
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3 lg:max-w-[520px]">
                  {(
                    [
                      { key: "sets", label: "Sets", step: 1, min: 1 },
                      { key: "reps", label: "Reps", step: 1, min: 1 },
                      { key: "weightKg", label: "Weight (kg)", step: 2.5, min: 0 },
                    ] as const
                  ).map((f) => (
                    <label
                      key={f.key}
                      className="flex items-center justify-between gap-3 sm:block"
                    >
                      <span className="text-[11px] font-bold uppercase tracking-wider text-ink-500 sm:mb-1 sm:block">
                        {f.label}
                      </span>
                      <span className="flex min-w-0 flex-1 items-center rounded-lg border border-ink-700 bg-ink-850 sm:w-full sm:flex-none">
                        {/* w-11/min-h-11 (44px): the tap-target floor the
                            shared controls already hold — 40×36 undershot
                            it, and the number input shrinks (min-w-0) so
                            the 3-up grid still fits at sm. */}
                        <button
                          type="button"
                          aria-label={`Decrease ${f.label}`}
                          onClick={() =>
                            updateRow(r.id, {
                              [f.key]: Math.max(f.min, r[f.key] - f.step),
                            } as Partial<SetRow>)
                          }
                          className="min-h-11 w-11 shrink-0 text-ink-400 transition hover:text-ink-100"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          aria-label={f.label}
                          value={r[f.key]}
                          onChange={(e) =>
                            updateRow(r.id, {
                              [f.key]: Math.max(f.min, Number(e.target.value) || 0),
                            } as Partial<SetRow>)
                          }
                          className="num w-full min-w-0 bg-transparent py-2 text-center text-sm font-bold text-ink-50 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <button
                          type="button"
                          aria-label={`Increase ${f.label}`}
                          onClick={() =>
                            updateRow(r.id, { [f.key]: r[f.key] + f.step } as Partial<SetRow>)
                          }
                          className="min-h-11 w-11 shrink-0 text-ink-400 transition hover:text-ink-100"
                        >
                          +
                        </button>
                      </span>
                    </label>
                  ))}
                </div>
              </ListRow>
            ))}
          </List>
          <Button variant="secondary" full onClick={addRow} className="mt-3">
            + Add exercise
          </Button>
        </section>
      )}

      {mode === "run" && (
        <section className="mb-7">
          <SectionHeader label="Run details" />
          <List variant="surface">
            <ListRow layout="block" className="py-3.5">
              <Stepper
                label="Distance"
                unit="km"
                value={distanceKm}
                step={1}
                min={0.5}
                onChange={setDistance}
              />
            </ListRow>
            <ListRow layout="block" className="py-3.5">
              <Stepper
                label="Duration"
                unit="min"
                value={durationMin}
                step={5}
                min={5}
                onChange={setDuration}
              />
            </ListRow>
            <ListRow layout="block" className="py-4 text-center">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-ink-500">
                Average pace
              </span>
              {/* Live region: distance/duration steppers change this value in
                  place with no other announcement. */}
              <span
                role="status"
                className="num mt-1 block font-display text-2xl font-bold text-volt-700"
              >
                {pace(durationMin, distanceKm)}
              </span>
            </ListRow>
          </List>
        </section>
      )}

      {mode === "other" && (
        <section className="mb-7">
          <SectionHeader label="Activity" />
          <div className="grid grid-cols-3 gap-2.5">
            {ACTIVITIES.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setActivity(a.id)}
                aria-pressed={activity === a.id}
                className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3.5 transition ${
                  activity === a.id
                    ? "border-volt-400 bg-volt-400/[0.1]"
                    : "border-ink-700 bg-ink-800"
                }`}
              >
                <Glyph name={a.id} size={21} />
                <span
                  className={`text-xs font-bold ${
                    activity === a.id ? "text-volt-700" : "text-ink-400"
                  }`}
                >
                  {a.label}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Right rail: shared details + save. Plain block below lg. */}
      <div className="min-w-0 lg:col-start-2">
        {/* Shared settings */}
        <section className="mb-7">
          <SectionHeader label="Details" />
          <List variant="surface">
            <ListRow layout="block" className="py-3.5">
              <Stepper
                label="Duration"
                unit="min"
                value={durationMin}
                step={5}
                min={5}
                onChange={setDuration}
              />
            </ListRow>
            <ListRow layout="block" className="py-3.5">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-ink-500">
                  Location
                </span>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Where did you train?"
                  className="w-full rounded-lg border border-ink-700 bg-ink-850 px-3 py-2.5 text-sm text-ink-100 outline-none placeholder:text-ink-600 focus:border-volt-400"
                />
              </label>
            </ListRow>
            <ListRow layout="block" className="py-3.5">
              <Toggle
                checked={shared}
                onChange={setShared}
                label="Share to my feed"
                hint={shared ? "Your community will see this workout" : "Only you can see it"}
              />
            </ListRow>
          </List>
        </section>

        <Button full size="lg" onClick={save} disabled={needsName}>
          Save workout
        </Button>
        {needsName && (
          <p className="mt-2 text-center text-xs text-ink-500">
            Give at least one exercise a name before saving.
          </p>
        )}

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Chip size="sm" href="/app/wearables">
            {connectedWearables.length > 0
              ? `${connectedWearables.length} ${connectedWearables.length === 1 ? "wearable" : "wearables"} connected`
              : "Connect a wearable"}
          </Chip>
          <button
            type="button"
            onClick={exportData}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-ink-700 bg-ink-800 px-3 py-2 text-xs font-medium text-ink-200 transition hover:border-ink-600 hover:text-ink-100 active:scale-[0.97]"
          >
            Export data
          </button>
        </div>
      </div>
    </div>
  );
}

function Stepper({
  label,
  unit,
  value,
  step,
  min,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  step: number;
  min: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-medium text-ink-200">
        {label}
        <span className="num ml-1.5 text-xs text-ink-500">{unit}</span>
      </span>
      <span className="flex items-center gap-1.5">
        {/* w-11/min-h-11 (44px): the tap-target floor the shared controls
            already hold — these raw buttons were 40×40, just under it. */}
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          onClick={() => onChange(Math.max(min, value - step))}
          className="flex min-h-11 w-11 items-center justify-center rounded-lg border border-ink-700 bg-ink-850 text-ink-300 transition hover:border-ink-500"
        >
          −
        </button>
        <input
          type="number"
          aria-label={`${label} (${unit})`}
          value={value}
          onChange={(e) => onChange(Math.max(min, Number(e.target.value) || min))}
          className="num w-16 rounded-lg border border-ink-700 bg-ink-850 px-1 py-2.5 text-center text-sm font-bold text-ink-50 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          onClick={() => onChange(value + step)}
          className="flex min-h-11 w-11 items-center justify-center rounded-lg border border-ink-700 bg-ink-850 text-ink-300 transition hover:border-ink-500"
        >
          +
        </button>
      </span>
    </div>
  );
}
