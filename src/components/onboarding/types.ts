export interface OnboardingData {
  // Step 1: Identity
  email: string;
  password: string;
  fullName: string;
  city: string;

  // Step 2: Career
  currentRole: string;
  targetRoles: string[];
  remotePreference: string[];

  // Step 3: Compensation
  salaryExpectationMin: number;
  salaryExpectationMax: number;
  salaryExpectationCurrency: string;

  // Step 4: Story
  headline: string;
  professionalSummary: string;

  // Step 5: (CV upload — done in Settings after onboarding)

  // Step 6: API Key
  apiKey: string;
  apiKeyVerified: boolean;

  // Step 7: Portals
  stepstoneEmail: string;
  stepstonePassword: string;
  xingEmail: string;
  xingPassword: string;
}

export const DEFAULT_DATA: OnboardingData = {
  email: "",
  password: "",
  fullName: "",
  city: "",
  currentRole: "",
  targetRoles: [],
  remotePreference: [],
  salaryExpectationMin: 60000,
  salaryExpectationMax: 100000,
  salaryExpectationCurrency: "EUR",
  headline: "",
  professionalSummary: "",
  apiKey: "",
  apiKeyVerified: false,
  stepstoneEmail: "",
  stepstonePassword: "",
  xingEmail: "",
  xingPassword: "",
};

export interface StepProps {
  data: OnboardingData;
  update: (patch: Partial<OnboardingData>) => void;
  onNext: () => void;
  onBack: () => void;
}
