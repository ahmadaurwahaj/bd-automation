"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { OnboardingData, DEFAULT_DATA } from "./types";
import { Step0Welcome } from "./steps/Step0Welcome";
import { Step1Identity } from "./steps/Step1Identity";
import { Step2Career } from "./steps/Step2Career";
import { Step3Compensation } from "./steps/Step3Compensation";
import { Step4Story } from "./steps/Step4Story";
import { Step5CV } from "./steps/Step5CV";
import { Step6ApiKey } from "./steps/Step6ApiKey";
import { Step7Portals } from "./steps/Step7Portals";
import { Step8Ready } from "./steps/Step8Ready";

const TOTAL_STEPS = 9; // 0-8

export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(true);
  const [data, setData] = useState<OnboardingData>(DEFAULT_DATA);

  function update(patch: Partial<OnboardingData>) {
    setData((prev) => ({ ...prev, ...patch }));
  }

  function transition(next: number) {
    setVisible(false);
    setTimeout(() => {
      setStep(next);
      setVisible(true);
    }, 160);
  }

  function goNext() { transition(step + 1); }
  function goBack() { transition(step - 1); }

  async function handleLaunch() {
    const result = await signIn("credentials", {
      email: data.email,
      password: data.password,
      redirect: false,
    });
    if (result?.ok) {
      router.push("/dashboard");
    } else {
      router.push("/login?reason=onboarding_complete");
    }
  }

  const stepProps = { data, update, onNext: goNext, onBack: goBack };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--bg)" }}>
      {/* Progress bar */}
      {step > 0 && step < TOTAL_STEPS - 1 && (
        <div className="w-full border-b-2" style={{ borderColor: "var(--border)" }}>
          <div
            className="h-0.5 transition-all duration-500"
            style={{
              background: "var(--accent)",
              width: `${(step / (TOTAL_STEPS - 2)) * 100}%`,
            }}
          />
        </div>
      )}

      {/* Step dots */}
      {step > 0 && step < TOTAL_STEPS - 1 && (
        <div className="flex items-center justify-center gap-2 py-4">
          {Array.from({ length: TOTAL_STEPS - 2 }, (_, i) => i + 1).map((i) => (
            <div
              key={i}
              className="w-2 h-2 border-2 transition-colors"
              style={{
                borderColor: i <= step ? "var(--accent)" : "var(--border)",
                background: i < step ? "var(--accent)" : i === step ? "var(--surface)" : "transparent",
              }}
            />
          ))}
        </div>
      )}

      {/* Step content */}
      <div
        className="flex-1 flex items-center justify-center px-4 py-8 transition-opacity duration-150"
        style={{ opacity: visible ? 1 : 0 }}
      >
        <div className="w-full">
          {step === 0 && <Step0Welcome onNext={goNext} />}
          {step === 1 && <Step1Identity {...stepProps} />}
          {step === 2 && <Step2Career {...stepProps} />}
          {step === 3 && <Step3Compensation {...stepProps} />}
          {step === 4 && <Step4Story {...stepProps} />}
          {step === 5 && <Step5CV {...stepProps} />}
          {step === 6 && <Step6ApiKey {...stepProps} />}
          {step === 7 && <Step7Portals {...stepProps} />}
          {step === 8 && (
            <Step8Ready data={data} onLaunch={handleLaunch} onBack={goBack} />
          )}
        </div>
      </div>
    </div>
  );
}
