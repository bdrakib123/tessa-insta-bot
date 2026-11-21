const axios = require("axios");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

module.exports = {
  config: {
    name: "load",
    aliases: ["loadcmd"],
    version: "6.0",
    author: "Hoon",
    role: 4,
    shortDescription: "Install or update command",
    longDescription: "Install command from reply code, GitHub, raw URL or direct code.",
    category: "Bot account",
    guide: {
      en: "Reply to code/link and use: load <commandName>"
    }
  },

  onStart: async function ({ api, event, args, message }) {
    const { messageReply, threadID, messageID } = event;

    const name = args[0]?.trim();

    if (!name) {
      return message.reply(
        "❌ Command name missing.\n\n" +
        "Reply to code and use:\n" +
        "load edc");
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
      return message.reply(
        "❌ Invalid command name.");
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
      return message.reply(
        "❌ No code or link found.\n\n" +
        `Reply to JavaScript code and use:\nload ${name}`);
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
          return message.reply(
            "❌ This is a GitHub webpage link.\n\n" +
            "Use a GitHub file link like:\n" +
            "https://github.com/user/repo/blob/main/test.js");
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
            return message.reply(
              "❌ Cannot extract Google Docs ID.");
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
          return message.reply(
            "❌ The link returned an HTML webpage, not JavaScript code.\n\n" +
            "Use the GitHub file link (/blob/) or raw.githubusercontent.com link.");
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
        return message.reply(
          "❌ Empty or invalid code.");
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

        return message.reply(
          "❌ JavaScript syntax error:\n\n" +
          errorText.slice(0, 1800));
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

      return message.reply(
        existed
          ? `✅ Command updated!\n\n` +
            `📦 ${name}.js\n` +
            `🔄 Old version replaced.\n` +
            `🔍 Syntax valid.\n\n` +
            `🔄 Restart bot to load it.`
          : `✅ Command installed!\n\n` +
            `📦 ${name}.js\n` +
            `🔍 Syntax valid.\n\n` +
            `🔄 Restart bot to load it.`);

    } catch (error) {
      console.error("[LOAD ERROR]", error);

      if (fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath);
        } catch {}
      }

      return message.reply(
        "❌ Failed to install command.\n\n" +
        `Reason: ${error.message || "Unknown error"}`);
    }
  }
};
