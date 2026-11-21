module.exports = {
  config: {
    name: "inbox",
    aliases: ["in"],
    version: "1.0",
    author: "Hoon",
    countDown: 10,
    role: 0,
    shortDescription: {
      en: "Send message to inbox"
    },
    category: "fun"
  },

  onStart: async function ({ event, message }) {
    try {
      if (!event.threadID) {
        return message.reply("❌ Instagram DM thread পাওয়া যায়নি।");
      }

      // Instagram sendMessage requires a conversation thread ID, not the
      // sender's user ID. Reply in the already-open DM conversation.
      return message.reply("🤖 Hello! I'm Tessa Bot.\n\n✅ Instagram inbox connection is working.");
    } catch (error) {
      console.error("[INBOX] Failed to reply:", error);
      return message.reply("❌ Failed to send message.");
    }
  }
};
