"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");
const semver = require("semver");

const botRoot = path.resolve(__dirname, "..");
const validationScript = path.join(botRoot, "scripts/check-fca-resolution.cjs");
const manifest = JSON.parse(
	fs.readFileSync(path.join(botRoot, "package.json"), "utf8")
);
const lockfile = JSON.parse(
	fs.readFileSync(path.join(botRoot, "package-lock.json"), "utf8")
);
const expectedRange = manifest.dependencies["@cexy/wonfca"];
const lockedVersion = lockfile.packages["node_modules/@cexy/wonfca"].version;

test("FCA package resolution validation is static and does not load package code", () => {
	const source = fs.readFileSync(validationScript, "utf8");
	const requiredModules = [...source.matchAll(/\brequire\(\s*["']([^"']+)["']\s*\)/g)]
		.map(match => match[1])
		.sort();
	assert.deepEqual(requiredModules, ["node:fs", "node:path"]);
	assert.doesNotMatch(source, /\bimport\s*(?:\(|[^;]+?\sfrom\s*["'])/);

	const result = spawnSync(process.execPath, [validationScript], {
		cwd: botRoot,
		encoding: "utf8"
	});
	assert.equal(result.status, 0, result.stderr);
	const resolved = JSON.parse(result.stdout);
	assert.equal(resolved.dependency, expectedRange);
	assert.equal(resolved.version, lockedVersion);
	assert.ok(
		semver.satisfies(resolved.version, expectedRange),
		`Installed FCA ${resolved.version} does not satisfy ${expectedRange}`
	);
	assert.equal(resolved.require, "dist/cjs.cjs");
	assert.equal(resolved.import, "dist/index.mjs");
	assert.equal(resolved.types, "dist/index.d.ts");
	assert.equal(resolved.loaded, false);
});

test("bot tests do not import a bot entrypoint or execute the FCA package", () => {
	const testFiles = fs.readdirSync(__dirname)
		.filter(file => file.endsWith(".spec.js"))
		.map(file => path.join(__dirname, file));
	const unsafeImport = /(?:require\s*\(\s*|import\s*\(\s*)["'](?:@cexy\/wonfca|\.{1,2}\/(?:index(?:\.js)?|)?)["']/;

	for (const filename of testFiles) {
		assert.doesNotMatch(
			fs.readFileSync(filename, "utf8"),
			unsafeImport,
			`Unsafe entrypoint import in ${path.basename(filename)}`
		);
	}
});
