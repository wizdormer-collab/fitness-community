import { redirect } from "next/navigation";

// Bare /onboarding used to 404 — send it to the first step.
export default function OnboardingIndex() {
  redirect("/onboarding/welcome");
}
