const fs = require("fs");
const utils = require("../../utils.js");
const { getAvatarUrl } = require("../../rakib/customApi/getAvatarUrl");

module.exports = {
  config: {
    name: "spy",
    version: "3.2",
    author: "Rakib",
    countDown: 5,
    role: 0,
    shortDescription: "Deep profile inspection",
    longDescription:
      "Fetch detailed Facebook profile information with avatar, gender, username, birthday, work, Messenger status, level, balance and rank.",
    category: "utility",
  },

  onStart: async function ({
    event,
    message,
    api,
    usersData,
    args,
  }) {
    try {
      const requesterID = event.senderID;
      const mentionIDs = Object.keys(event.mentions || {});
      const mentionedID = mentionIDs[0];

      let targetID;

      /* ================= LOADING ================= */

      api.setMessageReaction(
        "🕜",
        event.messageID,
        event.threadID,
        () => {},
        true
      );

      /* ================= UID / LINK ================= */

      if (args[0]) {
        if (/^\d+$/.test(args[0])) {
          targetID = args[0];
        } else {
          const match = args[0].match(
            /profile\.php\?id=(\d+)/i
          );

          if (match) {
            targetID = match[1];
          }
        }
      }

      /* ================= FALLBACK ================= */

      if (!targetID) {
        targetID =
          event.type === "message_reply" &&
          event.messageReply?.senderID
            ? event.messageReply.senderID
            : mentionedID || requesterID;
      }

      /* ================= USER INFO ================= */

      const fbData = await api.getUserInfo(targetID);
      const info = fbData?.[targetID];

      if (!info) {
        api.setMessageReaction(
          "❌",
          event.messageID,
          event.threadID,
          () => {},
          true
        );

        return message.reply(
          "⚠️ Could not retrieve profile information."
        );
      }

      /* ================= AVATAR ================= */

      let avatarPath = null;

      try {
        avatarPath = await getAvatarUrl(targetID);
      } catch (error) {
        console.log(
          "SPY Avatar Error:",
          error?.message || error
        );
      }

      /* ================= DATABASE ================= */

      const userData =
        (await usersData.get(targetID)) || {};

      const requesterData =
        (await usersData.get(requesterID)) || {};

      const requesterName =
        requesterData.name || "Friend";

      /* ================= BASIC INFO ================= */

      const fullName =
        info.name ||
        userData.name ||
        "Unknown";

      const firstName =
        info.firstName ||
        "Unknown";

      const username =
        info.vanity ||
        info.username ||
        "Not available";

      const profileURL =
        info.profileUrl ||
        `https://www.facebook.com/${targetID}`;

      /* ================= GENDER ================= */

      const GENDERS = {
        0: "Unknown",
        1: "Female",
        2: "Male",
        3: "Female (Guess)",
        4: "Male (Guess)",
        5: "Mixed",
        6: "Neuter",
        7: "Unknown (Singular)",
        8: "Female (Plural)",
        9: "Male (Plural)",
        10: "Neuter (Plural)",
        11: "Unknown (Plural)",
      };

      const rawGender = info.gender;

      let gender;

      if (
        rawGender !== null &&
        rawGender !== undefined &&
        String(rawGender).trim() !== ""
      ) {
        const genderNumber = Number(rawGender);

        if (
          Number.isInteger(genderNumber) &&
          Object.prototype.hasOwnProperty.call(
            GENDERS,
            genderNumber
          )
        ) {
          gender =
            `${genderNumber} - ${GENDERS[genderNumber]}`;
        } else if (
          typeof rawGender === "string"
        ) {
          gender =
            `N/A - ${rawGender.trim()}`;
        } else {
          gender =
            `N/A - ${String(rawGender)}`;
        }
      } else {
        gender = "N/A - Unknown";
      }

      /* ================= BIRTHDAY ================= */

      const birthday = info.isBirthday
        ? "🎉 Today!"
        : "Not today / Hidden";

      /* ================= FRIEND ================= */

      const friendStatus =
        info.isFriend === true
          ? "✅ Yes"
          : info.isFriend === false
          ? "❌ No"
          : "Unknown";

      /* ================= ACCOUNT TYPE ================= */

      const accountType =
        info.type ||
        "User";

      /* ================= MESSENGER ================= */

      const messengerStatus =
        info.messengerStatus ||
        "Unknown";

      const messengerUser =
        info.isMessengerUser === true
          ? "✅ Yes"
          : info.isMessengerUser === false
          ? "❌ No"
          : "Unknown";

      const messageBlocked =
        info.isMessageBlockedByViewer === true
          ? "🚫 Yes"
          : info.isMessageBlockedByViewer === false
          ? "✅ No"
          : "Unknown";

      /* ================= WORK ================= */

      let work = "Not available";

      try {
        const workInfo = info.workInfo;

        if (typeof workInfo === "string") {
          work = workInfo;
        } else if (Array.isArray(workInfo)) {
          work =
            workInfo
              .map((item) => {
                if (typeof item === "string") {
                  return item;
                }

                return (
                  item?.employer_name ||
                  item?.employer?.name ||
                  item?.name ||
                  item?.title ||
                  null
                );
              })
              .filter(Boolean)
              .join(", ") ||
            "Not available";
        } else if (
          workInfo &&
          typeof workInfo === "object"
        ) {
          work =
            workInfo.employer_name ||
            workInfo.employer?.name ||
            workInfo.name ||
            workInfo.title ||
            "Not available";
        }
      } catch (error) {
        work = "Not available";
      }

      /* ================= LOCATION ================= */

      const location =
        info.hometown ||
        info.hometown_name ||
        info.location ||
        "Not available";

      /* ================= MONEY ================= */

      let wallet = 0n;
      let bank = 0n;

      try {
        wallet = BigInt(
          userData.money ?? 0
        );
      } catch {}

      try {
        bank = BigInt(
          userData.data?.bank ?? 0
        );
      } catch {}

      const totalBalance =
        wallet + bank;

      /* ================= XP / LEVEL ================= */

      const exp =
        Number(userData.exp || 0);

      const level =
        Math.floor(
          Math.sqrt(exp) * 0.1
        );

      /* ================= THREAD NICKNAME ================= */

      let nickname = "—";

      try {
        const threadInfo =
          await api.getThreadInfo(
            event.threadID
          );

        nickname =
          threadInfo.nicknames?.[targetID] ||
          "—";
      } catch {}

      /* ================= RANK ================= */

      let rank = "—";

      try {
        const allUsers =
          await usersData.getAll();

        const sortedUsers =
          allUsers
            .filter(
              (u) =>
                typeof u.exp === "number"
            )
            .sort(
              (a, b) =>
                b.exp - a.exp
            );

        const rankIndex =
          sortedUsers.findIndex(
            (u) =>
              String(
                u.userID ||
                u.uid ||
                u.id
              ) === String(targetID)
          );

        if (rankIndex !== -1) {
          rank =
            `#${rankIndex + 1}`;
        }
      } catch {}

      /* ================= VERIFIED ================= */

      const verified =
        info.isVerified === true
          ? "✅ Yes"
          : info.isVerified === false
          ? "❌ No"
          : "Not available";

      /* ================= PROFILE ================= */

      const body = `
╔══════════════════════════╗
║ 🚀 𝐃𝐄𝐄𝐏 𝐏𝐑𝐎𝐅𝐈𝐋𝐄 𝐒𝐏𝐘 ║
╚══════════════════════════╝

👤 𝐍𝐚𝐦𝐞          : ${fullName}
🪪 𝐅𝐢𝐫𝐬𝐭 𝐍𝐚𝐦𝐞    : ${firstName}
💬 𝐍𝐢𝐜𝐤𝐧𝐚𝐦𝐞       : ${nickname}
🆔 𝐔𝐈𝐃           : ${targetID}
🔖 𝐔𝐬𝐞𝐫𝐧𝐚𝐦𝐞      : ${username}

⚧  𝐆𝐞𝐧𝐝𝐞𝐫        : ${gender}

🎂 𝐁𝐢𝐫𝐭𝐡𝐝𝐚𝐲       : ${birthday}
📍 𝐋𝐨𝐜𝐚𝐭𝐢𝐨𝐧       : ${location}
💼 𝐖𝐨𝐫𝐤           : ${work}

🤝 𝐅𝐫𝐢𝐞𝐧𝐝         : ${friendStatus}
✓ 𝐕𝐞𝐫𝐢𝐟𝐢𝐞𝐝       : ${verified}
👤 𝐀𝐜𝐜𝐨𝐮𝐧𝐭 𝐓𝐲𝐩𝐞 : ${accountType}

📨 𝐌𝐞𝐬𝐬𝐞𝐧𝐠𝐞𝐫     : ${messengerUser}
📡 𝐌𝐞𝐬𝐬𝐞𝐧𝐠𝐞𝐫 𝐒𝐭𝐚𝐭𝐮𝐬 : ${messengerStatus}
🚫 𝐌𝐞𝐬𝐬𝐚𝐠𝐞 𝐁𝐥𝐨𝐜𝐤𝐞𝐝 : ${messageBlocked}

💵 𝐖𝐚𝐥𝐥𝐞𝐭         : ${utils.formatMoney(wallet)}
🏦 𝐁𝐚𝐧𝐤           : ${utils.formatMoney(bank)}
💰 𝐓𝐨𝐭𝐚𝐥          : ${utils.formatMoney(totalBalance)}

⚡ 𝐗𝐏             : ${exp}
🎚 𝐋𝐞𝐯𝐞𝐥           : ${level}
🏅 𝐑𝐚𝐧𝐤           : ${rank}

🔗 𝐏𝐫𝐨𝐟𝐢𝐥𝐞:
${profileURL}

✨ 𝐑𝐞𝐪𝐮𝐞𝐬𝐭𝐞𝐝 𝐛𝐲 : ${requesterName}
────────────────────────────
`;

      /* ================= SEND ================= */

      api.setMessageReaction(
        "✅",
        event.messageID,
        event.threadID,
        () => {},
        true
      );

      return message.reply({
        body,
        attachment:
          avatarPath &&
          fs.existsSync(avatarPath)
            ? fs.createReadStream(
                avatarPath
              )
            : null,
      });

    } catch (err) {
      console.error(
        "SPY CMD ERROR:",
        err
      );

      api.setMessageReaction(
        "❌",
        event.messageID,
        event.threadID,
        () => {},
        true
      );

      return message.reply(
        "❌ Spy command failed.\n\n" +
        `Error: ${err?.message || err}`
      );
    }
  },
};
