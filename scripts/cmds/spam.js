module.exports = {
  config: {
    name: "spam",
    version: "1.2",
    author: "Hoon",
    countDown: 30,
    role: 5,
    shortDescription: {
      en: "Spam text message"
    },
    longDescription: {
      en: "Send same message multiple times"
    },
    category: "utility",
    guide: {
      en: "{pn} <count> <text>"
    }
  },

  onStart: async function ({ api, event, args, message }) {
    const count = parseInt(args[0]);

    if (!count || count < 1) {
      return message.reply(
        "⚠️ | ব্যবহার:\nspam <সংখ্যা> <টেক্সট>\n\nউদাহরণ:\nspam 10 Hello"
      );
    }

    if (count > 10) {
      return message.reply("⚠️ | একবারে সর্বোচ্চ 10 বার পাঠানো যাবে।");
    }

    const text = args.slice(1).join(" ");

    if (!text) {
      return message.reply("⚠️ | স্প্যাম করার জন্য টেক্সট লিখুন।");
    }

    for (let i = 0; i < count; i++) {
      await api.sendMessage(text, event.threadID);
      if (i < count - 1) await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
};
