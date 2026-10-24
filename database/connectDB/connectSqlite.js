module.exports = async function () {
	const { Sequelize } = require("sequelize");
	const path = __dirname + "/../data/data.sqlite";
	const sequelize = new Sequelize({
		dialect: "sqlite",
		host: path,
		logging: false
	});

	const threadModel = require("../models/sqlite/thread.js")(sequelize);
	const userModel = require("../models/sqlite/user.js")(sequelize);
	const dashBoardModel = require("../models/sqlite/userDashBoard.js")(sequelize);
	const globalModel = require("../models/sqlite/global.js")(sequelize);
     const noteModel = require("../models/sqlite/note.js")(sequelize);
     const spamModel = require("../models/sqlite/spam.js")(sequelize);

	await sequelize.sync({ force: false });
        await spamModel.sync({ force: false });
        require("../../scripts/utils/spamTracker").setModel(spamModel);

	return {
		threadModel,
		userModel,
		dashBoardModel,
		globalModel,
		noteModel,
                spamModel,
		sequelize
	};
};