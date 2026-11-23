const { getPrefix } = global.utils;
const { commands, aliases } = global.GoatBot;
const { hasCurrentUserPermission } = require("../utils/rolePermissions");

module.exports = {
  config: {
    name: "help",
    version: "2.2",
    author: "Hoon",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "View command list with beautiful pages"
    },
    longDescription: {
      en: "View command list with beautiful pages and interactive reply system"
    },
    category: "info",
    guide: {
      en: "help [page/command]"
    },
    priority: 1
  },

  onStart: async function ({ message, args, event, role }) {
    const { threadID } = event;
    const prefix = getPrefix(threadID);

    // =========================
    // COMMAND DETAILS
    // =========================
    if (args.length > 0 && isNaN(args[0])) {
      const commandName = args[0].toLowerCase();

      const command =
        commands.get(commandName) ||
        commands.get(aliases.get(commandName));

      if (!command) {
        return message.reply(
          `╭─────────────────────⭓\n` +
          `│ ✕ Command "${commandName}" not found.\n` +
          `╰─────────────────────⭓`
        );
      }

      const configCommand = command.config;

      const roleText = roleTextToString(
        configCommand.role
      );

      const longDescription =
        configCommand.longDescription?.en ||
        configCommand.shortDescription?.en ||
        "No description";

      const guideBody =
        configCommand.guide?.en ||
        "No guide available.";

      const usage = guideBody
        .replace(/{p}/g, prefix)
        .replace(/{n}/g, configCommand.name);

      const aliasesText =
        configCommand.aliases?.length
          ? configCommand.aliases.join(", ")
          : "None";

      const response =
        `╭─────────────────────⭓\n` +
        `│ ❀ 𝗖𝗢𝗠𝗠𝗔𝗡𝗗 𝗗𝗘𝗧𝗔𝗜𝗟𝗦 ❀\n` +
        `├─────────────────────⭗\n` +
        `│ 📁 Name: ${configCommand.name}\n` +
        `│ 🏷️ Aliases: ${aliasesText}\n` +
        `│ 📝 Description: ${longDescription}\n` +
        `│ 📘 Guide: ${usage}\n` +
        `│ 🛡️ Permission: ${roleText}\n` +
        `│ ⏳ Cooldown: ${configCommand.countDown || 0}s\n` +
        `├─────────────────────⭗\n` +
        `│ 🛠️ Owner & Support: HOON\n` +
        `│ 🌐 https://www.facebook.com/profile.php?id=77925985089\n` +
        `╰─────────────────────⭓`;

      return message.reply(response);
    }

    // =========================
    // HELP MENU
    // =========================
    const pageInput = args[0]
      ? parseInt(args[0])
      : 1;

    const { msg } = generateHelpMenu(
      prefix,
      event.senderID,
      event.threadID,
      pageInput
    );

    const helpMsg = await message.reply(msg);

    global.GoatBot.onReply.set(helpMsg.messageID, {
      commandName: this.config.name,
      messageID: helpMsg.messageID,
      role
    });

    // Auto remove after 80 seconds
    setTimeout(() => {
      message.unsend(helpMsg.messageID);
    }, 80000);
  },

  // =========================
  // REPLY NAVIGATION
  // =========================
  onReply: async function ({
    message,
    event,
    Reply
  }) {
    const { body, threadID } = event;
    const prefix = getPrefix(threadID);

    if (!body || isNaN(body)) return;

    const pageInput = parseInt(body);

    // Remove previous help message
    message.unsend(Reply.messageID);

    const { msg } = generateHelpMenu(
      prefix,
      event.senderID,
      event.threadID,
      pageInput
    );

    const helpMsg = await message.reply(msg);

    global.GoatBot.onReply.set(helpMsg.messageID, {
      commandName: this.config.name,
      messageID: helpMsg.messageID,
      role: Reply.role
    });

    // Auto remove after 80 seconds
    setTimeout(() => {
      message.unsend(helpMsg.messageID);
    }, 80000);
  }
};


// =====================================================
// GENERATE HELP MENU
// =====================================================

function generateHelpMenu(
  prefix,
  senderID,
  threadID,
  pageInput
) {
  const categories = {};

  // Build a permission-filtered command list.
  for (const [name, value] of commands) {
    if (!value?.config) continue;

    const commandRole = value.config.role ?? 0;
    if (
      commandRole > 0 &&
      !hasCurrentUserPermission(senderID, commandRole, threadID)
    ) {
      continue;
    }

    const category = value.config.category || "Uncategorized";
    if (!categories[category]) categories[category] = [];
    categories[category].push(name);
  }

  // Sort categories and command names for stable pagination.
  const categoryKeys = Object.keys(categories).sort((a, b) => a.localeCompare(b));
  const visibleCommands = [];

  for (const category of categoryKeys) {
    for (const name of categories[category].sort((a, b) => a.localeCompare(b))) {
      visibleCommands.push({ name, category });
    }
  }

  // Exactly 13 commands per page (not 13 categories).
  const itemsPerPage = 13;
  const totalPage = Math.max(1, Math.ceil(visibleCommands.length / itemsPerPage));

  let currentPage = parseInt(pageInput, 10) || 1;
  currentPage = Math.min(Math.max(currentPage, 1), totalPage);

  const startIdx = (currentPage - 1) * itemsPerPage;
  const pageCommands = visibleCommands.slice(startIdx, startIdx + itemsPerPage);

  let msg =
    `╭─────────────────────⭓\n` +
    `│ ❀ 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧 𝗦𝗬𝗦𝗧𝗘𝗠 𝗛𝗘𝗟𝗣 ❀\n` +
    `╰─────────────────────⭓\n`;

  let lastCategory = null;
  for (const item of pageCommands) {
    if (item.category !== lastCategory) {
      msg += `╭─✦ [ ${item.category.toUpperCase()} ]\n`;
      lastCategory = item.category;
    }
    msg += `│ ❀ ${item.name}\n`;
  }

  if (pageCommands.length) {
    msg += `╰─────────────────────⭗\n`;
  } else {
    msg += `│ No commands available on this page.\n`;
  }

  msg +=
    `╭─────────────────────⭓\n` +
    `│ 📊 Commands: ${visibleCommands.length}\n` +
    `│ 📄 Page: ${currentPage}/${totalPage}\n` +
    `│ 📚 This page: ${pageCommands.length}/${itemsPerPage}\n` +
    `│ 💡 Reply [Page Number]\n` +
    `│ 🔍 ${prefix}help <command>\n` +
    `├─────────────────────⭗\n` +
    `│ 🛠️ Owner & Support: HOON\n` +
    `│ 🌐 https://www.facebook.com/profile.php?id=77925985089\n` +
    `╰─────────────────────⭓`;

  return { msg, totalPage, currentPage };
}


// =====================================================
// ROLE TEXT
// =====================================================

function roleTextToString(roleText) {
  switch (roleText) {
    case 0:
      return "All Users";

    case 1:
      return "Group Admins";

    case 2:
      return "Bot Admin";

    case 3:
      return "Owner";

    default:
      return "Unknown";
  }
}
