const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
const previous = config.resolver.resolveRequest;
const deps = require('./package.json').dependencies;
// Install using npx expo install react-native-maps expo-constants, then restart Metro.
config.resolver.resolveRequest = (context, name, platform) => {
  if (name === '../components/radar-map' && deps['react-native-maps'] &&
      (platform === 'android' || platform === 'ios')) {
    return { type: 'sourceFile', filePath: path.join(__dirname, 'src/components/google-radar.jsx') };
  }
  return (previous || context.resolveRequest)(context, name, platform);
};
module.exports = config;
