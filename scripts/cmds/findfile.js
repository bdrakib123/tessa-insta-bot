const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "findfile",
    version: "6.0",
    author: "Rakib",
    countDown: 5,
    role: 2,
    category: "owner",
    guide: "{pn} <text>"
  },

  onStart: async function ({ message, event, args }) {
    if (!args[0]) {
      return message.reply(
        "❌ | Please enter text to search.\n\nExample:\nfindfile rakibApi"
      );
    }

    const searchText = args.join(" ");
    const rootDir = process.cwd();
    const results = [];

    function scan(dir) {
      let files;

      try {
        files = fs.readdirSync(dir);
      } catch {
        return;
      }

      for (const file of files) {
        const fullPath = path.join(dir, file);

        if (
          file === "node_modules" ||
          fullPath.includes(`${path.sep}node_modules${path.sep}`)
        ) {
          continue;
        }

        let stat;

        try {
          stat = fs.statSync(fullPath);
        } catch {
          continue;
        }

        if (stat.isDirectory()) {
          scan(fullPath);
          continue;
        }

        if (!file.endsWith(".js")) continue;

        try {
          const content = fs.readFileSync(fullPath, "utf8");
          const lines = content.split("\n");

          lines.forEach((line, index) => {
            if (line.includes(searchText)) {
              results.push({
                file: path.relative(rootDir, fullPath),
                line: index + 1
              });
            }
          });
        } catch {}
      }
    }

    scan(rootDir);

    if (results.length === 0) {
      return message.reply(
        `❌ | "${searchText}" not found in any file.`
      );
    }

    const limit = 20;
    const totalPages = Math.ceil(results.length / limit);

    function makePage(page) {
      const start = (page - 1) * limit;
      const chunk = results.slice(start, start + limit);

      let msg =
        `🔎 Search result for: ${searchText}\n` +
        `📊 Total found: ${results.length}\n` +
        `📄 Page: ${page}/${totalPages}\n` +
        `━━━━━━━━━━━━━━━━━━\n\n`;

      chunk.forEach((r, i) => {
        msg += `${start + i + 1}. 📄 ${r.file}\n`;
        msg += `   📍 Line: ${r.line}\n\n`;
      });

      msg += `━━━━━━━━━━━━━━━━━━\n`;

      if (page < totalPages) {
        msg += `💬 Reply: next / n\n`;
        msg += `🔢 Or reply with page number`;
      } else {
        msg += `✅ End of search results.`;
      }

      return msg;
    }

    // FIRST PAGE
    const firstMsg = await message.reply(makePage(1));

    if (totalPages > 1) {
      global.GoatBot.onReply.set(firstMsg.messageID, {
        commandName: this.config.name,
        messageID: firstMsg.messageID,
        author: event.senderID,
        results,
        searchText,
        page: 1,
        limit,
        totalPages
      });
    }
  },

  onReply: async function ({ message, event, Reply }) {
    const body = String(event.body || "")
      .trim()
      .toLowerCase();

    // Only original user
    if (String(event.senderID) !== String(Reply.author)) {
      return;
    }

    let page;

    // next / n
    if (body === "next" || body === "n") {
      page = Reply.page + 1;
    }

    // Direct page number
    else if (/^\d+$/.test(body)) {
      page = parseInt(body, 10);
    }

    else {
      return;
    }

    // Invalid page
    if (page < 1 || page > Reply.totalPages) {
      return message.reply(
        `❌ | Invalid page.\n📄 Available pages: 1-${Reply.totalPages}`
      );
    }

    // DELETE OLD PAGE
    try {
      await message.unsend(
        Reply.messageID,
        event.threadID
      );
    } catch (err) {
      console.error(
        "[FINDFILE] Unsend failed:",
        err
      );
    }

    // DELETE OLD REPLY LISTENER
    global.GoatBot.onReply.delete(
      Reply.messageID
    );

    // CREATE NEW PAGE
    const start = (page - 1) * Reply.limit;
    const chunk = Reply.results.slice(
      start,
      start + Reply.limit
    );

    let msg =
      `🔎 Search result for: ${Reply.searchText}\n` +
      `📊 Total found: ${Reply.results.length}\n` +
      `📄 Page: ${page}/${Reply.totalPages}\n` +
      `━━━━━━━━━━━━━━━━━━\n\n`;

    chunk.forEach((r, i) => {
      msg += `${start + i + 1}. 📄 ${r.file}\n`;
      msg += `   📍 Line: ${r.line}\n\n`;
    });

    msg += `━━━━━━━━━━━━━━━━━━\n`;

    if (page < Reply.totalPages) {
      msg += `💬 Reply: next / n\n`;
      msg += `🔢 Or reply with page number`;
    } else {
      msg += `✅ End of search results.`;
    }

    // SEND NEW PAGE
    const newMsg = await message.reply(msg);

    // REGISTER NEW REPLY
    if (page < Reply.totalPages) {
      global.GoatBot.onReply.set(newMsg.messageID, {
        commandName: this.config.name,
        messageID: newMsg.messageID,
        author: Reply.author,
        results: Reply.results,
        searchText: Reply.searchText,
        page,
        limit: Reply.limit,
        totalPages: Reply.totalPages
      });
    }
  }
};
