const { resolveExplicitTarget } = require("../../bot/utils/igTarget");
const { writeFileSync } = require("fs-extra");

module.exports = {
    config: {
        name: "dev",
        version: "1.0",
        author: "Hoon",
        countDown: 2,
        role: 5,

        description: {
            en: "Add, remove and list Role 4 developers"
        },

        category: "system",

        guide: {
            en:
                "{pn} add <uid | @tag>\n" +
                "{pn} remove <uid | @tag>\n" +
                "{pn} list"
        }
    },

    onStart: async function ({ api, message, args, event, usersData }) {
        const config = global.GoatBot.config;

        // Make sure devUsers exists and compare IDs consistently.
        if (!Array.isArray(config.devUsers)) config.devUsers = [];
        config.devUsers = config.devUsers.map(String);

        const action = String(args[0] || "").toLowerCase();

        // =====================================================
        // LIST DEVELOPERS
        // =====================================================
        if (action === "list" || action === "-l") {

            if (config.devUsers.length === 0) {
                return message.reply(
                    "📋 | Role 4 Developer List\n\n" +
                    "❌ | বর্তমানে কোনো Role 4 developer নেই।"
                );
            }

            const list = await Promise.all(
                config.devUsers.map(async (uid, index) => {
                    let name = "Unknown";

                    try {
                        name = await usersData.getName(uid);
                    } catch {}

                    return `${index + 1}. ${name}\n   └─ UID: ${uid}`;
                })
            );

            return message.reply(
                "╭───〔 👑 ROLE 4 DEVELOPERS 〕───╮\n\n" +
                list.join("\n\n") +
                "\n\n╰────────────────────────────╯\n" +
                `👑 Total: ${config.devUsers.length}`
            );
        }

        // =====================================================
        // GET TARGET UID
        // =====================================================
        let uids = [];

        // Mention
        if (Object.keys(event.mentions || {}).length > 0) {
            uids = Object.keys(event.mentions);
        }

        // Reply
        else if (event.messageReply?.senderID) {
            uids = [event.messageReply.senderID];
        }

        // Direct UID or Instagram @username
        else if (args[1]) {
            if (/^\\d+$/.test(String(args[1]))) {
                uids = args.slice(1).filter(uid => /^\\d+$/.test(String(uid))).map(String);
            } else {
                const resolved = await resolveExplicitTarget({ api, event, args: [args[1]] });
                if (resolved) uids = [String(resolved)];
            }
        }

        uids = [...new Set(uids.map(String))];

        // =====================================================
        // ADD
        // =====================================================
        if (action === "add" || action === "-a") {

            if (uids.length === 0) {
                return message.reply(
                    "⚠️ | UID অথবা @mention/reply দিতে হবে।\n\n" +
                    "Example:\n" +
                    "dev add 100054756955048"
                );
            }

            const added = [];
            const alreadyDev = [];

            for (const uid of uids) {

                if (config.devUsers.includes(uid)) {
                    alreadyDev.push(uid);
                    continue;
                }

                config.devUsers.push(uid);
                added.push(uid);
            }

            // SAVE config.json
            writeFileSync(
                global.client.dirConfig,
                JSON.stringify(config, null, 2)
            );

            let reply = "";

            if (added.length > 0) {

                const names = await Promise.all(
                    added.map(async uid => {
                        let name = "Unknown";

                        try {
                            name = await usersData.getName(uid);
                        } catch {}

                        return `• ${name} (${uid})`;
                    })
                );

                reply +=
                    `✅ | Role 4 added for ${added.length} user(s):\n` +
                    names.join("\n");
            }

            if (alreadyDev.length > 0) {
                reply +=
                    `\n\n⚠️ | Already Role 4:\n` +
                    alreadyDev.map(uid => `• ${uid}`).join("\n");
            }

            return message.reply(reply);
        }

        // =====================================================
        // REMOVE
        // =====================================================
        if (action === "remove" || action === "-r") {

            if (uids.length === 0) {
                return message.reply(
                    "⚠️ | UID অথবা @mention/reply দিতে হবে।\n\n" +
                    "Example:\n" +
                    "dev remove 100054756955048"
                );
            }

            const removed = [];
            const notDev = [];

            for (const uid of uids) {

                const index = config.devUsers.indexOf(uid);

                if (index === -1) {
                    notDev.push(uid);
                    continue;
                }

                config.devUsers.splice(index, 1);
                removed.push(uid);
            }

            // SAVE config.json
            writeFileSync(
                global.client.dirConfig,
                JSON.stringify(config, null, 2)
            );

            let reply = "";

            if (removed.length > 0) {

                const names = await Promise.all(
                    removed.map(async uid => {
                        let name = "Unknown";

                        try {
                            name = await usersData.getName(uid);
                        } catch {}

                        return `• ${name} (${uid})`;
                    })
                );

                reply +=
                    `✅ | Role 4 removed from ${removed.length} user(s):\n` +
                    names.join("\n");
            }

            if (notDev.length > 0) {
                reply +=
                    `\n\n⚠️ | These users don't have Role 4:\n` +
                    notDev.map(uid => `• ${uid}`).join("\n");
            }

            return message.reply(reply);
        }

        // =====================================================
        // INVALID COMMAND
        // =====================================================
        return message.reply(
            "❌ | Invalid usage.\n\n" +
            "📌 Commands:\n" +
            "→ dev add <uid>\n" +
            "→ dev remove <uid>\n" +
            "→ dev list\n\n" +
            "💡 Mention বা reply দিয়েও ব্যবহার করা যাবে।"
        );
    }
};
