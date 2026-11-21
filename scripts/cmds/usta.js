const fs = require("fs-extra");
const Canvas = require("canvas");
const path = require("path");
const { getStreamFromURL } = global.utils;

module.exports = {
  config: {
    name: "usta",
    aliases: ["kick"],
    version: "1.0",
    author: "Hoon",
    countDown: 5,
    role: 0,
    shortDescription: "Give a funny kick",
    category: "fun",
    guide: "{pn} @mention | reply"
  },

  onStart: async function ({ api, message, event, usersData }) {

    let targetID = null;

    if (event.type === "message_reply" && event.messageReply?.senderID) {
      targetID = event.messageReply.senderID;
    }
    else if (event.mentions && Object.keys(event.mentions).length > 0) {
      targetID = Object.keys(event.mentions)[0];
    }

    if (!targetID)
      return message.reply("🦶 কাউকে reply বা mention করো উষ্টা দেওয়ার জন্য!");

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

      // Background
      const bgURL =
        "https://drive.google.com/uc?export=download&id=1PjSRUG7kTXxy0taFUxJqTMYjvf069PeS";

      const bgStream = await getStreamFromURL(bgURL);
      const bgBuffer = await streamToBuffer(bgStream);
      const bg = await Canvas.loadImage(bgBuffer);

      const canvas = Canvas.createCanvas(bg.width, bg.height);
      const ctx = canvas.getContext("2d");

      ctx.drawImage(bg, 0, 0);

      const avatarSize = 150;

      const leftX = 900;
      const leftY = 160;

      const rightX = 400;
      const rightY = 130;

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
        `usta_${senderID}_${targetID}_${Date.now()}.png`
      );

      await fs.writeFile(imgPath, canvas.toBuffer("image/png"));

      // Random usta captions
      const captions = [
        `🦶 ${name1} জোরে একটা উষ্টা মারলো ${name2} কে!`,
        `💥 ${name2} খেয়ে ফেললো ${name1} এর legendary উষ্টা!`,
        `🤣 ${name1} দিলো এমন উষ্টা যে ${name2} উড়ে গেল!`,
        `🔥 ${name1} vs ${name2} — উষ্টা যুদ্ধ শুরু!`,
        `😆 ${name2} আজ ${name1} এর উষ্টার শিকার!`,
        `💢 ${name1} বললো: এইটা নে উষ্টা! ${name2}`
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
      console.error("Usta error:", err);
      message.reply("⚠️ Usta render failed!");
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
