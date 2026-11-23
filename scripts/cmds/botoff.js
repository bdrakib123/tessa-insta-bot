const control = require("../utils/outgoingControl");

module.exports = {
  config: {
    name: "botoff",
    version: "2.0",
    author: "Hoon",
    role: 4,
    countDown: 5,
    shortDescription: "নির্দিষ্ট সময়ের জন্য সব DM-এ বটের reply বন্ধ রাখুন",
    category: "System"
  },

  onLoad({ api }) {
    control.install(api);
  },

  async onStart({ api, event, args }) {
    const action = String(args[0] || "").toLowerCase();
    const threadID = String(event.threadID);

    if (["on", "off", "wake", "0", "status"].includes(action)) {
      if (["on", "off", "wake", "0"].includes(action)) {
        control.setGlobalMute(0);
        return control.sendUnrestricted(
          api,
          "🟢 Global Bot ON করা হয়েছে। এখন থেকে সব DM-এ আবার reply যাবে।",
          threadID,
          event.messageID
        );
      }
      const status = control.getGlobalMute();
      const text = status.remainingMs > 0
        ? `🔴 Global Bot OFF আছে। আর প্রায় ${Math.ceil(status.remainingMs / 60000)} মিনিট পর নিজে থেকে ON হবে।`
        : "🟢 Global Bot ON আছে।";
      return control.sendUnrestricted(api, text, threadID, event.messageID);
    }

    const minutes = Number(action);
    if (!Number.isInteger(minutes) || minutes <= 0) {
      return control.sendUnrestricted(
        api,
        "ব্যবহার:\n/botoff 10 — সব DM-এ ১০ মিনিট reply বন্ধ\n/botoff status — অবস্থা দেখুন\n/botoff on — সঙ্গে সঙ্গে আবার চালু",
        threadID,
        event.messageID
      );
    }

    control.setGlobalMute(minutes);
    return control.sendUnrestricted(
      api,
      `🤫 Global Bot ${minutes} মিনিটের জন্য OFF করা হয়েছে। এই সময়ে কোনো DM-এ command reply যাবে না। সময় শেষ হলে নিজে থেকেই ON হবে।`,
      threadID,
      event.messageID
    );
  }
};
