const fs = require("fs-extra");
const request = require("request");
const path = require("path");

module.exports = {
  config: {
    name: "groupinfo",
    aliases: ["boxinfo"],
    version: "2.0",
    author: "Hoon",
    countDown: 5,
    role: 0,
    shortDescription: "See group information",
    longDescription: "Show detailed information about the current group",
    category: "box chat",
    guide: {
      en: "{pn}"
    }
  },

  onStart: async function ({ api, event, threadsData }) {
    try {
      const threadID = event.threadID;

      if (!threadID) {
        return api.sendMessage(
          "❌ | Thread ID not found.",
          event.threadID
        );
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

// ==============================
// BOT MESSAGE TRACKING
// ==============================

let trackedMessages = 0;
let trackedMembers = 0;
let trackedActive = 0;
let trackedLeft = 0;
let memberRecords = [];

try {
  if (threadsData) {
    const members =
      await threadsData.get(
        threadID,
        "members"
      );

    if (Array.isArray(members)) {
      memberRecords = members;
      for (const member of members) {
        if (!member) continue;

        const count =
          Number(member.count) || 0;

        trackedMessages += count;
        trackedMembers++;

        if (member.inGroup === false) {
          trackedLeft++;
        } else {
          trackedActive++;
        }
      }
    }
  }
} catch (error) {
  console.log(
    "[GROUPINFO] Message tracking error:",
    error.message
  );
}

const realMessageCount =
  Number(messageCount) || 0;

const trackingDifference =
  realMessageCount - trackedMessages;

      // ==============================
      // GROUP ANALYTICS
      // ==============================

      const activeRecords =
        memberRecords.filter(
          member =>
            member &&
            member.inGroup !== false
        );

      const leftRecords =
        memberRecords.filter(
          member =>
            member &&
            member.inGroup === false
        );

      const rankedMembers =
        [...memberRecords]
          .filter(member => member)
          .sort(
            (a, b) =>
              (Number(b.count) || 0) -
              (Number(a.count) || 0)
          );

      const topMembers =
        rankedMembers.slice(0, 5);

      let topMemberLines = [];

      for (
        let i = 0;
        i < topMembers.length;
        i++
      ) {
        const member =
          topMembers[i];

        const uid =
          member.userID ||
          member.id;

        let name =
          uid || "Unknown";

        try {
          if (uid) {
            const info =
              await api.getUserInfo(uid);

            if (
              info &&
              info[uid]
            ) {
              name =
                info[uid].name ||
                info[uid].vanity ||
                uid;
            }
          }
        } catch (_) {}

        const count =
          Number(member.count) || 0;

        const medal = [
          "🥇",
          "🥈",
          "🥉",
          "🏅",
          "🏅"
        ][i];

        topMemberLines.push(
          `│ ${medal} ${name}\n│    💬 ${count.toLocaleString()} msgs`
        );
      }

      if (!topMemberLines.length) {
        topMemberLines.push(
          "│ ❌ No tracking data available"
        );
      }

      const trackingCoverage =
        realMessageCount > 0
          ? Math.min(
              100,
              (
                trackedMessages /
                realMessageCount
              ) * 100
            )
          : 0;

      const activeRatio =
        memberRecords.length > 0
          ? (
              activeRecords.length /
              memberRecords.length
            ) * 100
          : 0;

      let healthScore = 0;

      if (realMessageCount > 0)
        healthScore += 40;

      if (activeRecords.length > 0)
        healthScore += 30;

      healthScore += Math.min(
        30,
        trackingCoverage * 0.3
      );

      let healthStatus =
        "🔴 LOW";

      if (healthScore >= 80) {
        healthStatus =
          "🟢 EXCELLENT";
      } else if (healthScore >= 60) {
        healthStatus =
          "🟡 GOOD";
      } else if (healthScore >= 40) {
        healthStatus =
          "🟠 NORMAL";
      }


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

╭─「 💬 𝐌𝐄𝐒𝐒𝐀𝐆𝐄 𝐒𝐓𝐀𝐓𝐒 」

 💬 𝐑𝐞𝐚𝐥 𝐆𝐂 𝐌𝐞𝐬𝐬𝐚𝐠𝐞𝐬:
   ${realMessageCount.toLocaleString()} msgs

 🤖 𝐁𝐨𝐭 𝐓𝐫𝐚𝐜𝐤𝐞𝐝:
   ${trackedMessages.toLocaleString()} msgs

 💾 𝐓𝐫𝐚𝐜𝐤𝐞𝐝 𝐌𝐞𝐦𝐛𝐞𝐫𝐬:
   ${trackedMembers.toLocaleString()}

 🟢 𝐀𝐜𝐭𝐢𝐯𝐞 𝐇𝐢𝐬𝐭𝐨𝐫𝐲:
   ${trackedActive.toLocaleString()}

 🚪 𝐋𝐞𝐟𝐭 𝐇𝐢𝐬𝐭𝐨𝐫𝐲:
   ${trackedLeft.toLocaleString()}

 📊 𝐔𝐧𝐭𝐫𝐚𝐜𝐤𝐞𝐝:
   ${Math.max(trackingDifference, 0).toLocaleString()} msgs



━━━━━━━━━━━━━━━━━━
𝐌𝐚𝐝𝐞 𝐖𝐢𝐭𝐡 ❤️ 𝐁𝐲: TESSA
━━━━━━━━━━━━━━━━━━`;

      // ==============================

      body += `

 🏆 𝐓𝐎𝐏 𝐌𝐄𝐌𝐁𝐄𝐑𝐒 」
${topMemberLines.join("\n")}


 📊 𝐀𝐂𝐓𝐈𝐕𝐈𝐓𝐘 」

 👥 Active Records:
   ${activeRecords.length.toLocaleString()}

 🚪 Left Records:
   ${leftRecords.length.toLocaleString()}

 📈 Active Ratio:
   ${activeRatio.toFixed(1)}%

 📊 Tracking Coverage:
   ${trackingCoverage.toFixed(1)}%



 ❤️ 𝐆𝐑𝐎𝐔𝐏 𝐇𝐄𝐀𝐋𝐓𝐇 」

 ⭐ Score:
   ${healthScore}/100

 📊 Status:
   ${healthStatus}

`;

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