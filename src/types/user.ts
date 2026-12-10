export type UserSectionId = "profile" | "usage" | "preferences" | "security";

export type AvatarStyleId = "violet" | "fuchsia" | "amethyst" | "aurora";
export type ResponseLanguage = "id" | "en" | "auto";
export type CommunicationTone = "casual" | "professional" | "concise" | "detailed";
export type AnswerFormat = "auto" | "bullets" | "step-by-step";
export type IdleTimeoutOption = "off" | "15m" | "30m" | "60m";

export interface PersonalFact {
  id: string;
  text: string;
  createdAt: number;
}

export interface UserProfileData {
  // A. Profile Overview
  displayName: string;
  handle: string;
  email: string;
  role: string;
  bio: string;
  avatarStyle: AvatarStyleId;
  joinedAt: string;

  // C. Personal Preferences
  language: ResponseLanguage;
  timezone: string;
  tone: CommunicationTone;
  answerFormat: AnswerFormat;
  personalFacts: PersonalFact[];

  // D. Account & Security
  idleLock: IdleTimeoutOption;
  confirmBeforeDelete: boolean;
  maskHistoryPreview: boolean;
  proxyAuthEnabled: boolean;
  proxyAuthToken: string;
}
