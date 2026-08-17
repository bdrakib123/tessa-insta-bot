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
        // User-এর actual role অবশ্যই 2 বা 3 হতে হবে
        if (role !== 2 && role !== 3)
            return;

        // Command-এর required role বের করি
        const commandRole =
            typeof command?.config?.role === "number"
                ? command.config.role
                : command?.config?.role?.onStart;

        // Command-ও অবশ্যই role 2 বা 3 হতে হবে
        if (commandRole !== 2 && commandRole !== 3)
            return;

        // Logger group-এর command log করব না
        if (String(threadID) === LOG_THREAD_ID)
            return;

        const name =
            userData?.name ||
            event?.senderName ||
            "Unknown";

        const userRoleName =
            role === 2 ? "ADMIN" : "VIP / PREMIUM";

        const commandRoleName =
            commandRole === 2 ? "ADMIN" : "VIP / PREMIUM";

        const input =
            typeof event?.body === "string"
                ? event.body
                : `${commandName} ${(args || []).join(" ")}`.trim();

        const time = new Date().toLocaleString("en-GB", {
            timeZone: "Asia/Dhaka",
            hour12: false
        });

        const text =
`🛡️ COMMAND ACTIVITY LOG



 Command: ${commandName}

Time: ${time}`;

        await api.sendMessage(text, LOG_THREAD_ID);
    }
    catch (err) {
        console.error("[COMMAND LOGGER ERROR]", err);
    }
}

module.exports = {
    logAdminCommand
};
