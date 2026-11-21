module.exports = {
  config: {
    name: "mongodb",
    aliases: ["mdb"],
    version: "DEBUG-GLOBAL",
    author: "Hoon",
    role: 4,
    category: "system"
  },

  onStart: async function ({ api, event, message }) {
    try {

      const globalKeys = Object.keys(global);

      let message = "🔍 GLOBAL KEYS:\n\n";
      message += globalKeys.join("\n");

      // deeper check
      if (global.client) {
        message += "\n\n📦 global.client keys:\n";
        message += Object.keys(global.client).join("\n");
      }

      if (global.GoatBot) {
        message += "\n\n🐐 global.GoatBot keys:\n";
        message += Object.keys(global.GoatBot).join("\n");
      }

      return message.reply(message);

    } catch (error) {
      message.reply("❌ DEBUG ERROR:\n" + error.message);
    }
  }
};
