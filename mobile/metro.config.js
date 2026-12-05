// Metro, plus the website's pure business logic. A few files in ../src/lib
// (What's next, the rewards engine and catalog) have no browser or server
// code, so the app imports them as they are rather than keeping a second
// copy that drifts. They're reached as "@/lib/...", like on the web.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const shared = path.resolve(__dirname, "../src/lib");
const appModules = path.resolve(__dirname, "node_modules");

config.watchFolders = [...(config.watchFolders ?? []), shared];

const resolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const next = resolve ?? context.resolveRequest;
  if (moduleName.startsWith("@/lib/")) {
    return next(context, path.join(shared, moduleName.slice("@/lib/".length)), platform);
  }
  // Shared files resolve their packages (luxon) from the app, not the
  // website's node_modules, which Metro doesn't watch.
  if (context.originModulePath.startsWith(shared) && !moduleName.startsWith(".") && !moduleName.startsWith("/")) {
    return next({ ...context, originModulePath: path.join(appModules, "index.js") }, moduleName, platform);
  }
  return next(context, moduleName, platform);
};

module.exports = config;
// PREVIEW ONLY (never commit)
const _r = config.resolver.resolveRequest;
config.resolver.resolveRequest = (ctx, name, platform) => {
  if (platform === "web" && name === "expo-sqlite/kv-store") return { type: "sourceFile", filePath: path.join(__dirname, ".preview/kv.js") };
  return _r(ctx, name, platform);
};
