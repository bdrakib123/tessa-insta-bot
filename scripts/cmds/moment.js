const { getStreamFromURL } = global.utils;

module.exports = {
  config: {
    name: "moment",
    role: 0,
    aliases: ["mt"],
    version: "1.0",
    author: "Hoon",
    category: "love",
    guide: "{prefix}moment @mention বা কাউকে reply দিন"
  },

  onStart: async function ({ event, message, usersData }) {
    try {
      const senderID = event.senderID;

      // -------------------------
      // TARGET SYSTEM (reply > mention)
      // -------------------------
      let targetID = null;

      if (event.type === "message_reply") {
        targetID = event.messageReply.senderID;
      } else if (event.mentions && Object.keys(event.mentions).length > 0) {
        targetID = Object.keys(event.mentions)[0];
      }

      if (!targetID) {
        return message.reply("❌ কাউকে reply বা mention করলেই moment কাজ করবে।");
      }

      // -------------------------
      // NAMES
      // -------------------------
      const name1 = await usersData.getName(senderID).catch(() => "তুমি");
      const name2 = await usersData.getName(targetID).catch(() => "সে");

      // -------------------------
      // RANDOM MESSAGES
      // -------------------------
      const moments = [
        "তুমি মারতে এসে, নিজেই মার খেয়ে গেলে—আমার ভালোবাসার কাছে।",
        "তুমি রাগ নিয়ে এলে, আর ফিরে গেলে হাসি নিয়ে।",
        "তুমি ঝগড়া করতে এলে, কিন্তু আমি তোমাকে জড়িয়ে ধরলাম।",
        "তুমি চিৎকার করতে করতে কাছে এলে, আর কাছে এসে চুপ হয়ে গেলে।",
        "তুমি আমাকে শাসাতে চেয়েছিলে, আমি তোমাকে ভালোবাসায় হারিয়ে দিলাম।",
        "তুমি হাত তুলতে এলে, কিন্তু হাতটা শেষে আমার হাতেই রইলো।",
        "তুমি রাগ দেখাতে এসেছিলে, কিন্তু চোখে ভালোবাসা ধরা পড়ে গেল।",
        "তুমি মার দিতে চেয়েছিলে, আমি আলিঙ্গন দিয়ে থামিয়ে দিলাম।",
        "তুমি দূরে থাকতে চেয়েছিলে, কিন্তু নিজেই কাছে চলে এলে।",
        "তুমি যুদ্ধ শুরু করেছিলে, আমি প্রেমে শেষ করলাম।",
        "তুমি অভিযোগ করতে এলে, আমি চুপচাপ তোমাকে আপন করে নিলাম।",
        "তুমি রাগে লাল হয়ে এলে, আর আমি হাসিতে সব গলিয়ে দিলাম।",
        "তুমি জিততে চেয়েছিলে ঝগড়ায়, কিন্তু হেরে গেলে ভালোবাসায়।",
        "তুমি শক্ত হতে চেয়েছিলে, কিন্তু আমার কাছে এসে নরম হয়ে গেলে।",
        "তুমি আমাকে হারাতে চেয়েছিলে, আর নিজেই আমাকে পেয়ে গেলে।"
      ];

      const randomLine = moments[Math.floor(Math.random() * moments.length)];

      // -------------------------
      // FINAL TEXT (names included)
      // -------------------------
      const finalText =
`💞 ${name1} × ${name2}

${randomLine}`;

      // -------------------------
      // GIF ATTACHMENT
      // -------------------------
      const gifStream = await getStreamFromURL(
        "https://i.postimg.cc/j5xDFykj/moment.gif"
      );

      return message.reply({
        body: finalText,
        attachment: gifStream
      });

    } catch (err) {
      console.error("moment command error:", err);
      return message.reply("❌ moment কমান্ড চালাতে সমস্যা হয়েছে।");
    }
  }
};
