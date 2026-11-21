const fs = require("fs-extra");
const path = require("path");

module.exports = {
    config: {
        name: "own",
        version: "1.0.0",
        author: "Hoon",
        countDown: 3,
        role: 5,
        description: "Add, remove and list bot owners",
        category: "system",
        guide: {
            en: "{pn} add <uid>\n{pn} remove <uid>\n{pn} list"
        }
    },

    onStart: async function ({ message, event, args }) {
        const configPath = path.join(process.cwd(), "config.json");
        const config = global.GoatBot.config;

        const ownerBot = Array.isArray(config.ownerBot)
            ? config.ownerBot
            : [];

        const senderID = String(event.senderID);

        // Only existing Owner can manage Owners
        if (!ownerBot.map(String).includes(senderID)) {
            return message.reply(
                "❌ Permission denied.\n\n👑 Only Bot Owner can use this command."
            );
        }

        const action = String(args[0] || "").toLowerCase();
        const targetUID = args[1] ? String(args[1]).trim() : "";

        // LIST
        if (action === "list") {
            if (ownerBot.length === 0) {
                return message.reply("👑 Owner List is empty.");
            }

            let text = "👑 BOT OWNER LIST\n";
            text += "━━━━━━━━━━━━━━━━━━\n\n";

            ownerBot.forEach((uid, index) => {
                text += `${index + 1}. ${uid}`;
                if (String(uid) === senderID) {
                    text += "  ← You";
                }
                text += "\n";
            });

            text += `\n━━━━━━━━━━━━━━━━━━\n`;
            text += `👑 Total Owners: ${ownerBot.length}`;

            return message.reply(text);
        }

        // ADD
        if (action === "add") {
            if (!targetUID) {
                return message.reply(
                    "❌ UID missing.\n\nUse:\nown add <uid>"
                );
            }

            if (!/^\d+$/.test(targetUID)) {
                return message.reply(
                    "❌ Invalid Instagram user ID.\n\nUID must contain numbers only."
                );
            }

            if (ownerBot.map(String).includes(targetUID)) {
                return message.reply(
                    `⚠️ This UID is already an Owner.\n\n👑 UID: ${targetUID}`
                );
            }

            ownerBot.push(targetUID);

            config.ownerBot = ownerBot;

            fs.writeJsonSync(configPath, config, {
                spaces: 4
            });

            return message.reply(
                `✅ OWNER ADDED\n\n` +
                `👑 UID: ${targetUID}\n` +
                `📊 Total Owners: ${ownerBot.length}`
            );
        }

        // REMOVE
        if (action === "remove") {
            if (!targetUID) {
                return message.reply(
                    "❌ UID missing.\n\nUse:\nown remove <uid>"
                );
            }

            if (!/^\d+$/.test(targetUID)) {
                return message.reply(
                    "❌ Invalid Instagram user ID.\n\nUID must contain numbers only."
                );
            }

            const index = ownerBot
                .map(String)
                .indexOf(targetUID);

            if (index === -1) {
                return message.reply(
                    `❌ This UID is not an Owner.\n\n👤 UID: ${targetUID}`
                );
            }

            // Prevent removing the last Owner
            if (ownerBot.length <= 1) {
                return message.reply(
                    "❌ You cannot remove the last Owner.\n\n" +
                    "There must always be at least one Owner."
                );
            }

            // Prevent self-removal
            if (targetUID === senderID) {
                return message.reply(
                    "❌ You cannot remove yourself as Owner."
                );
            }

            ownerBot.splice(index, 1);

            config.ownerBot = ownerBot;

            fs.writeJsonSync(configPath, config, {
                spaces: 4
            });

            return message.reply(
                `✅ OWNER REMOVED\n\n` +
                `👤 UID: ${targetUID}\n` +
                `📊 Total Owners: ${ownerBot.length}`
            );
        }

        // HELP
        return message.reply(
            "👑 OWNER MANAGEMENT\n" +
            "━━━━━━━━━━━━━━━━━━\n\n" +
            "➕ Add Owner\n" +
            "own add <uid>\n\n" +
            "➖ Remove Owner\n" +
            "own remove <uid>\n\n" +
            "📋 Owner List\n" +
            "own list\n\n" +
            "━━━━━━━━━━━━━━━━━━"
        );
    }
};
