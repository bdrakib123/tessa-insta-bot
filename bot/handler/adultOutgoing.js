const isAdultText = require("./adultfilter.js");

let installed = false;
let currentEvent = null;
let currentUsersData = null;
let originalSendMessage = null;

const SAFE_RESPONSE = "Sorry, I can't talk about 18+ content.";
const LOG_THREAD_ID = "1744788026837243";

// Internal messages must never pass through this filter.
let internalSend = false;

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

async function getUserName(usersData, uid) {
    try {
        if (!uid)
            return "Unknown";

        const data = global.db?.allUserData?.find(
            u => String(u.userID) === String(uid)
        );

        if (data?.name)
            return data.name;

        if (usersData?.getName)
            return await usersData.getName(uid).catch(() => "Unknown");
    }
    catch (e) {}

    return "Unknown";
}

function install(api, usersData) {
    if (installed)
        return;

    if (!api || typeof api.sendMessage !== "function") {
        console.error("[ADULT-OUTGOING] api.sendMessage unavailable");
        return;
    }

    installed = true;
    originalSendMessage = api.sendMessage;

    api.sendMessage = async function(form, threadID, ...args) {

        // ------------------------------------------
        // INTERNAL MESSAGE
        // ------------------------------------------
        if (internalSend) {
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

        // Normal outgoing message
        if (!detectedWords.length) {
            return originalSendMessage.call(
                this,
                form,
                threadID,
                ...args
            );
        }

        /*
         * IMPORTANT
         *
         * At this point the message is an OUTGOING bot
         * message because this hook is attached directly
         * to api.sendMessage().
         *
         * No incoming event/body is used for detection.
         */

        let groupName = "Unknown Group";

        try {
            if (typeof api.getThreadInfo === "function") {
                const info = await api.getThreadInfo(threadID);

                groupName =
                    info?.threadName ||
                    info?.name ||
                    "Unknown Group";
            }
        }
        catch (e) {}

        const userUID =
            currentEvent?.senderID ||
            currentEvent?.userID ||
            currentEvent?.author ||
            "Unknown";

        const userName =
            await getUserName(
                currentUsersData,
                userUID
            );

        const cmdText =
            typeof currentEvent?.body === "string"
                ? currentEvent.body.replace(/\n/g, " ")
                : "Unknown";

        const logText =
            "🤖 BOT 18+ RESPONSE BLOCKED\n" +
            "USER UID: " + userUID + "\n" +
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

        // ------------------------------------------
        // BOT LOG
        // ------------------------------------------
        try {
            internalSend = true;

            await originalSendMessage.call(
                this,
                logText,
                LOG_THREAD_ID
            );
        }
        catch (e) {
            console.error(
                "[ADULT-OUTGOING] Log failed:",
                e.message
            );
        }
        finally {
            internalSend = false;
        }

        console.log(
            "[ADULT-OUTGOING] BLOCKED:",
            detectedWords.join(", ")
        );

        // ------------------------------------------
        // SAFE REPLACEMENT
        // ------------------------------------------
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


function setEvent(event, usersData) {
    currentEvent = event || null;
    currentUsersData = usersData || null;
}

module.exports = {
    install,

    setEvent,

    async bypass(fn) {
        internalSend = true;

        try {
            return await fn();
        }
        finally {
            internalSend = false;
        }
    }
};
