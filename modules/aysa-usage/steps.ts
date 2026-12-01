import { requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';

interface AysaStepsNative {
  hasStepSensor(): boolean;
  readStepCounter(): Promise<number | null>;
}

const native = requireOptionalNativeModule<AysaStepsNative>('AysaSteps');

export const AysaSteps = {
  available: () => native?.hasStepSensor() ?? false,
  hasPermission: async () => {
    if (Platform.OS !== 'android' || !native) return false;
    if (Number(Platform.Version) < 29) return true;
    return PermissionsAndroid.check('android.permission.ACTIVITY_RECOGNITION');
  },
  requestPermission: async () => {
    if (Platform.OS !== 'android' || !native) return false;
    if (Number(Platform.Version) < 29) return true;
    const r = await PermissionsAndroid.request('android.permission.ACTIVITY_RECOGNITION', {
      title: 'Count your steps',
      message: 'Aysa uses the phone’s step counter to show your daily steps. Nothing leaves your phone.',
      buttonPositive: 'Allow',
      buttonNegative: 'Not now',
    });
    return r === PermissionsAndroid.RESULTS.GRANTED;
  },
  read: async (): Promise<number | null> => (native ? native.readStepCounter() : null),
};
