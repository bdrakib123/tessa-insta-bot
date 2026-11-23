"use strict";
const { runMatch } = require("../../bot/utils/igPair");
module.exports = {
  config: { name: "findpair", aliases: ["pairfinder"], version: "2.0.0", author: "Hoon / Instagram port", role: 0, countDown: 5, category: "love", shortDescription: "Create an Instagram DM pair card", guide: "{pn} [reply | UID | @username] [background ID]" },
  onStart: async function ({ api, message, event, usersData, args }) {
    return runMatch({ api, message, event, usersData, args, mode: "pair" });
  }
};