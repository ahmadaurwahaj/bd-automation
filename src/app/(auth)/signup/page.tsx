"use client";

import dynamic from "next/dynamic";

// Skip SSR to avoid hydration mismatches from browser extensions
const OnboardingWizard = dynamic(
  () => import("@/components/onboarding/OnboardingWizard").then((m) => m.OnboardingWizard),
  { ssr: false }
);

export default function SignupPage() {
  return <OnboardingWizard />;
}
