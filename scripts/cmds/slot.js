const utils = require("../../utils.js");

const EMOJIS = ["🍒", "🍋", "🍉", "⭐", "💎"];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Instagram/ICA edit requests can hang for a long time.
// Race each edit against a short deadline and always consume late rejections.
async function safeEdit(api, text, messageID) {
  if (!api || typeof api.editMessage !== "function" || !messageID) {
    return false;
  }

  try {
    // Wait for the real Instagram response. A timeout cannot cancel
    // the underlying request and may cause an old frame to appear later.
    const result = await api.editMessage(text, messageID);

    if (result === false || result == null) {
      const error =
        api.lastEditError ||
        api.api?.message?.lastEditError ||
        api.api?.lastEditError;

      console.warn(
        "[slot] Message edit failed:",
        error?.stack || error?.message || error || "Instagram returned false"
      );
      return false;
    }

    return true;
  } catch (error) {
    console.warn(
      "[slot] Message edit failed:",
      error?.stack || error?.message || error
    );
    return false;
  }
}

module.exports = {
  config: {
    name: "slot",
    aliases: ["slots"],
    version: "2.0",
    author: "Hoon",
    role: 0,
    category: "economy"
  },

  onStart: async function ({ api, message, event, args, usersData }) {
    try {
      const uid = event?.senderID;
      if (!uid || !usersData?.get || !usersData?.set) {
        return await message.reply("❌ User data service is unavailable. Please try again later.");
      }

      const user = await usersData.get(uid) || {};
      const data = user.data && typeof user.data === "object" ? user.data : {};
      const name = String(user.name || "Unknown").slice(0, 40);

      // Daily limit (Bangladesh time).
      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Dhaka",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(new Date());

      const slotLog = data.slotLog && data.slotLog.date === today
        ? data.slotLog
        : { date: today, count: 0 };
      const slotCount = Math.max(0, Number(slotLog.count) || 0);

      if (slotCount >= 30) {
        return await message.reply("❌ আপনি আজকে ৩০ বার খেলার লিমিট শেষ করেছেন। আগামীকাল আবার খেলতে পারবেন।");
      }

      const now = Date.now();
      const lastSlotTime = Number(data.lastSlotTime) || 0;
      if (now - lastSlotTime < 10000) {
        return await message.reply("⏳ আবার খেলতে ১০ সেকেন্ড অপেক্ষা করুন।");
      }

      let wallet = utils.safeBigInt(user.money);
      let bank = utils.safeBigInt(data.bank);
      const bet = utils.parseAmount(args?.[0], "wallet", wallet, bank, 0n);

      if (typeof bet !== "bigint" || bet <= 0n) {
        return await message.reply("❌ সঠিক bet amount দিন। উদাহরণ: slot 100 অথবা slot 1k");
      }
      if (wallet < bet) {
        return await message.reply("❌ আপনার wallet-এ পর্যাপ্ত টাকা নেই।");
      }

      // Determine the result before saving, so a failed animation cannot affect the result.
      const spin = () => EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
      const result = [spin(), spin(), spin()];
      let multiplier = 0n;
      let title = "💀 NO MATCH!";

      if (result[0] === result[1] && result[1] === result[2]) {
        multiplier = 5n;
        title = "💎 JACKPOT! 3 MATCH!";
      } else if (
        result[0] === result[1] ||
        result[1] === result[2] ||
        result[0] === result[2]
      ) {
        multiplier = 2n;
        title = "✨ NICE! 2 MATCH!";
      }

      let profit = -bet;
      let resultLine;
      if (multiplier > 0n) {
        profit = bet * multiplier;
        wallet += profit;
        resultLine = `💰 Win: +${utils.formatMoney(profit)}`;
      } else {
        wallet -= bet;
        resultLine = `💸 Loss: -${utils.formatMoney(bet)}`;
      }

      const fixed = utils.applyWalletLimit(wallet, bank);
      wallet = fixed.wallet;
      bank = fixed.bank;

      const nextCount = slotCount + 1;
      await usersData.set(uid, {
        ...user,
        money: wallet.toString(),
        data: {
          ...data,
          bank: bank.toString(),
          lastSlotTime: now,
          slotLog: { date: today, count: nextCount },
          slotWin: (
            utils.safeBigInt(data.slotWin) +
            (profit > 0n ? profit : 0n)
          ).toString()
        }
      });

      const formatBoard = (symbols, heading) =>
        `🎰 ${symbols.join(" | ")}\n` +
        `${heading}\n\n` +
        `👤 Player: ${name}\n` +
        `📊 Today's Play: ${nextCount}/30\n` +
        `💵 Bet: ${utils.formatMoney(bet)}\n` +
        `💼 Wallet: ${utils.formatMoney(wallet)}\n` +
        `🏦 Bank: ${utils.formatMoney(bank)}`;

      // One initial send; all animation edits are guarded against timeouts.
      let sent;
      try {
        sent = await message.reply(
          formatBoard(["❓", "❓", "❓"], "✨ The wheel is spinning...")
        );
      } catch (error) {
        console.warn("[slot] Initial reply failed:", error?.code || error?.message || error);
        return;
      }

      const messageID = sent?.messageID || sent?.messageId;
      if (!messageID) return;

      const frames = [
        { symbols: [spin(), "❓", "❓"], heading: "✨ Spinning..." },
        { symbols: [spin(), spin(), "❓"], heading: "✨ Almost there..." },
        { symbols: result, heading: `${resultLine}\n\n${title}` }
      ];

      for (let i = 0; i < frames.length; i++) {
        await sleep(i === 2 ? 450 : 350);
        const frame = frames[i];
        const edited = await safeEdit(
          api,
          formatBoard(frame.symbols, frame.heading),
          messageID
        );

        // If edit endpoint is unavailable, stop animation quietly.
        if (!edited) break;
      }
    } catch (error) {
      console.error("[slot] Command failed safely:", error?.stack || error);
      try {
        await message.reply("⚠️ Slot চালাতে সমস্যা হয়েছে। আপনার balance save হয়েছে কি না নিশ্চিত না হলে আবার bet দেবেন না; কিছুক্ষণ পর retry করুন।");
      } catch (replyError) {
        console.error("[slot] Error reply failed:", replyError?.code || replyError?.message || replyError);
      }
    }
  }
};
