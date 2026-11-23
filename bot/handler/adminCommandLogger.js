const LOG_THREAD_ID = "1829332271542655";
const { hasCurrentUserPermission } = require("../../scripts/utils/rolePermissions");


/* =========================================================
 * USER NAME LOOKUP
 * ========================================================= */

async function getUserName({
    api,
    usersData,
    senderID,
    userData,
    event
}) {
    try {
        const id = String(senderID || "").trim();

        if (!id)
            return "Unknown";


        /* 1. Already available userData */
        const directName =
            userData?.name ||
            userData?.fullName ||
            userData?.displayName ||
            event?.senderName;

        if (
            typeof directName === "string" &&
            directName.trim() &&
            directName.trim().toLowerCase() !== "unknown"
        ) {
            return directName.trim();
        }


        /* 2. usersData.getName() */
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
            }
            catch {}
        }


        /* 3. global.db.allUserData */
        const allUserData = global.db?.allUserData;

        if (Array.isArray(allUserData)) {
            const found = allUserData.find(u => {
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

            if (found) {
                const name =
                    found.name ||
                    found.fullName ||
                    found.displayName ||
                    found.userName ||
                    found.username;

                if (
                    typeof name === "string" &&
                    name.trim()
                ) {
                    return name.trim();
                }
            }
        }


        /* 4. Fresh API lookup */
        if (api?.getUserInfo) {
            try {
                const info = await api.getUserInfo(id);
                const user = info?.[id];

                const name =
                    user?.name ||
                    user?.fullName ||
                    user?.displayName;

                if (
                    typeof name === "string" &&
                    name.trim()
                ) {
                    return name.trim();
                }
            }
            catch {}
        }

    }
    catch (err) {
        console.error(
            "[COMMAND LOGGER] User name lookup failed:",
            err.message
        );
    }

    return "Unknown";
}


/* =========================================================
 * ADMIN COMMAND LOGGER
 * ========================================================= */

async function logAdminCommand({
    api,
    command,
    role,
    senderID,
    userData,
    usersData,
    threadData,
    threadID,
    commandName,
    args,
    event
}) {
    try {

        /* =================================================
         * COMMAND ROLE
         * ================================================= */

        const commandRole =
            typeof command?.config?.role === "number"
                ? command.config.role
                : command?.config?.role?.onStart;


        /* =================================================
         * LOGGING RULE
         *
         * Use actual permission inheritance instead of
         * numeric role comparison.
         *
         * Role 0 → No commands logged
         * Role 1 → Role 1 commands
         * Role 2 → Role 1, 2, 3 commands
         * Role 3 → Role 3 commands
         * Role 4 → Role 1, 2, 3, 4 commands
         * Role 5 → No commands logged
         * ================================================= */

        // Role 0 commands are never logged.
        if (commandRole === 0)
            return;

        // R0 users and R5 owners are never logged.
        if (role === 0 || role === 5)
            return;

        if (
            commandRole > 0 &&
            !hasCurrentUserPermission(
                senderID,
                commandRole,
                threadID
            )
        )
            return;


        /* Don't log inside log group */
        if (String(threadID) === LOG_THREAD_ID)
            return;


        /* =================================================
         * USER NAME
         * ================================================= */

        const name = await getUserName({
            api,
            usersData,
            senderID,
            userData,
            event
        });


        /* =================================================
         * GROUP NAME
         * ================================================= */

        let groupName =
            threadData?.threadName ||
            threadData?.name ||
            "Unknown Group";

        if (
            groupName === "Unknown Group" &&
            typeof api?.getThreadInfo === "function"
        ) {
            try {
                const threadInfo = await api.getThreadInfo(threadID);
                groupName =
                    threadInfo?.threadName ||
                    threadInfo?.name ||
                    "Unknown Group";
            }
            catch (err) {
                console.error(
                    "[COMMAND LOGGER] Failed to get group name:",
                    err.message
                );
            }
        }


        /* =================================================
         * COMMAND INPUT
         * ================================================= */

        const input =
            typeof event?.body === "string" &&
            event.body.trim()
                ? event.body.trim()
                : `${commandName || ""} ${(args || []).join(" ")}`
                    .trim();


        /* =================================================
         * TIME
         * ================================================= */

        const time = new Date().toLocaleString("en-GB", {
            timeZone: "Asia/Dhaka",
            hour12: false
        });


        /* =================================================
         * LOG MESSAGE
         * ================================================= */

        const text = [
            "🛡️ COMMAND ACTIVITY LOG",
            "",
            `👤 Name: ${name}`,
            `🆔 UID: ${senderID || "Unknown"}`,
            "",
            `💬 Command: ${input || "Unknown"}`,
            "",
            `📦 Group: ${groupName}`,
            `🆔 Group UID: ${threadID || "Unknown"}`,
            "",
            `🕐 Time: ${time}`,
            "",
            `🔐 User Role: ${
                role === 1
                    ? "GROUP ADMIN"
                    : role === 2
                        ? "ADMIN"
                        : role === 3
                            ? "VIP / PREMIUM"
                            : role === 4
                                ? "DEVELOPER"
                                : "UNKNOWN"
            }`,
            `⚙️ Command Role: ${
                commandRole === 0
                    ? "USER"
                    : commandRole === 1
                        ? "GROUP ADMIN"
                        : commandRole === 2
                            ? "ADMIN"
                            : commandRole === 3
                                ? "VIP / PREMIUM"
                                : commandRole === 4
                                    ? "DEVELOPER"
                                    : "UNKNOWN"
            }`
        ].join("\n");


        /* =================================================
         * SEND LOG
         * ================================================= */

        await api.sendMessage(
            text,
            LOG_THREAD_ID
        );

    }
    catch (err) {

        console.error(
            "[COMMAND LOGGER ERROR]",
            err
        );
    }
}


module.exports = {
    logAdminCommand
};
