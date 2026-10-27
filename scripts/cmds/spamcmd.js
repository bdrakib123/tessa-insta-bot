module.exports = {
  config: {
    name: "spamcmd",
    aliases: ["cmdtop", "cmdspam"],
    version: "1.1",
    author: "Hoon",
    role: 2,
    shortDescription: "Show top used commands",
    category: "system",
    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ message }) {
    const spamTracker = require("../utils/spamTracker");
    const data = await spamTracker.getData();

    if (!data || !data.commands)
      return message.reply("❌ Spam command data not available yet.");

    const normalized = {};

    for (const [cmd, count] of Object.entries(data.commands)) {
      const key = String(cmd);

      // Support all bot response types:
      // pair
      // command:pair
      // loop:autotime
      // event:leave
      const name = key.replace(/^command:/, "");

      normalized[name] =
        (normalized[name] || 0) + Number(count || 0);
    }

    const topCommands = Object.entries(normalized)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15);

    if (topCommands.length === 0)
      return message.reply("ℹ️ No command usage data found.");

    const list = topCommands
      .map(([cmd, count], i) => `${i + 1}. ${cmd} → ${count}`)
      .join("\n");

    const msg =
`⚙️ 𝗧𝗢𝗣 𝟭𝟱 𝗠𝗢𝗦𝗧 𝗨𝗦𝗘𝗗 𝗖𝗢𝗠𝗠𝗔𝗡𝗗𝗦

${list}`;

    return message.reply(msg);
  }
};
