"use strict";

const { hasCurrentUserPermission } = require("../utils/rolePermissions");

module.exports = {
  config: {
    name: "thdlist",
    aliases: ["threadlist", "igthreads"],
    version: "5.0.0",
    author: "Hoon / Instagram port",
    countDown: 5,
    role: 2,
    shortDescription: "List saved Instagram DM conversations",
    category: "owner",
    guide: "{pn}"
  },

  onStart: async function ({ threadsData, message, event }) {
    try {
      if (!hasCurrentUserPermission(event.senderID, 2, event.threadID)) {
        return message.reply("❌ এই command ব্যবহারের permission নেই।");
      }

      if (!threadsData || typeof threadsData.getAll !== "function") {
        return message.reply("❌ Instagram thread database unavailable.");
      }

      const allThreads = await threadsData.getAll();
      if (!Array.isArray(allThreads)) {
        return message.reply("❌ Instagram conversation list load করা যায়নি।");
      }

      const seen = new Set();
      const conversations = allThreads
        .filter(item => item && item.threadID)
        .map(item => ({
          ...item,
          threadID: String(item.threadID),
          threadName: String(item.threadName || item.name || item.title || "Instagram conversation")
        }))
        .filter(item => {
          if (seen.has(item.threadID)) return false;
          seen.add(item.threadID);
          return true;
        })
        .sort((a, b) => a.threadName.localeCompare(b.threadName))
        .slice(0, 50);

      if (!conversations.length) {
        return message.reply("ℹ️ Database-এ কোনো Instagram DM conversation পাওয়া যায়নি।");
      }

      const lines = [
        "╭────『 INSTAGRAM THREAD LIST 』────╮",
        "📦 Saved conversations: " + seen.size,
        "📄 Showing: " + conversations.length,
        ""
      ];

      conversations.forEach((thread, index) => {
        lines.push(
          "〔 " + (index + 1) + " 〕 " + thread.threadName.slice(0, 70),
          "🆔 " + thread.threadID,
          ""
        );
      });

      if (seen.size > conversations.length) {
        lines.push("⚠️ প্রথম ৫০টি conversation দেখানো হয়েছে।");
      }
      lines.push("Reply with a number to view that conversation ID.");

      const sent = await message.reply(lines.join("\n"));
      if (!sent?.messageID) return;

      global.GoatBot.onReply.set(sent.messageID, {
        commandName: "thdlist",
        messageID: sent.messageID,
        threadID: String(event.threadID),
        author: String(event.senderID),
        conversations
      });
    } catch (error) {
      console.error("[THDLIST] Instagram conversation list failed:", error?.stack || error);
      return message.reply("❌ Instagram thread list load করা যায়নি: " + (error?.message || "Unknown error"));
    }
  },

  onReply: async function ({ message, Reply, event }) {
    try {
      if (String(event.senderID) !== String(Reply.author)) return;

      const input = String(event.body || "").trim();
      if (!/^\d+$/.test(input)) {
        return message.reply("❌ ১ থেকে " + Reply.conversations.length + " এর মধ্যে একটি serial দিন।");
      }

      const selected = Reply.conversations[Number(input) - 1];
      if (!selected) {
        return message.reply("❌ ভুল serial number।");
      }

      return message.reply(
        "📷 INSTAGRAM CONVERSATION\n\n" +
        "📝 Name: " + selected.threadName + "\n" +
        "🆔 Thread ID: " + selected.threadID
      );
    } catch (error) {
      console.error("[THDLIST REPLY] Failed:", error?.stack || error);
      return message.reply("❌ Conversation details দেখানো যায়নি।");
    }
  }
};
