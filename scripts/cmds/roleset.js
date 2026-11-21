const fs = require("fs");
const path = require("path");

module.exports = {
	config: {
		name: "roleset",
		version: "1.0",
		author: "Hoon",
		countDown: 5,
		role: 5,
		shortDescription: {
			en: "Change command role"
		},
		longDescription: {
			en: "Change role of any command"
		},
		category: "owner",
		guide: {
			en: "{pn} <0|1|2|3|4|5> <command>"
		}
	},

	onStart: async function ({ message, args }) {
		if (args.length < 2)
			return message.reply("Usage:\nroleset <0|1|2|3|4|5> <command>");

		const role = Number(args[0]);

		if (!Number.isInteger(role) || role < 0 || role > 5)
			return message.reply("Role must be between 0 and 5.");

		const commandName = String(args[1]).toLowerCase();
		if (!/^[a-z0-9_-]+$/.test(commandName))
			return message.reply("Invalid command name.");

		const filePath = path.resolve(__dirname, `${commandName}.js`);
		if (path.dirname(filePath) !== path.resolve(__dirname))
			return message.reply("Invalid command path.");

		if (!fs.existsSync(filePath))
			return message.reply(`Command "${commandName}" not found.`);

		let code = fs.readFileSync(filePath, "utf8");

		const roleRegex = /(role\s*:\s*)(\d+)/;

		if (!roleRegex.test(code))
			return message.reply("This command has no 'role' property.");

		code = code.replace(roleRegex, `$1${role}`);

		fs.writeFileSync(filePath, code);

		// Reload command
		try {
			delete require.cache[require.resolve(filePath)];

			global.GoatBot.commands.delete(commandName);

			const cmd = require(filePath);

			global.GoatBot.commands.set(cmd.config.name, cmd);

			return message.reply(
				`✅ Successfully updated "${commandName}"\nRole: ${role}`
			);
		}
		catch (e) {
			return message.reply(
				`Role updated to ${role}, but failed to reload.\nRestart the bot.\n\n${e.message}`
			);
		}
	}
};
