// Keep app.json as the source of the base Expo configuration.
const fs = require('node:fs');
const path = require('node:path');
module.exports = ({ config }) => {
  const beta = process.env.WAVIA_APP_VARIANT === 'beta';
  if (beta !== (process.env.EXPO_PUBLIC_WAVIA_BETA === '1')) {
    throw new Error('WAVIA_APP_VARIANT=beta and EXPO_PUBLIC_WAVIA_BETA=1 must be set together.');
  }
  if (beta) {
    const icon = './assets/beta/icon.png';
    const filename = path.resolve(__dirname, icon);
    const png = Buffer.from(fs.readFileSync(filename + '.b64', 'utf8').trim(), 'base64');
    if (!fs.existsSync(filename) || !fs.readFileSync(filename).equals(png)) fs.writeFileSync(filename, png);
    const { adaptiveIcon, ...android } = config.android || {};
    const blocked = [
      'ACCESS_FINE_LOCATION','ACCESS_COARSE_LOCATION','ACCESS_BACKGROUND_LOCATION','RECORD_AUDIO','CAMERA',
      'READ_MEDIA_IMAGES','READ_MEDIA_VIDEO','READ_MEDIA_VISUAL_USER_SELECTED','READ_EXTERNAL_STORAGE','WRITE_EXTERNAL_STORAGE'
    ].map(p => 'android.permission.' + p);
    return {
      ...config, name: 'WAVIA Beta', version: '0.3.0', scheme: 'wavia-beta', icon, userInterfaceStyle: 'dark',
      ios: { ...config.ios, bundleIdentifier: 'social.joinwavia.beta', buildNumber: '1', icon },
      android: { ...android, package: 'social.joinwavia.beta', versionCode: 1, icon, blockedPermissions: [...new Set([...(android.blockedPermissions || []), ...blocked])] },
      plugins: ['expo-router', ['expo-splash-screen', { backgroundColor: '#17102c', image: icon, imageWidth: 96 }]],
      extra: { ...config.extra, waviaBeta: true, radarGoogle: { android: false, ios: false } },
      updates: { enabled: false },
    };
  }
  const android = process.env.WAVIA_MAPS_ANDROID?.trim();
  const ios = process.env.WAVIA_MAPS_IOS?.trim();
  const plugins = (config.plugins || []).filter(p =>
    (Array.isArray(p) ? p[0] : p) !== 'react-native-maps');
  if (android || ios) {
    plugins.push(['react-native-maps', {
      ...(android ? { androidGoogleMapsApiKey: android } : {}),
      ...(ios ? { iosGoogleMapsApiKey: ios } : {}),
    }]);
  }
  return {
    ...config, plugins,
    extra: { ...config.extra, radarGoogle: { android: !!android, ios: !!ios } },
  };
};
