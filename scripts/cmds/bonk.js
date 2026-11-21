const { createCanvas, loadImage } = require("canvas");
const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "bonk",
    role: 0,
    aliases: ["bonki"],
    author: "Hoon",
    shortDescription: "Bonk someone",
    longDescription: "Make a BONK meme using two avatars",
    category: "fun",
  },

  // ---------------- CIRCLE CROP ----------------
  circleCrop: async function (imagePath, size) {
    const img = await loadImage(imagePath);
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext("2d");

    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    ctx.drawImage(img, 0, 0, size, size);
    return canvas;
  },

  // ---------------- IMAGE BUILD ----------------
  makeImage: async function (one, two, api) {
    const bgURL = "https://i.postimg.cc/KYJ0VnK0/image0.png";
    const bg = await loadImage(bgURL);

    const width = 640;
    const height = 480;

    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    ctx.drawImage(bg, 0, 0, width, height);

    // -------- avatars (LOCAL CACHE) --------
    const getInstagramAvatar = async (uid) => {
      if (typeof api.getProfilePictureV2 !== "function") return null;
      const picture = await api.getProfilePictureV2(String(uid), { size: 640 });
      return typeof picture === "string" ? picture : picture?.hd || picture?.url || picture?.thumb || null;
    };
    const avatarPath1 = await getInstagramAvatar(one).catch(() => null);
    const avatarPath2 = await getInstagramAvatar(two).catch(() => null);

    const fallback = path.join(__dirname, "default_avatar.png");

    const pfp1 = avatarPath1 && fs.existsSync(avatarPath1)
      ? avatarPath1
      : fallback;

    const pfp2 = avatarPath2 && fs.existsSync(avatarPath2)
      ? avatarPath2
      : fallback;

    const circle1 = await this.circleCrop(pfp1, 110); // hitter
    const circle2 = await this.circleCrop(pfp2, 90);  // victim

    // swap positions (same as original)
    ctx.drawImage(circle1, 60, 150);
    ctx.drawImage(circle2, 500, 220);

    const outPath = path.join(__dirname, `bonk_${one}_${two}.png`);
    fs.writeFileSync(outPath, canvas.toBuffer("image/png"));
    return outPath;
  },

  // ---------------- COMMAND ----------------
  onStart: async function ({ api, event, args, message }) {
    try {
      const { threadID, messageID, senderID, mentions, messageReply } = event;

      let targetID;
      if (messageReply?.senderID) targetID = messageReply.senderID;
      else if (Object.keys(mentions || {}).length) targetID = Object.keys(mentions)[0];
      else if (args[0] && /^\d+$/.test(args[0])) targetID = args[0];
      else {
        return message.reply("⚠ Reply / Mention / UID use koro.");
      }

      const one = senderID;
      const two = targetID;

      // -------- target name --------
      let targetName = "User";
      try {
        const info = await api.getUserInfo(targetID);
        if (info?.[targetID]?.name) {
          targetName = info[targetID].name;
        }
      } catch {
        if (mentions?.[targetID]) {
          targetName = mentions[targetID].replace("@", "");
        }
      }

      const file = await this.makeImage(one, two, api);

      await message.reply(
        {
          body: `${targetName} bonk! 🪓`,
          attachment: fs.createReadStream(file),
        },
        () => {
          if (fs.existsSync(file)) fs.unlinkSync(file);
        }
      );

    } catch (err) {
      message.reply("❌ Error: " + err.message);
    }
  },
};
