const fs = require("fs-extra");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { createCanvas, loadImage } = require("canvas");
const { getStreamFromURL } = global.utils;
const { getAvatarUrl } = require("../../hoon/customApi/getAvatarUrl");

module.exports = {
  config: {
    name: "prs",
    author: "Hoon",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "Get to know your partner"
    },
    longDescription: {
      en: "Know your destiny and know who you will complete your life with"
    },
    category: "love",
    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ api, event, usersData }) {
    let outputPath = null;
    const cleanupOutput = () => {
      if (!outputPath) return;
      try {
        fs.unlinkSync(outputPath);
      } catch (error) {
        if (error.code !== "ENOENT") {
          console.error("prs output cleanup failed:", error.message);
        }
      } finally {
        outputPath = null;
      }
    };

    try {
      const id1 = event.senderID;

      /* ================= THREAD INFO ================= */
      const threadInfo = await api.getThreadInfo(event.threadID);
      // Normalize userInfo: new FCA may return an object instead of an array
      const rawUserInfo = threadInfo?.userInfo || {};
      const all = Array.isArray(rawUserInfo)
        ? rawUserInfo
        : Object.entries(rawUserInfo).map(([id, user]) => ({
            ...(user || {}),
            id: user?.id || id
          }));
      const senderInfo = all.find(user => String(user.id) === String(id1));
      let name1 = null;
      try {
        name1 = await usersData.getName(id1);
      } catch {
        name1 = null;
      }
      name1 = name1 ||
        senderInfo?.name ||
        senderInfo?.fullName ||
        "Unknown";

      let gender1;
      for (const u of all) {
        if (String(u.id) === String(id1)) {
          gender1 = u.gender;
          break;
        }
      }

      const botID = api.getCurrentUserID();
      let candidates = [];

      if (gender1 === "FEMALE") {
        candidates = all.filter(
          u => u.gender === "MALE" && u.id !== id1 && u.id !== botID
        );
      } else if (gender1 === "MALE") {
        candidates = all.filter(
          u => u.gender === "FEMALE" && u.id !== id1 && u.id !== botID
        );
      } else {
        candidates = all.filter(
          u => u.id !== id1 && u.id !== botID
        );
      }

      if (!candidates.length) {
        return api.sendMessage(
          "❌ No suitable partner found in this group.",
          event.threadID,
          event.messageID
        );
      }

      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      const id2 = String(pick.id);

      /* ================= MATCH NAME ================= */

      let name2 = "";

      /*
       * 1. Thread info থেকে নাম নেওয়ার চেষ্টা
       */
      name2 =
        pick.name ||
        pick.fullName ||
        pick.displayName ||
        pick.firstName ||
        "";

      /*
       * 2. Exact UID দিয়ে fresh Facebook user info
       */
      if (!name2) {
        try {
          const info = await api.getUserInfo(String(id2));
          const user = info?.[String(id2)] || info?.[id2];

          if (user) {
            name2 =
              user.name ||
              user.fullName ||
              user.displayName ||
              (
                user.firstName && user.lastName
                  ? `${user.firstName} ${user.lastName}`
                  : user.firstName || user.lastName || ""
              );
          }
        } catch (error) {
          console.log(
            `[PRS] getUserInfo failed for ${id2}:`,
            error.message
          );
        }
      }

      /*
       * 3. usersData fallback
       */
      if (!name2 && usersData) {
        try {
          const userData = await usersData.get(String(id2));

          if (userData) {
            name2 =
              userData.name ||
              userData.fullName ||
              userData.displayName ||
              "";
          }
        } catch (error) {
          console.log(
            `[PRS] usersData failed for ${id2}:`,
            error.message
          );
        }
      }

      /*
       * 4. Last fallback
       */
      if (!name2) {
        try {
          name2 = await usersData.getName(String(id2));
        } catch {}
      }

      if (!name2) {
        name2 = "Unknown";
      }

      console.log("[PRS] Partner profile resolved.");

      /* ================= LOVE % ================= */
      const rd1 = Math.floor(Math.random() * 100) + 1;
      const cc = ["0", "-1", "99.99", "-99", "-100", "101", "0.01"];
      const specialTile = cc[Math.floor(Math.random() * cc.length)];
      const djtme = [rd1, rd1, rd1, rd1, rd1, specialTile, rd1, rd1, rd1, rd1];
      const tile = djtme[Math.floor(Math.random() * djtme.length)];

      /* ================= BACKGROUND ================= */
      const bgUrls = [
        "https://drive.google.com/uc?export=download&id=19QEwghmb2jOmmqeFG-9ouAWYtQyHd0NF"
      ];

      const streamToBuffer = (stream) =>
        new Promise((resolve, reject) => {
          const chunks = [];
          stream.on("data", c => chunks.push(c));
          stream.on("end", () => resolve(Buffer.concat(chunks)));
          stream.on("error", reject);
        });

      let bgBuffer = null;
      for (const url of bgUrls) {
        try {
          const s = await getStreamFromURL(url);
          bgBuffer = await streamToBuffer(s);
          break;
        } catch {}
      }

      if (!bgBuffer) {
        return api.sendMessage("❌ Failed to load background.", event.threadID);
      }

      const baseImage = await loadImage(bgBuffer);

      /* ================= AVATARS (LOCAL CACHE) ================= */
      const [avatarPath1, avatarPath2] = await Promise.all([
        getAvatarUrl(id1).catch(() => null),
        getAvatarUrl(id2).catch(() => null)
      ]);

      const createPlaceholderAvatar = (name, color) => {
        const placeholder = createCanvas(330, 330);
        const placeholderContext = placeholder.getContext("2d");
        const initials = String(name || "U")
          .trim()
          .split(/\s+/)
          .map(word => word[0])
          .filter(Boolean)
          .join("")
          .slice(0, 2)
          .toUpperCase();
        placeholderContext.fillStyle = color;
        placeholderContext.fillRect(0, 0, 330, 330);
        placeholderContext.fillStyle = "#ffffff";
        placeholderContext.font = "bold 96px sans-serif";
        placeholderContext.textAlign = "center";
        placeholderContext.textBaseline = "middle";
        placeholderContext.fillText(initials || "U", 165, 165);
        return placeholder;
      };

      const loadAvatar = async (avatarPath, name, color) => {
        if (avatarPath && fs.existsSync(avatarPath)) {
          try {
            return await loadImage(avatarPath);
          } catch (error) {
            console.warn("[PRS] Cached avatar could not be decoded:", error.message);
          }
        }
        return createPlaceholderAvatar(name, color);
      };

      const [avatar1, avatar2] = await Promise.all([
        loadAvatar(avatarPath1, name1, "#ff6b9a"),
        loadAvatar(avatarPath2, name2, "#7b68ee")
      ]);

      /* ================= CANVAS ================= */
      const canvas = createCanvas(baseImage.width, baseImage.height);
      const ctx = canvas.getContext("2d");

      ctx.drawImage(baseImage, 0, 0, canvas.width, canvas.height);
      ctx.drawImage(avatar1, 111, 175, 330, 330);
      ctx.drawImage(avatar2, 1018, 173, 330, 330);

      /* ================= OUTPUT ================= */
      outputPath = path.join(os.tmpdir(), `prs-${process.pid}-${crypto.randomUUID()}.png`);
      const outPath = outputPath;
      fs.writeFileSync(outPath, canvas.toBuffer());
      const attachment = fs.createReadStream(outPath);
      attachment.once("close", cleanupOutput);
      attachment.once("error", cleanupOutput);

      return api.sendMessage(
        {
          body:
`『💗』Congratulations ${name1}
『❤️』Your destiny matched you with ${name2}
『🔗』Love compatibility: ${tile}%`,
          mentions: [
            { tag: name2, id: id2 },
            { tag: name1, id: id1 }
          ],
          attachment
        },
        event.threadID,
        cleanupOutput,
        event.messageID
      );

    } catch (err) {
      cleanupOutput();
      console.error("prs command error:", err);
      return api.sendMessage(
        "❌ PRS command failed.",
        event.threadID,
        event.messageID
      );
    }
  }
};
