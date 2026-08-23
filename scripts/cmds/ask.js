const axios = require("axios");

module.exports = {
    config: {
        name: "ask",
        version: "1.0",
        author: "Rakib",
        countDown: 5,
        role: 0,
        shortDescription: "Ask AI",
        longDescription: "Chat with AI",
        category: "ai",
        guide: {
            en: "{pn} <question>"
        }
    },

    onStart: async function ({ message, args }) {
        const query = args.join(" ");

        if (!query) {
            return message.reply("❌ | Please enter a question.");
        }

        try {
            const res = await axios.get(
                "https://rakib-api.vercel.app/api/grok",
                {
                    params: {
                        text: query
                    },
                    timeout: 60000
                }
            );

            const reply = res.data?.reply;

            if (!reply) {
                console.log("API RESPONSE:", res.data);
                return message.reply("❌ | AI returned no response.");
            }

            return message.reply(reply);

        } catch (err) {
            console.error(
                "ASK ERROR:",
                err.response?.data || err.message
            );

            return message.reply(
                "❌ | Failed to get response from AI."
            );
        }
    }
};
