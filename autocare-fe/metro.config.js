const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // Expo SDK 51's Metro does not resolve package export subpaths by default.
  // Resolve this one browser-only dependency without changing other imports.
  const name = platform === 'web' && moduleName === 'heic-to/csp'
    ? require.resolve('heic-to/csp')
    : moduleName;
  return (defaultResolve ?? context.resolveRequest)(context, name, platform);
};
module.exports = config;
