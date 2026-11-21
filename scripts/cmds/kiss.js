const fs = require("fs-extra");
const Canvas = require("canvas");
const path = require("path");
const { resolveExplicitTarget } = require("../../bot/utils/igTarget");
const { getStreamFromURL } = global.utils;

module.exports = {
  config: {
    name: "kiss",
    aliases: ["ks"],
    version: "1.1",
    author: "Hoon",
    countDown: 5,
    role: 0,
    shortDescription: "Kiss someone",
    category: "fun",
    guide: "{pn} @mention | reply"
  },

  onStart: async function ({
    api,
    message,
    event,
    usersData,
    args
  }) {

    const targetID = await resolveExplicitTarget({ api, event, args });
    if (!targetID) {
      return message.reply("💋 কাউকে reply, @username অথবা UID দাও kiss দেওয়ার জন্য!");
    }

    const senderID =
      String(event.senderID);

    if (senderID === targetID) {
      return message.reply(
        "😂 নিজেকেই আবার kiss দিচ্ছো নাকি?"
      );
    }

    try {

      // ==========================================
      // NAME
      // ==========================================

      const name1 =
        await usersData
          .getName(senderID)
          .catch(() => "User1");

      const name2 =
        await usersData
          .getName(targetID)
          .catch(() => "User2");

      // ==========================================
      // AVATAR
      // ==========================================

      const getInstagramAvatar = async (uid) => {
        if (typeof api.getProfilePictureV2 !== "function") return null;
        const picture = await api.getProfilePictureV2(String(uid), { size: 640 });
        return typeof picture === "string" ? picture : picture?.hd || picture?.url || picture?.thumb || null;
      };

      const avatar1Url = await getInstagramAvatar(senderID).catch(() => null);
      const avatar2Url = await getInstagramAvatar(targetID).catch(() => null);

      if (!avatar1Url || !avatar2Url) {
        return message.reply(
          "❌ Avatar পাওয়া যায়নি।"
        );
      }

      // ==========================================
      // BACKGROUND
      // ==========================================

      const bgURL =
        "https://drive.google.com/uc?export=download&id=1JrCEO6ASjxehr3jdqxHhZ_X4TkPhbHhz";

      const bgStream =
        await getStreamFromURL(bgURL);

      const bgBuffer =
        await streamToBuffer(bgStream);

      const bg =
        await Canvas.loadImage(bgBuffer);

      const canvas =
        Canvas.createCanvas(
          bg.width,
          bg.height
        );

      const ctx =
        canvas.getContext("2d");

      ctx.drawImage(
        bg,
        0,
        0
      );

      // ==========================================
      // POSITIONS
      //
      // 1 = MALE
      // 2 = FEMALE
      // ==========================================

      const avatarSize = 200;

      // Male / position 1
      const maleX = 110;
      const maleY = 170;

      // Female / position 2
      const femaleX = 420;
      const femaleY = 40;

      // ==========================================
      // LOAD AVATARS
      // ==========================================

      const avatar1 =
        await Canvas.loadImage(
          avatar1Url
        );

      const avatar2 =
        await Canvas.loadImage(
          avatar2Url
        );

      // ==========================================
      // DRAW CIRCLE AVATAR
      // ==========================================

      function drawAvatar(
        image,
        x,
        y
      ) {

        ctx.save();

        ctx.beginPath();

        ctx.arc(
          x + avatarSize / 2,
          y + avatarSize / 2,
          avatarSize / 2,
          0,
          Math.PI * 2
        );

        ctx.closePath();
        ctx.clip();

        ctx.drawImage(
          image,
          x,
          y,
          avatarSize,
          avatarSize
        );

        ctx.restore();
      }

      // Instagram DM has no reliable Messenger-style gender/member list;
      // keep sender on the left and the selected target on the right.
      drawAvatar(avatar1, maleX, maleY);
      drawAvatar(avatar2, femaleX, femaleY);

      // ==========================================
      // TEMP FILE
      // ==========================================

      const tmpDir =
        path.join(
          __dirname,
          "tmp"
        );

      await fs.ensureDir(
        tmpDir
      );

      const imgPath =
        path.join(
          tmpDir,
          `kiss_${senderID}_${targetID}_${Date.now()}.png`
        );

      await fs.writeFile(
        imgPath,
        canvas.toBuffer("image/png")
      );

      // ==========================================
      // CAPTIONS
      // ==========================================

      const captions = [

        `💋 ${name1} just kissed ${name2}!`,

        `😘 ${name1} gave ${name2} a sweet kiss!`,

        `💖 Love moment! ${name1} kissed ${name2}!`,

        `😍 ${name1} couldn't resist kissing ${name2}!`,

        `💕 ${name1} → ${name2} sending a cute kiss!`,

        `🥰 ${name1} shared a romantic kiss with ${name2}!`

      ];

      const bodyText =
        captions[
          Math.floor(
            Math.random() *
            captions.length
          )
        ];

      // ==========================================
      // SEND
      // ==========================================

      await message.reply(
        {
          body: bodyText,

          attachment:
            fs.createReadStream(
              imgPath
            )
        },

        () =>
          fs.unlink(
            imgPath
          ).catch(() => {})
      );

      // ==========================================
      // CLEANUP
      // ==========================================

      canvas.width = 0;
      canvas.height = 0;

      global.gc &&
        global.gc();

    }

    catch (err) {

      console.error(
        "Kiss error:",
        err
      );

      return message.reply(
        "⚠️ Kiss render failed!"
      );
    }
  }
};

// ==========================================
// STREAM → BUFFER
// ==========================================

function streamToBuffer(stream) {

  return new Promise(
    (resolve, reject) => {

      const chunks = [];

      stream.on(
        "data",
        c => chunks.push(c)
      );

      stream.on(
        "end",
        () =>
          resolve(
            Buffer.concat(chunks)
          )
      );

      stream.on(
        "error",
        reject
      );
    }
  );
}
