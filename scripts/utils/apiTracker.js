"use strict";

/*
 * =========================================================
 * HOON BOT API CALL TRACKER
 * =========================================================
 *
 * Tracks actual methods exposed by the WonFCA API object.
 *
 * Counters:
 *   - Total API calls
 *   - Successful calls
 *   - Failed calls
 *   - Last 1 minute
 *   - Last 5 minutes
 *   - Per-method statistics
 *
 * Counter resets when the bot process restarts.
 * =========================================================
 */

const TRACKED_METHODS = [
    "setOptions",
    "getCookies",
    "getAppState",
    "getLatestAppStateFromDB",
    "getLatestCookieFromDB",

    "changeAvatar",
    "changeBio",
    "getCurrentUserID",
    "handleFriendRequest",
    "logout",
    "refreshFb_dtsg",

    "setPostReaction",
    "unfriend",

    "httpGet",
    "httpPost",
    "postFormData",

    "addUserToGroup",
    "changeAdminStatus",
    "changeArchivedStatus",
    "changeBlockedStatus",
    "changeGroupImage",
    "changeNickname",
    "changeThreadColor",
    "changeThreadEmoji",
    "createNewGroup",
    "createPoll",
    "createThemeAI",

    "deleteMessage",
    "deleteThread",
    "editMessage",
    "forwardAttachment",

    "getEmojiUrl",
    "getFriendsList",
    "getMessage",
    "getThemePictures",

    "handleMessageRequest",

    "markAsDelivered",
    "markAsRead",
    "markAsReadAll",
    "markAsSeen",

    "muteThread",
    "removeUserFromGroup",

    "resolvePhotoUrl",

    "searchForThread",

    "sendMessage",
    "sendTypingIndicator",

    "setMessageReaction",
    "setTitle",
    "shareContact",

    "unsendMessage",
    "uploadAttachment",

    "getThreadHistory",
    "getThreadInfo",
    "getThreadList",
    "getThreadPictures",

    "getUserID",
    "getUserInfo",
    "getUserInfoV2"
];

const state = {
    installed: false,
    total: 0,
    success: 0,
    errors: 0,

    startedAt: Date.now(),

    methods: {},

    recent: []
};

function cleanupRecent() {
    const cutoff = Date.now() - (5 * 60 * 1000);

    while (
        state.recent.length > 0 &&
        state.recent[0].time < cutoff
    ) {
        state.recent.shift();
    }
}

function recordStart(method) {

    cleanupRecent();

    state.total++;

    if (!state.methods[method]) {
        state.methods[method] = {
            total: 0,
            success: 0,
            errors: 0
        };
    }

    state.methods[method].total++;

    state.recent.push({
        time: Date.now(),
        method
    });
}

function recordResult(method, success) {

    const data = state.methods[method];

    if (!data)
        return;

    if (success) {
        state.success++;
        data.success++;
    } else {
        state.errors++;
        data.errors++;
    }
}

function install(api) {

    if (!api || typeof api !== "object")
        return false;

    /*
     * Prevent installing the tracker twice.
     */
    if (api.__HOON_API_TRACKER_INSTALLED__)
        return true;

    Object.defineProperty(
        api,
        "__HOON_API_TRACKER_INSTALLED__",
        {
            value: true,
            writable: false,
            enumerable: false,
            configurable: false
        }
    );

    let installedMethods = 0;

    for (const method of TRACKED_METHODS) {

        if (typeof api[method] !== "function")
            continue;

        const original = api[method];

        /*
         * Don't wrap a function twice.
         */
        if (original.__HOON_API_TRACKED__)
            continue;

        const wrapped = function (...args) {

            recordStart(method);

            let result;

            try {

                result = original.apply(
                    this,
                    args
                );

            } catch (error) {

                recordResult(
                    method,
                    false
                );

                throw error;
            }

            /*
             * Promise / async method
             */
            if (
                result &&
                typeof result.then === "function"
            ) {

                return result.then(

                    value => {

                        recordResult(
                            method,
                            true
                        );

                        return value;
                    },

                    error => {

                        recordResult(
                            method,
                            false
                        );

                        throw error;
                    }
                );
            }

            /*
             * Callback/synchronous method.
             *
             * We count the invocation as successful here
             * because the API itself does not necessarily
             * return a Promise.
             */
            recordResult(
                method,
                true
            );

            return result;
        };

        Object.defineProperty(
            wrapped,
            "__HOON_API_TRACKED__",
            {
                value: true,
                writable: false,
                enumerable: false,
                configurable: false
            }
        );

        api[method] = wrapped;

        installedMethods++;
    }

    state.installed = true;

    console.log(
        `[API-TRACKER] Installed | ${installedMethods} methods`
    );

    return true;
}

function getRecentCount(minutes) {

    cleanupRecent();

    const cutoff =
        Date.now() -
        (minutes * 60 * 1000);

    let count = 0;

    for (const item of state.recent) {

        if (item.time >= cutoff)
            count++;
    }

    return count;
}

function getMethodStats() {

    const result = {};

    for (
        const [method, data]
        of Object.entries(state.methods)
    ) {

        result[method] = {
            total: data.total,
            success: data.success,
            errors: data.errors
        };
    }

    return result;
}

function getStats() {

    cleanupRecent();

    return {
        installed: state.installed,

        total: state.total,

        success: state.success,

        errors: state.errors,

        last1m: getRecentCount(1),

        last5m: getRecentCount(5),

        methods: getMethodStats(),

        startedAt: state.startedAt,

        uptime: Date.now() - state.startedAt
    };
}

module.exports = {
    install,
    getStats
};
