Const utils = require("../../utils.js");
const sleep = ms => new Promise(r => setTimeout(r, ms));

const GRID_SIZE = 25;

module.exports = {
  config: {
    name: "mines",
    aliases: [],
    version: "2.4",
    author: "Rakib",
    role: 0,
    category: "economy",
    description: {
      en: "Casino Mines game (VIP supported)",
      bn: "VIP বোনাসসহ ক্যাসিনো মাইনস গেম"
    },
    guide: {
      en: "mines <bet> <mines>",
      bn: "mines <bet> <mines>"
    }
  },

  onStart: async function ({ api, message, event, args, usersData }) {
    const uid = event.senderID;
    const user = await usersData.get(uid) || {};
    const data = user.data || {};
    const name = user.name || "Unknown";
    const isVIP = data.vip === true;

    /* ===== DAILY RESET LOGIC (30 LIMIT) ===== */
    const today = new Date().toLocaleDateString("en-US", { timeZone: "Asia/Dhaka" }); // বাংলাদেশের সময় অনুযায়ী ডেট ট্র্যাকিং
    let minesCountLog = 0;

    // যদি আজকের দিনটি আগে সেভ করা দিনের সাথে মিলে, তবে আগের কাউন্ট নিবে, নাহলে নতুন দিন হিসেবে ০ হয়ে যাবে
    if (data.minesLog && data.minesLog.date === today) {
      minesCountLog = Number(data.minesLog.count || 0);
    }

    if (minesCountLog >= 30) {
      return message.reply("❌ আপনি আজকে আপনার সর্বোচ্চ ৩০ বার খেলার লিমিট শেষ করে ফেলেছেন! আগামীকাল আবার খেলতে পারবেন।");
    }

    /* ===== COOLDOWN ===== */
    const now = Date.now();
    if (now - (data.lastMines || 0) < 10_000)
      return message.reply("⏳ Please wait before playing again.");

    let wallet = BigInt(user.money || 0);

    /* ===== INPUT ===== */
    const bet = utils.parseAmount(args[0], "wallet", wallet, 0, 0);
    const minesCount = parseInt(args[1]);

    if (!bet || bet <= 0n || isNaN(minesCount))
      return message.reply("❌ Usage: mines <bet> <mines>");

    if (wallet < bet)
      return message.reply("❌ Not enough balance.");

    if (minesCount < 1 || minesCount > 10)
      return message.reply("❌ Mines must be between 1 and 10.");

    // লিমিট ১ বাড়ানো হলো
    minesCountLog += 1;

    /* ===== GENERATE BOARD ===== */
    const tiles = Array(GRID_SIZE).fill("💎");
    let placed = 0;

    while (placed < minesCount) {
      const i = Math.floor(Math.random() * GRID_SIZE);
      if (tiles[i] !== "💣") {
        tiles[i] = "💣";
        placed++;
      }
    }

    /* ===== AUTO PICKS ===== */
    const maxSafe = GRID_SIZE - minesCount;
    const safeTarget = Math.min(
      Math.floor(Math.random() * 5) + 1,
      maxSafe
    );

    let exploded = false;
    let safeOpened = 0;

    const pickOrder = Array.from({ length: GRID_SIZE }, (_, i) => i);
    for (let i = pickOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pickOrder[i], pickOrder[j]] = [pickOrder[j], pickOrder[i]];
    }

    const sent = await message.reply("💣 Mines game starting...");
    await sleep(800);

    for (let i = 0; i < safeTarget; i++) {
      const idx = pickOrder[i]; 

      if (tiles[idx] === "💣") {
        exploded = true;
        break;
      }

      safeOpened++;
      await sleep(400); 
    }

    try {
      await api.editMessage(
        `💣 MINES GAME\n\n` +
        `👤 Player: ${name}\n` +
        `📊 Today's Play: ${minesCountLog}/30\n` +
        `🔓 Safe tiles opened: ${safeOpened}\n` +
        `💥 Mines: ${minesCount}`,
        sent.messageID
      );
    } catch (e) {}

    /* ===== MULTIPLIER ===== */
    let multiplier = 1.0;
    if (!exploded) {
      if (safeOpened >= 5) multiplier = 5.0;
      else if (safeOpened === 4) multiplier = 3.0;
      else if (safeOpened === 3) multiplier = 2.0;
      else if (safeOpened === 2) multiplier = 1.5;
      else multiplier = 1.2;
    }

    /* ===== RESULT ===== */
    let profit = 0n;
    let resultText = "";

    const minesStats = data.minesStats || { win: "0", lose: "0" };

    if (exploded) {
      wallet -= bet;
      profit = -bet;

      minesStats.lose =
        (BigInt(minesStats.lose) + bet).toString();

      resultText = "💥 BOOM! You hit a mine!";
    }
    else {
      const VIP_MULTIPLIER = isVIP ? 1.3 : 1.0;
      const rawWin =
        Number(bet) * multiplier * VIP_MULTIPLIER;

      const win = BigInt(Math.floor(rawWin));

      wallet = wallet - bet + win; 
      profit = win - bet; 

      minesStats.win =
        (BigInt(minesStats.win) + profit).toString();

      resultText =
        `🎉 SAFE CASHOUT x${multiplier}` +
        (isVIP ? "\n👑 VIP Bonus: +30%" : "");
    }

    /* ===== SAFE SAVE USER (রিসেট প্রোটেকশন) ===== */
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

    /* ===== FINAL MESSAGE ===== */
    let out =
      `💣 MINES RESULT\n\n` +
      `👤 Player: ${name}\n` +
      `📊 Today's Play: ${minesCountLog}/30\n` +
      `💣 Mines: ${minesCount}\n` +
      `🔓 Safe tiles: ${safeOpened}\n\n` +
      `${resultText}\n\n` +
      `💵 Bet: ${utils.formatMoney(bet)}\n`;

    if (profit > 0n)
      out += `💰 Win: +${utils.formatMoney(profit)}\n`;
    else
      out += `💸 Loss: -${utils.formatMoney(-profit)}\n`;

    out += `🏦 New Balance: ${utils.formatMoney(wallet)}`;

    await sleep(800);
    api.editMessage(out, sent.messageID);
  }
};
