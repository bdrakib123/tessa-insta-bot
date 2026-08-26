const axios = require("axios");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

module.exports = {
  config: {
    name: "load",
    aliases: ["loadcmd"],
    version: "6.0",
    author: "Rakib",
    role: 4,
    shortDescription: "Install or update command",
    longDescription: "Install command from reply code, GitHub, raw URL or direct code.",
    category: "Bot account",
    guide: {
      en: "Reply to code/link and use: load <commandName>"
    }
  },

  onStart: async function ({ api, event, args }) {
    const { messageReply, threadID, messageID } = event;

    const name = args[0]?.trim();

    if (!name) {
      return api.sendMessage(
        "❌ Command name missing.\n\n" +
        "Reply to code and use:\n" +
        "load edc",
        threadID,
        messageID
      );
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
      return api.sendMessage(
        "❌ Invalid command name.",
        threadID,
        messageID
      );
    }

    const savePath = path.join(__dirname, `${name}.js`);
    const tempPath = path.join(
      __dirname,
      `.${name}_${Date.now()}.tmp.js`
    );

    let source = "";

    // =========================
    // REPLY HAS PRIORITY
    // =========================
    if (messageReply && typeof messageReply.body === "string") {
      source = messageReply.body.trim();
    }

    // =========================
    // DIRECT MODE
    // load edc <code/link>
    // =========================
    if (!source && args.length > 1) {
      source = args.slice(1).join(" ").trim();
    }

    if (!source) {
      return api.sendMessage(
        "❌ No code or link found.\n\n" +
        `Reply to JavaScript code and use:\nload ${name}`,
        threadID,
        messageID
      );
    }

    let code = source;

    try {
      /*
       * IMPORTANT:
       * Only treat the source as URL when the ENTIRE
       * source is a URL.
       *
       * This prevents URLs inside JavaScript code
       * from being downloaded accidentally.
       */
      const isOnlyUrl = /^https?:\/\/[^\s]+$/i.test(source);

      if (isOnlyUrl) {
        let fetchUrl = source.replace(/[),.;]+$/, "");

        // =========================
        // GITHUB BLOB → RAW
        // =========================
        if (
          fetchUrl.includes("github.com") &&
          fetchUrl.includes("/blob/")
        ) {
          fetchUrl = fetchUrl
            .replace(
              "https://github.com/",
              "https://raw.githubusercontent.com/"
            )
            .replace("/blob/", "/");
        }

        // =========================
        // GITHUB RAW
        // =========================
        else if (
          fetchUrl.includes("github.com") &&
          !fetchUrl.includes("raw.githubusercontent.com")
        ) {
          return api.sendMessage(
            "❌ This is a GitHub webpage link.\n\n" +
            "Use a GitHub file link like:\n" +
            "https://github.com/user/repo/blob/main/test.js",
            threadID,
            messageID
          );
        }

        // =========================
        // PASTEBIN
        // =========================
        if (
          fetchUrl.includes("pastebin.com/") &&
          !fetchUrl.includes("/raw/")
        ) {
          const id = fetchUrl.split("/").pop();
          fetchUrl = `https://pastebin.com/raw/${id}`;
        }

        // =========================
        // RENTRY
        // =========================
        if (
          fetchUrl.includes("rentry.co/") &&
          !fetchUrl.endsWith("/raw")
        ) {
          fetchUrl = fetchUrl.replace(/\/$/, "") + "/raw";
        }

        // =========================
        // GOOGLE DOCS
        // =========================
        if (fetchUrl.includes("docs.google.com/document")) {
          const match = fetchUrl.match(
            /\/d\/([a-zA-Z0-9-_]+)/
          );

          if (!match) {
            return api.sendMessage(
              "❌ Cannot extract Google Docs ID.",
              threadID,
              messageID
            );
          }

          fetchUrl =
            `https://docs.google.com/document/d/${match[1]}/export?format=txt`;
        }

        const response = await axios.get(fetchUrl, {
          responseType: "text",
          timeout: 20000,
          maxRedirects: 5,
          maxContentLength: 2 * 1024 * 1024,
          headers: {
            "User-Agent": "Tessa-LOAD/6.0"
          }
        });

        code = String(response.data || "").trim();

        // =========================
        // HTML DETECTION
        // =========================
        if (
          /^<!doctype html/i.test(code) ||
          /^<html[\s>]/i.test(code) ||
          /^<!DOCTYPE html>/i.test(code)
        ) {
          return api.sendMessage(
            "❌ The link returned an HTML webpage, not JavaScript code.\n\n" +
            "Use the GitHub file link (/blob/) or raw.githubusercontent.com link.",
            threadID,
            messageID
          );
        }
      }

      // =========================
      // REMOVE MARKDOWN FENCE
      // =========================
      code = code
        .replace(/^```(?:js|javascript)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      if (!code || code.length < 5) {
        return api.sendMessage(
          "❌ Empty or invalid code.",
          threadID,
          messageID
        );
      }

      // =========================
      // WRITE TEMP JS
      // =========================
      fs.writeFileSync(
        tempPath,
        code,
        "utf8"
      );

      // =========================
      // SYNTAX CHECK
      // =========================
      try {
        execFileSync(
          process.execPath,
          ["--check", tempPath],
          {
            stdio: "pipe",
            timeout: 10000
          }
        );
      } catch (e) {
        if (fs.existsSync(tempPath)) {
          fs.unlinkSync(tempPath);
        }

        const errorText = e.stderr
          ? e.stderr.toString()
          : e.message;

        return api.sendMessage(
          "❌ JavaScript syntax error:\n\n" +
          errorText.slice(0, 1800),
          threadID,
          messageID
        );
      }

      // =========================
      // REPLACE OLD COMMAND
      // =========================
      const existed = fs.existsSync(savePath);

      if (existed) {
        fs.unlinkSync(savePath);
      }

      fs.renameSync(
        tempPath,
        savePath
      );

      return api.sendMessage(
        existed
          ? `✅ Command updated!\n\n` +
            `📦 ${name}.js\n` +
            `🔄 Old version replaced.\n` +
            `🔍 Syntax valid.\n\n` +
            `🔄 Restart bot to load it.`
          : `✅ Command installed!\n\n` +
            `📦 ${name}.js\n` +
            `🔍 Syntax valid.\n\n` +
            `🔄 Restart bot to load it.`,
        threadID,
        messageID
      );

    } catch (error) {
      console.error("[LOAD ERROR]", error);

      if (fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath);
        } catch {}
      }

      return api.sendMessage(
        "❌ Failed to install command.\n\n" +
        `Reason: ${error.message || "Unknown error"}`,
        threadID,
        messageID
      );
    }
  }
};
