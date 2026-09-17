// TESSA_TEMP_HTML_LOG_BLOCKER
// Prevent huge Facebook HTML responses from flooding the terminal.
const __tessaOriginalConsole = {
    log: console.log,
    error: console.error,
    warn: console.warn
};

function __tessaIsHugeFacebookHtml(value) {
    if (typeof value !== "string") return false;

    return (
        value.length > 5000 &&
        (
            value.includes("<!DOCTYPE html") ||
            value.includes("<html") ||
            value.includes("CurrentCommunityInitialData") ||
            value.includes("requireLazy(")
        )
    );
}

function __tessaHasHugeFacebookHtml(args) {
    return args.some(__tessaIsHugeFacebookHtml);
}

console.log = (...args) => {
    if (__tessaHasHugeFacebookHtml(args)) {
        __tessaOriginalConsole.warn(
            "[TESSA] Large Facebook HTML log suppressed"
        );
        return;
    }
    __tessaOriginalConsole.log(...args);
};

console.error = (...args) => {
    if (__tessaHasHugeFacebookHtml(args)) {
        __tessaOriginalConsole.warn(
            "[TESSA] Large Facebook HTML error suppressed"
        );
        return;
    }
    __tessaOriginalConsole.error(...args);
};

console.warn = (...args) => {
    if (__tessaHasHugeFacebookHtml(args)) {
        __tessaOriginalConsole.warn(
            "[TESSA] Large Facebook HTML warning suppressed"
        );
        return;
    }
    __tessaOriginalConsole.warn(...args);
};
// END TESSA_TEMP_HTML_LOG_BLOCKER

/**
 * @author NTKhang
 * ! The source code is written by NTKhang, please don't change the author's name everywhere. Thank you for using
 * ! Official source code: https://github.com/ntkhang03/Goat-Bot-V2
 * ! If you do not download the source code from the above address, you are using an unknown version and at risk of having your account hacked
 */
process.env.NODE_ENV = "production";
process.env.EXPRESS_NO_WARNINGS = "true";

process.env.NODE_ENV = "production";
process.env.EXPRESS_NO_WARNINGS = "true";

const { spawn } = require("child_process");
const log = require("./logger/log.js");
const express = require("express");
const app = express();

app.get("/", (req, res) => {
	res.status(200).send("Rakib Goat Bot Running");
});

// Render MUST detect a running web server
app.listen(process.env.PORT || 3000, () => {
	console.log("Web service running on port:", process.env.PORT || 3000);
});

function startProject() {
	const child = spawn("node", ["Goat.js"], {
		cwd: __dirname,
		stdio: ["inherit", "inherit", "inherit", "ipc"],
		shell: false // FIXED (better)
	});

	child.on("close", (code) => {
		if (code == 2) {
			log.info("Restarting Project...");
			startProject();
		}
	});
}

startProject();
