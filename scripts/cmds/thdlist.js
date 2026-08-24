module.exports = {
    config: {
        name: "thdlist",
        aliases: ["threadlist"],
        version: "3.0",
        author: "Rakib",
        role: 2,
        category: "owner",

        shortDescription: {
            en: "Show active thread list"
        },

        longDescription: {
            en: "Show all groups where the bot is currently present."
        },

        guide: {
            en: "{pn}"
        }
    },

    onStart: async function ({
        threadsData,
        message,
        event,
        role
    }) {
        try {
            if (role < 2) {
                return message.reply(
                    "❌ | You don't have permission."
                );
            }

            const allThreads = await threadsData.getAll();

            if (!Array.isArray(allThreads)) {
                return message.reply(
                    "❌ | Failed to get thread list."
                );
            }

            const botID = String(global.GoatBot.botID);

            const activeThreads = allThreads.filter(thread => {
                if (!thread || !thread.threadID)
                    return false;

                const members = Array.isArray(thread.members)
                    ? thread.members
                    : [];

                return members.some(member =>
                    member &&
                    String(member.userID) === botID &&
                    member.inGroup === true
                );
            });

            if (!activeThreads.length) {
                return message.reply(
                    "❌ | No active groups found."
                );
            }

            let msg =
`╭────『 THREAD LIST 』────╮
 🤖 TESSA BOT
 📦 Active Groups: ${activeThreads.length}


`;

            activeThreads.forEach((thread, index) => {
                msg +=
`〔 ${index + 1} 〕 ${thread.threadName || "Unnamed Group"}

`;
            });

            msg +=
`━━━━━━━━━━━━━━━━━━━━
Example: 1
`;

            const sent = await message.reply(msg);

            global.GoatBot.onReply.set(sent.messageID, {
                commandName: "thdlist",
                messageID: sent.messageID,
                author: event.senderID,
                threads: activeThreads
            });

        } catch (error) {
            console.error("[THDLIST]", error);

            return message.reply(
`❌ | Failed to get thread list.

${error.message}`
            );
        }
    },

    onReply: async function ({
        message,
        Reply,
        event
    }) {
        try {
            if (
                String(event.senderID) !==
                String(Reply.author)
            ) {
                return;
            }

            const input = String(
                event.body || ""
            ).trim();

            const num = Number(input);

            if (
                !Number.isInteger(num) ||
                num < 1 ||
                num > Reply.threads.length
            ) {
                return message.reply(
`⚠️ | Invalid number.

Reply with a number between 1-${Reply.threads.length}.`
                );
            }

            const selected = Reply.threads[num - 1];

            if (!selected) {
                return message.reply(
                    "❌ | Thread not found."
                );
            }

            const tid = String(
                selected.threadID || ""
            ).trim();

            if (!tid) {
                return message.reply(
                    "❌ | Thread ID not found."
                );
            }

            const groupName =
                selected.threadName ||
                "Unnamed Group";

            try {
                await message.unsend(
                    Reply.messageID,
                    event.threadID
                );
            } catch {}

            return message.reply(
`╭──『 THREAD INFO 』──╮
 📌 Group: ${groupName}
 🆔 Thread ID:
 ${tid}
`
            );

        } catch (error) {
            console.error("[THDLIST REPLY]", error);

            return message.reply(
`❌ | Failed.

${error.message}`
            );
        }
    }
};
