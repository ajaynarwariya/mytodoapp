import { requireOptionalNativeModule } from 'expo';

interface AysaWidgetNative {
  update(json: string): void;
  takePendingGlasses(): number;
}

const native = requireOptionalNativeModule<AysaWidgetNative>('AysaWidget');

export const AysaWidget = {
  update: (data: { title: string; glasses: number; goal: number; steps: string; score: string; next: string }) =>
    native?.update(JSON.stringify(data)),
  takePendingGlasses: () => native?.takePendingGlasses() ?? 0,
};
