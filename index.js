/**
 * HOON TESSA BOT
 * @author NTKhang
 * Modified Modified Modified & optimized by Hoon optimized by Hoon optimized by Hoon
 */

"use strict";

process.env.NODE_ENV = process.env.NODE_ENV || "production";
process.env.EXPRESS_NO_WARNINGS = "true";

const { spawn } = require("child_process");
const { randomUUID } = require("crypto");
const express = require("express");
const log = require("./logger/log.js");

const processInstanceId = randomUUID();
global.__diagProcessInstanceId = processInstanceId;

function logDiagnostic(prefix, message) {
    console.log(
        `[${prefix}] pid=${process.pid} instance=${processInstanceId} timestamp=${new Date().toISOString()} ${message}`
    );
}

logDiagnostic(
    "DIAG-PROCESS",
    `startup ppid=${process.ppid} uptime=${process.uptime()}`
);

const originalProcessExit = process.exit;
process.exit = function (code) {
    logDiagnostic(
        "DIAG-PROCESS",
        `process.exit requested code=${code === undefined ? "default" : code}`
    );
    return originalProcessExit.call(process, code);
};

process.on("exit", (code) => {
    logDiagnostic("DIAG-PROCESS", `process exit code=${code}`);
});

const app = express();

const PORT = Number(process.env.PORT) || 3000;
const BOT_FILE = "./tessa.js";

let child = null;
let shuttingDown = false;
let restartTimer = null;
let forceExitTimer = null;
let serverClosed = false;
let restartCount = 0;
let childStartedAt = 0;

const MAX_RESTARTS = 10;
const RESTART_DELAY = 3000;
const STABLE_RUNTIME_MS = 5 * 60 * 1000;
const FATAL_SESSION_EXIT_CODE = 78;

// ============================================================
// LARGE HTML LOG BLOCKER
// ============================================================

const originalConsole = {
    log: console.log.bind(console),
    error: console.error.bind(console),
    warn: console.warn.bind(console)
};

function isHugeFacebookHTML(value) {
    if (typeof value !== "string") return false;

    if (value.length < 5000) return false;

    return (
        value.includes("<!DOCTYPE html") ||
        value.includes("<html") ||
        value.includes("CurrentCommunityInitialData") ||
        value.includes("requireLazy(") ||
        value.includes("MqttChannel")
    );
}

function containsHugeFacebookHTML(args) {
    return args.some(isHugeFacebookHTML);
}

console.log = (...args) => {
    if (containsHugeFacebookHTML(args)) {
        originalConsole.warn(
            "[TESSA] Large HTML log suppressed"
        );
        return;
    }

    originalConsole.log(...args);
};

console.error = (...args) => {
    if (containsHugeFacebookHTML(args)) {
        originalConsole.warn(
            "[TESSA] Large HTML error suppressed"
        );
        return;
    }

    originalConsole.error(...args);
};

console.warn = (...args) => {
    if (containsHugeFacebookHTML(args)) {
        originalConsole.warn(
            "[TESSA] Large HTML warning suppressed"
        );
        return;
    }

    originalConsole.warn(...args);
};

// ============================================================
// EXPRESS SERVER
// ============================================================

app.disable("x-powered-by");

app.get("/", (req, res) => {
    res.status(200).send("HOON TESSA BOT Running 🚀");
});

app.get("/ping", (req, res) => {
    res.status(200).json({
        status: "online",
        bot: "HOON TESSA BOT",
        uptime: Math.floor(process.uptime()),
        pid: process.pid,
        restartCount,
        time: new Date().toISOString()
    });
});

app.get("/health", (req, res) => {
    const online = child && !child.killed;

    res.status(online ? 200 : 503).json({
        status: online ? "online" : "offline",
        bot: "HOON TESSA BOT",
        pid: child?.pid || null,
        uptime: Math.floor(process.uptime()),
        restartCount,
        time: new Date().toISOString()
    });
});

const server = app.listen(PORT, "0.0.0.0", () => {
    log.info(
        "WEB SERVER",
        `HOON TESSA BOT web server running on port ${PORT}`
    );
});

// ============================================================
// ERROR GUARD
// ============================================================

function isECONNRESET(error) {
    return (
        error?.code === "ECONNRESET" ||
        String(error).includes("ECONNRESET")
    );
}

process.on("uncaughtException", error => {
    if (isECONNRESET(error)) {
        log.warn("NETWORK", "ECONNRESET ignored");
        return;
    }

    log.err(
        "UNCAUGHT_EXCEPTION",
        error?.stack || error
    );
});

process.on("unhandledRejection", error => {
    if (isECONNRESET(error)) {
        log.warn("NETWORK", "ECONNRESET ignored");
        return;
    }

    log.err(
        "UNHANDLED_REJECTION",
        error?.stack || error
    );
});

// ============================================================
// START TESSA
// ============================================================

function startTessa() {
    if (shuttingDown) return;

    if (child && child.exitCode === null && child.signalCode === null) {
        log.warn(
            "TESSA",
            "Bot process is already running"
        );
        return;
    }

    if (restartCount >= MAX_RESTARTS) {
        log.err(
            "TESSA",
            `Maximum restart limit reached (${MAX_RESTARTS}).`
        );

        shutdown("MAX_RESTARTS");
        return;
    }

    log.info(
        "TESSA",
        `Starting HOON TESSA BOT... attempt ${restartCount + 1}`
    );

    child = spawn(
        process.execPath,
        [BOT_FILE],
        {
            cwd: __dirname,

            stdio: [
                "inherit",
                "inherit",
                "inherit",
                "ipc"
            ],

            shell: false,

            env: {
                ...process.env,
                NODE_ENV: process.env.NODE_ENV || "production"
            }
        }
    );

    childStartedAt = Date.now();

    logDiagnostic(
        "DIAG-SUPERVISOR",
        `child spawned childPid=${child.pid} restartCount=${restartCount}`
    );

    // --------------------------------------------------------
    // CHILD IPC
    // --------------------------------------------------------

    child.on("message", message => {
        if (message === "heartbeat") {
            log.info("HEARTBEAT", "HOON TESSA BOT alive");
        }
    });

    // --------------------------------------------------------
    // CHILD ERROR
    // --------------------------------------------------------

    child.on("error", error => {
        log.err(
            "TESSA_PROCESS_ERROR",
            error?.stack || error
        );
    });

    child.on("exit", (code, signal) => {
        logDiagnostic(
            "DIAG-SUPERVISOR",
            `child exit childPid=${child.pid} code=${code} signal=${signal || "none"} restartCount=${restartCount}`
        );
    });

    // --------------------------------------------------------
    // CHILD EXIT
    // --------------------------------------------------------

    child.on("close", (code, signal) => {
        const closedChildPid = child?.pid;
        child = null;

        logDiagnostic(
            "DIAG-SUPERVISOR",
            `child close childPid=${closedChildPid} code=${code} signal=${signal || "none"} restartCount=${restartCount}`
        );

        if (shuttingDown) {
            log.info(
                "TESSA",
                "Bot process closed during shutdown."
            );
            if (serverClosed) {
                clearTimeout(forceExitTimer);
                process.exit(0);
            }
            return;
        }

        if (code === FATAL_SESSION_EXIT_CODE) {
            log.err("TESSA", "Instagram session is rejected or requires a security checkpoint. Automatic restart stopped; fix the session before starting again.");
            shutdown("FATAL_INSTAGRAM_SESSION");
            return;
        }

        const runtimeMs = childStartedAt ? Date.now() - childStartedAt : 0;
        childStartedAt = 0;
        if (runtimeMs >= STABLE_RUNTIME_MS && restartCount > 0) {
            log.info("TESSA", `Stable runtime reached (${Math.round(runtimeMs / 1000)}s). Resetting restart counter.`);
            restartCount = 0;
        }

        log.warn(
            "TESSA",
            `Bot exited. code=${code}, signal=${signal || "none"}`
        );

        // Exit code 0 normally means intentional shutdown.
        if (code === 0) {
            log.info(
                "TESSA",
                "Bot stopped normally. Restarting..."
            );
        }

        restartCount++;

        if (restartCount >= MAX_RESTARTS) {
            log.err(
                "TESSA",
                `Too many restarts (${MAX_RESTARTS}).`
            );

            shutdown("MAX_RESTARTS");
            return;
        }

        log.info(
            "TESSA",
            `Restarting in ${RESTART_DELAY / 1000}s...`
        );

        clearTimeout(restartTimer);

        restartTimer = setTimeout(() => {
            restartTimer = null;
            startTessa();
        }, RESTART_DELAY);
    });
}

// ============================================================
// SAFE SHUTDOWN
// ============================================================

function shutdown(signal) {
    if (shuttingDown) return;

    shuttingDown = true;

    log.warn(
        "SYSTEM",
        `${signal} received. Shutting down HOON TESSA BOT...`
    );
    logDiagnostic("DIAG-SUPERVISOR", `shutdown requested signal=${signal}`);

    clearTimeout(restartTimer);

    if (child && !child.killed) {
        try {
            child.kill("SIGTERM");
        }
        catch (error) {
            log.err(
                "SHUTDOWN",
                error?.stack || error
            );
        }
    }

    forceExitTimer = setTimeout(() => {
        if (child && child.exitCode === null && child.signalCode === null) {
            try {
                child.kill("SIGKILL");
            }
            catch {}
        }

        try {
            server.close();
        }
        catch {}

        process.exit(0);
    }, 5000);

    forceExitTimer.unref();

    try {
        server.close(() => {
            serverClosed = true;
            if (!child) {
                clearTimeout(forceExitTimer);
                process.exit(0);
            }
        });
    }
    catch {
        serverClosed = true;
        if (!child) {
            clearTimeout(forceExitTimer);
            process.exit(0);
        }
    }
}

// ============================================================
// SIGNALS
// ============================================================

process.on("SIGINT", () => {
    shutdown("SIGINT");
});

process.on("SIGTERM", () => {
    shutdown("SIGTERM");
});

// ============================================================
// START
// ============================================================

startTessa();
