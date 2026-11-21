module.exports = {
  config: {
    name: "spamreport",
    aliases: ["spamtop", "spamcheck", "spm"],
    version: "1.1",
    author: "Hoon",
    role: 2,
    shortDescription: "Show Instagram DM activity statistics",
    category: "system",
    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ message }) {
    const spamTracker = require("../utils/spamTracker");
    const data = await spamTracker.getData();
    if (!data)
      return message.reply("❌ Spam data not initialized yet.");

    // resolve user name
    const getUserName = (uid) => {
      const u = (global.db?.allUserData || []).find(x => x.userID == uid);
      return u?.name || "Unknown User";
    };

    // resolve group name
    const getThreadName = (tid) => {
      const t = (global.db?.allThreadData || []).find(x => x.threadID == tid);
      return t?.threadName || "Instagram DM";
    };

    const top = (obj, limit = 3, resolver = null) => {
      if (!obj || Object.keys(obj).length === 0)
        return "No data";

      return Object.entries(obj)
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([id, count], i) => {
          const name = resolver ? resolver(id) : "";
          return resolver
            ? `${i + 1}. ${name} (${id}) → ${count}`
            : `${i + 1}. ${id} → ${count}`;
        })
        .join("\n");
    };

    const msg =
`📊 𝗗𝗠 𝗔𝗖𝗧𝗜𝗩𝗜𝗧𝗬 𝗦𝗧𝗔𝗧𝗜𝗦𝗧𝗜𝗖𝗦 (LIVE)

👤 Top 3 Active Users:
${top(data.users, 3, getUserName)}

⚙️ Top 3 Commands:
${top(data.commands)}

💬 Top 3 Active DM Threads:
${top(data.threads, 3, getThreadName)}
`;

    message.reply(msg);
  }
};
