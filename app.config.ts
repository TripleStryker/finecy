import type { ConfigContext, ExpoConfig } from 'expo/config';

const IS_DEV = process.env.APP_VARIANT === 'development';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_DEV ? 'Finecy (Dev)' : 'Finecy',
  slug: 'finency',
  scheme: 'finecy',
  owner: 'triplestrykers-team',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/expo/icon.png',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  assetBundlePatterns: ['**/*'],
  platforms: ['ios', 'android'],
  ios: {
    supportsTablet: true,
    bundleIdentifier: IS_DEV ? 'com.finecy.dev' : 'com.finecy.finecy',
    runtimeVersion: '1.0.0',
  },
  android: {
    package: IS_DEV ? 'com.finecy.dev' : 'com.finecy.finecy',
    runtimeVersion: {
      policy: 'appVersion',
    },
  },
  experiments: {
    typedRoutes: true,
    turboModules: true,
    tsconfigPaths: true,
  },
  extra: {
    eas: {
      projectId: '0abdc1fb-6577-4cd7-a47e-2b2bc3aefadc',
    },
  },
  updates: {
    url: 'https://u.expo.dev/0abdc1fb-6577-4cd7-a47e-2b2bc3aefadc',
  },
  plugins: [
    [
      'expo-splash-screen',
      {
        backgroundColor: '#fff',
        image: './assets/images/expo/icon.png',
        imageWidth: 200,
        resizeMode: 'contain',
        android: {
          adaptiveIcon: {
            foregroundImage: './assets/images/expo/adaptive-icon.png',
            backgroundColor: '#fff',
          },
        },
      },
    ],
    [
      'expo-font',
      {
        fonts: [
          'node_modules/@expo-google-fonts/inter/Inter_400Regular.ttf',
          'node_modules/@expo-google-fonts/inter/Inter_600SemiBold.ttf',
          'node_modules/@expo-google-fonts/inter/Inter_700Bold.ttf',
          'node_modules/@expo-google-fonts/source-serif-4/SourceSerif4_400Regular.ttf',
        ],
      },
    ],
    [
      'expo-dev-client',
      {
        addGeneratedScheme: !!IS_DEV,
      },
    ],
    'expo-router',
    [
      'expo-camera',
      {
        cameraPermission: 'Allow $(PRODUCT_NAME) to access your camera',
        recordAudioAndroid: false,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Allow $(PRODUCT_NAME) to open receipt photos',
        // Must match expo-camera: 'false' would remove the camera permission from the whole app.
        cameraPermission: 'Allow $(PRODUCT_NAME) to access your camera',
        microphonePermission: false,
      },
    ],
    ['expo-dev-launcher', { launchMode: 'most-recent' }],

    // [
    //   'expo-build-properties',
    //   {
    //     android: {
    //       compileSdkVersion: 35,
    //       targetSdkVersion: 35,
    //       buildToolsVersion: '35.0.0',
    //       minSdkVersion: 24,
    //       // ndkVersion: '26.1.10909125',
    //     },
    //     ios: {
    //       deploymentTarget: '15.1',
    //     },
    //   },
    // ],
  ],
});
