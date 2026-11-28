// electron-builder afterPack hook: copies the standalone Next.js server into
// the packaged app's resources/server. extraResources can't do this, as it
// skips node_modules and dot folders such as .next.
const { cpSync } = require("node:fs");
const path = require("node:path");

exports.default = async function afterPack(context) {
  const resources =
    context.electronPlatformName === "darwin"
      ? path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`, "Contents", "Resources")
      : path.join(context.appOutDir, "resources");
  cpSync(path.join(__dirname, "..", ".next", "standalone"), path.join(resources, "server"), {
    recursive: true,
    dereference: true,
  });
};
