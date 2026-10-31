const isAdultText = require("./adultfilter.js");
const { AsyncLocalStorage } = require("async_hooks");

const installedApis = new WeakSet();
const eventContext = new AsyncLocalStorage();
const bypassContext = new AsyncLocalStorage();
let fallbackContext = null;

const SAFE_RESPONSE = "Sorry, I can't talk about 18+ content.";
const LOG_THREAD_ID = "1670256151127899";

function extractText(form) {
    if (typeof form === "string")
        return form;

    if (form && typeof form.body === "string")
        return form.body;

    return "";
}

function getDetected(text) {
    if (typeof text !== "string" || !text.trim())
        return [];

    if (typeof isAdultText.getDetectedWords === "function") {
        return isAdultText.getDetectedWords(text) || [];
    }

    return isAdultText(text) ? ["18+"] : [];
}


/* =========================================================
 * USER NAME LOOKUP
 * ========================================================= */

async function getUserName(usersData, uid, api) {
    try {
        if (!uid)
            return "Unknown";

        const id = String(uid);

        /* 1. usersData.getName() */
        if (usersData?.getName) {
            try {
                const name = await usersData.getName(id);

                if (
                    typeof name === "string" &&
                    name.trim() &&
                    name.trim().toLowerCase() !== "unknown"
                ) {
                    return name.trim();
                }
            } catch {}
        }

        /* 2. global.db.allUserData */
        const allUserData = global.db?.allUserData;

        if (Array.isArray(allUserData)) {
            const data = allUserData.find(u => {
                if (!u)
                    return false;

                return (
                    String(u.userID ?? "") === id ||
                    String(u.userId ?? "") === id ||
                    String(u.userid ?? "") === id ||
                    String(u.id ?? "") === id ||
                    String(u.uid ?? "") === id
                );
            });

            if (data) {
                const name =
                    data.name ??
                    data.fullName ??
                    data.displayName ??
                    data.userName ??
                    data.username;

                if (
                    typeof name === "string" &&
                    name.trim()
                ) {
                    return name.trim();
                }
            }
        }

        /* 3. Fresh API lookup */
        if (api?.getUserInfo) {
            try {
                const info = await api.getUserInfo(id);
                const user = info?.[id];

                const name =
                    user?.name ??
                    user?.fullName ??
                    user?.displayName;

                if (
                    typeof name === "string" &&
                    name.trim()
                ) {
                    return name.trim();
                }
            } catch {}
        }

    } catch (e) {
        console.log(
            "[ADULT-OUTGOING] Name lookup error:",
            e.message
        );
    }

    return "Unknown";
}


/* =========================================================
 * GET COMMAND USER
 * ========================================================= */

function getCommandUser(event) {
    if (!event)
        return null;

    return (
        event.senderID ||
        event.userID ||
        event.authorID ||
        event.author ||
        event.uid ||
        null
    );
}

function getCommandText(event) {
    if (!event)
        return "Unknown";

    const body =
        event.body ||
        event.message?.body ||
        event.text ||
        event.content ||
        "";

    return String(body)
        .replace(/\n/g, " ")
        .trim() || "Unknown";
}


/* =========================================================
 * INSTALL
 * ========================================================= */

function install(api, usersData) {
    if (!api || typeof api.sendMessage !== "function" || installedApis.has(api))
        return;

    installedApis.add(api);
    const originalSendMessage = api.sendMessage;

    api.sendMessage = async function(form, threadID, ...args) {
        const context = eventContext.getStore() || fallbackContext;

        /* ------------------------------------------
         * INTERNAL MESSAGE
         * ------------------------------------------ */

        if (bypassContext.getStore()) {
            return originalSendMessage.call(
                this,
                form,
                threadID,
                ...args
            );
        }

        const text = extractText(form);

        if (!text) {
            return originalSendMessage.call(
                this,
                form,
                threadID,
                ...args
            );
        }

        const detectedWords = getDetected(text);

        /* ------------------------------------------
         * NORMAL OUTGOING MESSAGE
         * ------------------------------------------ */

        if (!detectedWords.length) {
            return originalSendMessage.call(
                this,
                form,
                threadID,
                ...args
            );
        }


        /* ------------------------------------------
         * COMMAND USER
         * ------------------------------------------ */

        const commandEvent = context?.event;

        const userUID = getCommandUser(commandEvent);

        const userName = await getUserName(
            context?.usersData || usersData,
            userUID,
            api
        );


        /* ------------------------------------------
         * GROUP NAME
         * ------------------------------------------ */

        let groupName = "Unknown Group";

        try {
            if (typeof api.getThreadInfo === "function") {
                const info =
                    await api.getThreadInfo(threadID);

                groupName =
                    info?.threadName ||
                    info?.name ||
                    "Unknown Group";
            }
        } catch (e) {}


        /* ------------------------------------------
         * COMMAND / TEXT
         * ------------------------------------------ */

        const cmdText = getCommandText(commandEvent);

        


        /* ------------------------------------------
         * LOG
         * ------------------------------------------ */

        const logText =
            "🤖 BOT 18+ RESPONSE BLOCKED\n" +
            "USER UID: " + (userUID || "Unknown") + "\n" +
            "USER NAME: " + userName + "\n" +
            "GROUP: " + groupName + "\n" +
            "TID: " + threadID + "\n" +
            "ROLE: PROTECTED (BOT)\n" +
            "CMDS/TXT: " + cmdText + "\n" +
            "BAN: NO\n" +
            "🚨 DETECTED: " +
            detectedWords.join(", ") +
            "\n" +
            "🤖 BOT RESPONSE: " +
            text.replace(/\n/g, " ");


        /* ------------------------------------------
         * BOT LOG
         * ------------------------------------------ */

        try {
            await module.exports.bypass(async () => {
                await originalSendMessage.call(
                    this,
                    logText,
                    LOG_THREAD_ID
                );
            });

            console.log(
                "[ADULT-OUTGOING] Admin Box log sent:",
                LOG_THREAD_ID
            );

        } catch (e) {

            console.error(
                "[ADULT-OUTGOING] Admin Box log failed:",
                e.message
            );

        }


        console.log(
            "[ADULT-OUTGOING] BLOCKED:",
            detectedWords.join(", ")
        );


        /* ------------------------------------------
         * SAFE REPLACEMENT
         * ------------------------------------------ */

        return originalSendMessage.call(
            this,
            SAFE_RESPONSE,
            threadID,
            ...args
        );
    };


    console.log(
        "✅ Adult outgoing protected filter installed!"
    );
}


/* =========================================================
 * EVENT
 * ========================================================= */

function setEvent(event, usersData) {
    /*
     * IMPORTANT:
     * This event must be the original incoming
     * command/message event from the user.
     */

    fallbackContext = {
        event: event || null,
        usersData: usersData || null
    };
}

function runWithEvent(event, usersData, callback) {
    return eventContext.run(
        { event: event || null, usersData: usersData || null },
        callback
    );
}


/* =========================================================
 * EXPORT
 * ========================================================= */

module.exports = {
    install,

    setEvent,

    runWithEvent,

    async bypass(fn) {
        return await bypassContext.run(true, fn);
    }
};
