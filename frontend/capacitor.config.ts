import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.lsons.finance',
  appName: 'LS Finance',
  webDir: 'dist',
  // http (not https) so the app can talk to the server on your own network during testing
  server: { androidScheme: 'http', cleartext: true },
};

export default config;
