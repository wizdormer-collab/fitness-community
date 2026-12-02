"use client";

import { useParams } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Band, List, ListRow } from "@/components/ui/card";
import { Button, Chip } from "@/components/ui/controls";
import { ScreenHeader } from "@/components/ui/header";
import { StatTile } from "@/components/ui/metrics";
import { EmptyState } from "@/components/ui/state";
import { GlyphTile } from "@/components/ui/glyph";
import { Star } from "@/components/ui/icons";
import { usePrototype } from "@/lib/prototype-state";
import { TRAINERS } from "@/lib/mock-data";
import { activityLabel, areaLabel } from "@/lib/format";

/**
 * Full trainer profile (Phase 1) — replaces Discover's bottom sheet with a
 * real route: identity, the facts the sheet used to hold, and the sessions
 * that actually exist in the trainer's area (derived from the same board
 * Sessions renders, never invented per-trainer sessions).
 *
 * Booking and payment (PRD §32) stay Phase 2: the callout says so on-screen
 * rather than showing a dead "Book" button.
 */
export default function TrainerProfile() {
  const { id } = useParams<{ id: string }>();
  const { sessions } = usePrototype();

  const trainer = TRAINERS.find((t) => t.id === id);
  if (!trainer) {
    return (
      <div className="lg:max-w-4xl">
        <ScreenHeader title="" backHref="/app/discover" backLabel="Discover" />
        <EmptyState
          icon="trainers"
          title="Trainer not found"
          body="That trainer isn't on the board — they may have been removed from the prototype data."
          level={1}
          action={<Button href="/app/discover">Back to Discover</Button>}
        />
      </div>
    );
  }

  // Real, derived: the upcoming sessions in this trainer's area — the same
  // rows Discover and Sessions list, filtered by area. Cap keeps the profile
  // a profile rather than a second session board.
  const nearby = sessions
    .filter((s) => s.status === "upcoming" && s.area === trainer.area)
    .slice(0, 5);

  return (
    <div className="lg:max-w-4xl">
      <ScreenHeader title="" backHref="/app/discover" backLabel="Discover" />

      {/* Identity — the one navy surface, same treatment as Profile: this
          block is about who the trainer is. Verified sits as a volt pill,
          not Badge: Badge's ok tone measures under AA on navy at 11px. */}
      <section className="mb-5 overflow-hidden rounded-2xl border border-ink-700 bg-navy-50 p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <Avatar initials={trainer.initials} tone={trainer.tone} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-extrabold tracking-tight text-onnavy">
                {trainer.name}
              </h1>
              {trainer.verified && (
                <span className="inline-flex items-center rounded-full bg-volt-400 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-onvolt">
                  Verified
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-onnavy-dim">
              {trainer.profession} · {trainer.speciality}
            </p>
            <p className="num mt-1 text-xs text-onnavy-mute">
              {areaLabel(trainer.area)} · Lagos
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-volt-400">
              <Star className="h-3.5 w-3.5" />
              <span className="num font-bold">{trainer.rating}</span>
              <span className="text-onnavy-mute">
                ({trainer.reviewCount} reviews)
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* 3-up strip — the profile pattern from Profile (gap grid, not a
          divided table): rating, review volume and how many sessions are on
          the board in their area right now. */}
      <div className="mb-6 grid grid-cols-3 gap-4 border-b border-ink-700 pb-6">
        <StatTile
          label="Rating"
          value={trainer.rating}
          sub="out of 5"
          icon="star"
        />
        <StatTile
          label="Reviews"
          value={trainer.reviewCount}
          sub="all time"
          icon="chat"
        />
        <StatTile
          label="Sessions"
          value={nearby.length}
          sub={`in ${areaLabel(trainer.area)}`}
          icon="events"
          accent
        />
      </div>

      {/* Facts the sheet used to hold */}
      <Band label="Details" className="mb-6">
        <List variant="surface">
          {(
            [
              ["Speciality", trainer.speciality],
              ["From", trainer.fromPrice],
              ["Availability", trainer.availability],
              ["Area", `${areaLabel(trainer.area)} · Lagos`],
            ] as [string, string][]
          ).map(([k, v]) => (
            <ListRow key={k}>
              <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span className="text-[12px] font-bold uppercase tracking-wider text-ink-500">
                  {k}
                </span>
                <span className="text-[13px] font-semibold text-ink-100">
                  {v}
                </span>
              </span>
            </ListRow>
          ))}
        </List>
      </Band>

      {/* Sessions in their area — real board rows, linked */}
      <Band
        label={`Sessions in ${areaLabel(trainer.area)}`}
        hint="Upcoming on the board right now"
        action={{ label: "Discover more", href: "/app/discover" }}
        className="mb-6"
      >
        {nearby.length === 0 ? (
          <p className="py-2 text-sm leading-relaxed text-ink-400">
            No sessions in {areaLabel(trainer.area)} on the board right now.
            Check Discover for the full Lagos list.
          </p>
        ) : (
          <List>
            {/* flush swaps px-4 out (className="px-0" would silently lose
                to it in cn's join); the meta line wraps so "date · time ·
                location" is never cut. */}
            {nearby.map((s) => (
              <ListRow key={s.id} href={`/app/sessions/${s.id}`} chevron flush>
                <span className="flex items-center gap-3.5">
                  <GlyphTile name={s.activity} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink-100">
                      {s.title}
                    </span>
                    <span className="num block text-[11px] text-ink-500">
                      {s.dayLabel === "Today" ? "Today" : s.date} · {s.time} ·{" "}
                      {s.location}
                    </span>
                  </span>
                  <span className="shrink-0">
                    <Chip size="sm">{activityLabel(s.activity)}</Chip>
                  </span>
                </span>
              </ListRow>
            ))}
          </List>
        )}
      </Band>

      {/* Phase 2 boundary, stated — not a disabled button */}
      <div className="rounded-xl border border-info-500/30 bg-info-500/10 p-3.5">
        <p className="text-[12px] leading-relaxed text-info-600">
          <span className="font-bold">Bookings and payments arrive in Phase 2</span>{" "}
          (PRD §32). In v1 you follow a trainer by joining the sessions above —
          no payment is taken here.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <Chip size="sm" href="/app/discover">
          Back to Discover
        </Chip>
        <Chip size="sm" href="/app/sessions">
          All sessions
        </Chip>
      </div>
    </div>
  );
}
