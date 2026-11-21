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

      let outputText = "🔍 GLOBAL KEYS:\n\n";
      outputText += globalKeys.join("\n");

      // deeper check
      if (global.client) {
        outputText += "\n\n📦 global.client keys:\n";
        outputText += Object.keys(global.client).join("\n");
      }

      if (global.GoatBot) {
        outputText += "\n\n🐐 global.GoatBot keys:\n";
        outputText += Object.keys(global.GoatBot).join("\n");
      }

      return message.reply(outputText);

    } catch (error) {
      message.reply("❌ DEBUG ERROR:\n" + error.message);
    }
  }
};
