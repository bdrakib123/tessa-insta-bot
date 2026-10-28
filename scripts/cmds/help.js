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
        `│ 🌐 https://www.facebook.com/profile.php?id=100054756955048\n` +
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
      message.unsend(
        helpMsg.messageID,
        event.threadID
      );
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
    message.unsend(
      Reply.messageID,
      event.threadID
    );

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
      message.unsend(
        helpMsg.messageID,
        event.threadID
      );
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

  // =========================
  // GROUP COMMANDS BY CATEGORY
  // =========================

  for (const [name, value] of commands) {
    if (!value?.config) continue;

    const commandRole =
      value.config.role ?? 0;

    // Hide commands the current user does not actually have permission for
    if (
      commandRole > 0 &&
      !hasCurrentUserPermission(
        senderID,
        commandRole,
        threadID
      )
    ) {
      continue;
    }

    const category =
      value.config.category ||
      "Uncategorized";

    if (!categories[category]) {
      categories[category] = [];
    }

    categories[category].push(name);
  }

  // =========================
  // SORT CATEGORIES
  // =========================

  const categoryKeys =
    Object.keys(categories).sort(
      (a, b) => a.localeCompare(b)
    );

  // =========================
  // 20 CATEGORIES PER PAGE
  // =========================

  const itemsPerPage = 20;

  const totalPage = Math.max(
    1,
    Math.ceil(
      categoryKeys.length /
      itemsPerPage
    )
  );

  // =========================
  // PAGE VALIDATION
  // =========================

  let currentPage =
    parseInt(pageInput) || 1;

  if (currentPage < 1) {
    currentPage = 1;
  }

  if (currentPage > totalPage) {
    currentPage = totalPage;
  }

  // =========================
  // HEADER
  // =========================

  let msg =
    `╭─────────────────────⭓\n` +
    `│ ❀ 𝗧𝗘𝗦𝗦𝗔 𝗕𝗢𝗧 𝗦𝗬𝗦𝗧𝗘𝗠 𝗛𝗘𝗟𝗣 ❀\n` +
    `╰─────────────────────⭓\n`;

  // =========================
  // CURRENT PAGE
  // =========================

  const startIdx =
    (currentPage - 1) *
    itemsPerPage;

  const endIdx =
    startIdx + itemsPerPage;

  const pageCategories =
    categoryKeys.slice(
      startIdx,
      endIdx
    );

  // =========================
  // CATEGORY LIST
  // =========================

  pageCategories.forEach(
    (category, categoryIndex) => {
      msg +=
        `╭─✦ [ ${category.toUpperCase()} ]\n`;

      const sortedCmds =
        [...categories[category]].sort(
          (a, b) => a.localeCompare(b)
        );

      // 3 commands per row
      for (
        let i = 0;
        i < sortedCmds.length;
        i += 3
      ) {
        const chunk =
          sortedCmds
            .slice(i, i + 3)
            .map(cmd => `❀ ${cmd}`);

        msg +=
          `│ ${chunk.join("  ")}\n`;
      }

      msg +=
        `╰─────────────────────⭗\n`;
    }
  );

  // =========================
  // FOOTER
  // =========================

  msg +=
    `╭─────────────────────⭓\n` +
    `│ 📊 Commands: ${commands.size}\n` +
    `│ 📄 Page: ${currentPage}/${totalPage}\n` +
    `│ 💡 Reply [Page Number]\n` +
    `│ 🔍 ${prefix}help <command>\n` +
    `├─────────────────────⭗\n` +
    `│ 🛠️ Owner & Support: HOON\n` +
    `│ 🌐 https://www.facebook.com/profile.php?id=100054756955048\n` +
`│ 👑 Admin: https://www.facebook.com/profile.php?id=61594130502179\n` +
    `╰─────────────────────⭓`;

  return {
    msg,
    totalPage,
    currentPage
  };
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
