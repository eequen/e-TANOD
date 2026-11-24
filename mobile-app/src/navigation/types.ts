import type { BroadcastFeedItem } from "../services/api";

export type RootStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  Home: undefined;
  ProfileSettings: undefined;
  EmergencyPhonebook: undefined;
  ReportStatus: { reportId?: number } | undefined;
  ReportSubmitted: { reportId: number };
  FamilyHeadcount: undefined;
  ResidentMap: undefined;
  PersonalInfo: undefined;
  HouseholdInfo: undefined;
  NotificationSettings: undefined;
  BroadcastInbox: undefined;
  BulletinDetail: { item: BroadcastFeedItem };
  SecuritySettings: undefined;
  HelpSupport: undefined;
  ReportCasualty: undefined;
  PreDisasterToolkit: undefined;
  Placeholder: { title: string };
};