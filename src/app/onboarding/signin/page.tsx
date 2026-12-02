"use client";

import { useState } from "react";
import { OnboardingShell } from "@/components/onboarding-shell";
import { Button, Chip } from "@/components/ui/controls";
import { Glyph } from "@/components/ui/glyph";
import { usePrototype } from "@/lib/prototype-state";
import { cn } from "@/lib/cn";

type Method = "phone" | "email";

export default function SignIn() {
  const { setDraft } = usePrototype();
  const [method, setMethod] = useState<Method>("phone");
  const [value, setValue] = useState("");

  const trimmed = value.trim();
  // Phone: digits once the prefix and spaces are gone. Email: the shape a
  // mail server would accept — the old >=5 chars accepted "hello".
  const digits = trimmed.replace(/\D/g, "");
  const valid =
    method === "phone"
      ? digits.length >= 10 && digits.length <= 13
      : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);

  // The answer used to be dropped on Continue — the field never reached the
  // draft. Commit it with the rest of the step's work when advancing.
  const commit = () => setDraft({ contact: trimmed });

  return (
    <OnboardingShell
      step={1}
      back="/onboarding/welcome"
      title="Create your account"
      subtitle="Verify with your phone or email. We never post without asking."
      ctaLabel="Continue"
      nextHref="/onboarding/location"
      onNext={commit}
      valid={valid}
      hint={valid ? undefined : `Enter your ${method === "phone" ? "number" : "address"} to continue`}
      note="By continuing you agree to our Terms and Community Guidelines."
    >
      <div className="mb-6 flex gap-1 rounded-xl border border-ink-700 bg-ink-850 p-1">
        {(
          [
            { id: "phone", label: "Phone number" },
            { id: "email", label: "Email" },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMethod(m.id)}
            aria-pressed={method === m.id}
            className={cn(
              "flex-1 min-h-11 rounded-lg px-3 py-2.5 text-sm font-semibold transition",
              method === m.id
                ? "bg-volt-400 text-onvolt"
                : "text-ink-300 hover:text-ink-100",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      <label className="block">
        <span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.16em] text-ink-400">
          {method === "phone" ? "Phone number" : "Email address"}
        </span>
        <span className="flex items-center gap-2 rounded-xl border border-ink-600 bg-ink-850 px-4 py-3.5 focus-within:border-volt-400">
          {method === "phone" && (
            <span className="shrink-0 text-sm font-semibold text-ink-400">
              NG +234
            </span>
          )}
          <input
            type={method === "phone" ? "tel" : "email"}
            inputMode={method === "phone" ? "tel" : "email"}
            autoComplete={method === "phone" ? "tel" : "email"}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={method === "phone" ? "803 123 4567" : "you@example.com"}
            className="num w-full min-w-0 bg-transparent text-[15px] text-ink-50 outline-none placeholder:text-ink-600"
          />
        </span>
      </label>

      <div className="my-7 flex items-center gap-4">
        <span className="h-px flex-1 bg-ink-700" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
          or continue with
        </span>
        <span className="h-px flex-1 bg-ink-700" />
      </div>

      {/* Disabled rather than onClick={() => undefined}: a focusable button
          that does nothing promises an action that never comes. */}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" size="lg" disabled>
          Google
        </Button>
        <Button variant="secondary" size="lg" disabled>
          Apple
        </Button>
      </div>
      <p className="mt-2.5 text-xs leading-relaxed text-ink-500">
        Google and Apple sign-in aren&apos;t wired up in this prototype — use
        your phone or email above.
      </p>

      {/* Display-only: Chip renders a non-interactive span without onClick. */}
      <div className="mt-6 flex flex-wrap gap-2">
        <Chip size="sm">
          <Glyph name="check" size={13} strokeWidth={2.4} />
          Phone verification
        </Chip>
        <Chip size="sm">
          <Glyph name="check" size={13} strokeWidth={2.4} />
          Report &amp; block
        </Chip>
        <Chip size="sm">
          <Glyph name="check" size={13} strokeWidth={2.4} />
          Privacy controls
        </Chip>
      </div>
    </OnboardingShell>
  );
}
