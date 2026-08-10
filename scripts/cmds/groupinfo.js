const fs = require("fs-extra");
const request = require("request");
const path = require("path");

module.exports = {
  config: {
    name: "groupinfo",
    aliases: ["boxinfo"],
    version: "2.0",
    author: "Rakib Hasan",
    countDown: 5,
    role: 0,
    shortDescription: "See group information",
    longDescription: "Show detailed information about the current group",
    category: "box chat",
    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ api, event }) {
    try {
      const threadID = event.threadID;

      if (!threadID) {
        return message.reply("❌ | Thread ID not found.");
      }

      // Get thread information
      const threadInfo = await api.getThreadInfo(threadID);

      if (!threadInfo) {
        return api.sendMessage(
          "❌ | Unable to get group information.",
          threadID
        );
      }

      // ==============================
      // BASIC GROUP INFORMATION
      // ==============================

      const threadName =
        threadInfo.threadName ||
        threadInfo.name ||
        "Unnamed Group";

      const groupID =
        threadInfo.threadID ||
        threadID;

      const participantIDs = Array.isArray(
        threadInfo.participantIDs
      )
        ? threadInfo.participantIDs
        : [];

      const threadMem = participantIDs.length;

      const adminIDs = Array.isArray(
        threadInfo.adminIDs
      )
        ? threadInfo.adminIDs
        : [];

      const totalAdmins = adminIDs.length;

      const messageCount =
        threadInfo.messageCount ||
        threadInfo.message_count ||
        0;

      const icon =
        threadInfo.emoji ||
        "❌";

      // Approval mode
      const approvalMode =
        threadInfo.approvalMode;

      const approval =
        approvalMode === true
          ? "Turned on"
          : approvalMode === false
          ? "Turned off"
          : "Unknown";

      // ==============================
      // GET MEMBER INFORMATION
      // ==============================

      let male = 0;
      let female = 0;
      let unknown = 0;

      const adminNames = [];

      // New FCA may not return userInfo
      // So safely use it if available.
      if (
        threadInfo.userInfo &&
        typeof threadInfo.userInfo === "object"
      ) {
        for (const uid of Object.keys(threadInfo.userInfo)) {
          const user = threadInfo.userInfo[uid];

          if (!user) {
            unknown++;
            continue;
          }

          const gender = String(
            user.gender || ""
          ).toUpperCase();

          if (gender === "MALE") {
            male++;
          } else if (gender === "FEMALE") {
            female++;
          } else {
            unknown++;
          }
        }
      } else {
        /*
         * New FCA may not provide userInfo
         * inside getThreadInfo().
         *
         * Fetch users individually.
         */

        for (const uid of participantIDs) {
          try {
            const info = await api.getUserInfo(uid);

            const user = info?.[uid];

            if (!user) {
              unknown++;
              continue;
            }

            const gender = String(
              user.gender || ""
            ).toUpperCase();

            if (gender === "MALE") {
              male++;
            } else if (gender === "FEMALE") {
              female++;
            } else {
              unknown++;
            }

          } catch (error) {
            unknown++;
          }
        }
      }

      // ==============================
      // ADMIN NAMES
      // ==============================

      for (const admin of adminIDs) {
        try {
          /*
           * Some FCA versions return:
           * { id: "123" }
           *
           * Others may return:
           * "123"
           */

          const adminID =
            typeof admin === "object"
              ? admin.id
              : admin;

          if (!adminID) continue;

          const info =
            await api.getUserInfo(adminID);

          const user = info?.[adminID];

          if (user?.name) {
            adminNames.push(
              `• ${user.name}`
            );
          } else {
            adminNames.push(
              `• ${adminID}`
            );
          }

        } catch (error) {
          const adminID =
            typeof admin === "object"
              ? admin.id
              : admin;

          if (adminID) {
            adminNames.push(
              `• ${adminID}`
            );
          }
        }
      }

      const adminList =
        adminNames.length > 0
          ? adminNames.join("\n")
          : "• No administrator information";

      // ==============================
      // GROUP IMAGE
      // ==============================

      const cacheFolder =
        path.join(__dirname, "cache");

      await fs.ensureDir(cacheFolder);

      const imagePath =
        path.join(
          cacheFolder,
          `groupinfo_${threadID}.png`
        );

      let hasImage = false;

      const imageURL =
        threadInfo.imageSrc ||
        threadInfo.imageUrl ||
        threadInfo.image;

      if (imageURL) {
        try {
          await new Promise((resolve, reject) => {
            request({
              url: encodeURI(imageURL),
              headers: {
                "User-Agent": "Mozilla/5.0"
              }
            })
              .pipe(
                fs.createWriteStream(imagePath)
              )
              .on("finish", resolve)
              .on("error", reject);
          });

          if (
            await fs.pathExists(imagePath)
          ) {
            hasImage = true;
          }

        } catch (error) {
          console.log(
            "Group image download failed:",
            error.message
          );
        }
      }

      // ==============================
      // MESSAGE
      // ==============================

      let body =
`🔧「 𝐆𝐂 𝐍𝐚𝐦𝐞 」: ${threadName}
🔧「 𝐆𝐫𝐨𝐮𝐩 𝐈𝐃 」: ${groupID}
🔧「 𝐀𝐩𝐩𝐫𝐨𝐯𝐚𝐥 」: ${approval}
🔧「 𝐄𝐦𝐨𝐣𝐢 」: ${icon}

🔧「 𝐈𝐧𝐟𝐨𝐫𝐦𝐚𝐭𝐢𝐨𝐧 」:
𝐈𝐧𝐜𝐥𝐮𝐝𝐢𝐧𝐠 ${threadMem} 𝐌𝐞𝐦𝐛𝐞𝐫𝐬

🔧「 𝐍𝐮𝐦𝐛𝐞𝐫 𝐎𝐟 𝐌𝐚𝐥𝐞𝐬 」: ${male}
🔧「 𝐍𝐮𝐦𝐛𝐞𝐫 𝐎𝐟 𝐅𝐞𝐦𝐚𝐥𝐞𝐬 」: ${female}
🔧「 𝐔𝐧𝐤𝐧𝐨𝐰𝐧 𝐆𝐞𝐧𝐝𝐞𝐫 」: ${unknown}

🔧「 𝐓𝐨𝐭𝐚𝐥 𝐀𝐝𝐦𝐢𝐧𝐢𝐬𝐭𝐫𝐚𝐭𝐨𝐫𝐬 」: ${totalAdmins}

「 𝐀𝐝𝐦𝐢𝐧𝐢𝐬𝐭𝐫𝐚𝐭𝐨𝐫𝐬 」
${adminList}

🔧「 𝐓𝐨𝐭𝐚𝐥 𝐍𝐮𝐦𝐛𝐞𝐫 𝐎𝐟 𝐌𝐞𝐬𝐬𝐚𝐠𝐞𝐬 」: ${messageCount} msgs.

━━━━━━━━━━━━━━━━━━
𝐌𝐚𝐝𝐞 𝐖𝐢𝐭𝐡 ❤️ 𝐁𝐲: TESSA
━━━━━━━━━━━━━━━━━━`;

      // ==============================
      // SEND MESSAGE
      // ==============================

      if (
        hasImage &&
        await fs.pathExists(imagePath)
      ) {
        await api.sendMessage(
          {
            body,
            attachment:
              fs.createReadStream(imagePath)
          },
          threadID
        );

        // Delete cache
        setTimeout(async () => {
          try {
            if (
              await fs.pathExists(imagePath)
            ) {
              await fs.remove(imagePath);
            }
          } catch {}
        }, 5000);

      } else {
        await api.sendMessage(
          body,
          threadID
        );
      }

    } catch (error) {
      console.error(
        "GroupInfo Error:",
        error
      );

      return api.sendMessage(
`❌ | Failed to get group information.

${error.message}`,
        event.threadID
      );
    }
  }
};