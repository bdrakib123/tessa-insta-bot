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
    version: "1.0",
    author: "Rakib",
    countDown: 5,
    role: 3,
    shortDescription: "Text to speech",
    longDescription: "Convert text into natural voice audio",
    category: "utility",
    guide: {
      en:
        "{pn} <text>\n" +
        "{pn} <text> - <lang>\n" +
        "Reply to a message: {pn} [lang]"
    }
  },

  onStart: async function ({ message, event, args }) {
    const cacheDir = path.join(__dirname, "cache");

    let filePath = null;
    let text = "";
    let lang = "bn";

    try {
      /*
       * --------------------------------
       * 1. Get input text
       * --------------------------------
       */

      let input = args.join(" ").trim();

      /*
       * Reply support
       *
       * Example:
       * Reply to "Hello Rakib"
       * say en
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
       * 2. Parse language
       *
       * Only final " - xx" is treated
       * as language.
       *
       * Example:
       * hello-world test - en
       *
       * text = hello-world test
       * lang = en
       * --------------------------------
       */

      const langMatch = input.match(
        /^(.*?)(?:\s*-\s*(bn|en|hi|ur|ar|es|fr|de|ja|ko|zh))$/i
      );

      if (langMatch) {
        text = langMatch[1].trim();
        lang = langMatch[2].toLowerCase();
      } else {
        text = input;
      }

      /*
       * --------------------------------
       * 3. Reply language syntax
       *
       * Reply + "say en"
       * --------------------------------
       */

      if (
        event.messageReply &&
        args.length === 1 &&
        /^[a-z]{2}$/i.test(args[0])
      ) {
        lang = args[0].toLowerCase();

        text = String(
          event.messageReply.body ||
          event.messageReply.text ||
          ""
        ).trim();
      }

      /*
       * --------------------------------
       * 4. Validation
       * --------------------------------
       */

      if (!text) {
        return message.reply(
          "🔊 | Please enter some text.\n\n" +
          "Example:\n" +
          "say Hello Rakib - en\n" +
          "say হ্যালো রাকিব - bn"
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
       * 5. Create cache directory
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
       * --------------------------------
       */

      const BASE_URL = await getApiUrl("tts");

      /*
       * --------------------------------
       * 7. Request TTS audio
       * --------------------------------
       */

      const response = await axios.get(
        `${BASE_URL}/api/tts`,
        {
          params: {
            text,
            lang
          },
          responseType: "arraybuffer",
          timeout: 120000,
          maxContentLength: Infinity,
          maxBodyLength: Infinity
        }
      );

      if (!response.data || !response.data.length) {
        throw new Error("Empty audio response received.");
      }

      /*
       * --------------------------------
       * 8. Save MP3
       * --------------------------------
       */

      filePath = path.join(
        cacheDir,
        `say_${Date.now()}_${event.senderID}.mp3`
      );

      fs.writeFileSync(
        filePath,
        Buffer.from(response.data)
      );

      /*
       * --------------------------------
       * 9. Send audio
       *
       * Same attachment method as sing.js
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
          if (filePath && fs.existsSync(filePath)) {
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
      console.error("SAY CMD ERROR:", err);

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
