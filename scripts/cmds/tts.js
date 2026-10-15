const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const CONFIG_URL =
  "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

async function getApiUrl(key) {
  const { data } = await axios.get(CONFIG_URL, {
    timeout: 30000
  });

  if (!data || !data[key]) {
    throw new Error(
      `API URL not found for key: ${key}`
    );
  }

  return String(data[key]).replace(/\/+$/, "");
}

// ==========================================
// LANGUAGE DETECTION
// ==========================================

function detectLanguage(text) {
  return /[\u0980-\u09FF]/.test(text)
    ? "bn"
    : "en";
}

// ==========================================
// OPTION PARSER
// ==========================================

function parseOptions(args) {
  let lang = null;
  let gender = "1";

  for (const rawValue of args) {
    const raw = String(rawValue)
      .trim()
      .toLowerCase();

    const option = raw.replace(/^-+/, "");

    // Language
    if (
      option === "bn" ||
      option === "bangla" ||
      option === "bengali"
    ) {
      lang = "bn";
      continue;
    }

    if (
      option === "en" ||
      option === "english"
    ) {
      lang = "en";
      continue;
    }

    // Female
    if (
      option === "1" ||
      option === "female" ||
      option === "f"
    ) {
      gender = "1";
      continue;
    }

    // Male
    if (
      option === "2" ||
      option === "male" ||
      option === "m"
    ) {
      gender = "2";
      continue;
    }
  }

  return {
    lang,
    gender
  };
}

// ==========================================
// OPTION CHECK
// ==========================================

function isOption(value) {
  const option = String(value)
    .trim()
    .toLowerCase()
    .replace(/^-+/, "");

  return (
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
    option === "m"
  );
}

// ==========================================
// COMMAND
// ==========================================

module.exports = {
  config: {
    name: "tts",
    aliases: [
      "speak",
      "voice"
    ],
    version: "4.0",
    author: "Hoon",
    countDown: 5,
    role: 3,

    shortDescription:
      "Text to speech",

    longDescription:
      "Convert text into natural voice with automatic language and gender selection.",

    category: "utility",

    guide: {
      en:
        "{pn} <text>\n" +
        "{pn} <text> -bn\n" +
        "{pn} <text> -en\n" +
        "{pn} <text> -1\n" +
        "{pn} <text> -2\n" +
        "{pn} <text> -bn -2\n\n" +

        "Reply:\n" +
        "Reply to a message and use:\n" +
        "{pn}\n" +
        "{pn} -bn\n" +
        "{pn} -en\n" +
        "{pn} -1\n" +
        "{pn} -2\n" +
        "{pn} -bn -2"
    }
  },

  onStart: async function ({
    message,
    event,
    args
  }) {

    const cacheDir =
      path.join(
        __dirname,
        "cache"
      );

    let filePath = null;

    try {

      // ========================================
      // PARSE OPTIONS
      // ========================================

      const {
        lang: parsedLang,
        gender
      } = parseOptions(args);

      // ========================================
      // REPLY TEXT
      // ========================================

      const replyText =
        event.messageReply &&
        String(
          event.messageReply.body ||
          event.messageReply.text ||
          ""
        ).trim();

      // ========================================
      // REPLY MODE
      // ========================================

      if (event.messageReply) {

        if (!replyText) {
          return message.reply(
            "❌ | The replied message has no text."
          );
        }

        let lang =
          parsedLang ||
          detectLanguage(replyText);

        // Character limit
        if (replyText.length > 2000) {
          return message.reply(
            "❌ | Text is too long.\n" +
            "Maximum 2000 characters allowed."
          );
        }

        await fs.ensureDir(cacheDir);

        const BASE_URL =
          await getApiUrl("tts");

        console.log(
          `[TTS REPLY] lang=${lang} gender=${gender}`
        );

        console.log(
          `[TTS REPLY] text="${replyText}"`
        );

        const response =
          await axios.get(
            `${BASE_URL}/api/tts`,
            {
              params: {
                text: replyText,
                lang,
                gender
              },

              responseType:
                "arraybuffer",

              timeout: 120000,

              maxContentLength:
                Infinity,

              maxBodyLength:
                Infinity,

              validateStatus:
                () => true
            }
          );

        // ======================================
        // HTTP ERROR
        // ======================================

        if (
          response.status < 200 ||
          response.status >= 300
        ) {

          let errorMessage =
            `HTTP ${response.status}`;

          try {

            const text =
              Buffer
                .from(response.data)
                .toString("utf8");

            const json =
              JSON.parse(text);

            errorMessage =
              json.error ||
              json.message ||
              errorMessage;

          } catch (_) {}

          throw new Error(
            errorMessage
          );
        }

        // ======================================
        // EMPTY RESPONSE
        // ======================================

        if (
          !response.data ||
          !response.data.length
        ) {
          throw new Error(
            "Empty audio response received."
          );
        }

        // ======================================
        // FILE PATH
        // ======================================

        const safeSenderID =
          String(
            event.senderID ||
            "unknown"
          ).replace(
            /[^0-9a-zA-Z_-]/g,
            ""
          );

        filePath =
          path.join(
            cacheDir,
            `tts_${Date.now()}_${safeSenderID}.mp3`
          );

        // ======================================
        // SAVE AUDIO
        // ======================================

        await fs.writeFile(
          filePath,
          Buffer.from(response.data)
        );

        console.log(
          "[TTS] Saved:",
          filePath
        );

        // ======================================
        // SEND AUDIO
        // ======================================

        await message.reply({
          attachment:
            fs.createReadStream(
              filePath
            )
        });

        console.log(
          "[TTS REPLY] Audio sent."
        );

        // ======================================
        // CLEANUP
        // ======================================

        const cleanupPath =
          filePath;

        filePath = null;

        setTimeout(async () => {

          try {

            if (
              await fs.pathExists(
                cleanupPath
              )
            ) {
              await fs.remove(
                cleanupPath
              );

              console.log(
                "[TTS] Cache deleted:",
                cleanupPath
              );
            }

          } catch (cleanupError) {

            console.error(
              "[TTS] Cleanup error:",
              cleanupError.message
            );

          }

        }, 10000);

        return;
      }

      // ========================================
      // NORMAL MODE
      // ========================================

      if (!args.length) {

        return message.reply(
          "🔊 | Please enter some text.\n\n" +

          "📝 Examples:\n" +
          "• tts Hello Hoon\n" +
          "• tts Hello Hoon -en\n" +
          "• tts Hello Hoon -2\n" +
          "• tts হ্যালো রাকিব\n" +
          "• tts হ্যালো রাকিব -bn -2\n\n" +

          "💬 Reply Mode:\n" +
          "Reply to a message and use:\n" +
          "• tts\n" +
          "• tts -bn\n" +
          "• tts -en\n" +
          "• tts -1\n" +
          "• tts -2"
        );
      }

      // ========================================
      // EXTRACT TEXT
      // ========================================

      const textArgs = [];

      for (
        let i = 0;
        i < args.length;
        i++
      ) {

        const current =
          String(args[i])
            .trim();

        // Skip standalone "-"
        if (current === "-") {
          continue;
        }

        // Skip option
        if (
          isOption(current)
        ) {
          continue;
        }

        textArgs.push(
          current
        );
      }

      const text =
        textArgs
          .join(" ")
          .trim();

      if (!text) {
        return message.reply(
          "❌ | Please enter some text."
        );
      }

      // ========================================
      // LENGTH CHECK
      // ========================================

      if (text.length > 2000) {
        return message.reply(
          "❌ | Text is too long.\n" +
          "Maximum 2000 characters allowed."
        );
      }

      // ========================================
      // LANGUAGE
      // ========================================

      const lang =
        parsedLang ||
        detectLanguage(text);

      console.log(
        `[TTS] lang=${lang} gender=${gender}`
      );

      console.log(
        `[TTS] text="${text}"`
      );

      // ========================================
      // CACHE
      // ========================================

      await fs.ensureDir(
        cacheDir
      );

      // ========================================
      // API URL
      // ========================================

      const BASE_URL =
        await getApiUrl("tts");

      // ========================================
      // REQUEST TTS
      // ========================================

      const response =
        await axios.get(
          `${BASE_URL}/api/tts`,
          {
            params: {
              text,
              lang,
              gender
            },

            responseType:
              "arraybuffer",

            timeout: 120000,

            maxContentLength:
              Infinity,

            maxBodyLength:
              Infinity,

            validateStatus:
              () => true
          }
        );

      // ========================================
      // HTTP ERROR
      // ========================================

      if (
        response.status < 200 ||
        response.status >= 300
      ) {

        let errorMessage =
          `HTTP ${response.status}`;

        try {

          const errorText =
            Buffer
              .from(response.data)
              .toString("utf8");

          const json =
            JSON.parse(errorText);

          errorMessage =
            json.error ||
            json.message ||
            errorMessage;

        } catch (_) {}

        throw new Error(
          errorMessage
        );
      }

      // ========================================
      // EMPTY RESPONSE
      // ========================================

      if (
        !response.data ||
        !response.data.length
      ) {
        throw new Error(
          "Empty audio response received."
        );
      }

      // ========================================
      // FILE PATH
      // ========================================

      const safeSenderID =
        String(
          event.senderID ||
          "unknown"
        ).replace(
          /[^0-9a-zA-Z_-]/g,
          ""
        );

      filePath =
        path.join(
          cacheDir,
          `tts_${Date.now()}_${safeSenderID}.mp3`
        );

      // ========================================
      // SAVE AUDIO
      // ========================================

      await fs.writeFile(
        filePath,
        Buffer.from(
          response.data
        )
      );

      console.log(
        "[TTS] Saved:",
        filePath
      );

      console.log(
        "[TTS] Size:",
        (
          response.data.length /
          1024
        ).toFixed(2),
        "KB"
      );

      // ========================================
      // SEND AUDIO
      // ========================================

      await message.reply({
        attachment:
          fs.createReadStream(
            filePath
          )
      });

      console.log(
        "[TTS] Audio sent successfully."
      );

      // ========================================
      // CLEANUP
      // ========================================

      const cleanupPath =
        filePath;

      filePath = null;

      setTimeout(async () => {

        try {

          if (
            await fs.pathExists(
              cleanupPath
            )
          ) {

            await fs.remove(
              cleanupPath
            );

            console.log(
              "[TTS] Cache deleted:",
              cleanupPath
            );
          }

        } catch (cleanupError) {

          console.error(
            "[TTS] Cleanup error:",
            cleanupError.message
          );

        }

      }, 10000);

    } catch (err) {

      console.error(
        "TTS CMD ERROR:",
        err?.stack ||
        err?.message ||
        err
      );

      // ========================================
      // ERROR CLEANUP
      // ========================================

      if (filePath) {

        try {

          if (
            await fs.pathExists(
              filePath
            )
          ) {
            await fs.remove(
              filePath
            );
          }

        } catch (_) {}

      }

      return message.reply(
        `❌ | 𝗧𝗧𝗦 𝗳𝗮𝗶𝗹𝗲𝗱.\n\n📌 ${
          err?.message ||
          "Unknown error"
        }`
      );
    }
  }
};