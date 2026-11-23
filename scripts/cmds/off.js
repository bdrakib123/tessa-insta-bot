const control = require("../utils/outgoingControl");

module.exports = {
  config: {
    name: "off",
    version: "2.0",
    author: "Hoon",
    role: 2,
    countDown: 5,
    shortDescription: "শুধু বর্তমান DM thread-এ বটকে কিছু সময়ের জন্য ঘুম পাড়ান",
    category: "System"
  },

  onLoad({ api }) {
    control.install(api);
  },

  async onStart({ api, event, args }) {
    const threadID = String(event.threadID);
    const action = String(args[0] || "").toLowerCase();

    if (["on", "wake", "0"].includes(action)) {
      control.setThreadSleep(threadID, 0);
      // setThreadSleep(0) is not used for waking; overwrite the stored deadline.
      const data = global.__OUTGOING_CONTROL_STATE__;
      if (data?.sleepingThreads) delete data.sleepingThreads[threadID];
      return control.sendUnrestricted(
        api,
        "🟢 এই DM thread-এ Bot আবার ON করা হয়েছে।",
        threadID,
        event.messageID
      );
    }

    if (action === "status") {
      const status = control.getThreadSleep(threadID);
      const text = status.remainingMs > 0
        ? `😴 এই DM thread-এ Bot OFF আছে। আর প্রায় ${Math.ceil(status.remainingMs / 60000)} মিনিট ঘুমাবে।`
        : "🟢 এই DM thread-এ Bot স্বাভাবিকভাবে ON আছে।";
      return control.sendUnrestricted(api, text, threadID, event.messageID);
    }

    const minutes = action ? Number(action) : 5;
    if (!Number.isInteger(minutes) || minutes <= 0) {
      return control.sendUnrestricted(
        api,
        "ব্যবহার:\n/off — ৫ মিনিটের জন্য এই DM বন্ধ\n/off 10 — ১০ মিনিট\n/off status — অবস্থা\n/off on — এখনই চালু",
        threadID,
        event.messageID
      );
    }

    control.setThreadSleep(threadID, minutes);
    return control.sendUnrestricted(
      api,
      `😴 এই DM thread-এ Bot ${minutes} মিনিটের জন্য OFF করা হয়েছে। অন্য DM thread-গুলো স্বাভাবিকভাবে চলবে। সময় শেষ হলে নিজে থেকেই ON হবে।`,
      threadID,
      event.messageID
    );
  }
};
