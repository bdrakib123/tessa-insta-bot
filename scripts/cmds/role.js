module.exports = {
  config: {
    name: "role",
    version: "1.3",
    author: "Hoon",
    countDown: 5,
    role: 0,
    shortDescription: "Role অনুযায়ী command দেখুন",
    longDescription: "Role 0 থেকে Role 5 অনুযায়ী command file-এর তালিকা দেখায়",
    category: "system",
    guide: {
      en: "{pn} <0|1|2|3|4|5>\\nExample: {pn} 5"
    }
  },

  onStart: async function ({ message, args }) {
    const selectedRole = Number(args[0]);

    if (![0, 1, 2, 3, 4, 5].includes(selectedRole)) {
      return message.reply(
        "╭─「 ROLE COMMANDS 」\\n" +
        "│ role 0 → Role 0 commands\\n" +
        "│ role 1 → Role 1 commands\\n" +
        "│ role 2 → Role 2 commands\\n" +
        "│ role 3 → Role 3 commands\\n" +
        "│ role 4 → Role 4 commands\\n" +
        "│ role 5 → Role 5 commands\\n" +
        "╰───────────────"
      );
    }

    // Use the live command registry. Requiring every file and clearing its
    // require.cache can re-run module side effects and disrupt loaded commands.
    const registry = global.GoatBot && global.GoatBot.commands;
    if (!registry || typeof registry.values !== "function") {
      return message.reply("❌ Command registry এখনো প্রস্তুত হয়নি।");
    }

    const commands = [];
    for (const command of registry.values()) {
      if (!command || !command.config) continue;

      const roleConfig = command.config.role;
      const commandRole = typeof roleConfig === "number"
        ? roleConfig
        : roleConfig && typeof roleConfig === "object"
          ? Number(roleConfig.onStart ?? 0)
          : 0;

      if (commandRole === selectedRole) {
        commands.push({
          name: String(command.config.name || "unknown"),
          file: command.__filename
            ? String(command.__filename).split(/[\\\\/]/).pop()
            : String(command.config.name || "unknown") + ".js"
        });
      }
    }

    if (commands.length === 0) {
      return message.reply(
        `❌ Role ${selectedRole}-এ কোনো command পাওয়া যায়নি।`
      );
    }

    commands.sort((a, b) => a.name.localeCompare(b.name));

    let msg = `╭─「 ROLE ${selectedRole} COMMANDS 」\\n`;
    msg += `│ Total: ${commands.length}\\n`;
    msg += `├───────────────\\n`;

    commands.forEach((cmd, index) => {
      msg += `│ ${index + 1}. ${cmd.name} → ${cmd.file}\\n`;
    });

    msg += "╰───────────────";
    return message.reply(msg);
  }
};
