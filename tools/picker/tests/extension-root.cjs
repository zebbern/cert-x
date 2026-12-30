const path = require("node:path");

// The release suite supplies an extracted ZIP through CERTX_ROOT. Individual
// fixtures can still run against the developer checkout or the built directory.
module.exports = path.resolve(process.env.CERTX_ROOT || path.resolve(
  __dirname, "../../..", process.argv.includes("--dist") ? "dist" : "."
));
