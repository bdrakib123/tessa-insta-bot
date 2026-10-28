const { config } = global.GoatBot;
const { writeFileSync } = require("fs-extra");
const { loadOwner } = require("../../hoon/customId/ownerUid");

module.exports = {
  config: {
    name: "control",
    aliases: ["ctrl"],
    version: "1.0",
    author: "Rakib",
    countDown: 5,
    role: 0,
    category: "system",

    description: {
      en: "Manage user roles"
    },

    guide: {
      en:
        "{pn} role 0 <uid | @mention | reply>\n" +
        "{pn} role 2 <uid | @mention | reply>\n" +
        "{pn} role 3 <uid | @mention | reply>\n" +
        "{pn} role 4 <uid | @mention | reply>\n" +
        "{pn} role 5 <uid | @mention | reply>"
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
    // ⚙️ INIT CONFIG
    // =====================================================

    if (!Array.isArray(config.adminBot))
      config.adminBot = [];

    if (!Array.isArray(config.premiumUsers))
      config.premiumUsers = [];

    if (!Array.isArray(config.devUsers))
      config.devUsers = [];

    if (!Array.isArray(config.ownerBot))
      config.ownerBot = [];

    // সব UID string করা
    config.adminBot = config.adminBot.map(String);
    config.premiumUsers = config.premiumUsers.map(String);
    config.devUsers = config.devUsers.map(String);
    config.ownerBot = config.ownerBot.map(String);

    // =====================================================
    // 🎯 CHECK COMMAND
    // =====================================================

    const action = String(args[0] || "").toLowerCase();
    const role = Number(args[1]);

    if (action !== "role") {
      return message.reply(
        "╭──〔🎛️ CONTROL ROLE〕──╮\n\n" +
        "control role 0 <uid>\n" +
        "control role 2 <uid>\n" +
        "control role 3 <uid>\n" +
        "control role 4 <uid>\n" +
        "control role 5 <uid>\n\n" +
        "💡 UID, @mention অথবা reply ব্যবহার করা যাবে।\n\n" +
        "╰──────────────────────╯"
      );
    }

    // =====================================================
    // 🎖️ VALID ROLE
    // =====================================================

    if (![0, 2, 3, 4, 5].includes(role)) {
      return message.reply(
        "❌ | Invalid role.\n\n" +
        "Available roles: 0, 2, 3, 4, 5"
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
        .slice(2)
        .map(String)
        .filter(uid => /^\d+$/.test(uid));
    }

    // Duplicate remove
    uids = [
      ...new Set(
        uids
          .map(String)
          .filter(uid => /^\d+$/.test(uid))
      )
    ];

    // =====================================================
    // ❌ NO VALID UID
    // =====================================================

    if (uids.length === 0) {
      return message.reply(
        "⚠️ | UID অথবা @mention/reply দিতে হবে।\n\n" +
        "📌 Example:\n" +
        "control role 5 100054756955048\n" +
        "control role 4 @User\n" +
        "Reply করে: control role 3"
      );
    }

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
    // 🎖️ ROLE NAME
    // =====================================================

    const roleNames = {
      0: "USER",
      2: "BOT ADMIN",
      3: "PREMIUM",
      4: "DEVELOPER",
      5: "OWNER"
    };

    // =====================================================
    // 🔄 CHANGE ROLE
    // =====================================================

    const changed = [];

    for (const uid of uids) {

      // ---------------------------------------------------
      // Remove from ALL existing special roles
      // ---------------------------------------------------

      config.adminBot = config.adminBot.filter(
        id => String(id) !== uid
      );

      config.premiumUsers = config.premiumUsers.filter(
        id => String(id) !== uid
      );

      config.devUsers = config.devUsers.filter(
        id => String(id) !== uid
      );

      config.ownerBot = config.ownerBot.filter(
        id => String(id) !== uid
      );

      // ---------------------------------------------------
      // Add to requested role
      // ---------------------------------------------------

      if (role === 2) {
        config.adminBot.push(uid);
      }

      else if (role === 3) {
        config.premiumUsers.push(uid);
      }

      else if (role === 4) {
        config.devUsers.push(uid);
      }

      else if (role === 5) {
        config.ownerBot.push(uid);
      }

      // Role 0 = no special role

      changed.push(uid);
    }

    // =====================================================
    // 💾 SAVE
    // =====================================================

    const saved = saveConfig();

    if (!saved) {
      return message.reply(
        "❌ | Role change হয়েছে কিন্তু config save করা যায়নি।"
      );
    }

    // =====================================================
    // 👤 GET USER NAMES
    // =====================================================

    const names = await Promise.all(
      changed.map(async uid => {

        let name = "Unknown";

        try {
          name = await usersData.getName(uid);
        } catch {}

        return `• ${name} (${uid})`;
      })
    );

    // =====================================================
    // ✅ RESULT
    // =====================================================

    return message.reply(
      "╭──〔✅ ROLE UPDATED〕──╮\n\n" +
      names.join("\n") +
      "\n\n" +
      `🎖️ New Role: ${role}\n` +
      `🏷️ ${roleNames[role]}\n\n` +
      "╰──────────────────────╯"
    );
  }
};
