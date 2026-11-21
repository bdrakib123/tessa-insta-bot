const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const CONFIG_URL =
  "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

const MAX_TEXT_LENGTH = 2000;
const API_TIMEOUT = 60000;

// ==========================================
// API URL
// ==========================================

async function getApiUrl(key) {
  const { data } = await axios.get(CONFIG_URL, {
    timeout: 15000
  });

  if (!data || !data[key]) {
    throw new Error(`API URL not found for key: ${key}`);
  }

  return String(data[key]).replace(/\/+$/, "");
}

// ==========================================
// LANGUAGE DETECTION
// ==========================================

function detectLanguage(text) {
  return /[\u0980-\u09FF]/.test(text) ? "bn" : "en";
}

// ==========================================
// OPTION PARSER
// ==========================================

function parseOptions(args) {
  let lang = null;
  let gender = "1";

  for (const rawValue of args) {
    const option = String(rawValue)
      .trim()
      .toLowerCase()
      .replace(/^-+/, "");

    // Bangla
    if (
      option === "bn" ||
      option === "bangla" ||
      option === "bengali"
    ) {
      lang = "bn";
      continue;
    }

    // English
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
// REPLY TEXT
// ==========================================

function getReplyText(event) {
  if (!event.messageReply) {
    return "";
  }

  return String(
    event.messageReply.body ||
    event.messageReply.text ||
    ""
  ).trim();
}

// ==========================================
// TTS REQUEST
// ==========================================

async function requestTTS({
  baseUrl,
  text,
  lang,
  gender
}) {
  const response = await axios.get(
    `${baseUrl}/api/tts`,
    {
      params: {
        text,
        lang,
        gender
      },

      responseType: "arraybuffer",

      timeout: API_TIMEOUT,

      maxContentLength: Infinity,
      maxBodyLength: Infinity,

      validateStatus: () => true
    }
  );

  // ========================================
  // HTTP ERROR
  // ========================================

  if (
    response.status < 200 ||
    response.status >= 300
  ) {
    let errorMessage = `HTTP ${response.status}`;

    try {
      const errorText = Buffer
        .from(response.data)
        .toString("utf8");

      const json = JSON.parse(errorText);

      errorMessage =
        json.error ||
        json.message ||
        errorMessage;
    } catch (_) {}

    throw new Error(errorMessage);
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

  return Buffer.from(response.data);
}

// ==========================================
// SAVE + SEND AUDIO
// ==========================================

async function sendAudio({
  message,
  event,
  audioBuffer,
  cacheDir
}) {
  await fs.ensureDir(cacheDir);

  const safeSenderID = String(
    event.senderID || "unknown"
  ).replace(
    /[^0-9a-zA-Z_-]/g,
    ""
  );

  const filePath = path.join(
    cacheDir,
    `tts_${Date.now()}_${safeSenderID}.mp3`
  );

  await fs.writeFile(
    filePath,
    audioBuffer
  );

  console.log(
    "[TTS] Saved:",
    filePath
  );

  console.log(
    "[TTS] Size:",
    (audioBuffer.length / 1024).toFixed(2),
    "KB"
  );

  try {
    await message.reply({
      attachment: fs.createReadStream(filePath)
    });

    console.log(
      "[TTS] Audio sent successfully."
    );
  } finally {
    // Give Instagram DM time to finish reading
    // the stream before deleting the file.
    setTimeout(async () => {
      try {
        if (
          await fs.pathExists(filePath)
        ) {
          await fs.remove(filePath);

          console.log(
            "[TTS] Cache deleted:",
            filePath
          );
        }
      } catch (error) {
        console.error(
          "[TTS] Cache cleanup error:",
          error.message
        );
      }
    }, 10000);
  }
}

// ==========================================
// COMMAND
// ==========================================

module.exports = {
  config: {
    name: "tts",

    aliases: [
      "say",
      "voice"
    ],

    version: "5.0",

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
    const cacheDir = path.join(
      __dirname,
      "cache"
    );

    try {
      // ======================================
      // PARSE OPTIONS
      // ======================================

      const {
        lang: parsedLang,
        gender
      } = parseOptions(args);

      // ======================================
      // REPLY MODE
      // ======================================

      const replyText = getReplyText(event);

      if (event.messageReply) {
        if (!replyText) {
          return message.reply(
            "❌ | The replied message has no text."
          );
        }

        if (
          replyText.length >
          MAX_TEXT_LENGTH
        ) {
          return message.reply(
            "❌ | Text is too long.\n" +
            `Maximum ${MAX_TEXT_LENGTH} characters allowed.`
          );
        }

        const lang =
          parsedLang ||
          detectLanguage(replyText);

        console.log(
          `[TTS REPLY] lang=${lang} gender=${gender}`
        );

        console.log(
          `[TTS REPLY] text="${replyText}"`
        );

        const baseUrl =
          await getApiUrl("tts");

        const audioBuffer =
          await requestTTS({
            baseUrl,
            text: replyText,
            lang,
            gender
          });

        await sendAudio({
          message,
          event,
          audioBuffer,
          cacheDir
        });

        return;
      }

      // ======================================
      // NORMAL MODE
      // ======================================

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

      // ======================================
      // EXTRACT TEXT
      // ======================================

      const textArgs = [];

      for (const arg of args) {
        const current =
          String(arg).trim();

        if (!current || current === "-") {
          continue;
        }

        if (isOption(current)) {
          continue;
        }

        textArgs.push(current);
      }

      const text =
        textArgs.join(" ").trim();

      if (!text) {
        return message.reply(
          "❌ | Please enter some text."
        );
      }

      // ======================================
      // LENGTH CHECK
      // ======================================

      if (
        text.length >
        MAX_TEXT_LENGTH
      ) {
        return message.reply(
          "❌ | Text is too long.\n" +
          `Maximum ${MAX_TEXT_LENGTH} characters allowed.`
        );
      }

      // ======================================
      // LANGUAGE
      // ======================================

      const lang =
        parsedLang ||
        detectLanguage(text);

      console.log(
        `[TTS] lang=${lang} gender=${gender}`
      );

      console.log(
        `[TTS] text="${text}"`
      );

      // ======================================
      // API URL
      // ======================================

      const baseUrl =
        await getApiUrl("tts");

      // ======================================
      // REQUEST TTS
      // ======================================

      const audioBuffer =
        await requestTTS({
          baseUrl,
          text,
          lang,
          gender
        });

      // ======================================
      // SEND AUDIO
      // ======================================

      await sendAudio({
        message,
        event,
        audioBuffer,
        cacheDir
      });

    } catch (err) {
      console.error(
        "TTS CMD ERROR:",
        err?.stack ||
        err?.message ||
        err
      );

      return message.reply(
        `❌ | 𝗧𝗧𝗦 𝗳𝗮𝗶𝗹𝗲𝗱.\n\n📌 ${
          err?.message ||
          "Unknown error"
        }`
      );
    }
  }
};
