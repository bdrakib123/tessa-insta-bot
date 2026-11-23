const { runMatch } = require("../../bot/utils/igPair");

module.exports = {
  config: {
    name: "pair",
    aliases: ["pr"],
    version: "2.0",
    author: "Hoon",
    role: 0,
    countDown: 5,
    category: "love",
    guide: "{pn} [reply | UID | @username]"
  },

  onStart: async function ({ api, message, event, usersData, args }) {
    return runMatch({ api, message, event, usersData, args, mode: "pair" });
  }
};
