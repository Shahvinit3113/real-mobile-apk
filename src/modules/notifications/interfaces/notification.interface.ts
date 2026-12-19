export type PushCategory = 'leads' | 'visits' | 'followups' | 'deals' | 'system';

export interface IPushNotificationPayload {
  title?: string;
  body?: string;
  category?: PushCategory | string;
  targetTab?: string;
  entityUid?: string;
  channelId?: string;
  messageId?: string;
  notificationUid?: string;
  dataJson?: string;
}

export interface IServerNotificationItem {
  uid: string;
  tenantUid: string;
  userUid?: string | null;
  title: string;
  body: string;
  category: PushCategory;
  priority: 'high' | 'medium' | 'low';
  targetTab?: string | null;
  entityUid?: string | null;
  isRead: boolean;
  pushSent: boolean;
  createdAt: string;
}

export interface ILocalReminderInput {
  id: string;
  title: string;
  body: string;
  triggerAtMillis: number;
  channelId?: string;
  targetTab?: string;
  entityUid?: string;
  category?: PushCategory;
}
