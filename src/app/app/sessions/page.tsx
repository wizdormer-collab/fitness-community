"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Chip } from "@/components/ui/controls";
import { ScreenHeader } from "@/components/ui/header";
import { SessionCard } from "@/components/ui/session-card";
import { SectionHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/state";
import { cn } from "@/lib/cn";
import { userById, upcoming, visibleSpots } from "@/lib/selectors";
import { usePrototype } from "@/lib/prototype-state";
import { Glyph } from "@/components/ui/glyph";

type Filter = "upcoming" | "joined" | "free";

export default function Sessions() {
  const { isSessionJoined, state } = usePrototype();
  const [filter, setFilter] = useState<Filter>("upcoming");

  // `upcoming()` — not the raw collection — so a completed session can never
  // surface under a tab that promises one you can still join. Hosted sessions
  // ride along as `extra`, newest first.
  const list = useMemo(() => {
    const withState = upcoming(undefined, state.extraSessions).map((s) => ({
      ...s,
      nowJoined: isSessionJoined(s.id),
    }));
    if (filter === "joined") return withState.filter((s) => s.nowJoined);
    if (filter === "free") return withState.filter((s) => s.cost === 0);
    return withState;
  }, [filter, isSessionJoined, state.extraSessions]);

  const filters: { id: Filter; label: string }[] = [
    { id: "upcoming", label: "Upcoming" },
    { id: "joined", label: "Joined" },
    { id: "free", label: "Free" },
  ];

  return (
    <div>
      <ScreenHeader
        title="Sessions"
        subtitle="Create or join a workout. Check in when you arrive."
        right={
          <div className="flex items-center gap-2">
            {/* Host flow (Phase 1) — square to sit beside the check-in tool. */}
            <Link
              href="/app/sessions/new"
              aria-label="Host a session"
              title="Host a session"
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-ink-600 bg-ink-800 text-ink-100 transition hover:border-volt-400 hover:text-volt-700"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path
                  d="M12 5v14M5 12h14"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </Link>
            <Link href="/app/checkin" aria-label="Check in">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-volt-400 text-onvolt">
                <Glyph name="qr" size={20} strokeWidth={1.9} />
              </span>
            </Link>
          </div>
        }
      />

      {/* Segmented filter — kept narrow on desktop, where a full-bleed lime
          slab across 1120px reads as a banner rather than a control. */}
      <div className="mb-5 flex gap-1 rounded-xl border border-ink-700 bg-ink-850 p-1 lg:max-w-lg">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            // Selection is also state: colour alone leaves the active filter
            // unreadable to screen readers and forced-colour modes.
            aria-pressed={filter === f.id}
            className={cn(
              "flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold transition",
              filter === f.id
                ? "bg-volt-400 text-onvolt"
                : "text-ink-300 hover:text-ink-100",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        /* Every filter gets a next step — the old copy told Upcoming (the
           default tab) to "try Upcoming" and offered it no action at all. */
        <EmptyState
          icon="classes"
          title={
            filter === "joined"
              ? "No sessions joined yet"
              : filter === "free"
                ? "No free sessions right now"
                : "Nothing scheduled"
          }
          body={
            filter === "joined"
              ? "Join a session and it will show up here with reminders and a check-in code."
              : filter === "free"
                ? "Every session on the schedule has a fee this week. Browse Upcoming to see them all."
                : "The schedule is clear right now. Communities post their new sessions to Discover first."
          }
          action={
            filter === "upcoming" ? (
              <Chip href="/app/discover">Open Discover</Chip>
            ) : (
              <Chip onClick={() => setFilter("upcoming")}>Browse upcoming</Chip>
            )
          }
        />
      ) : (
        <>
          {/* h2 under the page h1: the cards below are h3, so skipping this
              level would leave the heading outline with a hole in it. */}
          <SectionHeader
            label={
              filter === "joined"
                ? "Sessions you've joined"
                : filter === "free"
                  ? "Free sessions"
                  : "Upcoming sessions"
            }
            hint={`${list.length} ${list.length === 1 ? "session" : "sessions"} · tap a card for details`}
          />
          {/* A browse grid of repeated session cards is the documented exception
              to the two-card budget (UI-SPEC §3). The same three-switch grid
              Discover uses, so the shared card keeps one density everywhere. */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {list.map((s) => {
              // Joining/leaving moves capacity by one (visibleSpots) — the
              // attendee count moves with it, from the same delta, so the
              // number beside the avatars can never disagree with the meter.
              const spots = visibleSpots(s, s.nowJoined);
              const going = s.attendeeIds.length + (spots - s.spotsTaken);

              return (
                <SessionCard
                  key={s.id}
                  session={s}
                  taken={spots}
                  going={going}
                  joined={s.nowJoined}
                  people={s.attendeeIds.slice(0, 4).map((id) => {
                    const u = userById(id);
                    return { initials: u.initials, tone: u.tone };
                  })}
                  sizes="(max-width: 1024px) 300px, 360px"
                  className="animate-fade-up"
                />
              );
            })}
          </div>
        </>
      )}

      <div className="mt-7 border-l-2 border-volt-600 pl-4">
        <p className="text-[13px] leading-relaxed text-ink-500">
          GPS-based check-in is deferred to a later version — it needs per-gym
          geofencing, which depends on the business layer that is out of v1.
          QR and manual check-in ship now.
        </p>
      </div>
    </div>
  );
}
