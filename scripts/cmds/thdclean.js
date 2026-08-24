module.exports = {
    config: {
        name: "thdclean",
        aliases: ["thread-clean"],
        version: "3.0",
        author: "Rakib",
        role: 2,
        category: "owner",

        shortDescription: {
            en: "Mark left threads inactive"
        },

        longDescription: {
            en: "Keep all threads in database and mark threads where the bot has left as inactive."
        },

        guide: {
            en: "{pn}\n{pn} all\n{pn} <threadID>"
        }
    },

    onStart: async function ({
        args,
        threadsData,
        message,
        role
    }) {
        try {
            if (role < 2) {
                return message.reply(
                    "❌ | You don't have permission."
                );
            }

            const allThreads =
                await threadsData.getAll();

            if (!Array.isArray(allThreads)) {
                return message.reply(
                    "❌ | Failed to get thread data."
                );
            }

            const botID =
                String(global.GoatBot.botID);

            /*
             * Find threads where bot is not currently present.
             * Nothing will be deleted from database.
             */
            const inactiveThreads =
                allThreads.filter(thread => {
                    if (!thread || !thread.threadID)
                        return true;

                    const members =
                        Array.isArray(thread.members)
                            ? thread.members
                            : [];

                    return !members.some(member =>
                        member &&
                        String(member.userID) === botID &&
                        member.inGroup === true
                    );
                });

            /*
             * No inactive threads
             */
            if (!inactiveThreads.length) {
                return message.reply(
`╭────『 THREAD CLEAN 』────╮
 ✅ No inactive threads.
 📦 Total Threads: ${allThreads.length}
`
                );
            }

            /*
             * Specific Thread ID
             */
            if (
                args.length &&
                args[0].toLowerCase() !== "all"
            ) {
                const tid =
                    String(args.join(" ")).trim();

                const thread =
                    allThreads.find(item =>
                        String(item.threadID) === tid
                    );

                if (!thread) {
                    return message.reply(
                        `❌ | Thread ID ${tid} was not found.`
                    );
                }

                const members =
                    Array.isArray(thread.members)
                        ? [...thread.members]
                        : [];

                const botIndex =
                    members.findIndex(member =>
                        member &&
                        String(member.userID) === botID
                    );

                if (botIndex !== -1) {
                    members[botIndex] = {
                        ...members[botIndex],
                        inGroup: false
                    };

                    await threadsData.set(
                        tid,
                        members,
                        "members"
                    );
                }

                return message.reply(
`╭────『 THREAD CLEAN 』────╮
 ✅ Marked inactive
 📌 Group: ${thread.threadName || "Unnamed Group"}
 🆔 Thread ID: ${tid}
 🗄️ Database: Kept
`
                );
            }

            /*
             * Mark ALL inactive threads.
             * Database records are NEVER deleted.
             */
            let updated = 0;

            for (const thread of inactiveThreads) {
                try {
                    const members =
                        Array.isArray(thread.members)
                            ? [...thread.members]
                            : [];

                    const botIndex =
                        members.findIndex(member =>
                            member &&
                            String(member.userID) === botID
                        );

                    if (botIndex !== -1) {
                        members[botIndex] = {
                            ...members[botIndex],
                            inGroup: false
                        };

                        await threadsData.set(
                            thread.threadID,
                            members,
                            "members"
                        );

                        updated++;
                    }
                } catch (error) {
                    console.error(
                        `[THDCLEAN] ${thread.threadID}:`,
                        error.message
                    );
                }
            }

            return message.reply(
`╭────『 CLEAN COMPLETE 』────╮
 💀 Inactive: ${inactiveThreads.length}
 🔄 Updated: ${updated}
 📦 Total Threads: ${allThreads.length}
 🗄️ Deleted From DB: 0
`
            );

        } catch (error) {
            console.error("[THDCLEAN]", error);

            return message.reply(
`❌ | Failed to clean threads.

${error.message}`
            );
        }
    }
};
