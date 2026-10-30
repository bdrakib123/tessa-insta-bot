const axios = require("axios");

const REMOVE_API = "https://rakib-api.vercel.app/api/simma-remove";
const API_KEY = "rakib69";

module.exports.config = {
  name: "simma-remove",
  aliases: [
    "removeteach",
    "rmteach",
    "simmadel"
  ],
  version: "1.0",
  author: "Hoon",
  role: 2,
  category: "chat",
  guide: {
    en: "simma-remove <question or exact answer>"
  }
};

module.exports.onStart = async ({ api, event, args }) => {
  try {
    const target = args.join(" ").trim();

    if (!target) {
      return api.sendMessage(
        "❌ Format:\nsimma-remove <question or exact answer>",
        event.threadID,
        event.messageID
      );
    }

    const res = await axios.get(REMOVE_API, {
      params: {
        question: target,
        apikey: API_KEY
      },
      timeout: 10000
    });

    const data = res.data || {};

    if (data.status === "deleted") {
      const matchedAs =
        data.matchedAs === "reply"
          ? "answer"
          : "question";

      return api.sendMessage(
        `✅ SIMMA entry deleted successfully.\nMatched as: ${matchedAs}\nQuestion: ${data.question || target}`,
        event.threadID,
        event.messageID
      );
    }

    if (
      data.status === "not_found" ||
      data.status === "not found" ||
      data.found === false
    ) {
      return api.sendMessage(
        "❌ No exact SIMMA question/answer found.",
        event.threadID,
        event.messageID
      );
    }

    return api.sendMessage(
      data.message || "❌ SIMMA remove failed.",
      event.threadID,
      event.messageID
    );

  } catch (err) {
    console.error(
      "simma-remove error:",
      err.response?.data || err.message
    );

    api.sendMessage(
      "❌ SIMMA remove failed.",
      event.threadID,
      event.messageID
    );
  }
};
