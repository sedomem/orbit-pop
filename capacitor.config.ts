import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.orbitpop.studio',
  appName: 'ORBIT POP',
  webDir: 'dist',
  backgroundColor: '#0B0630',
  server: {
    androidScheme: 'https',
  },
  ios: {
    contentInset: 'never',
    backgroundColor: '#0B0630',
  },
  android: {
    backgroundColor: '#0B0630',
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#0B0630',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0B0630',
    },
  },
};

export default config;
