const utils = require("../../utils.js");
const sleep = ms => new Promise(r => setTimeout(r, ms));

module.exports = {
  config: {
    name: "crash",
    aliases: ["rocket"],
    version: "1.0",
    author: "Rakib",
    role: 0,
    category: "economy"
  },

  onStart: async function ({ api, message, event, args, usersData }) {
    const uid = event.senderID;

    /* ===============================
       LOAD USER DATA
    =============================== */

    const user = await usersData.get(uid) || {};
    const name = user.name || "Unknown";

    const userData = user.data
      ? JSON.parse(JSON.stringify(user.data))
      : {};

    const isVIP = userData.vip === true;

    /* ===============================
       DAILY LIMIT
    =============================== */

    const today = new Date().toLocaleDateString("en-US", {
      timeZone: "Asia/Dhaka"
    });

    let crashCount = 0;

    if (
      userData.crashLog &&
      userData.crashLog.date === today
    ) {
      crashCount = Number(
        userData.crashLog.count || 0
      );
    }

    if (crashCount >= 30) {
      return message.reply(
        "❌ আপনি আজকে আপনার সর্বোচ্চ ৩০ বার খেলার লিমিট শেষ করে ফেলেছেন! আগামীকাল আবার খেলতে পারবেন।"
      );
    }

    /* ===============================
       COOLDOWN
    =============================== */

    const now = Date.now();

    if (
      now - (userData.lastCrash || 0) < 10_000
    ) {
      return message.reply(
        "⏳ Please wait before playing again."
      );
    }

    /* ===============================
       LOAD BALANCE
    =============================== */

    let wallet = utils.safeBigInt(user.money);
    let bank = utils.safeBigInt(userData.bank);

    /* ===============================
       BET & CASHOUT
    =============================== */

    const bet = utils.parseAmount(
      args[0],
      "wallet",
      wallet,
      bank,
      0n
    );

    const cashout = Number(args[1]);

    if (
      !bet ||
      typeof bet !== "bigint" ||
      bet <= 0n ||
      !Number.isFinite(cashout) ||
      cashout < 1.1
    ) {
      return message.reply(
        "❌ crash <bet> <cashout>\n\n" +
        "Example:\n" +
        "crash 1000 2"
      );
    }

    if (wallet < bet) {
      return message.reply(
        "❌ Not enough balance."
      );
    }

    /* ===============================
       INCREASE PLAY COUNT
    =============================== */

    crashCount += 1;

    /* ===============================
       CRASH POINT
       
       Current system:
       Normal range: 1x - 7x
       8% chance: boosted up to ~17.5x
       
       NOTE:
       If you want 50x/100x possible,
       this formula can be changed later.
    =============================== */

    const crashPoint = Math.max(
      1.01,
      (Math.random() * 6 + 1) *
      (Math.random() < 0.08 ? 2.5 : 1)
    );

    /* ===============================
       START GAME
    =============================== */

    const sent = await message.reply(
      `🚀 CRASH GAME\n\n` +
      `👤 Player: ${name}\n` +
      `📊 Today's Play: ${crashCount}/30\n` +
      `💰 Bet: ${utils.formatMoney(bet)}\n\n` +
      `💥 Multiplier: 1.00x\n` +
      `🎯 Cashout: ${cashout.toFixed(2)}x`
    );

    /* ===============================
       DYNAMIC ROCKET ANIMATION
    =============================== */

    let multiplier = 1.00;

    /*
     * Small cashout:
     * 1.10x steps
     *
     * Medium:
     * 0.20x steps
     *
     * Large:
     * 0.50x / 1.00x steps
     */

    const step =
      cashout <= 5
        ? 0.10
        : cashout <= 10
          ? 0.20
          : cashout <= 25
            ? 0.50
            : 1.00;

    while (
      multiplier < cashout &&
      multiplier < crashPoint
    ) {
      multiplier += step;

      /*
       * Never show higher than:
       * - user's cashout
       * - actual crash point
       */

      multiplier = Math.min(
        multiplier,
        cashout,
        crashPoint
      );

      await sleep(350);

      api.editMessage(
        `🚀 CRASH GAME\n\n` +
        `👤 Player: ${name}\n` +
        `📊 Today's Play: ${crashCount}/30\n` +
        `💰 Bet: ${utils.formatMoney(bet)}\n\n` +
        `💥 Multiplier: ${multiplier.toFixed(2)}x\n` +
        `🎯 Cashout: ${cashout.toFixed(2)}x`,
        sent.messageID
      );

      /*
       * Actual rocket crash
       */
      if (multiplier >= crashPoint) {
        break;
      }

      /*
       * User cashout target reached
       */
      if (multiplier >= cashout) {
        break;
      }
    }

    /* ===============================
       RESULT VARIABLES
    =============================== */

    let profit = -bet;
    let resultText = "";

    const crashStats = userData.crashStats || {
      win: "0",
      lose: "0"
    };

    /* ===============================
       WIN
       
       Cashout target reached before
       actual crash.
    =============================== */

    if (cashout < crashPoint) {

      const vipBonus = isVIP
        ? 125n
        : 100n;

      /*
       * Example:
       *
       * Bet = 1000
       * Cashout = 2x
       *
       * Normal = 2000
       * VIP    = 2500
       */

      const win =
        (
          bet *
          BigInt(
            Math.floor(cashout * 100)
          ) *
          vipBonus
        ) / 100n / 100n;

      wallet += win;

      profit = win;

      crashStats.win = (
        utils.safeBigInt(
          crashStats.win
        ) + win
      ).toString();

      resultText =
        `🎉 CASHED OUT at ${cashout.toFixed(2)}x\n` +
        (
          isVIP
            ? "👑 VIP Bonus: +25%\n"
            : ""
        );

    } else {

      /* ===============================
         LOSS
      =============================== */

      wallet -= bet;

      crashStats.lose = (
        utils.safeBigInt(
          crashStats.lose
        ) + bet
      ).toString();

      resultText =
        `💀 CRASHED at ${crashPoint.toFixed(2)}x`;
    }

    /* ===============================
       AUTO BANK LIMIT
    =============================== */

    const fixed = utils.applyWalletLimit(
      wallet,
      bank
    );

    wallet = fixed.wallet;
    bank = fixed.bank;

    /* ===============================
       UPDATE USER DATA
    =============================== */

    userData.bank = bank.toString();

    userData.lastCrash = now;

    userData.crashLog = {
      date: today,
      count: crashCount
    };

    userData.crashStats = crashStats;

    /* ===============================
       SAVE
    =============================== */

    await usersData.set(uid, {
      ...user,
      money: wallet.toString(),
      data: userData
    });

    /* ===============================
       FINAL RESULT
    =============================== */

    await sleep(400);

    api.editMessage(
      `🚀 CRASH RESULT\n\n` +

      `👤 Player: ${name}\n` +

      `📊 Today's Play: ${crashCount}/30\n` +

      /*
       * IMPORTANT:
       * This shows the REAL crash point.
       */
      `💥 Final Multiplier: ${crashPoint.toFixed(2)}x\n\n` +

      /*
       * IMPORTANT:
       * This shows the user's own cashout.
       */
      resultText +

      `\n` +

      `💵 Bet: ${utils.formatMoney(bet)}\n` +

      (
        profit > 0n
          ? `💰 Win: +${utils.formatMoney(profit)}\n`
          : `💸 Loss: -${utils.formatMoney(-profit)}\n`
      ) +

      `💼 Wallet: ${utils.formatMoney(wallet)}\n` +

      `🏦 Bank: ${utils.formatMoney(bank)}`,

      sent.messageID
    );
  }
};