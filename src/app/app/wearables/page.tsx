"use client";

import { Band, Badge, List, ListRow } from "@/components/ui/card";
import { Button, Chip } from "@/components/ui/controls";
import { ScreenHeader } from "@/components/ui/header";
import { GlyphTile } from "@/components/ui/glyph";
import { usePrototype } from "@/lib/prototype-state";
import { WEARABLES } from "@/lib/types";

/**
 * Wearables (Phase 1) — connection UI only, and the copy says so.
 *
 * Pairing saves a preference in the same local store as every other screen
 * (`connectedWearables`), so the status survives a refresh and shows up on
 * Log and Profile. No platform API is called, no token is exchanged and no
 * workout data is imported — there is nothing behind this yet, so the
 * screen states that plainly instead of implying a sync that does not exist.
 */
export default function Wearables() {
  const { state, toggleWearable, isWearableConnected } = usePrototype();

  const connected = state.connectedWearables;

  return (
    <div className="lg:max-w-3xl">
      <ScreenHeader
        title="Wearables"
        subtitle={
          connected.length > 0
            ? `${connected.length} of ${WEARABLES.length} connected. Connections are saved on this device — no data is read from them yet.`
            : "Pair a device to save the choice on this device. Nothing is read from it yet."
        }
        backHref="/app"
        backLabel="Home"
      />

      <Band
        label="Devices"
        hint="Connect or disconnect at any time — it only changes what this prototype remembers."
        className="mb-6"
      >
        <List variant="surface">
          {WEARABLES.map((w) => {
            const on = isWearableConnected(w.id);
            return (
              <ListRow key={w.id}>
                <span className="flex items-center gap-3.5">
                  <GlyphTile name={w.icon} size="md" tone={on ? "volt" : "neutral"} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink-100">
                        {w.label}
                      </span>
                      {on && <Badge tone="ok">Connected</Badge>}
                    </span>
                    <span className="block text-[11px] leading-relaxed text-ink-500">
                      {w.note}
                    </span>
                  </span>
                  <span className="shrink-0">
                    <Button
                      size="sm"
                      variant={on ? "secondary" : "primary"}
                      onClick={() => toggleWearable(w.id)}
                    >
                      {on ? "Disconnect" : "Connect"}
                    </Button>
                  </span>
                </span>
              </ListRow>
            );
          })}
        </List>
      </Band>

      {/* The honest boundary — what this does and does not do. */}
      <div className="mb-6 rounded-xl border border-info-500/30 bg-info-500/10 p-3.5">
        <p className="text-[12px] leading-relaxed text-info-600">
          <span className="font-bold">No data is read from these services.</span>{" "}
          Pairing records your choice on this device so the app knows which
          ecosystem you use. Health APIs, workout imports and automatic
          check-ins are not wired up in the prototype — logging stays manual
          on the Log screen.
        </p>
      </div>

      <Band label="What works today">
        <List variant="surface">
          {[
            ["Saved connection", "Your choice persists across refreshes and shows on Log and Profile."],
            ["Manual logging", "Every workout is entered by hand on the Log screen, wearables or not."],
            ["Automatic imports", "Not built yet — no platform API is called by this prototype."],
          ].map(([k, v]) => (
            <ListRow key={k} layout="block" className="py-3.5">
              <span className="block text-sm font-semibold text-ink-100">{k}</span>
              <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-500">
                {v}
              </span>
            </ListRow>
          ))}
        </List>
      </Band>

      <div className="mt-6 flex flex-wrap gap-2">
        <Chip size="sm" href="/app/log">
          Log a workout
        </Chip>
        <Chip size="sm" href="/app/profile">
          Profile settings
        </Chip>
      </div>
    </div>
  );
}
