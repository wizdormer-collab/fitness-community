"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Badge, Band, List, ListRow } from "@/components/ui/card";
import { Chip } from "@/components/ui/controls";
import { ScreenHeader } from "@/components/ui/header";
import { Ring, StreakFlame } from "@/components/ui/metrics";
import { usePrototype } from "@/lib/prototype-state";
import { PROGRESS } from "@/lib/mock-data";
import { TIME_SLOTS, WEEKDAYS, type WeekdayId } from "@/lib/types";
import { activityLabel, areaLabel, weekdayOfSession } from "@/lib/format";

/**
 * Weekly plan (Phase 1) — "the plan from your setup", not a programme.
 *
 * Everything on this screen is derived from state that already exists:
 *   · the day grid  → the sessions on the shared board, placed by the
 *                     weekday their date actually falls on
 *   · preferred badges, time and activity rows → the onboarding profile
 *   · the ring and streak → the same counters Progress reports
 *
 * No seeded programme, no invented workouts, no lorem content: a fresh
 * profile sees exactly its seed board, and a hosted session lands on its
 * real weekday the moment it is created.
 */
export default function Plans() {
  const { profile, state, sessions } = usePrototype();

  // Upcoming sessions bucketed by the weekday they fall on. Hosted sessions
  // ride in through `sessions`, so a session you create shows up here.
  const byDay = useMemo(() => {
    const map = new Map<WeekdayId, typeof sessions>();
    for (const s of sessions) {
      if (s.status !== "upcoming") continue;
      const day = weekdayOfSession(s);
      map.set(day, [...(map.get(day) ?? []), s]);
    }
    return map;
  }, [sessions]);

  const preferredDays = profile.preferredDays;
  const preferredSlots = profile.preferredSlots;
  const target = PROGRESS.weeklyTarget;
  const done = state.weeklyCompleted;
  const remaining = Math.max(0, target - done);

  const dayLabel = (ids: string[], list: readonly { id: string; label: string }[]) =>
    ids.map((id) => list.find((x) => x.id === id)?.label).filter(Boolean).join(", ");

  const setup: { k: string; v: string }[] = [
    { k: "Training days", v: dayLabel(preferredDays, WEEKDAYS) || "Not set in setup" },
    {
      k: "Preferred time",
      v: dayLabel(preferredSlots, TIME_SLOTS) || "Not set in setup",
    },
    {
      k: "Activities",
      v: profile.activities.map(activityLabel).join(", ") || "Not set in setup",
    },
    { k: "Area", v: `${areaLabel(profile.area)} · Lagos` },
  ];

  return (
    <div className="lg:max-w-3xl">
      <ScreenHeader
        title="Weekly plan"
        subtitle="Built from your setup and the sessions on the board — nothing here is made up."
        backHref="/app"
        backLabel="Home"
      />

      {/* Commitment — the same counters Progress reports, so the two
          screens can never disagree. */}
      <Band divided className="mb-6">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <Ring value={done} max={target} label="this week" />
          <div className="min-w-0">
            <p className="font-display text-base font-bold text-ink-50">
              {done} of {target} sessions done
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-500">
              {remaining > 0
                ? `${remaining} to go before the week closes.`
                : "Target met — everything above is optional from here."}
            </p>
            <div className="mt-2.5">
              <StreakFlame days={state.streak} size="sm" />
            </div>
          </div>
        </div>
      </Band>

      {/* The seven-day grid */}
      <Band
        label="Your week"
        hint="Preferred days are marked. A day with no session is a rest day unless you join or host something."
        className="mb-6"
      >
        <List variant="surface">
          {WEEKDAYS.map((w) => {
            const daySessions = byDay.get(w.id) ?? [];
            const preferred = preferredDays.includes(w.id);
            return (
              <ListRow key={w.id} layout="block" className="py-3.5">
                <span className="flex items-start gap-3">
                  <span
                    className={
                      preferred
                        ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-volt-400 text-[11px] font-extrabold uppercase tracking-wide text-onvolt"
                        : "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink-750 text-[11px] font-extrabold uppercase tracking-wide text-ink-300"
                    }
                  >
                    {w.label}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink-100">
                        {w.long}
                      </span>
                      {preferred && <Badge tone="volt">Preferred</Badge>}
                    </span>

                    {daySessions.length > 0 ? (
                      <ul className="mt-1.5 space-y-1.5">
                        {daySessions.map((s) => (
                          <li key={s.id}>
                            <Link
                              href={`/app/sessions/${s.id}`}
                              className="-mx-2 flex min-h-11 items-center rounded-lg px-2 py-1 text-[13px] leading-snug transition hover:bg-ink-750"
                            >
                              <span className="font-semibold text-volt-700">
                                {s.title}
                              </span>
                              <span className="num text-ink-500">
                                {" "}
                                · {s.time} · {s.location}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-[13px] leading-relaxed text-ink-500">
                        {preferred
                          ? "Free — a preferred training day with nothing booked yet."
                          : "Rest day."}
                      </p>
                    )}
                  </span>
                </span>
              </ListRow>
            );
          })}
        </List>
      </Band>

      {/* Where the grid comes from */}
      <Band label="Built from your setup" className="mb-6">
        <List variant="surface">
          {setup.map((row) => (
            <ListRow key={row.k}>
              <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span className="text-[12px] font-bold uppercase tracking-wider text-ink-500">
                  {row.k}
                </span>
                <span className="text-[13px] font-semibold text-ink-100">
                  {row.v}
                </span>
              </span>
            </ListRow>
          ))}
        </List>
        <p className="mt-3 text-[13px] leading-relaxed text-ink-500">
          These answers come from setup and redraw the week the moment you
          change them — Profile holds the &quot;Re-do setup&quot; link. There is
          no fixed programme behind this screen.
        </p>
      </Band>

      {/* Honest boundary */}
      <div className="rounded-xl border border-info-500/30 bg-info-500/10 p-3.5">
        <p className="text-[12px] leading-relaxed text-info-600">
          <span className="font-bold">This plan is derived, not prescribed.</span>{" "}
          It shows your preferred days and every upcoming session you can reach.
          Structured programmes and coach-written plans arrive after the MVP.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <Chip size="sm" href="/app/sessions">
          Join a session
        </Chip>
        <Chip size="sm" href="/app/sessions/new">
          Host a session
        </Chip>
        <Chip size="sm" href="/app/profile">
          Edit your setup
        </Chip>
      </div>
    </div>
  );
}
