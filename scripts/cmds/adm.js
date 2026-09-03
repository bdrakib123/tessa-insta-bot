module.exports = {
  config: {
    name: "adm",
    version: "1.2",
    author: "Rakib",
    countDown: 5,
    role: 1,

    description: {
      vi: "Reply/Mention করে কাউকে group admin on/off করা",
      en: "Make someone group admin on/off by reply or mention"
    },

    category: "box chat",

    guide: {
      vi:
        "{pn} on: reply/mention করা user কে admin বানাবে\n" +
        "{pn} off: reply/mention করা user এর admin সরাবে",

      en:
        "{pn} on: make replied/mentioned user admin\n" +
        "{pn} off: remove admin from replied/mentioned user"
    }
  },

  onStart: async function ({ message, args, event, api }) {
    const action = String(args[0] || "").toLowerCase();

    if (!["on", "off"].includes(action)) {
      return message.reply(
        "⚠️ | ব্যবহার করুন:\n" +
        "• adm on (reply/mention সহ)\n" +
        "• adm off (reply/mention সহ)"
      );
    }

    // =========================
    // Get target user IDs
    // =========================
    let targetIDs = [];

    // Mentioned users
    if (event.mentions && Object.keys(event.mentions).length > 0) {
      targetIDs = Object.keys(event.mentions);
    }

    // Replied user
    else if (event.messageReply && event.messageReply.senderID) {
      targetIDs = [event.messageReply.senderID];
    }

    if (targetIDs.length === 0) {
      return message.reply(
        "⚠️ | যাকে admin " +
        (action === "on" ? "বানাতে" : "থেকে সরাতে") +
        " চান তাকে reply বা mention করুন"
      );
    }

    // Remove duplicate IDs
    targetIDs = [...new Set(targetIDs.map(id => String(id)))];

    // =========================
    // Get current admins
    // =========================
    let threadInfo;

    try {
      threadInfo = await api.getThreadInfo(event.threadID);
    } catch (err) {
      console.error("[ADM] getThreadInfo error:", err);

      return message.reply(
        "❌ | Group information নেওয়া যাচ্ছে না।"
      );
    }

    const currentAdmins = new Set(
      (threadInfo.adminIDs || []).map(admin =>
        String(typeof admin === "object" ? admin.id : admin)
      )
    );

    // =========================
    // ADMIN ON
    // =========================
    if (action === "on") {
      const success = [];
      const alreadyAdmin = [];
      const failed = [];

      for (const uid of targetIDs) {
        if (currentAdmins.has(String(uid))) {
          alreadyAdmin.push(uid);
          continue;
        }

        try {
          await api.changeAdminStatus(
            event.threadID,
            uid,
            true
          );

          success.push(uid);
        } catch (err) {
          console.error(
            `[ADM ON] Failed for ${uid}:`,
            err
          );

          failed.push(uid);
        }
      }

      let reply = "";

      if (success.length > 0)
        reply += `✅ | ${success.length} জনকে group ADMIN করা হয়েছে\n`;

      if (alreadyAdmin.length > 0)
        reply += `ℹ️ | ${alreadyAdmin.length} জন আগে থেকেই ADMIN ছিল\n`;

      if (failed.length > 0)
        reply += `❌ | ${failed.length} জনকে ADMIN করা যায়নি`;

      return message.reply(
        reply.trim() || "⚠️ | কোনো পরিবর্তন করা যায়নি"
      );
    }

    // =========================
    // ADMIN OFF
    // =========================
    if (action === "off") {
      const success = [];
      const notAdmin = [];
      const failed = [];

      for (const uid of targetIDs) {
        try {
          /*
           * এখানে আর currentAdmins.includes()
           * দিয়ে আগে থেকে skip করছি না।
           *
           * সরাসরি demote করার চেষ্টা করবে।
           * এতে admin list-এর ID/type mismatch হলেও
           * API call হবে।
           */
          await api.changeAdminStatus(
            event.threadID,
            uid,
            false
          );

          success.push(uid);
        } catch (err) {
          console.error(
            `[ADM OFF] Failed for ${uid}:`,
            err
          );

          /*
           * API error হলে আবার current admin list check
           * করে বুঝে নেওয়া হচ্ছে user আসলে admin কিনা।
           */
          const stillAdmin = currentAdmins.has(String(uid));

          if (!stillAdmin) {
            notAdmin.push(uid);
          } else {
            failed.push(uid);
          }
        }
      }

      let reply = "";

      if (success.length > 0)
        reply += `❌ | ${success.length} জনের ADMIN সরানো হয়েছে\n`;

      if (notAdmin.length > 0)
        reply += `ℹ️ | ${notAdmin.length} জন ADMIN ছিল না\n`;

      if (failed.length > 0)
        reply +=
          `⚠️ | ${failed.length} জনের ADMIN সরানো যায়নি`;

      return message.reply(
        reply.trim() || "⚠️ | কোনো পরিবর্তন করা যায়নি"
      );
    }
  }
};
