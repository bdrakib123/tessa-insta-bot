const utils = require("../../utils.js");
const sleep = ms => new Promise(r => setTimeout(r, ms));

const GRID_SIZE = 25;
const GROUP_SIZE = 5;
const TOTAL_GROUPS = 5;

// প্রতিটি group-এ mine থাকার probability
const MINE_CHANCE = 0.30;

module.exports = {
  config: {
    name: "mines",
    aliases: ["mine"],
    version: "5.1",
    author: "Rakib",
    role: 0,
    category: "economy",

    description: {
      en: "25-box Mines game with random groups",
      bn: "২৫ বক্সের র‍্যান্ডম গ্রুপ মাইনস গেম"
    },

    guide: {
      en: "mines <bet> <groups>",
      bn: "mines <bet> <groups>"
    }
  },

  onStart: async function ({
    api,
    message,
    event,
    args,
    usersData
  }) {

    const uid = event.senderID;

    /* ==================================================
       USER
       ================================================== */

    const user = await usersData.get(uid) || {};
    const data = user.data || {};

    const name = user.name || "Unknown";
    const isVIP = data.vip === true;

    /* ==================================================
       DAILY RESET LOGIC (30 LIMIT)
       ================================================== */

    const today = new Date().toLocaleDateString("en-US", { timeZone: "Asia/Dhaka" });
    let minesCountLog = 0;

    if (data.minesLog && data.minesLog.date === today) {
      minesCountLog = Number(data.minesLog.count || 0);
    }

    if (minesCountLog >= 30) {
      return message.reply(
        "❌ আপনি আজকে আপনার সর্বোচ্চ ৩০ বার খেলার লিমিট শেষ করে ফেলেছেন! আগামীকাল আবার খেলতে পারবেন।"
      );
    }

    /* ==================================================
       COOLDOWN
       ================================================== */

    const now = Date.now();

    if (
      now - (data.lastMines || 0) < 10_000
    ) {
      return message.reply(
        "⏳ Please wait 10 seconds before playing again."
      );
    }

    /* ==================================================
       WALLET
       ================================================== */

    let wallet = BigInt(
      user.money || 0
    );

    /* ==================================================
       INPUT
       ================================================== */

    const bet = utils.parseAmount(
      args[0],
      "wallet",
      wallet,
      0,
      0
    );

    const groups = parseInt(
      args[1],
      10
    );

    if (
      !bet ||
      bet <= 0n ||
      isNaN(groups)
    ) {
      return message.reply(
        "❌ Usage: mines <bet> <groups>\n\n" +
        "Example:\n" +
        "mines 1000 3"
      );
    }

    if (wallet < bet) {
      return message.reply(
        "❌ Not enough balance."
      );
    }

    if (
      groups < 1 ||
      groups > TOTAL_GROUPS
    ) {
      return message.reply(
        "❌ Groups must be between 1 and 5."
      );
    }

    // লিমিট ১ বাড়ানো হলো
    minesCountLog += 1;

    /* ==================================================
       CREATE BOARD
       ================================================== */

    const board = Array(
      GRID_SIZE
    ).fill("💎");

    const minePositions = [];

    for (
      let group = 0;
      group < TOTAL_GROUPS;
      group++
    ) {

      const start =
        group * GROUP_SIZE;

      if (
        Math.random() < MINE_CHANCE
      ) {

        const mineOffset =
          Math.floor(
            Math.random() * GROUP_SIZE
          );

        const mineIndex =
          start + mineOffset;

        board[mineIndex] = "💣";

        minePositions.push({
          group: group + 1,
          box: mineIndex + 1
        });
      }
    }

    /* ==================================================
       RANDOM GROUP SELECTION
       ================================================== */

    const availableGroups = [
      0,
      1,
      2,
      3,
      4
    ];

    for (
      let i = availableGroups.length - 1;
      i > 0;
      i--
    ) {

      const j = Math.floor(
        Math.random() * (i + 1)
      );

      [
        availableGroups[i],
        availableGroups[j]
      ] = [
        availableGroups[j],
        availableGroups[i]
      ];
    }

    const selectedGroups =
      availableGroups.slice(
        0,
        groups
      );

    /* ==================================================
       CHECK SELECTED GROUPS
       ================================================== */

    let exploded = false;
    let hitGroup = null;
    let hitBox = null;

    for (
      const groupIndex of selectedGroups
    ) {

      const start =
        groupIndex * GROUP_SIZE;

      const end =
        start + GROUP_SIZE;

      for (
        let i = start;
        i < end;
        i++
      ) {

        if (
          board[i] === "💣"
        ) {

          exploded = true;

          hitGroup =
            groupIndex + 1;

          hitBox =
            i + 1;

          break;
        }
      }

      if (exploded) {
        break;
      }
    }

    /* ==================================================
       MULTIPLIER
       ================================================== */

    const baseMultiplier = groups;

    const finalMultiplier =
      isVIP
        ? baseMultiplier * 1.3
        : baseMultiplier;

    /* ==================================================
       STATS
       ================================================== */

    const minesStats =
      data.minesStats || {
        win: "0",
        lose: "0"
      };

    let payout = 0n;
    let profit = -bet;

    /* ==================================================
       MONEY
       ================================================== */

    wallet -= bet;

    if (exploded) {

      minesStats.lose = (
        BigInt(
          minesStats.lose || 0
        ) + bet
      ).toString();

    } else {

      const rawPayout =
        Number(bet) *
        finalMultiplier;

      payout = BigInt(
        Math.floor(rawPayout)
      );

      wallet += payout;

      profit =
        payout - bet;

      minesStats.win = (
        BigInt(
          minesStats.win || 0
        ) + profit
      ).toString();
    }

    /* ==================================================
       SAVE USER (SAFE SAVE FOR LOGS)
       ================================================== */

    await usersData.set(uid, {

      ...user,

      money: wallet.toString(),

      data: {
        ...data,

        lastMines: now,
        minesStats,
        minesLog: {
          date: today,
          count: minesCountLog
        }
      }
    });

    /* ==================================================
       SELECTED GROUP DISPLAY
       ================================================== */

    const selectedGroupNumbers =
      selectedGroups
        .map(group => group + 1)
        .sort((a, b) => a - b);

    const selectedText =
      selectedGroupNumbers.join(", ");

    /* ==================================================
       BOARD HELPER
       ================================================== */

    const makeBoard = (
      revealMine = false,
      animationStep = 0
    ) => {

      let text = "";

      for (
        let group = 0;
        group < TOTAL_GROUPS;
        group++
      ) {

        const start =
          group * GROUP_SIZE;

        const isSelected =
          selectedGroups.includes(group);

        text +=
          `${group + 1}️⃣ `;

        for (
          let i = start;
          i < start + GROUP_SIZE;
          i++
        ) {

          if (
            revealMine &&
            board[i] === "💣" &&
            exploded &&
            i === hitBox - 1
          ) {

            text += "💣 ";

          }

          else if (
            isSelected &&
            animationStep > group
          ) {

            text += "💎 ";

          }

          else if (
            isSelected &&
            animationStep === group + 1
          ) {

            text += "🔓 ";

          }

          else {

            text += "⬜ ";
          }
        }

        text += "\n";
      }

      return text;
    };

    /* ==================================================
       START MESSAGE
       ================================================== */

    const sent = await message.reply(
      "💣 MINES GAME\n\n" +
      `👤 Player: ${name}\n` +
      `📊 Today's Play: ${minesCountLog}/30\n` +
      `💰 Bet: ${utils.formatMoney(bet)}\n` +
      `🎯 Groups: ${groups}\n` +
      `🎲 Selected: ${selectedText}\n\n` +
      "🔄 Preparing board..."
    );

    /* ==================================================
       ANIMATION
       ================================================== */

    const animations = [

      {
        title: "🔍 Searching mines...",
        step: 1
      },

      {
        title: "🎯 Selecting random groups...",
        step: 2
      },

      {
        title: "💎 Checking safe boxes...",
        step: 3
      },

      {
        title: "⚡ Almost there...",
        step: 4
      }
    ];

    for (
      const animation of animations
    ) {

      const text =
        `💣 MINES GAME\n\n` +

        `👤 Player: ${name}\n` +
        `📊 Today's Play: ${minesCountLog}/30\n` +
        `💰 Bet: ${utils.formatMoney(bet)}\n` +
        `🎯 Groups: ${groups}\n` +
        `🎲 Selected: ${selectedText}\n\n` +

        `${animation.title}\n\n` +

        makeBoard(
          false,
          animation.step
        );

      try {

        await api.editMessage(
          text,
          sent.messageID
        );

      } catch (err) {

        console.error(
          "Mines animation edit failed:",
          err
        );
      }

      await sleep(700);
    }

    /* ==================================================
       FINAL BOARD
       ================================================== */

    let finalBoard = "";

    for (
      let group = 0;
      group < TOTAL_GROUPS;
      group++
    ) {

      const start =
        group * GROUP_SIZE;

      const isSelected =
        selectedGroups.includes(group);

      finalBoard +=
        `${group + 1}️⃣ `;

      for (
        let i = start;
        i < start + GROUP_SIZE;
        i++
      ) {

        if (
          exploded &&
          i === hitBox - 1
        ) {

          finalBoard += "💣 ";

        }

        else if (
          isSelected
        ) {

          finalBoard += "💎 ";

        }

        else {

          finalBoard += "⬜ ";
        }
      }

      finalBoard += "\n";
    }

    /* ==================================================
       FINAL MESSAGE
       ================================================== */

    let out =
      `💣 MINES RESULT\n\n` +

      `👤 Player: ${name}\n` +
      `📊 Today's Play: ${minesCountLog}/30\n` +
      `🎯 Groups: ${groups}\n` +
      `🎲 Selected: ${selectedText}\n` +
      `💰 Bet: ${utils.formatMoney(bet)}\n\n` +

      finalBoard +
      `\n`;

    if (exploded) {

      out +=
        `💥 BOOM! MINE HIT!\n\n` +

        `💣 Mine Group: ${hitGroup}\n` +
        `📦 Mine Box: ${hitBox}\n` +
        `💸 Loss: -${utils.formatMoney(bet)}\n`;

    } else {

      out +=
        `🎉 ALL SELECTED GROUPS SAFE!\n\n` +

        `📈 Multiplier: x${finalMultiplier.toFixed(2)}\n`;

      if (isVIP) {

        out +=
          `👑 VIP Bonus: +30%\n`;
      }

      out +=
        `💰 Payout: +${utils.formatMoney(payout)}\n` +
        `📊 Net Profit: +${utils.formatMoney(profit)}\n`;
    }

    out +=
      `\n🏦 New Balance: ${utils.formatMoney(wallet)}`;

    /* ==================================================
       FINAL EDIT
       ================================================== */

    try {

      await api.editMessage(
        out,
        sent.messageID
      );

    } catch (err) {

      console.error(
        "Mines final edit failed:",
        err
      );

      await message.reply(out);
    }
  }
};

