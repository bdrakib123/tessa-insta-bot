const axios = require("axios");

module.exports = {
  config: {
    name: "reteach",
    version: "3.0",
    author: "Rakib",
    role: 4,
    category: "ai",

    guide: {
      en: "reteach hi - hello",
    },
  },

  onStart: async function ({
    api,
    event,
    args,
  }) {
    const input = args
      .join(" ")
      .trim();

    /* ===============================
    📝 EMPTY INPUT
    =============================== */

    if (!input) {
      return api.sendMessage(
        "⚠️ Example:\n\n" +
        "reteach hi - hello\n" +
        "reteach hi | hello\n" +
        "reteach hi => hello",

        event.threadID,
        event.messageID
      );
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
      return api.sendMessage(
        "❌ Invalid format.\n\n" +
        "Use:\n" +
        "reteach hi - hello\n" +
        "reteach hi | hello\n" +
        "reteach hi => hello",

        event.threadID,
        event.messageID
      );
    }

    /* ===============================
    ✂️ SPLIT
    =============================== */

    const parts = input.split(splitChar);

    if (parts.length < 2) {
      return api.sendMessage(
        "❌ Invalid reteach format.",

        event.threadID,
        event.messageID
      );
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
      return api.sendMessage(
        "❌ Question ফাঁকা রাখা যাবে না.",

        event.threadID,
        event.messageID
      );
    }

    if (!newReply) {
      return api.sendMessage(
        "❌ New reply ফাঁকা রাখা যাবে না.",

        event.threadID,
        event.messageID
      );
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
        return api.sendMessage(
          "✅ Reteach Successful!\n\n" +
          "🧠 Question: " +
          question +
          "\n" +
          "♻️ Old replies: Removed\n" +
          "💬 New reply: " +
          newReply,

          event.threadID,
          event.messageID
        );
      }

      /* ===============================
      📩 FALLBACK
      =============================== */

      const msg =
        data.message ||
        data.result ||
        "✅ Reteach completed.";

      return api.sendMessage(
        msg,
        event.threadID,
        event.messageID
      );

    } catch (error) {
      console.error(
        "RETEACH ERROR:",
        error.response?.data ||
        error.message
      );

      const apiError =
        error.response?.data?.message ||
        error.response?.data?.error;

      return api.sendMessage(
        apiError
          ? `❌ ${apiError}`
          : "❌ API error or server not responding.",

        event.threadID,
        event.messageID
      );
    }
  },
};