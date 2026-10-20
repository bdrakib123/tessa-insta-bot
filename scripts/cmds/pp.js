const fs = require("fs");
const path = require("path");
const { getAvatarUrl } = require("../../hoon/customApi/getAvatarUrl");

module.exports = {
  config: {
    name: "pp",
    role: 0,
    aliases: ["dp", "profilepic", "avatar"],
    version: "2.0",
    author: "Hoon",
    category: "utility",
    guide: "{prefix}pp [reply / mention / UID / Facebook link]"
  },

  onStart: async function ({
    event,
    message,
    usersData
  }) {
    try {
      let targetID = null;

      // =====================================================
      // 1. REPLY
      // =====================================================

      if (
        event.type === "message_reply" &&
        event.messageReply?.senderID
      ) {
        targetID = event.messageReply.senderID;
      }

      // =====================================================
      // 2. MENTION
      // =====================================================

      else if (
        event.mentions &&
        Object.keys(event.mentions).length > 0
      ) {
        targetID =
          Object.keys(event.mentions)[0];
      }

      // =====================================================
      // 3. UID / FACEBOOK LINK
      // =====================================================

      else {
        const body = (event.body || "").trim();

        if (body) {
          targetID = extractFacebookUID(body);
        }
      }

      // =====================================================
      // 4. EMPTY = OWN PROFILE
      // =====================================================

      if (!targetID) {
        targetID = event.senderID;
      }

      // =====================================================
      // VALIDATE UID
      // =====================================================

      if (!targetID) {
        return message.reply(
          "❌ User ID পাওয়া যায়নি।"
        );
      }

      targetID = String(targetID).trim();

      // Facebook UID should normally be numeric
      if (!/^\d+$/.test(targetID)) {
        return message.reply(
          "❌ Valid Facebook UID পাওয়া যায়নি।\n\n" +
          "ব্যবহার:\n" +
          "• pp\n" +
          "• pp 1000123456789\n" +
          "• Facebook profile link\n" +
          "• কোনো message-এ reply করে pp\n" +
          "• @mention করে pp"
        );
      }

      // =====================================================
      // GET USER NAME
      // =====================================================

      let name = "User";

      try {
        const userName =
          await usersData.getName(targetID);

        if (userName) {
          name = userName;
        }
      } catch (err) {
        console.log(
          "pp: getName failed:",
          err.message
        );
      }

      // =====================================================
      // GET AVATAR
      // =====================================================

      const avatarPath =
        await getAvatarUrl(targetID);

      // =====================================================
      // CHECK AVATAR
      // =====================================================

      if (
        !avatarPath ||
        !fs.existsSync(avatarPath)
      ) {
        return message.reply(
          `❌ ${name} এর profile picture পাওয়া যায়নি।\n\n` +
          `🆔 UID: ${targetID}`
        );
      }

      // =====================================================
      // SEND PROFILE PICTURE
      // =====================================================

      return message.reply({
        body:
          `╭───────────────⭓\n` +
          `│ 🖼️ 𝗣𝗥𝗢𝗙𝗜𝗟𝗘 𝗣𝗜𝗖\n` +
          `├───────────────⭗\n` +
          `│ 👤 Name: ${name}\n` +
          `│ 🆔 UID: ${targetID}\n` +
          `╰───────────────⭓`,
        attachment:
          fs.createReadStream(avatarPath)
      });

    } catch (err) {
      console.error(
        "PP COMMAND ERROR:",
        err
      );

      return message.reply(
        "❌ Profile picture আনতে সমস্যা হয়েছে।"
      );
    }
  }
};


// =========================================================
// FACEBOOK UID EXTRACTOR
// =========================================================

function extractFacebookUID(input) {
  if (!input) return null;

  let text = String(input).trim();

  // -------------------------------------------------------
  // Remove common wrappers
  // -------------------------------------------------------

  text = text
    .replace(/[<>]/g, "")
    .trim();

  // -------------------------------------------------------
  // Direct UID
  // Example:
  // pp 1000123456789
  // -------------------------------------------------------

  const directUID =
    text.match(/^\d{5,25}$/);

  if (directUID) {
    return directUID[0];
  }

  // -------------------------------------------------------
  // profile.php?id=UID
  // -------------------------------------------------------

  const profileID =
    text.match(
      /profile\.php\?[^ ]*?\bid=(\d{5,25})/i
    );

  if (profileID) {
    return profileID[1];
  }

  // -------------------------------------------------------
  // ?id=UID
  // -------------------------------------------------------

  const queryID =
    text.match(
      /[?&]id=(\d{5,25})(?:[&#\s]|$)/i
    );

  if (queryID) {
    return queryID[1];
  }

  // -------------------------------------------------------
  // Facebook URL containing /profile.php
  // -------------------------------------------------------

  const profileURL =
    text.match(
      /facebook\.com\/profile\.php\?[^ ]*?id=(\d{5,25})/i
    );

  if (profileURL) {
    return profileURL[1];
  }

  // -------------------------------------------------------
  // Facebook numeric profile URL
  //
  // Example:
  // https://facebook.com/1000123456789
  // -------------------------------------------------------

  const numericURL =
    text.match(
      /facebook\.com\/(?:profile\.php\/?)?(\d{5,25})(?:[/?#\s]|$)/i
    );

  if (numericURL) {
    return numericURL[1];
  }

  // -------------------------------------------------------
  // Facebook URL with ref parameters
  // -------------------------------------------------------

  const anyID =
    text.match(
      /(?:facebook\.com|fb\.com)[^ ]*?[?&]id=(\d{5,25})/i
    );

  if (anyID) {
    return anyID[1];
  }

  // -------------------------------------------------------
  // Last fallback:
  // Search for a long numeric UID inside text
  // -------------------------------------------------------

  const fallbackUID =
    text.match(/\b\d{8,25}\b/);

  if (fallbackUID) {
    return fallbackUID[0];
  }

  return null;
}
