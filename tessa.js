/**
 * HOON TESSA BOT
 * @author NTKhang
 * Modified Modified Modified & optimized by Hoon optimized by Hoon optimized by Hoon
 *
 * Main bot bootstrap / initializer
 */

"use strict";

process.env.NODE_ENV = process.env.NODE_ENV || "production";
process.env.EXPRESS_NO_WARNINGS = "true";
process.env.BLUEBIRD_W_FORGOTTEN_RETURN = "0";

const fs = require("fs-extra");
const path = require("path");
const { randomUUID } = require("crypto");
const mongoose = require("mongoose");
const { google } = require("googleapis");
const nodemailer = require("nodemailer");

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

mongoose.set("strictQuery", true);

// ============================================================
// BASIC CONFIG
// ============================================================

const { NODE_ENV } = process.env;

const isDevelopment = NODE_ENV === "development";

const dirConfig = path.normalize(
    path.join(
        __dirname,
        isDevelopment ? "config.dev.json" : "config.json"
    )
);

const dirConfigCommands = path.normalize(
    path.join(
        __dirname,
        isDevelopment
            ? "configCommands.dev.json"
            : "configCommands.json"
    )
);

const dirAccount = path.normalize(
    path.join(
        __dirname,
        isDevelopment ? "account.dev.txt" : "account.txt"
    )
);

// ============================================================
// ERROR NORMALIZER
// ============================================================

function getErrorMessage(error) {
    if (!error) return "Unknown error";

    return (
        error?.stack ||
        error?.message ||
        String(error)
    );
}

function isECONNRESET(error) {
    return (
        error?.code === "ECONNRESET" ||
        String(error).includes("ECONNRESET")
    );
}

// ============================================================
// GLOBAL ERROR HANDLING
// ============================================================

process.on("uncaughtException", error => {
    if (isECONNRESET(error)) {
        log.warn("NETWORK", "ECONNRESET ignored");
        return;
    }

    log.err(
        "UNCAUGHT_EXCEPTION",
        getErrorMessage(error)
    );

    /*
     * Do not immediately kill the process here.
     * index.js is the supervisor and can restart TESSA
     * if the process actually becomes unavailable.
     */
});

process.on("unhandledRejection", error => {
    if (isECONNRESET(error)) {
        log.warn("NETWORK", "ECONNRESET ignored");
        return;
    }

    log.err(
        "UNHANDLED_REJECTION",
        getErrorMessage(error)
    );
});

// ============================================================
// VALID JSON
// ============================================================

function validJSON(filePath) {
    try {
        if (!fs.existsSync(filePath)) {
            throw new Error(
                `File "${filePath}" not found`
            );
        }

        const content = fs.readFileSync(
            filePath,
            "utf8"
        );

        JSON.parse(content);

        return true;
    }
    catch (error) {
        throw new Error(
            `Invalid JSON "${filePath}": ${error.message}`
        );
    }
}

// ============================================================
// VALIDATE CONFIG FILES
// ============================================================

for (const filePath of [
    dirConfig,
    dirConfigCommands
]) {
    try {
        validJSON(filePath);
    }
    catch (error) {
        log.err(
            "CONFIG",
            getErrorMessage(error)
        );

        /*
         * Exit code 2 = controlled restart request.
         * index.js will restart TESSA.
         */
        process.exit(2);
    }
}

// ============================================================
// LOAD CONFIG
// ============================================================

let config;
let configCommands;

try {
    config = require(dirConfig);
    configCommands = require(dirConfigCommands);
}
catch (error) {
    log.err(
        "CONFIG",
        getErrorMessage(error)
    );

    process.exit(2);
}

// ============================================================
// NORMALIZE WHITELIST
// ============================================================

if (
    Array.isArray(
        config?.whiteListMode?.whiteListIds
    )
) {
    config.whiteListMode.whiteListIds =
        config.whiteListMode.whiteListIds.map(
            id => String(id)
        );
}

// ============================================================
// GLOBAL GOATBOT COMPATIBILITY
// ============================================================
// Keep global.GoatBot name so existing commands/modules
// don't break. Internal bot name is TESSA.

global.GoatBot = {
    startTime:
        Date.now() -
        process.uptime() * 1000,

    commands: new Map(),
    eventCommands: new Map(),

    commandFilesPath: [],
    eventCommandsFilesPath: [],

    aliases: new Map(),

    onFirstChat: [],
    onChat: [],
    onEvent: [],
    onReply: new Map(),
    onReaction: new Map(),
    onAnyEvent: [],

    config,
    configCommands,

    envCommands: {},
    envEvents: {},
    envGlobal: {},

    Listening: null,
    oldListening: [],

    callbackListenTime: {},

    storage5Message: [],

    fcaApi: null,
    botID: null
};

// ============================================================
// DATABASE
// ============================================================

global.db = {
    allThreadData: [],
    allUserData: [],
    allDashBoardData: [],
    allGlobalData: [],

    threadModel: null,
    userModel: null,
    dashboardModel: null,
    globalModel: null,

    threadsData: null,
    usersData: null,
    dashBoardData: null,
    globalData: null,

    receivedTheFirstMessage: {}
};

// ============================================================
// GLOBAL CLIENT
// ============================================================

global.client = {
    dirConfig,
    dirConfigCommands,
    dirAccount,

    countDown: {},
    cache: {},

    database: {
        creatingThreadData: [],
        creatingUserData: [],
        creatingDashBoardData: [],
        creatingGlobalData: []
    },

    commandBanned:
        configCommands.commandBanned
};

// ============================================================
// UTILS
// ============================================================

const utils = require("./utils.js");

global.utils = utils;

// ============================================================
// TEMP STORAGE
// ============================================================

global.temp = {
    createThreadData: [],
    createUserData: [],
    createThreadDataError: [],

    filesOfGoogleDrive: {
        arraybuffer: {},
        stream: {},
        fileNames: {}
    },

    contentScripts: {
        cmds: {},
        events: {}
    }
};

// ============================================================
// CONFIG ENV
// ============================================================

global.GoatBot.envGlobal =
    configCommands.envGlobal || {};

global.GoatBot.envCommands =
    configCommands.envCommands || {};

global.GoatBot.envEvents =
    configCommands.envEvents || {};

const getText = global.utils.getText;

// Prevent unused warning / preserve compatibility.
global.GoatBot.getText = getText;

// ============================================================
// CONFIG HOT RELOAD
// ============================================================

function watchAndReloadConfig(
    filePath,
    property,
    logName
) {
    const watchers =
        global.__tessaConfigWatchers ||
        (global.__tessaConfigWatchers = new Map());

    const previousWatcher = watchers.get(filePath);
    if (previousWatcher) {
        previousWatcher.watcher?.close();
        if (previousWatcher.listener)
            fs.unwatchFile(filePath, previousWatcher.listener);
        if (previousWatcher.timer)
            clearTimeout(previousWatcher.timer);
    }

    let lastContent = fs.readFileSync(filePath, "utf8");
    const reload = () => {
        try {
            const content = fs.readFileSync(filePath, "utf8");
            if (content === lastContent)
                return;

            const newData = JSON.parse(content);
            lastContent = content;
            global.GoatBot[property] = newData;

            log.success(
                logName,
                `Reloaded ${filePath}`
            );
        }
        catch (error) {
            log.warn(
                logName,
                `Reload failed: ${error.message}`
            );
        }
    };

    const watcherState = { watcher: null, listener: null, timer: null };
    const scheduleReload = () => {
        if (watcherState.timer)
            clearTimeout(watcherState.timer);
        watcherState.timer = setTimeout(() => {
            watcherState.timer = null;
            reload();
        }, 100);
        watcherState.timer.unref?.();
    };

    try {
        watcherState.watcher = fs.watch(
            path.dirname(filePath),
            (_eventType, filename) => {
                if (!filename || filename.toString() === path.basename(filePath))
                    scheduleReload();
            }
        );
        watcherState.watcher.on("error", error => {
            log.warn(logName, `Native watcher failed: ${error.message}`);
            watcherState.watcher.close();
            watcherState.watcher = null;
            watcherState.listener = (_current, _previous) => scheduleReload();
            fs.watchFile(filePath, { interval: 5000 }, watcherState.listener);
        });
    }
    catch (error) {
        log.warn(logName, `Native watcher unavailable: ${error.message}`);
        watcherState.listener = (_current, _previous) => scheduleReload();
        fs.watchFile(filePath, { interval: 5000 }, watcherState.listener);
    }

    watchers.set(filePath, watcherState);

    if (!global.__tessaConfigWatcherCleanup) {
        global.__tessaConfigWatcherCleanup = () => {
            for (const [watchedPath, watcher] of watchers) {
                watcher.watcher?.close();
                if (watcher.listener)
                    fs.unwatchFile(watchedPath, watcher.listener);
                if (watcher.timer)
                    clearTimeout(watcher.timer);
            }
            watchers.clear();
            process.off("exit", global.__tessaConfigWatcherCleanup);
            global.__tessaConfigWatcherCleanup = null;
        };
        process.once("exit", global.__tessaConfigWatcherCleanup);
    }
}

watchAndReloadConfig(
    dirConfigCommands,
    "configCommands",
    "CONFIG COMMANDS"
);

watchAndReloadConfig(
    dirConfig,
    "config",
    "CONFIG"
);

// ============================================================
// AUTO RESTART
// ============================================================

if (
    Number(config?.autoRestart?.time) > 0
) {
    const restartTime =
        Number(config.autoRestart.time);

    setTimeout(() => {
        log.warn(
            "AUTO RESTART",
            "HOON TESSA BOT restarting..."
        );

        process.exit(2);
    }, restartTime);
}

// ============================================================
// GMAIL + GOOGLE DRIVE + LOGIN
// ============================================================

async function initializeTessa() {
    try {
        // ----------------------------------------------------
        // GMAIL
        // ----------------------------------------------------

        const gmailAccount =
            config?.credentials?.gmailAccount;

        let transporter = null;

        if (
            gmailAccount?.email &&
            gmailAccount?.clientId &&
            gmailAccount?.clientSecret &&
            gmailAccount?.refreshToken
        ) {
            const {
                email,
                clientId,
                clientSecret,
                refreshToken
            } = gmailAccount;

            const OAuth2 =
                google.auth.OAuth2;

            const OAuth2Client =
                new OAuth2(
                    clientId,
                    clientSecret
                );

            OAuth2Client.setCredentials({
                refresh_token: refreshToken
            });

            try {
                const accessToken =
                    await OAuth2Client.getAccessToken();

                if (accessToken) {
                    transporter =
                        nodemailer.createTransport({
                            service: "Gmail",

                            auth: {
                                type: "OAuth2",
                                user: email,
                                clientId,
                                clientSecret,
                                refreshToken,
                                accessToken
                            }
                        });

                    log.success(
                        "GMAIL",
                        "Gmail transporter initialized"
                    );
                }
            }
            catch (error) {
                log.warn(
                    "GMAIL",
                    `OAuth token unavailable: ${error.message}`
                );
            }
        }
        else {
            log.warn(
                "GMAIL",
                "Gmail credentials not configured"
            );
        }

        global.utils.sendMail =
            async function (options) {
                if (!transporter) {
                    return null;
                }

                try {
                    return await transporter.sendMail(
                        options
                    );
                }
                catch (error) {
                    log.warn(
                        "GMAIL",
                        `Send failed: ${error.message}`
                    );

                    return null;
                }
            };

        global.utils.transporter =
            transporter;

        // ----------------------------------------------------
        // GOOGLE DRIVE
        // ----------------------------------------------------

        try {
            if (
                global.utils.drive &&
                typeof global.utils.drive
                    .checkAndCreateParentFolder ===
                    "function"
            ) {
                const parentId =
                    await global.utils.drive
                        .checkAndCreateParentFolder(
                            "HOON TESSA BOT"
                        );

                global.utils.drive.parentID =
                    parentId;

                log.success(
                    "GOOGLE DRIVE",
                    "Drive initialized"
                );
            }
        }
        catch (error) {
            log.warn(
                "GOOGLE DRIVE",
                `Setup failed: ${error.message}`
            );
        }

        // ----------------------------------------------------
        // LOGIN
        // ----------------------------------------------------

        const loginFile =
            `./bot/login/login${
                isDevelopment
                    ? ".dev.js"
                    : ".js"
            }`;

        log.info(
            "TESSA",
            "Loading Facebook login system..."
        );

        require(loginFile);

    }
    catch (error) {
        log.err(
            "TESSA_INIT",
            getErrorMessage(error)
        );

        /*
         * Controlled restart.
         * index.js will restart tessa.js.
         */
        process.exit(2);
    }
}

// ============================================================
// START INITIALIZATION
// ============================================================

initializeTessa();

// ============================================================
// VERSION COMPARATOR
// ============================================================

function compareVersion(
    version1,
    version2
) {
    const v1 = String(version1)
        .split(".")
        .map(Number);

    const v2 = String(version2)
        .split(".")
        .map(Number);

    for (let i = 0; i < 3; i++) {
        const a = v1[i] || 0;
        const b = v2[i] || 0;

        if (a > b) return 1;
        if (a < b) return -1;
    }

    return 0;
}

global.compareVersion =
    compareVersion;
