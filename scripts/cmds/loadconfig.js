const fs = require("fs-extra");

module.exports = {
	config: {
		name: "loadconfig",
		aliases: ["loadcf"],
		version: "1.4",
		author: "NTKhang",
		countDown: 5,
		role: 2,
		description: {
			vi: "Load lại config của bot",
			en: "Reload config of bot"
		},
		category: "owner",
		guide: "{pn}"
	},

	langs: {
		vi: {
			success: "Config đã được load lại thành công"
		},
		en: {
			success: "Config has been reloaded successfully"
		}
	},

	onStart: async function ({ message, getLang }) {
		const nextConfig = fs.readJsonSync(global.client.dirConfig);
		const loggedInOwnerID = String(global.InstaBot?.userID || "");
		const ownerIDs = Array.isArray(nextConfig.ownerBot) ? nextConfig.ownerBot.map(String) : [];
		if (loggedInOwnerID) nextConfig.ownerBot = [...new Set([...ownerIDs, loggedInOwnerID])];
		global.GoatBot.config = nextConfig;
		global.GoatBot.configCommands = fs.readJsonSync(global.client.dirConfigCommands);
		message.reply(getLang("success"));
	}
};