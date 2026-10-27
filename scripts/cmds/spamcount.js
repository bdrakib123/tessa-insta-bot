module.exports = {
    config: {
        name: "spamcount",
        aliases: ["spamcounts", "spmcount"],
        version: "1.0",
        author: "Hoon",
        role: 2,
        shortDescription: "Show spam response counts by time period",
        category: "system",
        guide: {
            en: "{pn}"
        }
    },

    onStart: async function ({ message }) {
        const spamTracker = require("../utils/spamTracker");

        try {
            const data = await spamTracker.getPeriodCounts();

            const lines = [
                "📊 𝗦𝗣𝗔𝗠 𝗥𝗘𝗦𝗣𝗢𝗡𝗦𝗘 𝗖𝗢𝗨𝗡𝗧",
                "",
                "⏱️ Last 1 Hour   : " + Number(data.hour1 || 0).toLocaleString(),
                "🕐 Last 24 Hours : " + Number(data.hours24 || 0).toLocaleString(),
                "📅 Last 7 Days   : " + Number(data.days7 || 0).toLocaleString(),
                "📅 Last 15 Days  : " + Number(data.days15 || 0).toLocaleString(),
                "📅 Last 30 Days  : " + Number(data.days30 || 0).toLocaleString(),
                "🗓️ Last 6 Months : " + Number(data.months6 || 0).toLocaleString(),
                "📆 Last 1 Year   : " + Number(data.year1 || 0).toLocaleString()
            ];

            return message.reply(lines.join("\n"));
        }
        catch (err) {
            console.error("[SPAMCOUNT]", err);

            return message.reply(
                "❌ Failed to load spam response statistics."
            );
        }
    }
};
