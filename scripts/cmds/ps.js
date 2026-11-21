const { getStreamFromURL } = global.utils;
const Jimp = require("jimp");
const { Readable } = require("stream");
const fs = require("fs");
const axios = require("axios");
const { resolveExplicitTarget } = require("../../bot/utils/igTarget");

module.exports = {
  config: {
    name: "ps",
    role: 0,
    version: "1.4",
    author: "Hoon",
    category: "love",
    guide: "{prefix}ps [@mention/reply]"
  },

  onStart: async function ({
    api,
    event,
    args,
    message,
    usersData
  }) {
    try {
      const uidI = String(event.senderID);
      const targetId = await resolveExplicitTarget({ api, event, args });
      if (!targetId) return message.reply("👑 কাউকে reply বা @username দাও royal pair card বানানোর জন্য!");
      if (String(targetId) === uidI) return message.reply("😂 নিজের সাথে royal pair করা যাবে না!");

      const matchedId = String(targetId);
      const name1 = await usersData.getName(uidI).catch(() => "Unknown User");
      const name2 = await usersData.getName(matchedId).catch(() => "Unknown User");

      // Gender data is not reliably available in Instagram DM event payloads.
      const gender1 = null;
      const gender2 = null;

      /* =====================================================
       * FANCY NAME
       * ===================================================== */

      const toFancyItalic = (inputName) => {
        const name =
          String(inputName || "");

        const map = {
          A: "𝑨",
          B: "𝑩",
          C: "𝑪",
          D: "𝑫",
          E: "𝑬",
          F: "𝑭",
          G: "𝑮",
          H: "𝑯",
          I: "𝑰",
          J: "𝑱",
          K: "𝑲",
          L: "𝑳",
          M: "𝑴",
          N: "𝑵",
          O: "𝑶",
          P: "𝑷",
          Q: "𝑸",
          R: "𝑹",
          S: "𝑺",
          T: "𝑻",
          U: "𝑼",
          V: "𝑽",
          W: "𝑾",
          X: "𝑿",
          Y: "𝒀",
          Z: "𝒁",

          a: "𝒂",
          b: "𝒃",
          c: "𝒄",
          d: "𝒅",
          e: "𝒆",
          f: "𝒇",
          g: "𝒈",
          h: "𝒉",
          i: "𝒊",
          j: "𝒋",
          k: "𝒌",
          l: "𝒍",
          m: "𝒎",
          n: "𝒏",
          o: "𝒐",
          p: "𝒑",
          q: "𝒒",
          r: "𝒓",
          s: "𝒔",
          t: "𝒕",
          u: "𝒖",
          v: "𝒗",
          w: "𝒘",
          x: "𝒙",
          y: "𝒚",
          z: "𝒛"
        };

        return name
          .split("")
          .map(
            ch => map[ch] || ch
          )
          .join("");
      };

      const fancyName1 =
        toFancyItalic(name1);

      const fancyName2 =
        toFancyItalic(name2);

      /* =====================================================
       * KING / QUEEN
       * ===================================================== */

      let titleLine1 = "";
      let titleLine2 = "";

      const g1 =
        String(
          gender1 || ""
        ).toUpperCase();

      const g2 =
        String(
          gender2 || ""
        ).toUpperCase();

      if (
        g1 === "MALE" &&
        g2 === "FEMALE"
      ) {
        titleLine1 =
          `🦁 𝐊𝐢𝐧𝐠: ${fancyName1}`;

        titleLine2 =
          `👑 𝐐𝐮𝐞𝐞𝐧: ${fancyName2}`;

      } else if (
        g1 === "FEMALE" &&
        g2 === "MALE"
      ) {
        titleLine1 =
          `👑 𝐐𝐮𝐞𝐞𝐧: ${fancyName1}`;

        titleLine2 =
          `🦁 𝐊𝐢𝐧𝐠: ${fancyName2}`;

      } else {
        titleLine1 =
          "👑 𝐑𝐨𝐲𝐚𝐥 𝐃𝐮𝐨:";

        titleLine2 =
          `💞 ${fancyName1}  &  ${fancyName2}`;
      }

      /* =====================================================
       * ROYAL %
       * ===================================================== */

      const lovePercent =
        Math.floor(
          Math.random() * 41
        ) + 60;

      const royalChemistry =
        Math.floor(
          Math.random() * 41
        ) + 60;

      /* =====================================================
       * MESSAGE
       * ===================================================== */

      const msg =
`👑✨ 𝐑𝐨𝐲𝐚𝐥 𝐏𝐚𝐢𝐫 𝐑𝐞𝐯𝐞𝐚𝐥 ✨👑

💫 Tonight, the throne shines a little brighter…
two souls have been crowned in this royal match.

${titleLine1}
${titleLine2}

❤️ 𝐑𝐨𝐲𝐚𝐥 𝐋𝐨𝐯𝐞 𝐑𝐚𝐭𝐢𝐧𝐠: ${lovePercent}%
🌟 𝐑𝐨𝐲𝐚𝐥 𝐂𝐡𝐞𝐦𝐢𝐬𝐭𝐫𝐲: ${royalChemistry}%

✨ May this King & Queen energy bring elegance, loyalty,
and a story worthy of a royal legend. ✨`;

      /* =====================================================
       * BACKGROUND
       * ===================================================== */

      const bgUrls = [
        "https://i.postimg.cc/qvymkXx4/pr.jpg",
        "https://raw.githubusercontent.com/bdhoon12/baby-goat-bot/main/scripts/cmds/cache/pr.png"
      ];

      const streamToBuffer = async (stream) => {
        return new Promise(
          (resolve, reject) => {
            const chunks = [];

            stream.on(
              "data",
              chunk => chunks.push(chunk)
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
      };

      let bgImage = null;

      for (const url of bgUrls) {
        try {
          console.log(
            `[PS] Loading background: ${url}`
          );

          const bgStream =
            await getStreamFromURL(url);

          const bgBuffer =
            await streamToBuffer(
              bgStream
            );

          bgImage =
            await Jimp.read(
              bgBuffer
            );

          console.log(
            "[PS] Background loaded."
          );

          break;

        } catch (error) {
          console.log(
            "[PS] Background failed:",
            error?.message ||
              error
          );
        }
      }

      if (!bgImage) {
        return message.reply(msg);
      }

      const bg = bgImage;

      /* =====================================================
       * PLACEHOLDER
       * ===================================================== */

      const createPlaceholderAvatar = async (name) => {
        const size = 210;

        const img =
          new Jimp(
            size,
            size,
            "#f0f0ff"
          );

        const initials =
          String(name || "U")
            .trim()
            .split(/\s+/)
            .map(
              word => word[0]
            )
            .filter(Boolean)
            .join("")
            .toUpperCase()
            .slice(0, 2);

        const font =
          await Jimp.loadFont(
            Jimp.FONT_SANS_32_BLACK
          );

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
      };

      /* =====================================================
       * DOWNLOAD AVATAR
       * ===================================================== */

      const downloadAvatar = async (
        url,
        userID
      ) => {
        if (
          typeof url !== "string" ||
          !/^https?:\/\//i.test(url)
        ) {
          console.log(
            `[PS] Invalid avatar URL for ${userID}`
          );

          return null;
        }

        try {
          console.log(
            `[PS] Downloading avatar for UID: ${userID}`
          );

          console.log(
            `[PS] URL: ${url}`
          );

          const response =
            await axios.get(
              url,
              {
                responseType:
                  "arraybuffer",

                timeout: 20000,

                maxRedirects: 10,

                headers: {
                  "User-Agent":
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",

                  "Accept":
                    "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",

                  "Referer":
                    "https://www.facebook.com/"
                },

                validateStatus:
                  status =>
                    status >= 200 &&
                    status < 400
              }
            );

          if (!response.data) {
            throw new Error(
              "Empty response"
            );
          }

          const buffer =
            Buffer.from(
              response.data
            );

          if (!buffer.length) {
            throw new Error(
              "Empty image buffer"
            );
          }

          console.log(
            `[PS] Downloaded ${userID}: ${buffer.length} bytes`
          );

          const image =
            await Jimp.read(
              buffer
            );

          console.log(
            `[PS] Image decoded: ${userID}`
          );

          return image;

        } catch (error) {
          console.log(
            `[PS] Avatar download failed ${userID}:`,
            error?.response?.status ||
              error?.message ||
              error
          );

          return null;
        }
      };

      /* =====================================================
       * LOAD AVATAR
       * ===================================================== */

      const loadAvatar = async (
        fallbackName,
        userID
      ) => {
        const uid =
          String(userID || "");

        if (!uid) {
          console.log(
            "[PS] Avatar UID missing!"
          );

          return createPlaceholderAvatar(
            fallbackName
          );
        }

        console.log(
          "--------------------------------"
        );

        console.log(
          `[PS] FETCH AVATAR UID: ${uid}`
        );

        console.log(
          `[PS] FETCH AVATAR NAME: ${fallbackName}`
        );

        /* ---------- GET FRESH URL ---------- */

        let avatarURL = null;

        try {
          const picture = await api.getProfilePictureV2(String(uid), { size: 640 });
          avatarURL = typeof picture === "string"
            ? picture
            : picture?.hd || picture?.url || picture?.thumb || null;

          console.log(
            `[PS] getProfilePictureV2(${uid}) =>`,
            avatarURL || "NULL"
          );

        } catch (error) {
          console.log(
            `[PS] getProfilePictureV2 failed ${uid}:`,
            error?.message ||
              error
          );
        }

        /* ---------- BUFFER ---------- */

        if (
          Buffer.isBuffer(
            avatarURL
          )
        ) {
          try {
            const image =
              await Jimp.read(
                avatarURL
              );

            console.log(
              `[PS] Buffer avatar OK: ${uid}`
            );

            return image;

          } catch (error) {
            console.log(
              `[PS] Buffer decode failed ${uid}:`,
              error?.message
            );
          }
        }

        /* ---------- LOCAL FILE ---------- */

        if (
          typeof avatarURL ===
            "string" &&
          fs.existsSync(
            avatarURL
          )
        ) {
          try {
            const image =
              await Jimp.read(
                avatarURL
              );

            console.log(
              `[PS] Local avatar OK: ${uid}`
            );

            return image;

          } catch (error) {
            console.log(
              `[PS] Local avatar failed ${uid}:`,
              error?.message
            );
          }
        }

        /* ---------- URL ---------- */

        if (
          typeof avatarURL ===
            "string" &&
          /^https?:\/\//i.test(
            avatarURL
          )
        ) {
          const image =
            await downloadAvatar(
              avatarURL,
              uid
            );

          if (image) {
            return image;
          }
        }

        /* ---------- PLACEHOLDER ---------- */

        console.log(
          `[PS] PLACEHOLDER USED: ${uid}`
        );

        return createPlaceholderAvatar(
          fallbackName
        );
      };

      /* =====================================================
       * LOAD BOTH AVATARS
       * ===================================================== */

      console.log(
        "================================"
      );

      console.log(
        `[PS] AVATAR 1 UID: ${uidI}`
      );

      console.log(
        `[PS] AVATAR 2 UID: ${matchedId}`
      );

      console.log(
        "================================"
      );

      /*
       * IMPORTANT:
       * দুইটা completely independent call.
       */

      const [img1, img2] = await Promise.all([
        loadAvatar(
          name1,
          uidI
        ),
        loadAvatar(
          name2,
          matchedId
        )
      ]);

      /* =====================================================
       * RESIZE + CIRCLE
       * ===================================================== */

      const avatar1 =
        img1
          .resize(210, 210)
          .circle();

      const avatar2 =
        img2
          .resize(210, 210)
          .circle();

      /* =====================================================
       * POSITIONS
       * ===================================================== */

      const pos1 = {
        x: 65,
        y: 104
      };

      const pos2 = {
        x: 460,
        y: 104
      };

      /* =====================================================
       * COMPOSITE
       * ===================================================== */

      bg.composite(
        avatar1,
        pos1.x,
        pos1.y
      );

      bg.composite(
        avatar2,
        pos2.x,
        pos2.y
      );

      /* =====================================================
       * OUTPUT
       * ===================================================== */

      const finalBuffer =
        await bg.getBufferAsync(
          Jimp.MIME_PNG
        );

      const imgStream =
        Readable.from(
          finalBuffer
        );

      /* =====================================================
       * SEND
       * ===================================================== */

      return message.reply({
        body: msg,
        attachment: imgStream
      });

    } catch (err) {
      console.error(
        "[PS] COMMAND ERROR:",
        err
      );

      return message.reply(
        "❌ An unexpected error occurred. Please try again later."
      );
    }
  }
};
