const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "role",
    version: "1.2",
    author: "Rakib",
    countDown: 5,
    role: 0,
    shortDescription: "Role অনুযায়ী command দেখুন",
    longDescription: "Role 0 থেকে Role 5 অনুযায়ী command file-এর তালিকা দেখায়",
    category: "system",
    guide: {
      en: "{pn} <0|1|2|3|4|5>\nExample: {pn} 5"
    }
  },

  onStart: async function ({ message, args }) {
    const selectedRole = Number(args[0]);

    // Role 0 - 5 only
    if (![0, 1, 2, 3, 4, 5].includes(selectedRole)) {
      return message.reply(
        "╭─「 ROLE COMMANDS 」\n" +
        "│ role 0 → Role 0 commands\n" +
        "│ role 1 → Role 1 commands\n" +
        "│ role 2 → Role 2 commands\n" +
        "│ role 3 → Role 3 commands\n" +
        "│ role 4 → Role 4 commands\n" +
        "│ role 5 → Role 5 commands\n" +
        "╰───────────────"
      );
    }

    try {
      const cmdsPath = __dirname;

      const files = fs
        .readdirSync(cmdsPath)
        .filter(file => file.endsWith(".js") && file !== "role.js");

      const commands = [];

      for (const file of files) {
        try {
          const filePath = path.join(cmdsPath, file);

          // Remove cache and load fresh command config
          delete require.cache[require.resolve(filePath)];

          const command = require(filePath);

          if (
            command &&
            command.config &&
            Number(command.config.role) === selectedRole
          ) {
            commands.push({
              name: command.config.name || file.replace(".js", ""),
              file
            });
          }
        } catch (err) {
          // Skip commands that fail to load
        }
      }

      if (commands.length === 0) {
        return message.reply(
          `❌ Role ${selectedRole}-এ কোনো command পাওয়া যায়নি।`
        );
      }

      commands.sort((a, b) =>
        a.name.localeCompare(b.name)
      );

      let msg = `╭─「 ROLE ${selectedRole} COMMANDS 」\n`;
      msg += `│ Total: ${commands.length}\n`;
      msg += `├───────────────\n`;

      commands.forEach((cmd, index) => {
        msg += `│ ${index + 1}. ${cmd.name} → ${cmd.file}\n`;
      });

      msg += `╰───────────────`;

      return message.reply(msg);

    } catch (error) {
      console.error("Role command error:", error);

      return message.reply(
        `❌ Role commands load করতে সমস্যা হয়েছে:\n${error.message}`
      );
    }
  }
};
