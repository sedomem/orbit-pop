import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.orbitpop.studio',
  appName: 'ORBIT POP',
  webDir: 'dist',
  backgroundColor: '#070B19',
  server: {
    androidScheme: 'https',
  },
  ios: {
    contentInset: 'never',
    backgroundColor: '#070B19',
  },
  android: {
    backgroundColor: '#070B19',
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#070B19',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#070B19',
    },
  },
};

export default config;
