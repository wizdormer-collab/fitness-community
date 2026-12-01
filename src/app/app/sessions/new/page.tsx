"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Card, SectionHeader } from "@/components/ui/card";
import { Button, Chip } from "@/components/ui/controls";
import { ScreenHeader } from "@/components/ui/header";
import { GlyphTile } from "@/components/ui/glyph";
import { usePrototype } from "@/lib/prototype-state";
import {
  ACTIVITIES,
  LAGOS_AREAS,
  FITNESS_LEVELS,
  WEEKDAYS,
  type ActivityId,
  type FitnessLevelId,
  type LagosAreaId,
  type WeekdayId,
} from "@/lib/types";
import { areaLabel, levelLabel, shortDate } from "@/lib/format";

/**
 * Host flow (Phase 1) — the create-session form the MVP scope deferred.
 *
 * Everything it writes goes through `addSession` into the shared store, so
 * the new session is the same object type as the seed board: it appears in
 * Sessions, Discover, Home, check-in, the session detail and the weekly
 * plan with no special-casing anywhere else. The date is the next real
 * occurrence of the chosen weekday — derived from the clock, never typed in.
 */

const INPUT =
  "w-full rounded-lg border border-ink-700 bg-ink-850 px-3 py-2.5 text-sm text-ink-100 outline-none placeholder:text-ink-600 focus:border-volt-400";
const LABEL = "mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-ink-500";

/** "18:00" → "6:00 PM" — the format every other session time uses. */
function to12h(v: string): string {
  const [hRaw, mRaw] = v.split(":");
  const h = Number(hRaw);
  const m = Number(mRaw ?? 0);
  if (!Number.isFinite(h)) return v;
  const ampm = h >= 12 ? "PM" : "AM";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, "0")} ${ampm}`;
}

/** Mon = 0 index into WEEKDAYS for the real current weekday. */
function todayIndex(): number {
  return (new Date().getDay() + 6) % 7;
}

/** Next real occurrence of `day`: label matches the seed's shape so the
 *  detail page never renders the same date twice. */
function nextOccurrence(day: WeekdayId): { dayLabel: string; date: string } {
  const targetIdx = WEEKDAYS.findIndex((w) => w.id === day);
  const offset = (targetIdx - todayIndex() + 7) % 7;
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const dayLabel =
    offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : WEEKDAYS[targetIdx]!.long;
  return { dayLabel, date: shortDate(d) };
}

export default function HostSession() {
  const router = useRouter();
  const { profile, addSession } = usePrototype();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [activity, setActivity] = useState<ActivityId>(
    profile.activities[0] ?? "gym",
  );
  const [day, setDay] = useState<WeekdayId>(WEEKDAYS[todayIndex()]!.id);
  const [time, setTime] = useState("18:00");
  const [location, setLocation] = useState(profile.currentGym ?? "");
  const [area, setArea] = useState<LagosAreaId>(profile.area);
  const [level, setLevel] = useState<FitnessLevelId>(profile.fitnessLevel);
  const [maxSpots, setMaxSpots] = useState(20);
  const [cost, setCost] = useState(0);
  const [error, setError] = useState("");

  const occurrence = nextOccurrence(day);
  const previewTime = to12h(time);

  const submit = () => {
    if (title.trim().length < 3) {
      setError("Give the session a title of at least 3 characters.");
      return;
    }
    if (!location.trim()) {
      setError("Add a venue or meeting point so people know where to go.");
      return;
    }
    if (description.trim().length < 10) {
      setError(
        "Add a short description (at least 10 characters) so people know what to expect.",
      );
      return;
    }
    setError("");
    const id = addSession({
      title: title.trim(),
      activity,
      dayLabel: occurrence.dayLabel,
      date: occurrence.date,
      time: previewTime,
      location: location.trim(),
      area,
      level,
      maxSpots: Math.max(2, Math.min(200, maxSpots)),
      cost: Math.max(0, cost),
      description: description.trim(),
    });
    router.push(`/app/sessions/${id}`);
  };

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-x-8">
      <div className="lg:col-span-2">
        <ScreenHeader
          title="Host a session"
          subtitle="Create a workout others can join. It lands on Sessions, Discover and your weekly plan straight away."
          backHref="/app/sessions"
          backLabel="Sessions"
        />
      </div>

      {/* Left: the fields, grouped as Lists — same box discipline as Log. */}
      <div className="min-w-0">
        <section className="mb-7">
          <SectionHeader label="Basics" />
          <div className="space-y-4">
            <label className="block">
              <span className={LABEL}>Title</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={60}
                placeholder="e.g. Sunrise 5KM — Lekki"
                className={INPUT}
              />
            </label>
            <label className="block">
              <span className={LABEL}>Description</span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={400}
                rows={3}
                placeholder="What happens, what to bring, pace or intensity…"
                className={INPUT}
              />
            </label>
          </div>
        </section>

        <section className="mb-7">
          <SectionHeader label="Activity" />
          <div className="flex flex-wrap gap-2">
            {ACTIVITIES.map((a) => (
              <Chip
                key={a.id}
                selected={activity === a.id}
                onClick={() => setActivity(a.id)}
              >
                <GlyphTile name={a.id} size="sm" className="-ml-1" />
                {a.label}
              </Chip>
            ))}
          </div>
        </section>

        <section className="mb-7">
          <SectionHeader label="When" hint="Next real occurrence of the chosen day" />
          <div className="mb-4 flex flex-wrap gap-2">
            {WEEKDAYS.map((w) => (
              <Chip key={w.id} selected={day === w.id} onClick={() => setDay(w.id)}>
                {w.label}
              </Chip>
            ))}
          </div>
          <label className="block lg:max-w-xs">
            <span className={LABEL}>Start time</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={`${INPUT} num`}
            />
          </label>
          <p className="num mt-2 text-[13px] text-ink-500">
            {occurrence.dayLabel} · {occurrence.date} · {previewTime}
          </p>
        </section>

        <section className="mb-7">
          <SectionHeader label="Where" />
          <label className="block">
            <span className={LABEL}>Venue or meeting point</span>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              maxLength={80}
              placeholder="e.g. i-Fitness Lekki"
              className={INPUT}
            />
          </label>
          <div className="mt-4 flex flex-wrap gap-2">
            {LAGOS_AREAS.map((a) => (
              <Chip key={a.id} selected={area === a.id} onClick={() => setArea(a.id)}>
                {a.label}
              </Chip>
            ))}
          </div>
        </section>

        <section className="mb-7">
          <SectionHeader label="Level, capacity & price" />
          <div className="mb-4 flex flex-wrap gap-2">
            {FITNESS_LEVELS.map((l) => (
              <Chip
                key={l.id}
                selected={level === l.id}
                onClick={() => setLevel(l.id)}
              >
                {l.label}
              </Chip>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 lg:max-w-sm">
            <label className="block">
              <span className={LABEL}>Spots</span>
              <input
                type="number"
                min={2}
                max={200}
                value={maxSpots}
                onChange={(e) => setMaxSpots(Number(e.target.value) || 0)}
                className={`${INPUT} num`}
              />
            </label>
            <label className="block">
              <span className={LABEL}>Price (₦) · 0 = free</span>
              <input
                type="number"
                min={0}
                step={100}
                value={cost}
                onChange={(e) => setCost(Number(e.target.value) || 0)}
                className={`${INPUT} num`}
              />
            </label>
          </div>
        </section>
      </div>

      {/* Right rail: live preview, then the action — the Log screen's split. */}
      <div className="min-w-0 lg:col-start-2">
        <Card className="mb-4 p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-500">
            Preview
          </p>
          <div className="mt-2.5 flex items-center gap-2.5">
            <GlyphTile name={activity} size="sm" />
            <span className="min-w-0 font-display text-[15px] font-bold leading-tight text-ink-50">
              {title.trim() || "Untitled session"}
            </span>
          </div>
          <p className="num mt-2.5 text-[13px] text-ink-300">
            {occurrence.dayLabel} · {occurrence.date} · {previewTime}
          </p>
          <p className="mt-0.5 truncate text-[13px] text-ink-400">
            {location.trim() || "No venue yet"} · {areaLabel(area)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 border-t border-ink-700 pt-3">
            <Badge tone={cost === 0 ? "ok" : "info"}>
              {cost === 0 ? "Free" : `₦${cost.toLocaleString()}`}
            </Badge>
            <Badge tone="muted">{levelLabel(level)}</Badge>
          </div>
        </Card>

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-xl bg-bad-500/10 px-3.5 py-2.5 text-[13px] leading-snug text-bad-600 ring-1 ring-inset ring-bad-500/30"
          >
            {error}
          </p>
        )}

        <Button full size="lg" onClick={submit}>
          Create session
        </Button>
        <Button full variant="secondary" href="/app/sessions" className="mt-2.5">
          Cancel
        </Button>
        <p className="mt-3 text-center text-[12px] leading-relaxed text-ink-500">
          Created on this device. You&apos;re attendee #1 and you can check in
          like anyone else.
        </p>
      </div>
    </div>
  );
}
