const chalk = require("chalk");
const path = require("path");
const { log, createOraDots, getText } = global.utils;

module.exports = async function (api, createLine) {
  console.log(chalk.hex("#f5ab00")(createLine("DATABASE")));
  // Fresh JSON storage only. Facebook inbox/thread auto-sync is intentionally
  // removed; Instagram DM events create/update records as they arrive.
  const controller = require(path.join(__dirname, "..", "..", "database/controller/index.js"))(api);
  const { threadsData, usersData, dashBoardData, globalData } = controller;

  log.info("DATABASE", getText("loadData", "loadThreadDataSuccess", global.db.allThreadData.length));
  log.info("DATABASE", getText("loadData", "loadUserDataSuccess", global.db.allUserData.length));

  return {
    threadModel: null,
    userModel: null,
    dashBoardModel: null,
    globalModel: null,
    threadsData,
    usersData,
    dashBoardData,
    globalData,
    sequelize: null
  };
};
