import { requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';

export interface InboxSms {
  id: string;
  address: string;
  body: string;
  date: number;
}

interface AysaSmsNative {
  hasSmsPermission(): boolean;
  readInbox(sinceMs: number, limit: number): Promise<InboxSms[]>;
}

const native = requireOptionalNativeModule<AysaSmsNative>('AysaSms');

export const smsAvailable = native != null;

export const AysaSms = {
  hasPermission: () => native?.hasSmsPermission() ?? false,
  /** Shows Android's "Allow Aysa to read SMS?" dialog. */
  requestPermission: async (): Promise<boolean> => {
    if (Platform.OS !== 'android' || !native) return false;
    const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_SMS, {
      title: 'Read bank SMS',
      message: 'Aysa reads bank and UPI messages on this phone to add your expenses automatically. Nothing is sent anywhere.',
      buttonPositive: 'Allow',
      buttonNegative: 'Not now',
    });
    return r === PermissionsAndroid.RESULTS.GRANTED;
  },
  readInbox: async (since: number, limit = 500) => (native ? native.readInbox(since, limit) : []),
};
