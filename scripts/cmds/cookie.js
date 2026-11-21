const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "cookie",
    aliases: ["session"],
    version: "2.0",
    author: "Hoon / Instagram port",
    countDown: 5,
    role: 2,
    category: "owner",
    guide: "{pn} - Check Instagram session file status (never displays the cookie)"
  },

  onStart: async function ({ api, event, message }) {
    try {
      const envCookie = String(process.env.INSTAGRAM_COOKIE || "").trim();
      const filePath = path.join(process.cwd(), "instagram-account.txt");
      const fileExists = fs.existsSync(filePath);
      const fileCookie = fileExists ? fs.readFileSync(filePath, "utf8").trim() : "";
      const hasCookie = Boolean(envCookie || fileCookie);

      let lastUpdated = "Unknown";
      if (fileExists) {
        const stat = fs.statSync(filePath);
        lastUpdated = stat.mtime.toLocaleString("en-GB", { timeZone: "Asia/Dhaka" });
      }

      const source = envCookie ? "Environment variable (INSTAGRAM_COOKIE)" :
        fileCookie ? "instagram-account.txt" : "Not configured";

      const output =
        "╭────『 INSTAGRAM SESSION 』────╮\n" +
        "Status: " + (hasCookie ? "🟢 Cookie configured" : "🔴 Cookie missing") + "\n" +
        "Source: " + source + "\n" +
        "File: " + (fileExists ? "Present" : "Not present") + "\n" +
        "Last file update: " + lastUpdated + "\n\n" +
        "🔐 Cookie value is never displayed or sent in chat.\n" +
        (hasCookie
          ? "ℹ️ Cookie presence is checked only; this does not verify that Instagram still accepts the session."
          : "Set INSTAGRAM_COOKIE or add the cookie string to instagram-account.txt.");

      return message.reply(output);
    } catch (error) {
      console.error("[COOKIE] Instagram session status error:", error?.message || error);
      return message.reply("❌ Instagram session status check failed.");
    }
  }
};
