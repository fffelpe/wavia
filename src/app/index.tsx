// Expo inlines this public flag at bundle time. Never mount the live app in a demo build.
/* eslint-disable @typescript-eslint/no-require-imports -- do not import both entry points eagerly */
const WaviaApp = process.env.EXPO_PUBLIC_WAVIA_BETA === '1'
  ? require('../components/BetaEntry').default
  : require('../components/Wavia').default;
export default WaviaApp;
