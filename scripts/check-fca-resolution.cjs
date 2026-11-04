"use strict";

const fs = require("node:fs");
const path = require("node:path");

const botRoot = path.resolve(__dirname, "..");
const manifest = JSON.parse(
  fs.readFileSync(path.join(botRoot, "package.json"), "utf8")
);
const entry = require.resolve("@cexy/wonfca", { paths: [botRoot] });
let packageRoot = path.dirname(entry);

while (packageRoot !== path.dirname(packageRoot)) {
  const candidate = path.join(packageRoot, "package.json");
  if (fs.existsSync(candidate)) {
    const dependency = JSON.parse(fs.readFileSync(candidate, "utf8"));
    if (dependency.name === "@cexy/wonfca") {
      const expectedEntry = path.resolve(packageRoot, dependency.exports?.["."]?.require);
      if (path.resolve(entry) !== expectedEntry) {
        throw new Error("Resolved FCA entry differs from its declared CommonJS export");
      }
      const importEntry = path.resolve(packageRoot, dependency.exports?.["."]?.import);
      const typesEntry = path.resolve(
        packageRoot,
        dependency.exports?.["."]?.types || dependency.types
      );
      if (!fs.statSync(importEntry).isFile() || !fs.statSync(typesEntry).isFile()) {
        throw new Error("Resolved FCA package is missing its ESM or type export");
      }
      process.stdout.write(`${JSON.stringify({
        dependency: manifest.dependencies["@cexy/wonfca"],
        version: dependency.version,
        packageRoot,
        require: path.relative(packageRoot, entry),
        import: path.relative(packageRoot, importEntry),
        types: path.relative(packageRoot, typesEntry),
        loaded: false
      }, null, 2)}\n`);
      process.exit(0);
    }
  }
  packageRoot = path.dirname(packageRoot);
}

throw new Error("Could not locate @cexy/wonfca package manifest");
