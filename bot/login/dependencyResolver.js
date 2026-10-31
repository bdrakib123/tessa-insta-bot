"use strict";

const fs = require("fs");
const path = require("path");
const { builtinModules, createRequire } = require("module");

const builtInModules = new Set(
	builtinModules.map(moduleName => moduleName.replace(/^node:/, ""))
);

const importPatterns = [
	/\brequire\s*\(\s*(['"`])([^'"`]+)\1\s*\)/g,
	/\bimport\s*\(\s*(['"`])([^'"`]+)\1\s*\)/g,
	/\b(?:import|export)\s+(?:[^;]*?\s+from\s+)?(["'])([^"']+)\1/g
];

function extractModuleSpecifiers(source) {
	const specifiers = new Set();
	for (const pattern of importPatterns) {
		pattern.lastIndex = 0;
		for (const match of source.matchAll(pattern))
			specifiers.add(match[2]);
	}
	return [...specifiers];
}

function getPackageName(specifier) {
	const parts = specifier.split("/");
	const packageName = specifier.startsWith("@")
		? parts.slice(0, 2).join("/")
		: parts[0];

	if (
		!packageName ||
		packageName === "." ||
		packageName === ".." ||
		!/^(?:@[A-Za-z0-9._-]+\/)?[A-Za-z0-9._-]+$/.test(packageName)
	)
		return null;

	return packageName;
}

function findPackageManifest(importerPath) {
	let directory = path.dirname(path.resolve(importerPath));
	let hasParent = true;
	while (hasParent) {
		const manifestPath = path.join(directory, "package.json");
		if (fs.existsSync(manifestPath))
			return manifestPath;

		const parent = path.dirname(directory);
		hasParent = parent !== directory;
		directory = parent;
	}
	return null;
}

function isOptionalDependency(packageName, importerPath) {
	const manifestPath = findPackageManifest(importerPath);
	if (!manifestPath)
		return false;

	try {
		const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
		return Object.prototype.hasOwnProperty.call(
			manifest.optionalDependencies || {},
			packageName
		);
	}
	catch (error) {
		throw new Error(`Unable to read dependency manifest "${manifestPath}": ${error.message}`);
	}
}

function isInstalledPackage(packageName, importerPath) {
	let directory = path.dirname(path.resolve(importerPath));
	let hasParent = true;
	while (hasParent) {
		if (fs.existsSync(path.join(directory, "node_modules", packageName)))
			return true;

		const parent = path.dirname(directory);
		hasParent = parent !== directory;
		directory = parent;
	}
	return false;
}

function classifyDependency(specifier, importerPath) {
	if (typeof specifier !== "string" || !specifier)
		return { type: "LOCAL", specifier };

	const builtInName = specifier.startsWith("node:")
		? specifier.slice("node:".length)
		: specifier;
	if (builtInModules.has(builtInName))
		return { type: "BUILTIN", specifier };

	if (
		specifier.startsWith(".") ||
		specifier.startsWith("/") ||
		specifier.startsWith("\\") ||
		specifier.startsWith("file:") ||
		specifier.startsWith("#") ||
		/^[A-Za-z]:[\\/]/.test(specifier) ||
		specifier.startsWith("@/")
	)
		return { type: "LOCAL", specifier };

	const packageName = getPackageName(specifier);
	if (!packageName)
		return { type: "LOCAL", specifier };

	const resolveFromImporter = createRequire(path.resolve(importerPath));
	try {
		resolveFromImporter.resolve(specifier);
		return { type: "INSTALLED", specifier, packageName };
	}
	catch (error) {
		if (isInstalledPackage(packageName, importerPath))
			return { type: "INSTALLED", specifier, packageName };
		if (isOptionalDependency(packageName, importerPath))
			return { type: "OPTIONAL", specifier, packageName };
		return { type: "MISSING", specifier, packageName };
	}
}

function scanDependencies(source, importerPath) {
	return extractModuleSpecifiers(source).map(specifier =>
		classifyDependency(specifier, importerPath)
	);
}

module.exports = {
	classifyDependency,
	extractModuleSpecifiers,
	scanDependencies
};
