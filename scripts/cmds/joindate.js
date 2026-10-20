"use strict";

const {
    init,
    getJoinData,
    saveJoinTime,
    saveMigrationJoinTime,
    updateName
} = require("../utils/joindateData");

module.exports = {
    config: {
        name: "joindate",
        aliases: ["joined", "jointime"],
        version: "5.0.0",
        author: "Hoon",
        countDown: 5,
        role: 0,
        shortDescription: "Show member join date",
        longDescription: "Show member join date and automatically track missing records",
        category: "box chat"
    },

    onStart: async function ({ api, event, usersData }) {
        try {
            await init();

            const threadID = String(event.threadID);

            console.log(
                `[JOINDATE DEBUG] threadID=${threadID} senderID=${event.senderID}`
            );

            let targetID = null;

            /*
             * 1. Reply
             */
            if (event.messageReply?.senderID) {
                targetID = String(event.messageReply.senderID);
            }

            /*
             * 2. Mention
             */
            if (!targetID && event.mentions) {
                const mentioned = Object.keys(event.mentions);

                if (mentioned.length > 0) {
                    targetID = String(mentioned[0]);
                }
            }

            /*
             * 3. UID
             */
            if (!targetID && event.body) {
                const args = event.body.trim().split(/\s+/);

                if (
                    args.length >= 2 &&
                    /^\d+$/.test(args[1])
                ) {
                    targetID = args[1];
                }
            }

            /*
             * 4. Self
             */
            if (!targetID) {
                targetID = String(event.senderID);
            }

            /*
             * Get existing JoinDate
             */
            console.log(
                `[JOINDATE DEBUG] lookup threadID=${threadID} userID=${targetID}`
            );

            let data = await getJoinData(
                threadID,
                targetID
            );

            console.log(
                "[JOINDATE DEBUG] lookup result:",
                data
            );

            /*
             * Get current name
             */
            let currentName =
                data?.name || "Unknown";

            try {
                if (usersData?.get) {
                    const user =
                        await usersData.get(targetID);

                    if (user?.name) {
                        currentName = user.name;

                        if (data) {
                            await updateName(
                                threadID,
                                targetID,
                                currentName
                            );
                        }
                    }
                }
            } catch (error) {
                console.log(
                    "[JOINDATE] Name lookup failed:",
                    error?.message || String(error)
                );
            }

            /*
             * ==================================================
             * AUTOMATIC MIGRATION
             * ==================================================
             *
             * JoinDate না পাওয়া গেলে current time দিয়ে
             * migration record তৈরি হবে।
             */
            if (!data) {
                const migrationTime = Date.now();

                console.log(
                    `[JOINDATE] No record found for ${targetID}`
                );

                console.log(
                    `[JOINDATE] Automatically creating migration record...`
                );

                await saveMigrationJoinTime(
                    threadID,
                    targetID,
                    currentName,
                    migrationTime
                );

                /*
                 * Insert হওয়ার পর আবার database থেকে data নেওয়া
                 */
                data = await getJoinData(
                    threadID,
                    targetID
                );

                if (!data) {
                    return api.sendMessage(
                        `❌ | JoinDate record তৈরি করা যায়নি।`,
                        threadID,
                        event.messageID
                    );
                }

                console.log(
                    `[JOINDATE] Migration created for ${targetID}`
                );
            }

            /*
             * Validate timestamp
             */
            const joinTime =
                Number(data.joinTime);

            if (!Number.isFinite(joinTime)) {
                return api.sendMessage(
                    `❌ | JoinTime data invalid.`,
                    threadID,
                    event.messageID
                );
            }

            const joinDate =
                new Date(joinTime);

            /*
             * Date
             */
            const date =
                joinDate.toLocaleDateString(
                    "en-GB",
                    {
                        timeZone: "Asia/Dhaka",
                        day: "2-digit",
                        month: "long",
                        year: "numeric"
                    }
                );

            /*
             * Time
             */
            const time =
                joinDate.toLocaleTimeString(
                    "en-US",
                    {
                        timeZone: "Asia/Dhaka",
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                        hour12: true
                    }
                );

            /*
             * Relative time
             */
            const diff =
                Math.max(
                    0,
                    Date.now() - joinTime
                );

            const seconds =
                Math.floor(diff / 1000);

            const minutes =
                Math.floor(seconds / 60);

            const hours =
                Math.floor(minutes / 60);

            const days =
                Math.floor(hours / 24);

            const remHours =
                hours % 24;

            const remMinutes =
                minutes % 60;

            let ago = "";

            if (days > 0) {
                ago +=
                    `${days} day${days !== 1 ? "s" : ""}`;
            }

            if (remHours > 0) {
                ago +=
                    `${ago ? " " : ""}` +
                    `${remHours} hour${remHours !== 1 ? "s" : ""}`;
            }

            if (!ago && remMinutes > 0) {
                ago =
                    `${remMinutes} minute${remMinutes !== 1 ? "s" : ""}`;
            }

            if (!ago) {
                ago =
                    `${seconds} second${seconds !== 1 ? "s" : ""}`;
            }

            /*
             * ==================================================
             * OUTPUT
             * ==================================================
             */

            let output;

            if (data.source === "migration") {

                output =
                    `📌 | JoinDate Tracking\n\n` +

                    `👤 | Name: ${currentName}\n` +
                    `🆔 | UID: ${targetID}\n\n` +

                    `📅 | Tracking Started: ${date}\n` +
                    `⏰ | Time: ${time}\n` +
                    `⌛ | Tracking Age: ${ago} ago\n\n` +

                    `⚠️ | এই member-এর actual group a join time পাওয়া যায়নি।\n` +
                    `💡 | JoinDate request করার সময় থেকে tracking শুরু হয়েছে।`;

            } else {

                output =
                    `📅 | Member Join Information\n\n` +

                    `👤 | Name: ${currentName}\n` +
                    `🆔 | UID: ${targetID}\n\n` +

                    `📅 | Joined: ${date}\n` +
                    `⏰ | Time: ${time}\n` +
                    `⌛ | Ago: ${ago} ago\n\n` +

                    `✅ | Exact join event tracked`;
            }

            return api.sendMessage(
                output,
                threadID,
                event.messageID
            );

        } catch (error) {

            console.error(
                "[JOINDATE ERROR]",
                error
            );

            return api.sendMessage(
                `❌ | JoinDate error:\n\n` +
                `${error?.message || String(error)}`,
                event.threadID,
                event.messageID
            );
        }
    },

    /*
     * ==========================================================
     * NEW MEMBER EVENT
     * ==========================================================
     */

    onEvent: async function ({ api, event }) {
        try {

            if (
                event.logMessageType !==
                "log:subscribe"
            ) {
                return;
            }

            const added =
                event.logMessageData
                    ?.addedParticipants;

            if (
                !Array.isArray(added) ||
                !added.length
            ) {
                return;
            }

            const threadID =
                String(event.threadID);

            for (const member of added) {

                const userID =
                    String(
                        member.userFbId ||
                        member.userID ||
                        member.id ||
                        ""
                    );

                if (
                    !userID ||
                    userID === "undefined" ||
                    userID === "null"
                ) {
                    continue;
                }

                const name =
                    member.fullName ||
                    member.name ||
                    "Unknown";

                /*
                 * Actual join event
                 */
                await saveJoinTime(
                    threadID,
                    userID,
                    name
                );

                console.log(
                    `[JOINDATE] Actual join tracked: ` +
                    `${name} (${userID})`
                );
            }

        } catch (error) {

            console.error(
                "[JOINDATE EVENT ERROR]",
                error
            );
        }
    }
};