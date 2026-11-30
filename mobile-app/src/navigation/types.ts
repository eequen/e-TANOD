import type { BroadcastFeedItem } from "../services/api";

export type RootStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;

  // Main tab container
  MainTabs: undefined;

  // Full screen flows (no bottom bar)
  ReportStatus: { reportId?: number } | undefined;
  ReportSubmitted: { reportId?: number; queuedId?: string };
  PendingReports: undefined;
  FamilyHeadcount: undefined;
  ResidentMap: undefined;
  BroadcastInbox: undefined;
  BulletinDetail: { item: BroadcastFeedItem };
  ReportCasualty: undefined;
  PreDisasterToolkit: undefined;
  Placeholder: { title: string };
};