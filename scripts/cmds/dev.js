const { config } = global.GoatBot;
const { writeFileSync } = require("fs-extra");
const { loadOwner } = require("../../rakib/customId/ownerUid");

module.exports = {
  config: {
    name: "dev",
    aliases: ["developer", "developers"],
    version: "2.0",
    author: "Rakib",
    countDown: 5,
    role: 0,
    category: "system",

    description: {
      en: "Manage Role 4 developers"
    },

    guide: {
      en:
        "{pn} add <uid | @mention | reply>\n" +
        "{pn} remove <uid | @mention | reply>\n" +
        "{pn} list"
    }
  },

  onStart: async function ({ message, args, event, usersData }) {

    // =====================================================
    // 🔒 OWNER CHECK
    // =====================================================

    let ownerUID;

    try {
      ownerUID = await loadOwner();
    } catch (err) {
      console.error("[DEV] Failed to load owner UID:", err);
      return message.reply(
        "❌ | Owner UID load করা যাচ্ছে না।"
      );
    }

    const senderUID = String(event.senderID);

    const isOwner = Array.isArray(ownerUID)
      ? ownerUID.map(String).includes(senderUID)
      : senderUID === String(ownerUID);

    if (!isOwner) {
      return message.reply(
        "❌ | এই command শুধু Owner ব্যবহার করতে পারবে।"
      );
    }

    // =====================================================
    // ⚙️ INIT DEV USERS
    // =====================================================

    if (!Array.isArray(config.devUsers)) {
      config.devUsers = [];
    }

    // সব UID string করা
    config.devUsers = config.devUsers
      .map(uid => String(uid))
      .filter(uid => /^\d+$/.test(uid));

    const action = String(args[0] || "").toLowerCase();

    // =====================================================
    // 💾 SAVE CONFIG
    // =====================================================

    const saveConfig = () => {
      try {
        writeFileSync(
          global.client.dirConfig,
          JSON.stringify(config, null, 2)
        );

        return true;
      } catch (err) {
        console.error("[DEV] Config save error:", err);
        return false;
      }
    };

    // =====================================================
    // 📋 LIST DEVELOPERS
    // =====================================================

    if (
      action === "list" ||
      action === "-l"
    ) {

      if (config.devUsers.length === 0) {
        return message.reply(
          "╭──〔👑 ROLE 4 DEVELOPERS〕──╮\n\n" +
          "❌ | বর্তমানে কোনো Role 4 developer নেই।\n\n" +
          "╰────────────────────────╯"
        );
      }

      const list = await Promise.all(
        config.devUsers.map(async (uid, index) => {

          let name = "Unknown";

          try {
            name = await usersData.getName(uid);
          } catch {}

          return (
            `${index + 1}. ${name}\n` +
            `   └─ UID: ${uid}`
          );
        })
      );

      return message.reply(
        "╭──〔👑 ROLE 4 DEVELOPERS〕──╮\n\n" +
        list.join("\n\n") +
        "\n\n╰────────────────────────╯\n" +
        `👑 Total: ${config.devUsers.length}`
      );
    }

    // =====================================================
    // 🎯 GET TARGET UID
    // =====================================================

    let uids = [];

    // -----------------------------------------------------
    // @MENTION
    // -----------------------------------------------------

    if (
      event.mentions &&
      Object.keys(event.mentions).length > 0
    ) {
      uids = Object.keys(event.mentions);
    }

    // -----------------------------------------------------
    // REPLY
    // -----------------------------------------------------

    else if (
      event.messageReply &&
      event.messageReply.senderID
    ) {
      uids = [
        String(event.messageReply.senderID)
      ];
    }

    // -----------------------------------------------------
    // DIRECT UID
    // -----------------------------------------------------

    else {
      uids = args
        .slice(1)
        .map(String)
        .filter(uid => /^\d+$/.test(uid));
    }

    // Duplicate remove
    uids = [...new Set(uids)];

    // =====================================================
    // ➕ ADD DEVELOPER
    // =====================================================

    if (
      action === "add" ||
      action === "-a"
    ) {

      if (uids.length === 0) {
        return message.reply(
          "⚠️ | UID অথবা @mention/reply দিতে হবে।\n\n" +
          "📌 Example:\n" +
          "dev add 61578362017875\n" +
          "dev add @User\n" +
          "Reply করে: dev add"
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

      // Save
      if (added.length > 0) {

        const saved = saveConfig();

        if (!saved) {
          return message.reply(
            "❌ | Developer add হয়েছে কিন্তু config save করা যায়নি।"
          );
        }
      }

      let reply = "";

      // Added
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
          "╭──〔✅ DEVELOPER ADDED〕──╮\n\n" +
          names.join("\n") +
          "\n\n╰────────────────────────╯";
      }

      // Already developer
      if (alreadyDev.length > 0) {

        if (reply) reply += "\n\n";

        reply +=
          "⚠️ | Already Role 4:\n" +
          alreadyDev
            .map(uid => `• ${uid}`)
            .join("\n");
      }

      return message.reply(reply);
    }

    // =====================================================
    // ➖ REMOVE DEVELOPER
    // =====================================================

    if (
      action === "remove" ||
      action === "-r"
    ) {

      if (uids.length === 0) {
        return message.reply(
          "⚠️ | UID অথবা @mention/reply দিতে হবে।\n\n" +
          "📌 Example:\n" +
          "dev remove 61578362017875\n" +
          "dev remove @User\n" +
          "Reply করে: dev remove"
        );
      }

      const removed = [];
      const notDev = [];

      for (const uid of uids) {

        const index =
          config.devUsers.indexOf(uid);

        if (index === -1) {
          notDev.push(uid);
          continue;
        }

        config.devUsers.splice(index, 1);
        removed.push(uid);
      }

      // Save
      if (removed.length > 0) {

        const saved = saveConfig();

        if (!saved) {
          return message.reply(
            "❌ | Developer remove হয়েছে কিন্তু config save করা যায়নি।"
          );
        }
      }

      let reply = "";

      // Removed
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
          "╭──〔✅ DEVELOPER REMOVED〕──╮\n\n" +
          names.join("\n") +
          "\n\n╰────────────────────────╯";
      }

      // Not developer
      if (notDev.length > 0) {

        if (reply) reply += "\n\n";

        reply +=
          "⚠️ | These users don't have Role 4:\n" +
          notDev
            .map(uid => `• ${uid}`)
            .join("\n");
      }

      return message.reply(reply);
    }

    // =====================================================
    // ❌ INVALID USAGE
    // =====================================================

    return message.reply(
      "╭──〔👑 DEV COMMAND〕──╮\n\n" +
      "➕ dev add <uid>\n" +
      "➖ dev remove <uid>\n" +
      "📋 dev list\n\n" +
      "💡 UID, @mention অথবা reply দিয়ে ব্যবহার করা যাবে।\n\n" +
      "╰──────────────────────╯"
    );
  }
};
