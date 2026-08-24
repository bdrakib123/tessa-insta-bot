module.exports = {
    config: {
        name: "thdclean",
        aliases: ["thread-clean"],
        version: "2.0",
        author: "Rakib",
        role: 2,
        category: "owner",

        shortDescription: {
            en: "Clean inactive threads"
        },

        longDescription: {
            en: "Delete inactive threads, a specific thread ID, or threads matching a group name."
        },

        guide: {
            en: "{pn} all\n{pn} <threadID>\n{pn} <group name>"
        }
    },

    onStart: async function ({ args, threadsData, message, role }) {
        try {
            if (role < 2) {
                return message.reply("❌ | You don't have permission.");
            }

            const allThreads = await threadsData.getAll();

            if (!Array.isArray(allThreads)) {
                return message.reply("❌ | Failed to get thread data.");
            }

            if (!args.length) {
                return message.reply(
                    "❌ | Usage:\n" +
                    "thdclean all\n" +
                    "thdclean <threadID>\n" +
                    "thdclean <group name>"
                );
            }

            const botID = String(global.GoatBot.botID);

            /*
             * Delete all inactive threads
             */
            if (args[0].toLowerCase() === "all") {
                const inactiveThreads = allThreads.filter(thread => {
                    if (!thread || !thread.threadID) {
                        return true;
                    }

                    const members = Array.isArray(thread.members)
                        ? thread.members
                        : [];

                    return !members.some(member =>
                        String(member.userID) === botID &&
                        member.inGroup === true
                    );
                });

                if (!inactiveThreads.length) {
                    return message.reply(
                        "✅ | No inactive threads found."
                    );
                }

                let deleted = 0;

                for (const thread of inactiveThreads) {
                    try {
                        await threadsData.remove(thread.threadID);
                        deleted++;
                    } catch (error) {
                        console.error(
                            `[THDCLEAN] Failed: ${thread.threadID}`,
                            error.message
                        );
                    }
                }

                return message.reply(
                    "╭────『 CLEAN COMPLETE 』────╮\n" +
                    `│ 🗑️ Deleted: ${deleted}\n` +
                    `│ 📦 Before: ${allThreads.length}\n` +
                    `│ 📦 Remaining: ${allThreads.length - deleted}\n` +
                    "╰────────────────────────────╯"
                );
            }

            const input = args.join(" ").trim();

            /*
             * Delete by Thread ID
             */
            if (/^\\d+$/.test(input)) {
                const thread = allThreads.find(
                    item => String(item.threadID) === input
                );

                if (!thread) {
                    return message.reply(
                        `❌ | Thread ID ${input} was not found in database.`
                    );
                }

                await threadsData.remove(input);

                return message.reply(
                    "✅ | Thread removed successfully.\n\n" +
                    `🆔 Thread ID: ${input}\n` +
                    `📌 Group: ${thread.threadName || "Unnamed Group"}`
                );
            }

            /*
             * Delete by group name
             */
            const searchName = input.toLowerCase();

            const matched = allThreads.filter(thread =>
                String(thread.threadName || "")
                    .toLowerCase()
                    .includes(searchName)
            );

            if (!matched.length) {
                return message.reply(
                    `❌ | No thread found matching: ${input}`
                );
            }

            let deleted = 0;

            for (const thread of matched) {
                try {
                    await threadsData.remove(thread.threadID);
                    deleted++;
                } catch (error) {
                    console.error(
                        `[THDCLEAN] Failed: ${thread.threadID}`,
                        error.message
                    );
                }
            }

            return message.reply(
                "╭────『 CLEAN COMPLETE 』────╮\n" +
                `│ 🔎 Match: ${input}\n` +
                `│ 🗑️ Deleted: ${deleted}\n` +
                "╰────────────────────────────╯"
            );

        } catch (error) {
            console.error("[THDCLEAN]", error);

            return message.reply(
                "❌ | Failed to clean threads.\n\n" +
                error.message
            );
        }
    }
};
