const { getStreamFromURL } = global.utils;
const Jimp = require("jimp");
const { Readable } = require("stream");
const fs = require("fs");
const { getAvatarUrl } = require("../../hoon/customApi/getAvatarUrl");

module.exports = {
  config: {
    name: "marry",
    role: 0,
    version: "1.4",
    author: "Hoon",
    category: "fun",
    guide: "{prefix}marry [@mention/reply]"
  },

  onStart: async function ({ event, threadsData, message, usersData }) {
    try {
      const uidI = String(event.senderID);

      const threadData = await threadsData.get(event.threadID);
      if (!threadData) {
        return message.reply("❌ Thread data not available.");
      }

      const members = threadData.members || [];

      const findMember = id =>
        members.find(m => String(m.userID) === String(id));

      const senderInfo = findMember(uidI);

      if (!senderInfo) {
        return message.reply("❌ Could not find your info in this group.");
      }

      /* ================= GENDER ================= */

      function normalizeGender(value) {
        if (value === undefined || value === null) return null;

        const g = String(value).trim().toLowerCase();

        if ([
          "male",
          "m",
          "man",
          "boy",
          "men",
          "1",
          "male_user"
        ].includes(g)) {
          return "male";
        }

        if ([
          "female",
          "f",
          "woman",
          "girl",
          "women",
          "2",
          "female_user"
        ].includes(g)) {
          return "female";
        }

        return null;
      }

      function getGender(member) {
        if (!member) return null;

        return (
          normalizeGender(member.gender) ||
          normalizeGender(member.genderType) ||
          normalizeGender(member.sex) ||
          normalizeGender(member.genderCode) ||
          null
        );
      }

      const senderGender = getGender(senderInfo);

      /* ================= NAME ================= */

      let name1 = await usersData.getName(uidI).catch(() => null);

      if (!name1) {
        name1 =
          senderInfo?.name ||
          senderInfo?.fullName ||
          "Unknown User";
      }

      const avatarPath1 =
        await getAvatarUrl(uidI).catch(() => null);

      /* ================= TARGET ================= */

      let targetId = null;

      // Reply priority
      if (
        event.type === "message_reply" &&
        event.messageReply?.senderID
      ) {
        targetId = String(event.messageReply.senderID);
      }

      // Mention
      if (
        !targetId &&
        event.mentions &&
        Object.keys(event.mentions).length
      ) {
        targetId =
          String(Object.keys(event.mentions)[0]);
      }

      let matchedInfo = null;

      if (targetId && targetId !== uidI) {
        matchedInfo = findMember(targetId);
      }

      /* ================= RANDOM GENDER ================= */

      function getRandomByGender(gender, excludeID) {
        const list = members.filter(m => {
          if (!m.inGroup) return false;

          if (
            String(m.userID) === String(excludeID)
          ) {
            return false;
          }

          return getGender(m) === gender;
        });

        if (!list.length) return null;

        return list[
          Math.floor(Math.random() * list.length)
        ];
      }

      /* ==================================================
       * MALE USER
       *
       * User   = MALE POSITION 1
       * Partner = FEMALE POSITION 2
       * ================================================== */

      if (senderGender === "male") {

        // Target থাকলে অবশ্যই female হতে হবে
        if (
          matchedInfo &&
          getGender(matchedInfo) !== "female"
        ) {
          matchedInfo = null;
        }

        // Target না থাকলে random female
        if (!matchedInfo) {
          matchedInfo =
            getRandomByGender("female", uidI);
        }
      }

      /* ==================================================
       * FEMALE USER
       *
       * User   = FEMALE POSITION 2
       * Partner = MALE POSITION 1
       * ================================================== */

      else if (senderGender === "female") {

        // Target থাকলে অবশ্যই male হতে হবে
        if (
          matchedInfo &&
          getGender(matchedInfo) !== "male"
        ) {
          matchedInfo = null;
        }

        // Target না থাকলে random male
        if (!matchedInfo) {
          matchedInfo =
            getRandomByGender("male", uidI);
        }
      }

      /* ==================================================
       * GENDER UNKNOWN
       * ================================================== */

      else {

        if (!matchedInfo) {
          const list = members.filter(
            m =>
              m.inGroup &&
              String(m.userID) !== uidI
          );

          if (list.length) {
            matchedInfo =
              list[
                Math.floor(
                  Math.random() * list.length
                )
              ];
          }
        }
      }

      if (!matchedInfo) {
        return message.reply(
          "❌ এই group-এ উপযুক্ত partner পাওয়া যায়নি।"
        );
      }

      const matchedId =
        String(matchedInfo.userID);

      let name2 =
        await usersData
          .getName(matchedId)
          .catch(() => null);

      if (!name2) {
        name2 =
          matchedInfo?.name ||
          matchedInfo?.fullName ||
          "Unknown User";
      }

      const avatarPath2 =
        await getAvatarUrl(matchedId)
          .catch(() => null);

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
