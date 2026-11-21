const axios = require("axios");

const LISTEN_API = "https://rakib-api.vercel.app/api/simma-listen";
const API_KEY = String(process.env.SIMMA_API_KEY || "").trim();

const MAX_TEXT_LENGTH = 500;

function isCommand(text, prefix) {
  if (!text) return true;

  const value = text.trim();

  if (!value) return true;

  if (prefix && value.startsWith(prefix)) {
    return true;
  }

  return /^[!./#?]/.test(value);
}

function cleanText(text) {
  return String(text || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TEXT_LENGTH);
}

function isEmojiOnly(text) {
  const withoutEmoji = text
    .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
    .trim();

  return !withoutEmoji;
}

module.exports.config = {
  name: "simma-listen",
  version: "1.0",
  author: "Hoon",
  role: 0,
  onChat: 0,
  category: "system"
};

module.exports.onStart = async () => {
  // Listener only. No command response.
};

module.exports.onChat = async ({ api, event, prefix }) => {
  if (!API_KEY) return;
  try {
    const threadID = String(event.threadID || "");
    const senderID = String(event.senderID || "");
    const botID = String(api.getCurrentUserID?.() || "");

    if (!threadID || !senderID) return;

    // Bot নিজের message ignore
    if (botID && senderID === botID) return;

    // Actual Instagram reply না হলে ignore
    const messageReply = event.messageReply;
    if (!messageReply) return;

    // Reply করা message-এর sender পাওয়া না গেলে ignore
    const targetSenderID = String(messageReply.senderID || "");
    if (!targetSenderID) return;

    // নিজের message-এ নিজে reply করলে ignore
    if (targetSenderID === senderID) return;

    const question = cleanText(messageReply.body);
    const reply = cleanText(event.body);

    // দুই পাশেই valid text থাকতে হবে
    if (!question || !reply) return;

    // Emoji-only question/reply ignore
    if (isEmojiOnly(question) || isEmojiOnly(reply)) return;

    // Commands ignore
    if (isCommand(reply, prefix)) return;

    // API-তে actual Instagram reply pair পাঠানো
    axios.get(LISTEN_API, {
      params: {
        question,
        reply,
        apikey: API_KEY
      },
      timeout: 5000
    })
    .then(res => {
      if (
        res.data?.learned === true ||
        res.data?.skipped
      ) {
        console.log(
          `[SIMMA-LISTEN] ${threadID} | "${question}" -> "${reply}" | ${res.data.skipped || "saved"}`
        );
      }
    })
    .catch(err => {
      console.error(
        "[SIMMA-LISTEN] API error:",
        err.response?.data || err.message
      );
    });

  } catch (err) {
    console.error("[SIMMA-LISTEN] Error:", err);
  }
};
