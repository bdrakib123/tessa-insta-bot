const axios = require("axios");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

module.exports = {
  config: {
    name: "edc",
    aliases: ["edc"],
    version: "7.0",
    author: "Rakib",
    role: 4,
    shortDescription: "Install or update event",
    longDescription: "Install event from reply code, URL, or validate existing event.",
    category: "Bot account",
    guide: {
      en: "Reply to code/link and use: edc <eventName>"
    }
  },

  onStart: async function ({ api, event, args }) {
    const { messageReply, threadID, messageID } = event;

    const name = args[0]?.trim();

    if (!name) {
      return api.sendMessage(
        "❌ Event name missing.\n\n" +
        "Use:\n" +
        "edc welcome\n\n" +
        "Or reply to code/link and use the same command.",
        threadID,
        messageID
      );
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
      return api.sendMessage(
        "❌ Invalid event name.",
        threadID,
        messageID
      );
    }

    const eventsDir = path.join(__dirname, "../events");

    if (!fs.existsSync(eventsDir)) {
      fs.mkdirSync(eventsDir, { recursive: true });
    }

    const savePath = path.join(eventsDir, `${name}.js`);

    // ==========================================
    // NO REPLY + NO DIRECT SOURCE
    // Validate existing local event
    // ==========================================
    let source = "";

    if (
      messageReply &&
      typeof messageReply.body === "string" &&
      messageReply.body.trim()
    ) {
      source = messageReply.body.trim();
    }

    if (!source && args.length > 1) {
      source = args.slice(1).join(" ").trim();
    }

    if (!source) {
      if (!fs.existsSync(savePath)) {
        return api.sendMessage(
          `❌ Event not found: ${name}.js\n\n` +
          `Reply to event code/link and use:\nedc ${name}`,
          threadID,
          messageID
        );
      }

      try {
        execFileSync(
          process.execPath,
          ["--check", savePath],
          {
            stdio: "pipe",
            timeout: 10000
          }
        );

        return api.sendMessage(
          `✅ Event is valid!\n\n` +
          `📦 ${name}.js\n` +
          `🔍 JavaScript syntax OK.\n\n` +
          `🔄 Restart bot if you changed it.`,
          threadID,
          messageID
        );

      } catch (e) {
        const errorText = e.stderr
          ? e.stderr.toString()
          : e.message;

        return api.sendMessage(
          `❌ Existing event has a syntax error:\n\n` +
          errorText.slice(0, 1800),
          threadID,
          messageID
        );
      }
    }

    let code = source;

    // Temporary JS file
    const tempPath = path.join(
      eventsDir,
      `.${name}_${Date.now()}.tmp.js`
    );

    try {
      // ==========================================
      // URL ONLY
      // ==========================================
      const isOnlyUrl =
        /^https?:\/\/[^\s]+$/i.test(source);

      if (isOnlyUrl) {
        let fetchUrl = source.replace(/[),.;]+$/, "");

        // GitHub blob -> raw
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

        // GitHub webpage
        else if (
          fetchUrl.includes("github.com") &&
          !fetchUrl.includes("raw.githubusercontent.com")
        ) {
          return api.sendMessage(
            "❌ GitHub webpage detected.\n\n" +
            "Use a file link like:\n" +
            "https://github.com/user/repo/blob/main/welcome.js",
            threadID,
            messageID
          );
        }

        // Pastebin
        if (
          fetchUrl.includes("pastebin.com/") &&
          !fetchUrl.includes("/raw/")
        ) {
          const id = fetchUrl.split("/").pop();
          fetchUrl = `https://pastebin.com/raw/${id}`;
        }

        // Rentry
        if (
          fetchUrl.includes("rentry.co/") &&
          !fetchUrl.endsWith("/raw")
        ) {
          fetchUrl =
            fetchUrl.replace(/\/$/, "") + "/raw";
        }

        // Google Docs
        if (
          fetchUrl.includes(
            "docs.google.com/document"
          )
        ) {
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

        const response = await axios.get(
          fetchUrl,
          {
            responseType: "text",
            timeout: 20000,
            maxRedirects: 5,
            maxContentLength: 2 * 1024 * 1024,
            headers: {
              "User-Agent": "Tessa-EDC/7.0"
            }
          }
        );

        code = String(
          response.data || ""
        ).trim();

        // HTML response protection
        if (
          /^<!doctype html/i.test(code) ||
          /^<!DOCTYPE html>/i.test(code) ||
          /^<html[\s>]/i.test(code)
        ) {
          return api.sendMessage(
            "❌ The URL returned HTML, not JavaScript.\n\n" +
            "Use the raw GitHub link or GitHub /blob/ file link.",
            threadID,
            messageID
          );
        }
      }

      // ==========================================
      // REMOVE MARKDOWN CODE FENCE
      // ==========================================
      code = code
        .replace(
          /^```(?:js|javascript)?\s*/i,
          ""
        )
        .replace(
          /\s*```$/i,
          ""
        )
        .trim();

      if (!code || code.length < 5) {
        return api.sendMessage(
          "❌ Empty or invalid event code.",
          threadID,
          messageID
        );
      }

      // ==========================================
      // WRITE TEMP
      // ==========================================
      fs.writeFileSync(
        tempPath,
        code,
        "utf8"
      );

      // ==========================================
      // SYNTAX CHECK BEFORE REPLACE
      // ==========================================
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
          "❌ JavaScript syntax error.\n\n" +
          "⚠️ Old event was NOT changed.\n\n" +
          errorText.slice(0, 1800),
          threadID,
          messageID
        );
      }

      // ==========================================
      // REPLACE ONLY AFTER VALIDATION
      // ==========================================
      const existed =
        fs.existsSync(savePath);

      if (existed) {
        fs.unlinkSync(savePath);
      }

      fs.renameSync(
        tempPath,
        savePath
      );

      return api.sendMessage(
        existed
          ? `✅ Event updated!\n\n` +
            `📦 ${name}.js\n` +
            `🔄 Old version replaced.\n` +
            `🔍 Syntax valid.\n\n` +
            `🔄 Restart bot to load it.`
          : `✅ Event installed!\n\n` +
            `📦 ${name}.js\n` +
            `🔍 Syntax valid.\n\n` +
            `🔄 Restart bot to load it.`,
        threadID,
        messageID
      );

    } catch (error) {
      console.error("[EDC ERROR]", error);

      if (fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath);
        } catch {}
      }

      return api.sendMessage(
        "❌ Failed to install event.\n\n" +
        `Reason: ${error.message || "Unknown error"}`,
        threadID,
        messageID
      );
    }
  }
};
