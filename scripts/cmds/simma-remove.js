const axios = require("axios");

const REMOVE_API = "https://rakib-api.vercel.app/api/simma-remove";
const API_KEY = String(process.env.SIMMA_API_KEY || "").trim();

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

module.exports.onStart = async ({ api, event, args, message }) => {
  if (!API_KEY) return message.reply("❌ SIMMA_API_KEY environment variable is not configured.");
  try {
    const target = args.join(" ").trim();

    if (!target) {
      return message.reply("❌ Format:\nsimma-remove <question or exact answer>");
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

      return message.reply(`✅ SIMMA entry deleted successfully.\nMatched as: ${matchedAs}\nQuestion: ${data.question || target}`);
    }

    if (
      data.status === "not_found" ||
      data.status === "not found" ||
      data.found === false
    ) {
      return message.reply("❌ No exact SIMMA question/answer found.");
    }

    return message.reply(data.message || "❌ SIMMA remove failed.");

  } catch (err) {
    console.error(
      "simma-remove error:",
      err.response?.data || err.message
    );

    message.reply("❌ SIMMA remove failed.");
  }
};
