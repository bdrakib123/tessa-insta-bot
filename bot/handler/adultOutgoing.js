const fs = require("fs");
const path = require("path");
const isAdultText = require("./adultfilter.js");

let installed = false;
let originalSendMessage = null;
let currentEvent = null;

function getDetected(text) {
    if (typeof text !== "string") return [];

    return typeof isAdultText.getDetectedWords === "function"
        ? isAdultText.getDetectedWords(text)
        : [];
}

function saveLog(data) {
    try {
        const dir = path.join(process.cwd(), "logs");
        const file = path.join(dir, "adultMessages.json");

        if (!fs.existsSync(dir))
            fs.mkdirSync(dir, { recursive: true });

        let logs = [];

        if (fs.existsSync(file)) {
            try {
                logs = JSON.parse(fs.readFileSync(file, "utf8"));
                if (!Array.isArray(logs))
                    logs = [];
            }
            catch {
                logs = [];
            }
        }

        logs.push(data);

        fs.writeFileSync(
            file,
            JSON.stringify(logs, null, 2)
        );
    }
    catch (err) {
        console.error(
            "[ADULT-OUTGOING] Log failed:",
            err.message
        );
    }
}

function install(api) {
    if (installed)
        return;

    installed = true;
    originalSendMessage = api.sendMessage;

    api.sendMessage = async function (form, threadID, ...args) {

        let text = "";

        if (typeof form === "string") {
            text = form;
        }
        else if (form && typeof form.body === "string") {
            text = form.body;
        }

        const detectedWords = getDetected(text);

        if (detectedWords.length > 0) {

            const event = currentEvent || {};

            const logData = {
                type: "bot-response-blocked",

                userID:
                    event.senderID ||
                    event.userID ||
                    null,

                threadID:
                    threadID ||
                    event.threadID ||
                    null,

                messageID:
                    event.messageID ||
                    null,

                userText:
                    typeof event.body === "string"
                        ? event.body
                        : "",

                botText: text,

                detectedWords,

                date: new Date().toISOString()
            };

            saveLog(logData);

            console.log(
                "[ADULT-OUTGOING] BLOCKED:",
                JSON.stringify(logData)
            );

            // Don't send the adult response
            return;
        }

        return originalSendMessage.call(
            this,
            form,
            threadID,
            ...args
        );
    };

    console.log(
        "[ADULT-OUTGOING] Outgoing adult filter installed!"
    );
}

function setEvent(event) {
    currentEvent = event || null;
}

module.exports = {
    install,
    setEvent
};
