import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.gujjarspay.app',
  appName: "GUJJAR'S PAY",
  webDir: 'dist',
  backgroundColor: '#06070A',
  android: {
    allowMixedContent: false,
    backgroundColor: '#06070A',
    captureInput: true,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
