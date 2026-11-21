const axios = require("axios");

const TEACH_API = "https://rakib-api.vercel.app/api/simma-teach";
const API_KEY = "rakib69";

module.exports.config = {
  name: "simma-teach",
  aliases: [
    "teach",
    "bbyteach"
  ],
  version: "1.0",
  author: "Hoon",
  role: 2,
  category: "chat",
  guide: {
    en: "teach question - answer"
  }
};

module.exports.onStart = async ({ api, event, args, message }) => {
  try {
    const msg = args.join(" ").trim();

    if (!msg || !msg.includes("-")) {
      return message.reply("❌ format:\nteach question - answer");
    }

    const [question, ...replyArr] = msg.split("-");
    const answer = replyArr.join("-").trim();

    if (!question.trim() || !answer) {
      return message.reply("❌ format:\nteach question - answer");
    }

    const res = await axios.get(TEACH_API, {
      params: {
        teach: question.trim(),
        reply: answer,
        apikey: API_KEY
      }
    });

    const result =
      res.data?.message ||
      res.data?.reply ||
      "Teach successful ✅";

    message.reply(result);

  } catch (err) {
    console.error("simma-teach error:", err.message);
    message.reply("❌ teach failed");
  }
};
