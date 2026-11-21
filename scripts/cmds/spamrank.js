module.exports = {
  config: {
    name: "spamrank",
    aliases: ["spmtp", "spamrank"],
    version: "1.0",
    author: "Hoon",
    role: 2,
    shortDescription: "Most active DM users and their top commands",
    category: "system",
    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ message, usersData }) {
    const spamTracker = require("../utils/spamTracker");
    const cache = await spamTracker.getData();

    if (!cache || !cache.users)
      return message.reply("❌ Spam data not ready yet.");

    // top 5 spammers
    const topUsers = Object.entries(cache.users)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    if (topUsers.length === 0)
      return message.reply("ℹ️ No spam data found.");

    // top 3 commands overall
    const normalizedCommands = {};

    for (const [cmd, count] of Object.entries(cache.commands || {})) {
      const name = String(cmd).replace(/^command:/, "");
      normalizedCommands[name] =
        (normalizedCommands[name] || 0) + Number(count || 0);
    }

    const topCommands = Object.entries(normalizedCommands)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([cmd, count], i) => `${i + 1}. ${cmd} → ${count}`)
      .join("\n") || "No command data";

    let text = "💬 𝗧𝗢𝗣 𝟱 𝗔𝗖𝗧𝗜𝗩𝗘 𝗗𝗠 𝗨𝗦𝗘𝗥𝗦\n\n";

    let i = 1;
    for (const [uid, count] of topUsers) {
      let name = "Unknown User";
      try {
        const user = await usersData.get(uid);
        if (user?.name) name = user.name;
      } catch {}

      text +=
`${i}. 👤 ${name}
🆔 ${uid}
📨 DM Messages → ${count}

⚙️ Top Commands:
${topCommands}

──────────────────────
`;
      i++;
    }

    message.reply(text.trim());
  }
};
