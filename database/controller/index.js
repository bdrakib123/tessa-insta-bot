const { graphQlQueryToJson } = require("graphql-query-to-json");
const ora = require("ora");
const { log, getText } = global.utils;
const { config } = global.GoatBot;
const databaseType = config.database.type;

// with add null if not found data
function fakeGraphql(query, data, obj = {}) {
	if (typeof query != "string" && typeof query != "object")
		throw new Error(`The "query" argument must be of type string or object, got ${typeof query}`);
	if (query == "{}" || !data)
		return data;
	if (typeof query == "string")
		query = graphQlQueryToJson(query).query;
	const keys = query ? Object.keys(query) : [];
	for (const key of keys) {
		if (typeof query[key] === 'object') {
			if (!Array.isArray(data[key]))
				obj[key] = data.hasOwnProperty(key) ? fakeGraphql(query[key], data[key] || {}, obj[key]) : null;
			else
				obj[key] = data.hasOwnProperty(key) ? data[key].map(item => fakeGraphql(query[key], item, {})) : null;
		}
		else
			obj[key] = data.hasOwnProperty(key) ? data[key] : null;
	}
	return obj;
	// i don't know why but it's working by Copilot suggestion :)
}

module.exports = async function (api) {
	var threadModel, userModel, dashBoardModel, globalModel, noteModel, sequelize = null;
        var postgresSpamModel = null;
        var postgresSpamEventModel = null;
        var postgresSequelize = null;
	switch (databaseType) {
		case "mongodb": {
			const spin = ora({
				text: getText('indexController', 'connectingMongoDB'),
				spinner: {
					interval: 80,
					frames: [
						'⠋', '⠙', '⠹',
						'⠸', '⠼', '⠴',
						'⠦', '⠧', '⠇',
						'⠏'
					]
				}
			});
			const defaultClearLine = process.stderr.clearLine;
			process.stderr.clearLine = function () { };
			spin.start();
			try {
				var { threadModel, userModel, dashBoardModel, globalModel, noteModel } = await require("../connectDB/connectMongoDB.js")(config.database.uriMongodb);
				spin.stop();
				process.stderr.clearLine = defaultClearLine;
				log.info("MONGODB", getText("indexController", "connectMongoDBSuccess"));
                                console.log("[NOTE-DEBUG] MongoDB noteModel =", !!noteModel);
                                console.log("[NOTE-DEBUG] MongoDB noteModel name =", noteModel?.modelName || "undefined");
			}
			catch (err) {
				spin.stop();
				process.stderr.clearLine = defaultClearLine;
				log.err("MONGODB", getText("indexController", "connectMongoDBError"), err);
				process.exit();
			}
			break;
		}
		case "sqlite": {
			const spin = ora({
				text: getText('indexController', 'connectingMySQL'),
				spinner: {
					interval: 80,
					frames: [
						'⠋', '⠙', '⠹',
						'⠸', '⠼', '⠴',
						'⠦', '⠧', '⠇',
						'⠏'
					]
				}
			});
			const defaultClearLine = process.stderr.clearLine;
			process.stderr.clearLine = function () { };
			spin.start();
			try {
				var { threadModel, userModel, dashBoardModel, globalModel, spamModel, sequelize } = await require("../connectDB/connectSqlite.js")();
				process.stderr.clearLine = defaultClearLine;
				spin.stop();
				log.info("SQLITE", getText("indexController", "connectMySQLSuccess"));
			}
			catch (err) {
				process.stderr.clearLine = defaultClearLine;
				spin.stop();
				log.err("SQLITE", getText("indexController", "connectMySQLError"), err);
				process.exit();
			}
			break;
		}
            case "postgresql": {
                    const spin = ora({
                            text: "Connecting PostgreSQL...",
                            spinner: "dots"
                    }).start();

                    try {
                            const uriPostgresql =
                                    String(config.database.uriPostgresql || "").trim();

                            if (!uriPostgresql) {
                                    throw new Error(
                                            "PostgreSQL URI is missing in config.json."
                                    );
                            }

                            var {
                                    threadModel,
                                    userModel,
                                    dashBoardModel,
                                    globalModel,
                                    spamModel,
                                    sequelize
                            } = await require("../connectDB/connectPostgreSQL.js")(uriPostgresql);

                            spin.succeed("PostgreSQL connected successfully.");
                            log.info("POSTGRESQL", "PostgreSQL database connected successfully.");
                    }
                    catch (err) {
                            spin.fail("PostgreSQL connection failed.");
                            log.err("POSTGRESQL", "PostgreSQL connection error", err);
                            process.exit();
                    }

                    break;
            }
            default:
			break;
	}

	// PostgreSQL runs alongside MongoDB.
// PostgreSQL stores ONLY spam statistics.
        if (databaseType === "mongodb") {
                const uriPostgresql =
                        String(config.database.uriPostgresql || "").trim();

                if (uriPostgresql) {
                        const pgSpin = ora({
                                text: "Connecting PostgreSQL (spam)...",
                                spinner: "dots"
                        }).start();

                        try {
                                const pgDatabase =
                                        await require("../connectDB/connectPostgreSQL.js")(
                                                uriPostgresql,
                                                { spamOnly: true }
                                        );

                                postgresSpamModel = pgDatabase.spamModel;
                                postgresSpamEventModel = pgDatabase.spamEventModel;
                                postgresSequelize = pgDatabase.sequelize;


                                pgSpin.stop();
                                log.info(
                                        "POSTGRESQL",
                                        "╭─「 🟢 SPAM DATABASE ONLINE 」\n│ ✅ PostgreSQL connected successfully."
                                );
                        }
                        catch (err) {
                                pgSpin.fail(
                                        "PostgreSQL spam database connection failed."
                                );

                                log.err(
                                        "POSTGRESQL",
                                        "PostgreSQL spam database connection error",
                                        err
                                );

                                // MongoDB continues even if PostgreSQL fails.
                                postgresSpamModel = null;
                                postgresSequelize = null;
                        }
                }
        }

        const threadsData = await require("./threadsData.js")(databaseType, threadModel, api, fakeGraphql);
	const usersData = await require("./usersData.js")(databaseType, userModel, api, fakeGraphql);
	const dashBoardData = await require("./dashBoardData.js")(databaseType, dashBoardModel, fakeGraphql);
	const globalData = await require("./globalData.js")(databaseType, globalModel, fakeGraphql);

	global.db = {
		...global.db,
		threadModel,
		userModel,
		dashBoardModel,
		globalModel,
		noteModel,
  spamModel: postgresSpamModel,
                spamEventModel: postgresSpamEventModel,
		threadsData,
		usersData,
		dashBoardData,
		globalData,
		sequelize,
                postgresSequelize
	};
        if (postgresSpamModel) {
                const spamTracker = require("../../scripts/utils/spamTracker");

                spamTracker.setModel(postgresSpamModel);

                if (postgresSpamEventModel)
                        spamTracker.setEventModel(postgresSpamEventModel);
        }

	return {
		threadModel,
		userModel,
		dashBoardModel,
		globalModel,
                spamModel,
		threadsData,
		usersData,
		dashBoardData,
		globalData,
		sequelize,
		databaseType
	};
};
