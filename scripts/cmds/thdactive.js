module.exports = {
    config: {
        name: "thdactive",
        aliases: ["thread-active", "thdin"],
        version: "2.0",
        author: "Rakib",
        role: 2,
        category: "owner",
        shortDescription: {
            en: "Show active threads count"
        },
        longDescription: {
            en: "Show the number of active groups and total threads in database."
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

            const activeThreads = allThreads.filter(thread => {
                if (!thread || !thread.threadID)
                    return false;

                const members = Array.isArray(thread.members)
                    ? thread.members
                    : [];

                return members.some(member =>
                    String(member.userID) === botID &&
                    member.inGroup === true
                );
            });

            return message.reply(
`╭────『 THREAD STATUS 』────╮
 🤖 Active Groups: ${activeThreads.length}
 📦 Total Threads: ${allThreads.length}
 💀 Inactive: ${allThreads.length - activeThreads.length}
`
            );

        } catch (error) {
            console.error("[THDACTIVE]", error);
            return message.reply(
                `❌ | Failed to get thread status.\n\n${error.message}`
            );
        }
    }
};
