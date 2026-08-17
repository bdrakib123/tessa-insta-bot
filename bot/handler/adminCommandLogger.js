const LOG_THREAD_ID = "1531461634821854";

async function logAdminCommand({
    api,
    command,
    role,
    senderID,
    userData,
    threadID,
    commandName,
    args,
    event
}) {
    try {
        if (role !== 2 && role !== 3)
            return;

        const commandRole =
            typeof command?.config?.role === "number"
                ? command.config.role
                : command?.config?.role?.onStart;

        if (commandRole !== 2 && commandRole !== 3)
            return;

        if (String(threadID) === LOG_THREAD_ID)
            return;

        const name = userData?.name || event?.senderName || "Unknown";

        const input =
            typeof event?.body === "string"
                ? event.body
                : `${commandName} ${(args || []).join(" ")}`.trim();

        const time = new Date().toLocaleString("en-GB", {
            timeZone: "Asia/Dhaka",
            hour12: false
        });

        const text = [
            "\u{1F6E1}\uFE0F COMMAND ACTIVITY LOG",
            "",
            `\u{1F464} Name: ${name}`,
            `\u{1F194} UID: ${senderID}`,
            "",
            `\u{1F4AC} Command: ${input}`,
            "",
            `\u{1F4E6} Group UID: ${threadID}`,
            "",
            `\u{1F550} Time: ${time}`,
            "",
            `\u{1F510} User Role: ${role === 2 ? "ADMIN" : "VIP / PREMIUM"}`,
            `\u2699\uFE0F Command Role: ${commandRole === 2 ? "ADMIN" : "VIP / PREMIUM"}`
        ].join("\n");

        await api.sendMessage(text, LOG_THREAD_ID);
    }
    catch (err) {
        console.error("[COMMAND LOGGER ERROR]", err);
    }
}

module.exports = {
    logAdminCommand
};
