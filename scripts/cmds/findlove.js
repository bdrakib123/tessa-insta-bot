"use strict";
const { runMatch } = require("../../bot/utils/igPair");
module.exports = {
  config: {
    name: "findlove",
    aliases: ["matchmaker"],
    version: "2.0.0",
    author: "Hoon / Instagram port",
    role: 0,
    countDown: 5,
    category: "love",
    shortDescription: "Create a fun Instagram DM love-match card",
    guide: "{pn} [reply | UID | @username]"
  },
  onStart: async function ({ api, message, event, usersData, args }) {
    return runMatch({ api, message, event, usersData, args, mode: "love" });
  }
};