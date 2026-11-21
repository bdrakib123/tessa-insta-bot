module.exports = {
  config: {
    name: "mens",
    aliases: ["ments"],
    version: "1.0",
    author: "Hoon",
    countDown: 3,
    role: 3,
    shortDescription: "Send the replied user Instagram username",
    longDescription: "Reply with the Instagram @username text and optional message; it does not create a native mention notification.",
    category: "user",
    guide: {
      en: "{pn} [optional text] (reply to a message)",
    },
  },

  onStart: async function({ api, event, args, message }) {
    const { messageReply } = event;

    if (!messageReply) 
      return message.reply("⚠️ Reply to a message to tag that user!");

    try {
      const targetID = messageReply.senderID;
      const userInfo = await api.getUserInfoV2(targetID);
      const profile = userInfo?.[targetID] || userInfo;
      const username = profile?.username;
      if (!username) return message.reply("❌ Instagram username পাওয়া যায়নি।");
      const extraText = args.join(" ") || "";

      await message.reply(`@${username} ${extraText}`);

    } catch (error) {
      console.error(error);
      message.reply("❌ Failed to tag user!");
    }
  },
};
