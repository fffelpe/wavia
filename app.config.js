// Keep app.json as the source of the base Expo configuration.
module.exports = ({ config }) => {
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
