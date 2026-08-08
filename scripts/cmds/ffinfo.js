const axios = require("axios");

function formatTime(timestamp) {
  if (!timestamp) return "N/A";

  const date = new Date(Number(timestamp) * 1000);

  if (isNaN(date.getTime())) return "N/A";

  return date.toLocaleString("en-BD", {
    timeZone: "Asia/Dhaka"
  });
}

module.exports = {
  config: {
    name: "ffinfo",
    version: "2.1",
    author: "Rakib Hasan",
    countDown: 5,
    role: 0,
    shortDescription: "Free Fire Pro Info",
    longDescription: "Advanced FF account details",
    category: "game",
    guide: "{pn} <uid>"
  },

  onStart: async function ({ message, args }) {

    if (!args[0]) {
      return message.reply(
        "❌ | UID দাও\n\nExample:\nffinfo 1478563904"
      );
    }

    const uid = args[0].trim();

    if (!/^\d+$/.test(uid)) {
      return message.reply("❌ | সঠিক Free Fire UID দাও!");
    }

    const api =
      `https://rakib-ff-info-api.vercel.app/accinfo?uid=${uid}&region=bd`;

    try {
      const res = await axios.get(api, {
        timeout: 15000
      });

      const d = res.data;

      if (!d || !d.basicInfo) {
        return message.reply(
          "❌ | এই UID-এর কোনো তথ্য পাওয়া যায়নি।"
        );
      }

      const info = d.basicInfo || {};
      const clan = d.clanBasicInfo || {};
      const pet = d.petInfo || {};
      const social = d.socialInfo || {};
      const credit = d.creditScoreInfo || {};

      const msg = `
╭───『 𝗙𝗥𝗘𝗘 𝗙𝗜𝗥𝗘 𝗣𝗥𝗢 』───╮

👤 𝗡𝗮𝗺𝗲: ${info.nickname || "N/A"}
🆔 𝗨𝗜𝗗: ${info.accountId || uid}
🌍 𝗥𝗲𝗴𝗶𝗼𝗻: ${info.region || "N/A"}
🎮 𝗟𝗲𝘃𝗲𝗹: ${info.level || "N/A"}
❤️ 𝗟𝗶𝗸𝗲𝘀: ${info.liked ?? 0}

🏆 𝗕𝗥 𝗥𝗮𝗻𝗸: ${info.rank || "N/A"}
⭐ 𝗕𝗥 𝗦𝗰𝗼𝗿𝗲: ${info.rankingPoints ?? 0}

🎯 𝗖𝗦 𝗥𝗮𝗻𝗸: ${info.csRank || "N/A"}
🔥 𝗖𝗦 𝗦𝗰𝗼𝗿𝗲: ${info.csRankingPoints ?? 0}

🎖️ 𝗧𝗶𝘁𝗹𝗲: ${info.title || "N/A"}
🎴 𝗕𝗮𝗻𝗻𝗲𝗿: ${info.bannerId || "N/A"}

👥 𝗖𝗹𝗮𝗻: ${clan.clanName || "N/A"}
👑 𝗖𝗹𝗮𝗻 𝗟𝗲𝘃𝗲𝗹: ${clan.clanLevel || "N/A"}
👤 𝗠𝗲𝗺𝗯𝗲𝗿𝘀: ${clan.currentMembers || 0}/${clan.maxMembers || 0}

🐾 𝗣𝗲𝘁: ${pet.petName || "N/A"}
🎖️ 𝗣𝗲𝘁 𝗟𝗲𝘃𝗲𝗹: ${pet.level || "N/A"}
🧬 𝗦𝗸𝗶𝗹𝗹: ${pet.selectedSkillId || "N/A"}

⚡ 𝗖𝗿𝗲𝗱𝗶𝘁 𝗦𝗰𝗼𝗿𝗲: ${credit.score ?? "N/A"}

🕒 𝗟𝗮𝘀𝘁 𝗟𝗼𝗴𝗶𝗻:
${formatTime(info.lastLoginAt)}

💬 𝗕𝗶𝗼:
${social.socialHighlight || "No bio"}

👑 𝗢𝘄𝗻𝗲𝗿:
${d.Owners?.[0] || "Unknown"}

╰──────────────────╯
`;

      return message.reply(msg);

    } catch (e) {
      console.error("FFINFO ERROR:", e.response?.data || e.message);

      return message.reply(
        "❌ | Free Fire তথ্য আনতে সমস্যা হয়েছে।\n" +
        "কিছুক্ষণ পরে আবার চেষ্টা করো।"
      );
    }
  }
};
