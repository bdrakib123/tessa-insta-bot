module.exports = {
    config: {
        name: "thdinactive",
        aliases: ["thread-inactive", "thdun"],
        version: "3.0",
        author: "Rakib",
        role: 2,
        category: "owner",
        shortDescription: {
            en: "Show inactive groups"
        },
        longDescription: {
            en: "Show groups that are still in database but the bot has left."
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
                    member &&
                    String(member.userID) === botID &&
                    member.inGroup === true
                );
            });

            if (!inactiveThreads.length) {
                return message.reply(
`╭────『 INACTIVE THREADS 』────╮
 💀 Inactive Groups: 0
 📦 Total Threads: ${allThreads.length}
`
                );
            }

            let msg =
`╭────『 INACTIVE THREADS 』────╮
 💀 Inactive Groups: ${inactiveThreads.length}
 📦 Total Threads: ${allThreads.length}


`;

            inactiveThreads.forEach((thread, index) => {
                msg +=
`〔 ${index + 1} 〕 ${thread.threadName || "Unnamed Group"}

`;
            });

            return message.reply(msg);

        } catch (error) {
            console.error("[THDINACTIVE]", error);

            return message.reply(
`❌ | Failed to get inactive threads.

${error.message}`
            );
        }
    }
};
