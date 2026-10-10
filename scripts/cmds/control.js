const { config } = global.GoatBot;
const { writeFileSync } = require("fs-extra");
const { loadOwner } = require("../../hoon/customId/ownerUid");

module.exports = {
  config: {
    name: "control",
    aliases: ["controller", "controls"],
    version: "2.0",
    author: "Rakib",
    countDown: 5,
    role: 0,
    category: "system",

    description: {
      en: "Manage Role 5 controllers"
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
      console.error("[CONTROL] Failed to load owner UID:", err);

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
    // ⚙️ INIT CONTROL USERS
    // =====================================================

    if (!Array.isArray(config.controlUsers)) {
      config.controlUsers = [];
    }

    // সব UID string করা
    config.controlUsers = config.controlUsers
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
        console.error("[CONTROL] Config save error:", err);
        return false;
      }
    };

    // =====================================================
    // 📋 LIST ROLE 5 CONTROLLERS
    // =====================================================

    if (
      action === "list" ||
      action === "-l"
    ) {

      if (config.controlUsers.length === 0) {
        return message.reply(
          "╭──〔🎮 ROLE 5 CONTROLLERS〕──╮\n\n" +
          "❌ | বর্তমানে কোনো Role 5 controller নেই।\n\n" +
          "╰────────────────────────╯"
        );
      }

      const list = await Promise.all(
        config.controlUsers.map(async (uid, index) => {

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
        "╭──〔🎮 ROLE 5 CONTROLLERS〕──╮\n\n" +
        list.join("\n\n") +
        "\n\n╰────────────────────────╯\n" +
        `🎮 Total: ${config.controlUsers.length}`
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
    // ➕ ADD ROLE 5
    // =====================================================

    if (
      action === "add" ||
      action === "-a"
    ) {

      if (uids.length === 0) {
        return message.reply(
          "⚠️ | UID অথবা @mention/reply দিতে হবে।\n\n" +
          "📌 Example:\n" +
          "control add 61578362017875\n" +
          "control add @User\n" +
          "Reply করে: control add"
        );
      }

      const added = [];
      const alreadyControl = [];

      for (const uid of uids) {

        if (config.controlUsers.includes(uid)) {
          alreadyControl.push(uid);
          continue;
        }

        config.controlUsers.push(uid);
        added.push(uid);
      }

      // Save
      if (added.length > 0) {

        const saved = saveConfig();

        if (!saved) {
          return message.reply(
            "❌ | Role 5 add হয়েছে কিন্তু config save করা যায়নি।"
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
          "╭──〔✅ ROLE 5 ADDED〕──╮\n\n" +
          names.join("\n") +
          "\n\n╰────────────────────╯";
      }

      // Already controller
      if (alreadyControl.length > 0) {

        if (reply) reply += "\n\n";

        reply +=
          "⚠️ | Already Role 5:\n" +
          alreadyControl
            .map(uid => `• ${uid}`)
            .join("\n");
      }

      return message.reply(reply);
    }

    // =====================================================
    // ➖ REMOVE ROLE 5
    // =====================================================

    if (
      action === "remove" ||
      action === "-r"
    ) {

      if (uids.length === 0) {
        return message.reply(
          "⚠️ | UID অথবা @mention/reply দিতে হবে।\n\n" +
          "📌 Example:\n" +
          "control remove 61578362017875\n" +
          "control remove @User\n" +
          "Reply করে: control remove"
        );
      }

      const removed = [];
      const notControl = [];

      for (const uid of uids) {

        const index =
          config.controlUsers.indexOf(uid);

        if (index === -1) {
          notControl.push(uid);
          continue;
        }

        config.controlUsers.splice(index, 1);
        removed.push(uid);
      }

      // Save
      if (removed.length > 0) {

        const saved = saveConfig();

        if (!saved) {
          return message.reply(
            "❌ | Role 5 remove হয়েছে কিন্তু config save করা যায়নি।"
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
          "╭──〔✅ ROLE 5 REMOVED〕──╮\n\n" +
          names.join("\n") +
          "\n\n╰──────────────────────╯";
      }

      // Not controller
      if (notControl.length > 0) {

        if (reply) reply += "\n\n";

        reply +=
          "⚠️ | These users don't have Role 5:\n" +
          notControl
            .map(uid => `• ${uid}`)
            .join("\n");
      }

      return message.reply(reply);
    }

    // =====================================================
    // ❌ INVALID USAGE
    // =====================================================

    return message.reply(
      "╭──〔🎮 CONTROL COMMAND〕──╮\n\n" +
      "➕ control add <uid>\n" +
      "➖ control remove <uid>\n" +
      "📋 control list\n\n" +
      "💡 UID, @mention অথবা reply দিয়ে ব্যবহার করা যাবে।\n\n" +
      "╰──────────────────────────╯"
    );
  }
};
