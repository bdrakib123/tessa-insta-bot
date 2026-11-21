const fs = require("fs-extra");
const Canvas = require("canvas");
const path = require("path");
const { getStreamFromURL } = global.utils;

module.exports = {
  config: {
    name: "propose",
    aliases: ["prps"],
    version: "1.0",
    author: "Hoon",
    countDown: 5,
    role: 0,
    shortDescription: "Propose someone",
    category: "love",
    guide: "{pn} @mention | reply"
  },

  onStart: async function ({ api, message, event, usersData }) {

    // -------------------------
    // TARGET (reply > mention)
    // -------------------------
    let targetID = null;

    if (event.type === "message_reply" && event.messageReply?.senderID) {
      targetID = event.messageReply.senderID;
    }
    else if (event.mentions && Object.keys(event.mentions).length > 0) {
      targetID = Object.keys(event.mentions)[0];
    }

    if (!targetID)
      return message.reply("💍 কাউকে reply বা mention করো proposal দেওয়ার জন্য!");

    const senderID = event.senderID;

    try {

      const name1 = await usersData.getName(senderID).catch(() => "User1");
      const name2 = await usersData.getName(targetID).catch(() => "User2");

      const getInstagramAvatar = async (uid) => {
        if (typeof api.getProfilePictureV2 !== "function") return null;
        const picture = await api.getProfilePictureV2(String(uid), { size: 640 });
        return typeof picture === "string" ? picture : picture?.hd || picture?.url || picture?.thumb || null;
      };
      const avatar1Url = await getInstagramAvatar(senderID);
      const avatar2Url = await getInstagramAvatar(targetID);

      if (!avatar1Url || !avatar2Url)
        return message.reply("❌ Avatar পাওয়া যায়নি।");

      // Background image
      const bgURL =
        "https://drive.google.com/uc?export=download&id=1i9PjHDksq3EVSW-_kfK9QxKc0cj4qLVe";

      const bgStream = await getStreamFromURL(bgURL);
      const bgBuffer = await streamToBuffer(bgStream);
      const bg = await Canvas.loadImage(bgBuffer);

      const canvas = Canvas.createCanvas(bg.width, bg.height);
      const ctx = canvas.getContext("2d");

      ctx.drawImage(bg, 0, 0);

      const avatarSize = 600;

      const leftX = 900;
      const leftY = 260;

      const rightX = 2000;
      const rightY = 360;

      const avatar1 = await Canvas.loadImage(avatar1Url);
      const avatar2 = await Canvas.loadImage(avatar2Url);

      // Left avatar
      ctx.save();
      ctx.beginPath();
      ctx.arc(
        leftX + avatarSize / 2,
        leftY + avatarSize / 2,
        avatarSize / 2,
        0,
        Math.PI * 2
      );
      ctx.clip();
      ctx.drawImage(avatar1, leftX, leftY, avatarSize, avatarSize);
      ctx.restore();

      // Right avatar
      ctx.save();
      ctx.beginPath();
      ctx.arc(
        rightX + avatarSize / 2,
        rightY + avatarSize / 2,
        avatarSize / 2,
        0,
        Math.PI * 2
      );
      ctx.clip();
      ctx.drawImage(avatar2, rightX, rightY, avatarSize, avatarSize);
      ctx.restore();

      // Temp save
      const tmpDir = path.join(__dirname, "tmp");
      await fs.ensureDir(tmpDir);

      const imgPath = path.join(
        tmpDir,
        `propose_${senderID}_${targetID}_${Date.now()}.png`
      );

      await fs.writeFile(imgPath, canvas.toBuffer("image/png"));

      // Random proposal captions
      const captions = [
        `💍 ${name1} finally proposed to ${name2}!`,
        `❤️ ${name1} asked ${name2} — will you be mine forever?`,
        `💘 ${name1} is proposing to ${name2}!`,
        `🥰 ${name1} couldn't hide the feelings anymore for ${name2}!`,
        `💖 ${name1} wants to spend forever with ${name2}!`,
        `✨ Romantic moment! ${name1} proposed to ${name2}!`
      ];

      const bodyText =
        captions[Math.floor(Math.random() * captions.length)];

      await message.reply(
        {
          body: bodyText,
          attachment: fs.createReadStream(imgPath)
        },
        () => fs.unlink(imgPath).catch(() => {})
      );

      canvas.width = canvas.height = 0;
      global.gc && global.gc();

    } catch (err) {
      console.error("Propose error:", err);
      message.reply("⚠️ Proposal render failed!");
    }
  }
};

function streamToBuffer(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", c => chunks.push(c));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
  });
  }
