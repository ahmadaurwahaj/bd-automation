export interface OnboardingData {
  // Step 1: Identity
  email: string;
  password: string;
  fullName: string;
  location: string;

  // Step 2: Career
  archetypes: string[];
  seniority: string;
  targetRoles: string[];

  // Step 3: Compensation
  compensationMin: number;
  compensationMax: number;
  compensationCurrency: string;
  remotePreference: string[];

  // Step 4: Story
  headline: string;
  narrative: string;
  superpowers: string[];

  // Step 5: CV
  cvContent: string;
  cvMethod: "paste" | "scratch" | "";

  // Step 6: API Key
  apiKey: string;
  apiKeyVerified: boolean;

  // Step 7: Portals
  keywords: string[];
  minScore: number;
}

export const DEFAULT_DATA: OnboardingData = {
  email: "",
  password: "",
  fullName: "",
  location: "",
  archetypes: [],
  seniority: "Senior",
  targetRoles: [],
  compensationMin: 80000,
  compensationMax: 150000,
  compensationCurrency: "USD",
  remotePreference: [],
  headline: "",
  narrative: "",
  superpowers: [],
  cvContent: "",
  cvMethod: "",
  apiKey: "",
  apiKeyVerified: false,
  keywords: [],
  minScore: 3.5,
};

export interface StepProps {
  data: OnboardingData;
  update: (patch: Partial<OnboardingData>) => void;
  onNext: () => void;
  onBack: () => void;
}
