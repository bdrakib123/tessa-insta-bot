const { resolveExplicitTarget } = require("../../bot/utils/igTarget");
const utils = require("../../utils.js");
const spamTracker = require("../utils/spamTracker");

module.exports = {
  config: {
    name: "balrank",
    aliases: ["rankbal", "wealthrank"],
    version: "1.1",
    author: "Hoon",
    countDown: 5,
    role: 0,

    description: {
      en: "View balance rank or user wealth profile",
      bn: "র‍্যাংক অথবা ইউজারের সম্পদের তথ্য দেখুন"
    },

    category: "economy"
  },

  langs: {
    en: {
      noData: "No user data found.",
      invalidRank: "Please enter a valid rank number.",
      notFound: "User not found."
    },

    bn: {
      noData: "কোনো ইউজারের ডাটা পাওয়া যায়নি।",
      invalidRank: "সঠিক র‍্যাংক নাম্বার দিন।",
      notFound: "ইউজার খুঁজে পাওয়া যায়নি।"
    }
  },

  onStart: async function ({
    api,
    event,
    message,
    usersData,
    args,
    getLang
  }) {

    /* =========================
       GET ALL USERS
    ========================= */

    let allUsers;

    if (typeof usersData.getAll === "function") {
      allUsers = await usersData.getAll();
    }

    else if (global.db?.allUserData) {
      allUsers = global.db.allUserData;
    }

    else {
      return message.reply(getLang("noData"));
    }

    if (!allUsers || !allUsers.length) {
      return message.reply(getLang("noData"));
    }


    /* =========================
       BUILD LEADERBOARD
    ========================= */

    const leaderboard = [];

    for (const user of allUsers) {

      let wallet = 0n;
      let bank = 0n;

      try {
        wallet = BigInt(user.money || 0);
      } catch {}

      try {
        bank = BigInt(user.data?.bank || 0);
      } catch {}

      const uid = String(
        user.userID ||
        user.id ||
        ""
      );

      if (!uid) continue;

      leaderboard.push({
        uid,

        name:
          user.name ||
          user.data?.name ||
          "Unknown User",

        wallet,
        bank,

        total: wallet + bank
      });
    }


    /* =========================
       SORT BY TOTAL WEALTH
    ========================= */

    leaderboard.sort((a, b) => {
      if (a.total > b.total) return -1;
      if (a.total < b.total) return 1;
      return 0;
    });


    /* =========================
       FIND TARGET
    ========================= */

    let target;
    let rankPosition;

    /*
     * .balrank 5
     * → FIRST TRY AS RANK
     * → IF RANK NOT FOUND, TRY AS UID
     */

    if (args[0]) {

      const input = String(args[0]).trim();

      /*
       * FIRST: TRY AS RANK
       */

      if (/^\d+$/.test(input)) {

        const rank = Number(input);

        if (Number.isSafeInteger(rank) && rank >= 1) {

          target = leaderboard[rank - 1];

          if (target) {
            rankPosition = rank;
          }
        }
      }

      /*
       * SECOND: TRY AS UID
       */

      if (!target) {

        target = leaderboard.find(
          user =>
            String(user.uid) === input
        );

        if (target) {

          rankPosition =
            leaderboard.findIndex(
              user =>
                String(user.uid) === input
            ) + 1;
        }
      }

      // Instagram @username / profile URL fallback.
      if (!target && !/^\d+$/.test(input)) {
        const resolvedID = await resolveExplicitTarget({ api, event, args: [input] });
        if (resolvedID) {
          target = leaderboard.find(user => String(user.uid) === String(resolvedID));
          if (target) {
            rankPosition = leaderboard.findIndex(user => String(user.uid) === String(resolvedID)) + 1;
          }
        }
      }

      /*
       * NOTHING FOUND
       */

      if (!target) {

        if (!/^\d+$/.test(input)) {
          return message.reply(
            getLang("invalidRank")
          );
        }

        return message.reply(
          getLang("notFound")
        );
      }
    }


    /* =========================
       REPLY USER
    ========================= */

    else if (event.messageReply) {

      const uid = String(
        event.messageReply.senderID
      );

      target = leaderboard.find(
        user =>
          String(user.uid) === uid
      );

      if (!target) {
        return message.reply(
          getLang("notFound")
        );
      }

      rankPosition =
        leaderboard.findIndex(
          user =>
            String(user.uid) === uid
        ) + 1;
    }


    /* =========================
       MENTION USER
    ========================= */

    else if (
      event.mentions &&
      Object.keys(event.mentions || {}).length
    ) {

      const uid =
        Object.keys(event.mentions)[0];

      target = leaderboard.find(
        user =>
          String(user.uid) === String(uid)
      );

      if (!target) {
        return message.reply(
          getLang("notFound")
        );
      }

      rankPosition =
        leaderboard.findIndex(
          user =>
            String(user.uid) === String(uid)
        ) + 1;
    }


    /* =========================
       SELF
    ========================= */

    else {

      const uid = String(
        event.senderID
      );

      target = leaderboard.find(
        user =>
          String(user.uid) === uid
      );

      if (!target) {
        return message.reply(
          getLang("notFound")
        );
      }

      rankPosition =
        leaderboard.findIndex(
          user =>
            String(user.uid) === uid
        ) + 1;
    }


    /* =========================
       DM MESSAGE COUNT
    ========================= */

    const dmMessageCount = await spamTracker.getCount("user", target.uid);

    /* =========================
       TOP 3
    ========================= */

    const totalUsers =
      leaderboard.length;

    const top3 =
      leaderboard
        .slice(0, 3)
        .map((user, index) => {

          const medals = [
            "🥇",
            "🥈",
            "🥉"
          ];

          return `${medals[index]} ${user.name}`;
        })
        .join("\n");


    /* =========================
       FORMAT MESSAGE
    ========================= */

    const msg = `
╭━━━━━━━━━━━━━━━━━━╮
┃   ❀☞ 𝐌𝐎𝐍𝐄𝐘 𝐑𝐀𝐍𝐊 ☜❀
╰━━━━━━━━━━━━━━━━━━╯

👤 𝗡𝗮𝗺𝗲
╰➤ ${target.name}

🆔 𝗨𝗜𝗗
╰➤ ${target.uid}

🏆 𝗥𝗮𝗻𝗸
╰➤ #${rankPosition} / ${totalUsers}

💬 𝗗𝗠 𝗠𝗲𝘀𝘀𝗮𝗴𝗲𝘀
╰➤ ${dmMessageCount}

💼 𝗪𝗮𝗹𝗹𝗲𝘁
╰➤ ${utils.formatMoney(target.wallet)}

🏦 𝗕𝗮𝗻𝗸
╰➤ ${utils.formatMoney(target.bank)}

💰 𝗧𝗼𝘁𝗮𝗹 𝗪𝗲𝗮𝗹𝘁𝗵
╰➤ ${utils.formatMoney(target.total)}

━━━━━━━━━━━━━━━━━━
🌟 𝗧𝗢𝗣 𝟯 𝗥𝗜𝗖𝗛𝗘𝗦𝗧
━━━━━━━━━━━━━━━━━━
${top3}

━━━━━━━━━━━━━━━━━━
`;

    return message.reply(
      msg.trim()
    );
  }
};
