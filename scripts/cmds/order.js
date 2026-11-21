module.exports = {
  config: {
    name: "order",
    aliases: [],
    version: "1.0",
    author: "Hoon",
    countDown: 15,
    role: 4,
    shortDescription: "Repeat text",
    longDescription: "Repeat text multiple times in one message",
    category: "utility",
  },

  onStart: async function ({ api, event, args, message }) {
    try {
      if (args.length < 2) {
        return message.reply(
          "Usage:\norder <count> <text>\norder list <count> <text>");
      }

      let isList = false;
      let count, text;

      // check if list mode
      if (args[0].toLowerCase() === "list") {
        isList = true;
        count = parseInt(args[1]);
        text = args.slice(2).join(" ");
      } else {
        count = parseInt(args[0]);
        text = args.slice(1).join(" ");
      }

      if (isNaN(count) || count <= 0) {
        return message.reply("Invalid number!");
      }

      if (!text) {
        return message.reply("Text missing!");
      }

      let result = "";

      for (let i = 1; i <= count; i++) {
        if (isList) {
          result += `${i}. ${text}\n`;
        } else {
          result += `${text}\n`;
        }
      }

      // Messenger limit safe (optional trim)
      if (result.length > 15000) {
        result = result.slice(0, 15000) + "\n...";
      }

      return message.reply(result.trim());

    } catch (err) {
      console.error(err);
      return message.reply("Error occurred!");
    }
  }
};
