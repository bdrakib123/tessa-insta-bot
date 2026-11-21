const axios = require("axios");

module.exports = {
  config: {
    name: "reteach",
    version: "3.0",
    author: "Hoon",
    role: 4,
    category: "ai",

    guide: {
      en: "reteach hi - hello",
    },
  },

  onStart: async function ({
    event,
    args,
    message,
  }) {
    const input = args
      .join(" ")
      .trim();

    /* ===============================
    📝 EMPTY INPUT
    =============================== */

    if (!input) {
      return message.reply(
        "⚠️ Example:\n\n" +
        "reteach hi - hello\n" +
        "reteach hi | hello\n" +
        "reteach hi => hello");
    }

    /* ===============================
    🔍 SPLIT FORMAT

    Priority:
    =>
    |
    -
    =============================== */

    let splitChar = null;

    if (input.includes("=>")) {
      splitChar = "=>";
    } else if (input.includes("|")) {
      splitChar = "|";
    } else if (input.includes("-")) {
      splitChar = "-";
    }

    /* ===============================
    ❌ INVALID FORMAT
    =============================== */

    if (!splitChar) {
      return message.reply(
        "❌ Invalid format.\n\n" +
        "Use:\n" +
        "reteach hi - hello\n" +
        "reteach hi | hello\n" +
        "reteach hi => hello");
    }

    /* ===============================
    ✂️ SPLIT
    =============================== */

    const parts = input.split(splitChar);

    if (parts.length < 2) {
      return message.reply(
        "❌ Invalid reteach format.");
    }

    const question = parts[0]
      .trim();

    const newReply = parts
      .slice(1)
      .join(splitChar)
      .trim();

    /* ===============================
    🚫 EMPTY
    =============================== */

    if (!question) {
      return message.reply(
        "❌ Question ফাঁকা রাখা যাবে না.");
    }

    if (!newReply) {
      return message.reply(
        "❌ New reply ফাঁকা রাখা যাবে না.");
    }

    /* ===============================
    🚀 API REQUEST
    =============================== */

    try {
      const response = await axios.get(
        "https://rakib-api.vercel.app/api/simma-remove",
        {
          params: {
            question,
            newReply,
            apikey: "rakib69",
          },

          timeout: 15000,
        }
      );

      const data = response.data || {};

      /* ===============================
      ✅ SUCCESS
      =============================== */

      if (
        data.status === "reteached" ||
        data.type === "full_replace"
      ) {
        return message.reply(
          "✅ Reteach Successful!\n\n" +
          "🧠 Question: " +
          question +
          "\n" +
          "♻️ Old replies: Removed\n" +
          "💬 New reply: " +
          newReply);
      }

      /* ===============================
      📩 FALLBACK
      =============================== */

      const msg =
        data.message ||
        data.result ||
        "✅ Reteach completed.";

      return message.reply(
        msg);

    } catch (error) {
      console.error(
        "RETEACH ERROR:",
        error.response?.data ||
        error.message
      );

      const apiError =
        error.response?.data?.message ||
        error.response?.data?.error;

      return message.reply(
        apiError
          ? `❌ ${apiError}`
          : "❌ API error or server not responding.");
    }
  },
};