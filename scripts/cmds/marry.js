const { getStreamFromURL } = global.utils;
const Jimp = require("jimp");
const { Readable } = require("stream");
const fs = require("fs");
const { resolveExplicitTarget } = require("../../bot/utils/igTarget");

module.exports = {
  config: {
    name: "marry",
    role: 0,
    version: "1.4",
    author: "Hoon",
    category: "fun",
    guide: "{prefix}marry [@mention/reply]"
  },

  onStart: async function ({ api, event, args, message, usersData }) {
    try {
      const uidI = String(event.senderID);
      const targetId = await resolveExplicitTarget({ api, event, args });
      if (!targetId) return message.reply("💍 কাউকে reply বা @username দাও marry card বানানোর জন্য!");
      if (String(targetId) === uidI) return message.reply("😂 নিজেকেই বিয়ে করা যাবে না!");

      // Instagram DM payloads do not expose reliable group gender/member lists.
      const senderGender = null;
      const name1 = await usersData.getName(uidI).catch(() => "Unknown User");
      const name2 = await usersData.getName(targetId).catch(() => "Unknown User");

      const getInstagramAvatar = async (uid) => {
        if (typeof api.getProfilePictureV2 !== "function") return null;
        const picture = await api.getProfilePictureV2(String(uid), { size: 640 });
        return typeof picture === "string" ? picture : picture?.hd || picture?.url || picture?.thumb || null;
      };
      const avatarPath1 = await getInstagramAvatar(uidI).catch(() => null);
      const avatarPath2 = await getInstagramAvatar(targetId).catch(() => null);

      /* ================= FANCY ================= */

      function toFancyItalic(inputName) {
        const map = {
          A:"𝑨",B:"𝑩",C:"𝑪",D:"𝑫",E:"𝑬",
          F:"𝑭",G:"𝑮",H:"𝑯",I:"𝑰",J:"𝑱",
          K:"𝑲",L:"𝑳",M:"𝑴",N:"𝑵",O:"𝑶",
          P:"𝑷",Q:"𝑸",R:"𝑹",S:"𝑺",T:"𝑻",
          U:"𝑼",V:"𝑽",W:"𝑾",X:"𝑿",Y:"𝒀",Z:"𝒁",

          a:"𝒂",b:"𝒃",c:"𝒄",d:"𝒅",e:"𝒆",
          f:"𝒇",g:"𝒈",h:"𝒉",i:"𝒊",j:"𝒋",
          k:"𝒌",l:"𝒍",m:"𝒎",n:"𝒏",o:"𝒐",
          p:"𝒑",q:"𝒒",r:"𝒓",s:"𝒔",t:"𝒕",
          u:"𝒖",v:"𝒗",w:"𝒘",x:"𝒙",y:"𝒚",z:"𝒛"
        };

        return String(inputName || "")
          .split("")
          .map(ch => map[ch] || ch)
          .join("");
      }

      const fancyName1 =
        toFancyItalic(name1);

      const fancyName2 =
        toFancyItalic(name2);

      const marriageText =
        "দাম্পত্য জীবনের সৌন্দর্য হল: একে অপরের ছোট ছোট ভুল মাফ করে, প্রতিদিন একসাথে হাসার একটি কারণ খোঁজা।";

      /* ================= BACKGROUND ================= */

      const streamToBuffer = stream =>
        new Promise((resolve, reject) => {
          const chunks = [];

          stream.on("data", c =>
            chunks.push(c)
          );

          stream.on("end", () =>
            resolve(Buffer.concat(chunks))
          );

          stream.on("error", reject);
        });

      const bgUrls = [
        "https://i.postimg.cc/prLcMKx3/marry.jpg",
        "https://raw.githubusercontent.com/bdhoon12/baby-goat-bot/main/scripts/cmds/cache/marry.png"
      ];

      let bgImage = null;

      for (const url of bgUrls) {
        try {
          const stream =
            await getStreamFromURL(url);

          const buffer =
            await streamToBuffer(stream);

          bgImage =
            await Jimp.read(buffer);

          break;
        } catch {}
      }

      if (!bgImage) {
        return message.reply(
          `👰🤵 ${fancyName1} + ${fancyName2}\n\n${marriageText}`
        );
      }

      const bg = bgImage;

      /* ================= POSITIONS ================= */

      // 1 নম্বর = MALE
      const malePos = {
        x: 100,
        y: 170
      };

      // 2 নম্বর = FEMALE
      const femalePos = {
        x: 210,
        y: 130
      };

      const AVATAR_SIZE = 100;

      /* ================= AVATAR ================= */

      async function loadAvatar(
        localPath,
        fallbackName
      ) {
        try {
          if (
            localPath &&
            fs.existsSync(localPath)
          ) {
            return await Jimp.read(localPath);
          }
        } catch {}

        return createPlaceholderAvatar(
          fallbackName,
          AVATAR_SIZE
        );
      }

      function createPlaceholderAvatar(
        name,
        size
      ) {
        const img =
          new Jimp(
            size,
            size,
            "#f7f7fa"
          );

        const initials =
          String(name || "U")
            .split(" ")
            .map(w => w[0])
            .filter(Boolean)
            .slice(0, 2)
            .join("")
            .toUpperCase();

        return Jimp.loadFont(
          Jimp.FONT_SANS_32_BLACK
        ).then(font => {

          img.print(
            font,
            0,
            0,
            {
              text: initials,
              alignmentX:
                Jimp.HORIZONTAL_ALIGN_CENTER,
              alignmentY:
                Jimp.VERTICAL_ALIGN_MIDDLE
            },
            size,
            size
          );

          return img;
        });
      }

      let avatar1 =
        await loadAvatar(
          avatarPath1,
          name1
        );

      let avatar2 =
        await loadAvatar(
          avatarPath2,
          name2
        );

      avatar1 =
        avatar1
          .resize(
            AVATAR_SIZE,
            AVATAR_SIZE
          )
          .circle();

      avatar2 =
        avatar2
          .resize(
            AVATAR_SIZE,
            AVATAR_SIZE
          )
          .circle();

      /* ==================================================
       * PLACE AVATAR
       * ================================================== */

      if (senderGender === "female") {

        // Female user = position 2
        bg.composite(
          avatar1,
          femalePos.x,
          femalePos.y
        );

        // Male partner = position 1
        bg.composite(
          avatar2,
          malePos.x,
          malePos.y
        );

      } else {

        // Male user = position 1
        bg.composite(
          avatar1,
          malePos.x,
          malePos.y
        );

        // Female partner = position 2
        bg.composite(
          avatar2,
          femalePos.x,
          femalePos.y
        );
      }

      /* ================= TEXT ================= */

      try {
        const fontTitle =
          await Jimp.loadFont(
            Jimp.FONT_SANS_32_WHITE
          );

        const fontSub =
          await Jimp.loadFont(
            Jimp.FONT_SANS_16_WHITE
          );

        const title =
          `👰 ${fancyName1}   ＆   🤵 ${fancyName2}`;

        bg.print(
          fontTitle,
          0,
          Math.floor(
            bg.bitmap.height * 0.72
          ),
          {
            text: title,
            alignmentX:
              Jimp.HORIZONTAL_ALIGN_CENTER,
            alignmentY:
              Jimp.VERTICAL_ALIGN_MIDDLE
          },
          bg.bitmap.width,
          40
        );

        bg.print(
          fontSub,
          40,
          Math.floor(
            bg.bitmap.height * 0.78
          ),
          {
            text: marriageText,
            alignmentX:
              Jimp.HORIZONTAL_ALIGN_CENTER,
            alignmentY:
              Jimp.VERTICAL_ALIGN_MIDDLE
          },
          bg.bitmap.width - 80,
          80
        );

      } catch {}

      /* ================= OUTPUT ================= */

      const finalBuffer =
        await bg.getBufferAsync(
          Jimp.MIME_PNG
        );

      const imgStream =
        Readable.from(finalBuffer);

      imgStream.path =
        "marry.png";

      return message.reply({
        body:
          `👰🤵 ${fancyName1} + ${fancyName2}\n\n${marriageText}`,
        attachment: imgStream
      });

    } catch (err) {

      console.error(
        "marry command error:",
        err
      );

      return message.reply(
        "❌ An unexpected error occurred. Please try again later."
      );
    }
  }
};
