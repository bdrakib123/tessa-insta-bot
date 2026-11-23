"use strict";

const { runMatch } = require("../../bot/utils/igPair");

module.exports = {
  config: {
    name: "findlove",
    aliases: ["matchmaker"],
    version: "2.0.0",
    author: "Hoon / Instagram port",
    countDown: 10,
    role: 0,
    shortDescription: "Find a random Instagram DM match",
    category: "fun",
    guide: "{pn} | {pn} @username / UID | reply"
  },

  onStart: async function ({ api, event, message, usersData, args }) {
    return runMatch({
      api,
      event,
      message,
      usersData,
      args,
      mode: "prs"
    });
  }
};
