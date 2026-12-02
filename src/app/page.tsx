"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { hasOnboarded } from "@/lib/prototype-state";

export default function Home() {
  const router = useRouter();

  // The flag only lives in localStorage, so the server can never send the
  // right door — the choice happens after hydration, reading the store
  // directly instead of state.onboarded: React's first snapshot is still
  // the seeded server state (onboarded:false for everyone, see
  // getServerSnapshot), and navigating from that would bounce a finished
  // user through /onboarding/welcome before the store swap redirected them
  // on to /app. replace() so Back never loops into this chooser.
  useEffect(() => {
    router.replace(hasOnboarded() ? "/app" : "/onboarding/welcome");
  }, [router]);

  // Nothing to paint — this route exists only to pick a destination.
  return null;
}
