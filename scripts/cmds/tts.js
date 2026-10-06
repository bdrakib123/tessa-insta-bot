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

function detectLanguage(text) {
  return /[\u0980-\u09FF]/.test(text) ? "bn" : "en";
}

module.exports = {
  config: {
    name: "tts",
    aliases: ["speak", "voice"],
    version: "2.1",
    author: "Rakib",
    countDown: 5,
    role: 3,
    shortDescription: "Text to speech",
    longDescription:
      "Convert text into natural funny voice. Language is detected automatically. 1 = Female, 2 = Male.",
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
    let lang = null;
    let gender = "1";

    try {
      let input = args.join(" ").trim();

      /*
       * If replying without text, use replied message
       */
      if (!input && event.messageReply) {
        input = String(
          event.messageReply.body ||
          event.messageReply.text ||
          ""
        ).trim();
      }

      /*
       * Split options:
       * text - bn - 2
       */
      const parts = input
        .split(/\s+-\s+/)
        .map(x => x.trim())
        .filter(Boolean);

      text = parts[0] || "";

      /*
       * Parse options
       */
      for (let i = 1; i < parts.length; i++) {
        const option = parts[i].toLowerCase();

        if (
          option === "bn" ||
          option === "bangla" ||
          option === "bengali"
        ) {
          lang = "bn";
        } else if (
          option === "en" ||
          option === "english"
        ) {
          lang = "en";
        } else if (
          option === "1" ||
          option === "female" ||
          option === "f"
        ) {
          gender = "1";
        } else if (
          option === "2" ||
          option === "male" ||
          option === "m"
        ) {
          gender = "2";
        }
      }

      /*
       * Reply mode
       *
       * .tts
       * -> speaks replied message
       *
       * .tts - bn
       * .tts - 2
       * .tts - bn - 2
       * -> speaks replied message with options
       */
      if (event.messageReply) {
        const replyText = String(
          event.messageReply.body ||
          event.messageReply.text ||
          ""
        ).trim();

        if (replyText) {
          /*
           * If the command contains only options,
           * use replied message as text.
           */
          let onlyOptions = true;

          for (const part of parts) {
            const option = part.toLowerCase();

            if (
              option !== "bn" &&
              option !== "bangla" &&
              option !== "bengali" &&
              option !== "en" &&
              option !== "english" &&
              option !== "1" &&
              option !== "female" &&
              option !== "f" &&
              option !== "2" &&
              option !== "male" &&
              option !== "m"
            ) {
              onlyOptions = false;
              break;
            }
          }

          if (onlyOptions) {
            text = replyText;
          }
        }
      }

      if (!text) {
        return message.reply(
          "🔊 | Please enter some text.\n\n" +
          "Examples:\n" +
          "tts Hello Rakib\n" +
          "tts Hello Rakib - en\n" +
          "tts Hello Rakib - en - 2\n" +
          "tts হ্যালো রাকিব\n" +
          "tts হ্যালো রাকিব - bn - 2\n\n" +
          "Reply mode:\n" +
          "Reply to a message and type: tts"
        );
      }

      if (text.length > 2000) {
        return message.reply(
          "❌ | Text is too long.\n" +
          "Maximum 2000 characters allowed."
        );
      }

      /*
       * Auto language detection
       *
       * Explicit -bn / -en always wins.
       */
      if (!lang) {
        lang = detectLanguage(text);
      }

      /*
       * Validate language
       */
      if (lang !== "bn" && lang !== "en") {
        lang = detectLanguage(text);
      }

      /*
       * Validate gender
       */
      if (gender !== "1" && gender !== "2") {
        gender = "1";
      }

      /*
       * Create cache directory
       */
      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, {
          recursive: true
        });
      }

      /*
       * Get TTS API from central config
       */
      const BASE_URL = await getApiUrl("tts");

      console.log(
        `[TTS] lang=${lang} gender=${gender} text="${text}"`
      );

      /*
       * Request audio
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
       * Save MP3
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
       * Send audio
       */
      await message.reply({
        attachment: fs.createReadStream(filePath)
      });

      /*
       * Delete cache after 10 seconds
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
