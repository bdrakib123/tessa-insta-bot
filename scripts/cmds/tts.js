const axios = require("axios");
const fs = require("fs");
const path = require("path");

const CONFIG_URL =
  "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

async function getApiUrl(key) {
  const { data } = await axios.get(CONFIG_URL, {
    timeout: 30000
  });

  if (!data || !data[key]) {
    throw new Error(`API URL not found for key: ${key}`);
  }

  return String(data[key]).replace(/\/+$/, "");
}

module.exports = {
  config: {
    name: "tts",
    aliases: ["speak", "voice"],
    version: "2.0",
    author: "Rakib",
    countDown: 5,
    role: 3,
    shortDescription: "Text to speech",
    longDescription:
      "Convert text into natural funny voice. 1 = Female, 2 = Male.",
    category: "utility",

    guide: {
      en:
        "{pn} <text>\n" +
        "{pn} <text> - bn\n" +
        "{pn} <text> - en\n" +
        "{pn} <text> - 1\n" +
        "{pn} <text> - 2\n" +
        "{pn} <text> - bn - 2\n" +
        "Reply to a message: {pn} [lang] [gender]"
    }
  },

  onStart: async function ({ message, event, args }) {
    const cacheDir = path.join(__dirname, "cache");

    let filePath = null;
    let text = "";
    let lang = "en";
    let gender = "1";

    try {
      /*
       * --------------------------------
       * 1. Get input
       * --------------------------------
       */

      let input = args.join(" ").trim();

      /*
       * Reply support
       *
       * Example:
       * Reply to "Hello Rakib"
       * tts
       */

      if (!input && event.messageReply) {
        input = String(
          event.messageReply.body ||
          event.messageReply.text ||
          ""
        ).trim();
      }

      /*
       * --------------------------------
       * 2. Parse options
       *
       * Supported:
       * - bn
       * - en
       * - 1 = Female
       * - 2 = Male
       * --------------------------------
       */

      const parts = input
        .split(/\s+-\s+/)
        .map(x => x.trim())
        .filter(Boolean);

      text = parts[0] || "";

      for (let i = 1; i < parts.length; i++) {
        const option = parts[i].toLowerCase();

        // Language
        if (
          option === "bn" ||
          option === "bangla" ||
          option === "bengali"
        ) {
          lang = "bn";
        }

        else if (
          option === "en" ||
          option === "english"
        ) {
          lang = "en";
        }

        // Female
        else if (
          option === "1" ||
          option === "female" ||
          option === "f"
        ) {
          gender = "1";
        }

        // Male
        else if (
          option === "2" ||
          option === "male" ||
          option === "m"
        ) {
          gender = "2";
        }
      }

      /*
       * --------------------------------
       * 3. Reply syntax
       *
       * Reply + tts
       * → Default English + Female
       *
       * Reply + tts bn
       * → Bangla + Female
       *
       * Reply + tts bn - 2
       * → Bangla + Male
       * --------------------------------
       */

      if (event.messageReply && args.length > 0) {
        const replyOptions = args.join(" ").trim();

        const replyParts = replyOptions
          .split(/\s+-\s+/)
          .map(x => x.trim())
          .filter(Boolean);

        let onlyOptions = true;

        for (const optionRaw of replyParts) {
          const option = optionRaw.toLowerCase();

          if (
            option === "bn" ||
            option === "bangla" ||
            option === "bengali"
          ) {
            lang = "bn";
          }

          else if (
            option === "en" ||
            option === "english"
          ) {
            lang = "en";
          }

          else if (
            option === "1" ||
            option === "female" ||
            option === "f"
          ) {
            gender = "1";
          }

          else if (
            option === "2" ||
            option === "male" ||
            option === "m"
          ) {
            gender = "2";
          }

          else {
            onlyOptions = false;
          }
        }

        // Reply করলে args যদি শুধু options হয়,
        // তাহলে reply-এর text ব্যবহার হবে
        if (onlyOptions) {
          text = String(
            event.messageReply.body ||
            event.messageReply.text ||
            ""
          ).trim();
        }
      }

      /*
       * --------------------------------
       * 4. Validation
       * --------------------------------
       */

      if (!text) {
        return message.reply(
          "🔊 | Please enter some text.\n\n" +
          "Examples:\n" +
          "tts Hello Rakib\n" +
          "tts Hello Rakib - en\n" +
          "tts Hello Rakib - en - 2\n" +
          "tts হ্যালো রাকিব - bn - 2"
        );
      }

      if (text.length > 2000) {
        return message.reply(
          "❌ | Text is too long.\n" +
          "Maximum 2000 characters allowed."
        );
      }

      /*
       * --------------------------------
       * 5. Cache directory
       * --------------------------------
       */

      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, {
          recursive: true
        });
      }

      /*
       * --------------------------------
       * 6. Get API URL
       *
       * apiUrl.json
       *      ↓
       * "tts"
       *      ↓
       * TTS API
       * --------------------------------
       */

      const BASE_URL = await getApiUrl("tts");

      /*
       * --------------------------------
       * 7. Request TTS
       * --------------------------------
       */

      const response = await axios.get(
        `${BASE_URL}/api/tts`,
        {
          params: {
            text,
            lang,
            gender
          },

          responseType: "arraybuffer",

          timeout: 120000,

          maxContentLength: Infinity,
          maxBodyLength: Infinity
        }
      );

      if (
        !response.data ||
        !response.data.length
      ) {
        throw new Error(
          "Empty audio response received."
        );
      }

      /*
       * --------------------------------
       * 8. Save MP3
       * --------------------------------
       */

      filePath = path.join(
        cacheDir,
        `tts_${Date.now()}_${event.senderID}.mp3`
      );

      fs.writeFileSync(
        filePath,
        Buffer.from(response.data)
      );

      /*
       * --------------------------------
       * 9. Send audio
       * --------------------------------
       */

      await message.reply({
        attachment: fs.createReadStream(filePath)
      });

      /*
       * --------------------------------
       * 10. Delete cache
       * --------------------------------
       */

      setTimeout(() => {
        try {
          if (
            filePath &&
            fs.existsSync(filePath)
          ) {
            fs.unlinkSync(filePath);
          }
        } catch (error) {
          console.log(
            "Failed to delete TTS audio:",
            error.message
          );
        }
      }, 10000);

    } catch (err) {
      console.error(
        "TTS CMD ERROR:",
        err
      );

      if (filePath) {
        try {
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        } catch {}
      }

      return message.reply(
        `❌ | TTS failed.\n\n${err.message}`
      );
    }
  }
};
