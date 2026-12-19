import { ILeadItem } from '../../leads/interfaces/lead.interface';
import { IContactItem } from '../../contacts/interfaces/contact.interface';

export type CallLogType =
  | 'incoming'
  | 'outgoing'
  | 'missed'
  | 'rejected'
  | 'blocked'
  | 'voicemail'
  | 'answered_externally'
  | 'unknown';

export type CallPermissionStatus =
  | 'granted'
  | 'denied'
  | 'never_ask_again'
  | 'native_missing'
  | 'unsupported';

export interface IInsertedSim {
  subscriptionId: number;
  slotIndex: number;
  slotNumber: number;
  carrierName: string;
  displayName: string;
  phoneNumber: string | null;
  countryIso: string;
  accountIds: string[];
  isDefaultVoice: boolean;
  matchesUserPhone?: boolean;
}

export interface ICallHistoryItem {
  id: string;
  number: string;
  formattedNumber: string;
  cachedName: string | null;
  type: CallLogType;
  date: number;
  duration: number;
  phoneAccountId: string | null;
  phoneAccountComponentName: string | null;
  cachedNumberLabel: string | null;
  numberPresentation: number;
  isSimCall: boolean;
  simSlot: number | null;
  subscriptionId: number | null;
  simDisplayName: string | null;
  simPhoneNumber: string | null;
  matchedLead?: ILeadItem | null;
  matchedContact?: IContactItem | null;
}

export interface ISimCallPermissions {
  readCallLog: boolean;
  readPhoneState: boolean;
  readPhoneNumbers: boolean;
}

export interface ISimCallHistoryResult {
  sims: IInsertedSim[];
  calls: ICallHistoryItem[];
  permissions: ISimCallPermissions;
}
