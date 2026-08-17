const LOG_THREAD_ID = "1531461634821854";

async function logAdminCommand({
    api,
    role,
    senderID,
    userData,
    threadID,
    commandName,
    args,
    event
}) {
    try {
        // শুধু Role 2 ও Role 3
        if (role !== 2 && role !== 3)
            return;

        // Logger group-এই command দিলে আবার logger trigger করার দরকার নেই
        if (String(threadID) === LOG_THREAD_ID)
            return;

        const name =
            userData?.name ||
            event?.senderName ||
            "Unknown";

        const roleName =
            role === 2 ? "ADMIN" : "VIP / PREMIUM";

        const fullCommand = [
            commandName,
            ...(args || [])
        ].join(" ");

        const originalMessage =
            typeof event?.body === "string"
                ? event.body
                : fullCommand;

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
        // Logger-এর error যেন মূল bot command বন্ধ না করে
        console.error(
            "[ADMIN COMMAND LOGGER ERROR]",
            err
        );
    }
}

module.exports = {
    logAdminCommand
};
