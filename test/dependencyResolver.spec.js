"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { builtinModules } = require("node:module");
const test = require("node:test");
const {
	classifyDependency,
	scanDependencies
} = require("../bot/login/dependencyResolver.js");

const importerPath = path.resolve(__filename);

test("classifies every runtime built-in with and without the node: prefix", () => {
	for (const moduleName of builtinModules) {
		const normalizedName = moduleName.replace(/^node:/, "");
		assert.equal(
			classifyDependency(normalizedName, importerPath).type,
			"BUILTIN",
			normalizedName
		);
		assert.equal(
			classifyDependency(`node:${normalizedName}`, importerPath).type,
			"BUILTIN",
			`node:${normalizedName}`
		);
	}
});

test("scans CommonJS, ES module, and dynamic import forms", () => {
	const imports = [
		'require("fs")',
		'require("node:fs")',
		'import fs from "https"',
		'import stream from "node:stream"',
		'import("crypto")',
		'import("node:os")',
		'const childProcess = require("child_process")',
		'import("node:child_process")'
	].join(";\n");
	const results = scanDependencies(imports, importerPath);

	assert.equal(results.length, 8);
	assert.ok(results.every(result => result.type === "BUILTIN"));
});

test("does not treat local imports, installed packages, or optional packages as missing", () => {
	assert.equal(classifyDependency("../bot/login/login.js", importerPath).type, "LOCAL");
	assert.equal(classifyDependency(path.resolve("bot/login/login.js"), importerPath).type, "LOCAL");
	assert.equal(classifyDependency("@/utils", importerPath).type, "LOCAL");
	assert.equal(classifyDependency("express", importerPath).type, "INSTALLED");
	assert.equal(classifyDependency("@google/genai", importerPath).type, "INSTALLED");

	const fixtureDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "dependency-resolver-"));
	try {
		const fixtureImporter = path.join(fixtureDirectory, "entry.js");
		fs.writeFileSync(fixtureImporter, "");
		fs.writeFileSync(
			path.join(fixtureDirectory, "package.json"),
			JSON.stringify({
				optionalDependencies: {
					"intentionally-optional-fixture": "1.0.0"
				}
			})
		);
		assert.equal(
			classifyDependency("intentionally-optional-fixture", fixtureImporter).type,
			"OPTIONAL"
		);
	}
	finally {
		fs.rmSync(fixtureDirectory, { recursive: true, force: true });
	}
});

test("reports a genuinely missing third-party package as missing", () => {
	const missingPackage = `hoon-missing-fixture-${process.pid}`;
	assert.deepEqual(
		classifyDependency(missingPackage, importerPath),
		{
			type: "MISSING",
			specifier: missingPackage,
			packageName: missingPackage
		}
	);
});
