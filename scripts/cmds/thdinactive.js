module.exports = {
    config: {
        name: "thdinactive",
        aliases: ["thread-inactive", "thdun"],
        version: "2.0",
        author: "Rakib",
        role: 2,
        category: "owner",
        shortDescription: {
            en: "Show inactive threads count"
        },
        longDescription: {
            en: "Show the number of inactive groups in database."
        },
        guide: {
            en: "{pn}"
        }
    },

    onStart: async function ({ threadsData, message, role }) {
        try {
            if (role < 2)
                return message.reply("❌ | You don't have permission.");

            const allThreads = await threadsData.getAll();

            if (!Array.isArray(allThreads))
                return message.reply("❌ | Failed to get thread data.");

            const botID = String(global.GoatBot.botID);

            const inactiveThreads = allThreads.filter(thread => {
                if (!thread || !thread.threadID)
                    return true;

                const members = Array.isArray(thread.members)
                    ? thread.members
                    : [];

                return !members.some(member =>
                    String(member.userID) === botID &&
                    member.inGroup === true
                );
            });

            return message.reply(
`╭────『 INACTIVE THREADS 』────╮
 💀 Inactive Groups: ${inactiveThreads.length}
 📦 Total Threads: ${allThreads.length}
`
            );

        } catch (error) {
            console.error("[THDINACTIVE]", error);
            return message.reply(
                `❌ | Failed to get inactive threads.\n\n${error.message}`
            );
        }
    }
};
