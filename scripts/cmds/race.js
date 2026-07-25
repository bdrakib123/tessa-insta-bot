const utils = require("../../utils.js");
const sleep = ms => new Promise(r => setTimeout(r, ms));

module.exports = {
  config: {
    name: "race",
    aliases: ["horse", "horserace"],
    version: "1.0",
    author: "Rakib",
    role: 0,
    category: "economy"
  },

  onStart: async function ({ api, message, event, args, usersData }) {
    const uid = event.senderID;

    /* ===== LOAD USER ===== */
    const user = await usersData.get(uid) || {};
    const name = user.name || "Unknown";

    // Deep clone যাতে original data overwrite না হয়
    const userData = user.data
      ? JSON.parse(JSON.stringify(user.data))
      : {};

    const isVIP = userData.vip === true;

    /* ===== DAILY RESET LOGIC (30 LIMIT) ===== */
    const today = new Date().toLocaleDateString("en-US", {
      timeZone: "Asia/Dhaka"
    });

    let raceCount = 0;

    if (userData.raceLog && userData.raceLog.date === today) {
      raceCount = Number(userData.raceLog.count || 0);
    }

    if (raceCount >= 30) {
      return message.reply(
        "❌ আপনি আজকে আপনার সর্বোচ্চ ৩০ বার খেলার লিমিট শেষ করে ফেলেছেন! আগামীকাল আবার খেলতে পারবেন।"
      );
    }

    /* ===== COOLDOWN ===== */
    const now = Date.now();

    if (now - (userData.lastRace || 0) < 10_000) {
      return message.reply(
        "⏳ Please wait before playing again."
      );
    }

    /* ===== LOAD BALANCES ===== */
    let wallet = utils.safeBigInt(user.money);
    let bank = utils.safeBigInt(userData.bank);

    /* ===== BET ===== */
    const bet = utils.parseAmount(
      args[0],
      "wallet",
      wallet,
      bank,
      0n
    );

    const selectedHorse = Number(args[1]);

    if (
      !bet ||
      typeof bet !== "bigint" ||
      bet <= 0n ||
      !Number.isInteger(selectedHorse) ||
      selectedHorse < 1 ||
      selectedHorse > 5
    ) {
      return message.reply(
        "🏇 HORSE RACE\n\n" +
        "Usage:\n" +
        "race <bet> <horse>\n\n" +
        "Example:\n" +
        "race 1000 3\n\n" +
        "🐎 Choose Horse: 1 - 5\n\n" +
        "🥇 1st Place → 3x\n" +
        "🥈 2nd Place → 2x\n" +
        "🥉 3rd Place → 1x (No Loss)\n" +
        "💀 4th/5th → Lose"
      );
    }

    if (wallet < bet) {
      return message.reply("❌ Not enough balance.");
    }

    /* ===== PLAY COUNT ===== */
    raceCount += 1;

    /* ===== HORSES ===== */
    const horses = [
      "🐎1",
      "🐎2",
      "🐎3",
      "🐎4",
      "🐎5"
    ];

    /*
     * প্রত্যেক horse-এর random final score।
     * Score যত বেশি, ranking তত উপরে।
     */
    const scores = Array.from(
      { length: 5 },
      () => Math.random() * 100
    );

    /* ===== CREATE FINAL RANKING ===== */
    const ranking = scores
      .map((score, index) => ({
        horse: index + 1,
        score
      }))
      .sort((a, b) => b.score - a.score);

    const firstHorse = ranking[0].horse;
    const secondHorse = ranking[1].horse;
    const thirdHorse = ranking[2].horse;
    const fourthHorse = ranking[3].horse;
    const fifthHorse = ranking[4].horse;

    const winnerHorse = firstHorse;

    /*
     * User-এর selected horse কত নম্বরে হয়েছে।
     */
    const selectedRank =
      ranking.findIndex(
        item => item.horse === selectedHorse
      ) + 1;

    /* ===== RACE DISPLAY FUNCTION ===== */
    function raceBoard(progress) {
      return horses.map((horse, index) => {
        let position =
          Math.floor(progress[index] * 8) + 1;

        position = Math.max(
          1,
          Math.min(9, position)
        );

        const track =
          "━".repeat(position) +
          horse +
          "━".repeat(10 - position) +
          "🏁";

        return track;
      }).join("\n");
    }

    /* =====================================
       ANIMATION PROGRESS
    ===================================== */

    // EDIT 1
    const progress1 = scores.map(() =>
      0.10 + Math.random() * 0.20
    );

    // EDIT 2
    const progress2 = scores.map((score, i) =>
      Math.min(
        0.70,
        progress1[i] +
        0.15 +
        Math.random() * 0.25
      )
    );

    // EDIT 3
    const progress3 = scores.map((score, i) =>
      Math.min(
        0.92,
        progress2[i] +
        0.15 +
        Math.random() * 0.20
      )
    );

    /*
     * Final board:
     * 1st horse সবচেয়ে সামনে।
     * বাকিরা score অনুযায়ী থাকবে।
     */
    const maxScore = Math.max(...scores);

    const finalProgress = scores.map(
      (score, i) => {
        if (i === winnerHorse - 1) {
          return 1;
        }

        return Math.max(
          0.45,
          Math.min(0.92, score / maxScore)
        );
      }
    );

    /* ===== INITIAL MESSAGE ===== */
    const sent = await message.reply(
      `🏇 HORSE RACE\n\n` +
      `👤 Player: ${name}\n` +
      `🐎 Your Horse: #${selectedHorse}\n` +
      `💵 Bet: ${utils.formatMoney(bet)}\n` +
      `📊 Today's Play: ${raceCount}/30\n\n` +
      `🥇 1st → 3x\n` +
      `🥈 2nd → 2x\n` +
      `🥉 3rd → 1x\n\n` +
      `🏁 Race is starting...`
    );

    /* =====================================
       EDIT 1
    ===================================== */

    await sleep(700);

    await api.editMessage(
      `🏇 HORSE RACE\n\n` +
      `👤 Player: ${name}\n` +
      `🐎 Your Horse: #${selectedHorse}\n` +
      `📊 Today's Play: ${raceCount}/30\n\n` +
      `${raceBoard(progress1)}\n\n` +
      `🔥 The horses are off!`,
      sent.messageID
    );

    /* =====================================
       EDIT 2
    ===================================== */

    await sleep(700);

    await api.editMessage(
      `🏇 HORSE RACE\n\n` +
      `👤 Player: ${name}\n` +
      `🐎 Your Horse: #${selectedHorse}\n` +
      `📊 Today's Play: ${raceCount}/30\n\n` +
      `${raceBoard(progress2)}\n\n` +
      `⚡ The race is getting intense!`,
      sent.messageID
    );

    /* =====================================
       EDIT 3
    ===================================== */

    await sleep(700);

    await api.editMessage(
      `🏇 HORSE RACE\n\n` +
      `👤 Player: ${name}\n` +
      `🐎 Your Horse: #${selectedHorse}\n` +
      `📊 Today's Play: ${raceCount}/30\n\n` +
      `${raceBoard(progress3)}\n\n` +
      `🔥 Final stretch...`,
      sent.messageID
    );

    /* =====================================
       RESULT / PAYOUT
    ===================================== */

    let profit = 0n;
    let resultText = "";

    const raceStats = userData.raceStats || {
      win: "0",
      lose: "0"
    };

    /*
     * PAYOUT SYSTEM
     *
     * 1st = 3x total return
     * 2nd = 2x total return
     * 3rd = 1x total return (No Loss)
     * 4th = Full Loss
     * 5th = Full Loss
     *
     * Bet আগে wallet থেকে কাটা হয়নি।
     * তাই শুধু NET PROFIT wallet-এ যোগ করা হবে।
     */

    /* ===== 1ST PLACE ===== */
    if (selectedRank === 1) {
      const baseRate = 3n;

      /*
       * VIP:
       * Normal = 3.00x
       * VIP = 3.75x
       */
      const vipBonus = isVIP ? 125n : 100n;

      const totalReturn =
        (bet * baseRate * vipBonus) / 100n;

      const netProfit = totalReturn - bet;

      wallet += netProfit;
      profit = netProfit;

      raceStats.win = (
        utils.safeBigInt(raceStats.win) +
        netProfit
      ).toString();

      resultText =
        `🥇 YOUR HORSE FINISHED 1ST!\n` +
        `🐎 Horse: #${selectedHorse}\n` +
        `💹 Rate: 3.00x\n` +
        (
          isVIP
            ? `👑 VIP Bonus: +25% (3.75x)\n`
            : ""
        );
    }

    /* ===== 2ND PLACE ===== */
    else if (selectedRank === 2) {
      const baseRate = 2n;

      /*
       * VIP:
       * Normal = 2.00x
       * VIP = 2.50x
       */
      const vipBonus = isVIP ? 125n : 100n;

      const totalReturn =
        (bet * baseRate * vipBonus) / 100n;

      const netProfit = totalReturn - bet;

      wallet += netProfit;
      profit = netProfit;

      raceStats.win = (
        utils.safeBigInt(raceStats.win) +
        netProfit
      ).toString();

      resultText =
        `🥈 YOUR HORSE FINISHED 2ND!\n` +
        `🐎 Horse: #${selectedHorse}\n` +
        `💹 Rate: 2.00x\n` +
        (
          isVIP
            ? `👑 VIP Bonus: +25% (2.50x)\n`
            : ""
        );
    }

    /* ===== 3RD PLACE ===== */
    else if (selectedRank === 3) {
      /*
       * 1x = Bet ফেরত
       *
       * যেহেতু bet আগে wallet থেকে কাটা হয়নি,
       * wallet change হবে না।
       */
      profit = 0n;

      resultText =
        `🥉 YOUR HORSE FINISHED 3RD!\n` +
        `🐎 Horse: #${selectedHorse}\n` +
        `💹 Rate: 1.00x\n` +
        `🛡️ No Profit — No Loss!\n`;
    }

    /* ===== 4TH / 5TH PLACE ===== */
    else {
      wallet -= bet;
      profit = -bet;

      raceStats.lose = (
        utils.safeBigInt(raceStats.lose) +
        bet
      ).toString();

      const positionText =
        selectedRank === 4 ? "4TH" : "5TH";

      resultText =
        `💀 YOUR HORSE LOST!\n` +
        `🐎 Horse: #${selectedHorse}\n` +
        `📉 Position: ${positionText}\n`;
    }

    /* ===== AUTO BANK LIMIT ===== */
    const fixed = utils.applyWalletLimit(
      wallet,
      bank
    );

    wallet = fixed.wallet;
    bank = fixed.bank;

    /* ===== SAVE DATA ===== */
    userData.bank = bank.toString();
    userData.lastRace = now;

    userData.raceLog = {
      date: today,
      count: raceCount
    };

    userData.raceStats = raceStats;

    await usersData.set(uid, {
      ...user,
      money: wallet.toString(),
      data: userData
    });

    /* =====================================
       EDIT 4 = FINAL RESULT
    ===================================== */

    await sleep(700);

    let moneyResult;

    if (profit > 0n) {
      moneyResult =
        `💰 Profit: +${utils.formatMoney(profit)}`;
    }
    else if (profit < 0n) {
      moneyResult =
        `💸 Loss: -${utils.formatMoney(-profit)}`;
    }
    else {
      moneyResult =
        `🛡️ Profit/Loss: ${utils.formatMoney(0n)}`;
    }

    await api.editMessage(
      `🏁 HORSE RACE RESULT 🏁\n\n` +

      `${raceBoard(finalProgress)}\n\n` +

      `🏆 FINAL RANKING\n` +
      `🥇 #${firstHorse}\n` +
      `🥈 #${secondHorse}\n` +
      `🥉 #${thirdHorse}\n` +
      `4️⃣ #${fourthHorse}\n` +
      `5️⃣ #${fifthHorse}\n\n` +

      `👤 Player: ${name}\n` +
      `🐎 Your Horse: #${selectedHorse}\n` +
      `📊 Today's Play: ${raceCount}/30\n\n` +

      `${resultText}\n` +

      `💵 Bet: ${utils.formatMoney(bet)}\n` +
      `${moneyResult}\n\n` +

      `💼 Wallet: ${utils.formatMoney(wallet)}\n` +
      `🏦 Bank: ${utils.formatMoney(bank)}`,

      sent.messageID
    );
  }
};
