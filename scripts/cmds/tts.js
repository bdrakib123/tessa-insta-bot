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

function parseOptions(args) {
  let lang = null;
  let gender = "1";

  for (const raw of args) {
    const option = String(raw)
      .trim()
      .toLowerCase()
      .replace(/^-+/, "");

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

  return { lang, gender };
}

module.exports = {
  config: {
    name: "tts",
    aliases: ["speak", "voice"],
    version: "3.0",
    author: "Rakib",
    countDown: 5,
    role: 3,
    shortDescription: "Text to speech",
    longDescription:
      "Convert text into natural funny voice with automatic language detection.",
    category: "utility",
    guide: {
      en:
        "{pn} <text>\n" +
        "{pn} <text> -bn\n" +
        "{pn} <text> -en\n" +
        "{pn} <text> -1\n" +
        "{pn} <text> -2\n" +
        "{pn} <text> -bn -2\n" +
        "Reply: {pn}\n" +
        "Reply: {pn} -bn\n" +
        "Reply: {pn} -en\n" +
        "Reply: {pn} -1\n" +
        "Reply: {pn} -2\n" +
        "Reply: {pn} -bn -2"
    }
  },

  onStart: async function ({ message, event, args }) {
    const cacheDir = path.join(__dirname, "cache");

    let filePath = null;

    try {
      const replyText =
        event.messageReply &&
        String(
          event.messageReply.body ||
          event.messageReply.text ||
          ""
        ).trim();

      /*
       * Detect whether args contain options.
       *
       * Supported:
       * -bn
       * -en
       * -1
       * -2
       * bn
       * en
       * 1
       * 2
       */
      const { lang: parsedLang, gender } =
        parseOptions(args);

      /*
       * REPLY MODE
       *
       * .tts
       * .tts -bn
       * .tts -en
       * .tts -1
       * .tts -2
       * .tts -bn -2
       */
      if (event.messageReply) {
        if (!replyText) {
          return message.reply(
            "❌ | The replied message has no text."
          );
        }

        const lang =
          parsedLang || detectLanguage(replyText);

        if (!fs.existsSync(cacheDir)) {
          fs.mkdirSync(cacheDir, {
            recursive: true
          });
        }

        const BASE_URL = await getApiUrl("tts");

        console.log(
          `[TTS REPLY] lang=${lang} gender=${gender} text="${replyText}"`
        );

        const response = await axios.get(
          `${BASE_URL}/api/tts`,
          {
            params: {
              text: replyText,
              lang,
              gender
            },
            responseType: "arraybuffer",
            timeout: 120000,
            maxContentLength: Infinity,
            maxBodyLength: Infinity
          }
        );

        if (!response.data || !response.data.length) {
          throw new Error(
            "Empty audio response received."
          );
        }

        filePath = path.join(
          cacheDir,
          `tts_${Date.now()}_${event.senderID}.mp3`
        );

        fs.writeFileSync(
          filePath,
          Buffer.from(response.data)
        );

        await message.reply({
          attachment: fs.createReadStream(filePath)
        });

        setTimeout(() => {
          try {
            if (fs.existsSync(filePath)) {
              fs.unlinkSync(filePath);
            }
          } catch {}
        }, 10000);

        return;
      }

      /*
       * NORMAL MODE
       *
       * .tts Hello
       * .tts Hello -en
       * .tts Hello -2
       * .tts Hello -en -2
       *
       * Also supports:
       * .tts Hello - en - 2
       */

      if (!args.length) {
        return message.reply(
          "🔊 | Please enter some text.\n\n" +
          "Examples:\n" +
          "tts Hello Rakib\n" +
          "tts Hello Rakib -en\n" +
          "tts Hello Rakib -2\n" +
          "tts হ্যালো রাকিব\n" +
          "tts হ্যালো রাকিব -bn -2\n\n" +
          "Reply mode:\n" +
          "Reply to a message and use:\n" +
          "tts\n" +
          "tts -bn\n" +
          "tts -en\n" +
          "tts -1\n" +
          "tts -2"
        );
      }

      let textArgs = [];
      let lang = parsedLang;

      for (let i = 0; i < args.length; i++) {
        const raw = String(args[i]).trim();
        const option = raw
          .toLowerCase()
          .replace(/^-+/, "");

        const isOption =
          option === "bn" ||
          option === "bangla" ||
          option === "bengali" ||
          option === "en" ||
          option === "english" ||
          option === "1" ||
          option === "female" ||
          option === "f" ||
          option === "2" ||
          option === "male" ||
          option === "m";

        if (!isOption) {
          textArgs.push(raw);
        }
      }

      /*
       * Support:
       * .tts Hello - en - 2
       *
       * The command framework may pass "-" separately.
       */
      const cleanedText = textArgs
        .filter(x => x !== "-")
        .join(" ")
        .trim();

      /*
       * If "- en" style was used, detect language
       * from the original arguments.
       */
      if (!lang) {
        for (let i = 0; i < args.length; i++) {
          const current = String(args[i])
            .trim()
            .toLowerCase();

          if (
            current === "en" ||
            current === "-en" ||
            current === "english"
          ) {
            lang = "en";
          }

          if (
            current === "bn" ||
            current === "-bn" ||
            current === "bangla" ||
            current === "bengali"
          ) {
            lang = "bn";
          }
        }
      }

      const text = cleanedText;

      if (!text) {
        return message.reply(
          "❌ | Please enter some text."
        );
      }

      if (text.length > 2000) {
        return message.reply(
          "❌ | Text is too long.\n" +
          "Maximum 2000 characters allowed."
        );
      }

      /*
       * Automatic language detection
       *
       * Explicit -bn / -en has priority.
       */
      if (!lang) {
        lang = detectLanguage(text);
      }

      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, {
          recursive: true
        });
      }

      const BASE_URL = await getApiUrl("tts");

      console.log(
        `[TTS] lang=${lang} gender=${gender} text="${text}"`
      );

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

      if (!response.data || !response.data.length) {
        throw new Error(
          "Empty audio response received."
        );
      }

      filePath = path.join(
        cacheDir,
        `tts_${Date.now()}_${event.senderID}.mp3`
      );

      fs.writeFileSync(
        filePath,
        Buffer.from(response.data)
      );

      await message.reply({
        attachment: fs.createReadStream(filePath)
      });

      setTimeout(() => {
        try {
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        } catch {}
      }, 10000);

    } catch (err) {
      console.error("TTS CMD ERROR:", err);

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
