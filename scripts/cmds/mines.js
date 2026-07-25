const utils = require("../../utils.js");

const GRID_SIZE = 25;
const FIXED_MINES = 5;
const MAX_PICK = 5;
const DAILY_LIMIT = 30;
const COOLDOWN = 10_000;

// Running games
const activeGames = new Map();

/* =========================
   HELPERS
========================= */

function getToday() {
  return new Date().toLocaleDateString("en-US", {
    timeZone: "Asia/Dhaka"
  });
}

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function createBoard(game, selected = []) {
  const selectedSet = new Set(selected);
  const board = [];

  for (let i = 0; i < GRID_SIZE; i++) {
    if (selectedSet.has(i)) {
      board.push(
        game.mines.has(i)
          ? "💣"
          : "💎"
      );
    } else {
      board.push(
        String(i + 1).padStart(2, "0")
      );
    }
  }

  let output = "";

  for (let row = 0; row < 5; row++) {
    output += board
      .slice(row * 5, row * 5 + 5)
      .join("  ");

    if (row < 4) {
      output += "\n";
    }
  }

  return output;
}

function deleteReply(messageID) {
  try {
    global.GoatBot.onReply.delete(messageID);
  } catch (_) {}
}

/* =========================
   COMMAND
========================= */

module.exports = {
  config: {
    name: "mines",
    aliases: [],
    version: "5.0",
    author: "Rakib",
    role: 0,
    category: "economy",

    description: {
      en: "Select up to 5 boxes and win up to 5x",
      bn: "সর্বোচ্চ ৫টি বক্স নির্বাচন করে ৫x পর্যন্ত জিতুন"
    },

    guide: {
      en: "{pn} <bet>",
      bn: "{pn} <bet>"
    }
  },

  /* =========================
     START GAME
  ========================= */

  onStart: async function ({
    message,
    event,
    args,
    usersData,
    commandName
  }) {
    try {
      const uid = String(event.senderID);

      const user =
        await usersData.get(uid) || {};

      const data =
        user.data || {};

      const name =
        user.name || "Unknown";

      const isVIP =
        data.vip === true;

      /* ===== ACTIVE GAME ===== */

      if (activeGames.has(uid)) {
        return message.reply(
          "❌ আপনার একটি Mines Game ইতিমধ্যে চলছে!\n\n" +
          "আগের Game-এর Message-এ Reply দিয়ে Box নির্বাচন করুন।"
        );
      }

      /* ===== DAILY LIMIT ===== */

      const today = getToday();

      let minesCountLog = 0;

      if (
        data.minesLog &&
        data.minesLog.date === today
      ) {
        minesCountLog = Number(
          data.minesLog.count || 0
        );
      }

      if (minesCountLog >= DAILY_LIMIT) {
        return message.reply(
          `❌ আজকের ${DAILY_LIMIT} বার Mines খেলার Limit শেষ!\n\n` +
          "আগামীকাল আবার খেলতে পারবেন।"
        );
      }

      /* ===== COOLDOWN ===== */

      const now = Date.now();

      const lastMines =
        Number(data.lastMines || 0);

      if (
        now - lastMines <
        COOLDOWN
      ) {
        const remaining =
          Math.ceil(
            (
              COOLDOWN -
              (now - lastMines)
            ) / 1000
          );

        return message.reply(
          `⏳ ${remaining} সেকেন্ড পরে আবার খেলুন।`
        );
      }

      /* ===== WALLET ===== */

      let wallet =
        BigInt(user.money || 0);

      /* =========================
         BET INPUT
      ========================= */

      const bet =
        utils.parseAmount(
          args[0],
          "wallet",
          wallet,
          0,
          0
        );

      if (
        !bet ||
        bet <= 0n
      ) {
        return message.reply(
          "❌ Usage:\n\n" +
          "mines <bet>\n\n" +
          "Example:\n" +
          "mines 1000"
        );
      }

      if (wallet < bet) {
        return message.reply(
          "❌ আপনার Wallet-এ পর্যাপ্ত Balance নেই।"
        );
      }

      /* =========================
         GENERATE 5 MINES
      ========================= */

      const positions =
        shuffle(
          Array.from(
            { length: GRID_SIZE },
            (_, i) => i
          )
        );

      const mines =
        new Set(
          positions.slice(
            0,
            FIXED_MINES
          )
        );

      /* =========================
         CUT BET
      ========================= */

      wallet -= bet;
      minesCountLog++;

      await usersData.set(uid, {
        ...user,

        money: wallet.toString(),

        data: {
          ...data,

          lastMines: now,

          minesLog: {
            date: today,
            count: minesCountLog
          }
        }
      });

      /* =========================
         CREATE GAME
      ========================= */

      const game = {
        uid,
        name,
        bet,

        mines,
        minesCount: FIXED_MINES,

        isVIP,

        messageID: null,

        createdAt: Date.now()
      };

      activeGames.set(uid, game);

      /* =========================
         BOARD
      ========================= */

      const board =
        createBoard(game);

      const text =
        `💣 MINES GAME\n\n` +

        `👤 Player: ${name}\n` +
        `💵 Bet: ${utils.formatMoney(bet)}\n` +
        `💣 Mines: ${FIXED_MINES}\n` +
        `💎 Safe Boxes: ${GRID_SIZE - FIXED_MINES}\n` +
        `📊 Today's Play: ${minesCountLog}/${DAILY_LIMIT}\n\n` +

        `${board}\n\n` +

        `🎯 ১ থেকে ${MAX_PICK}টি Box নির্বাচন করুন\n\n` +

        `↩️ এই Message-এ Reply দিন\n` +
        `Example: 3 7 12 18 25\n\n` +

        `💎 1 Box Safe = 1x\n` +
        `💎 2 Box Safe = 2x\n` +
        `💎 3 Box Safe = 3x\n` +
        `💎 4 Box Safe = 4x\n` +
        `💎 5 Box Safe = 5x\n\n` +

        `⚠️ একটি Box-এও 💣 থাকলে পুরো Bet Loss!\n\n` +

        `🔒 শুধু ${name} এই Game খেলতে পারবে।`;

      const sent =
        await message.reply(text);

      game.messageID =
        sent.messageID;

      global.GoatBot.onReply.set(
        sent.messageID,
        {
          commandName,
          author: uid,
          gameOwner: uid
        }
      );

    } catch (err) {
      console.error(
        "MINES START ERROR:",
        err
      );

      return message.reply(
        "❌ Mines Game Start করতে সমস্যা হয়েছে।"
      );
    }
  },

  /* =========================
     REPLY
  ========================= */

  onReply: async function ({
    api,
    message,
    event,
    Reply,
    usersData
  }) {
    try {
      const uid =
        String(event.senderID);

      /* =========================
         ONLY BET OWNER
      ========================= */

      if (
        uid !==
        String(Reply.gameOwner)
      ) {
        return;
      }

      const game =
        activeGames.get(uid);

      if (!game) {
        deleteReply(
          Reply.messageID
        );

        return;
      }

      /* =========================
         INPUT
      ========================= */

      const input =
        String(
          event.body || ""
        ).trim();

      if (!input) {
        return;
      }

      /*
        Supported:

        1
        1 5
        1 5 10
        1 5 10 15
        1 5 10 15 20

        এছাড়াও:
        1,5,10,15,20
      */

      const parts =
        input
          .split(/[\s,]+/)
          .filter(Boolean);

      /* ===== MAX 5 ===== */

      if (
        parts.length < 1 ||
        parts.length > MAX_PICK
      ) {
        return message.reply(
          `❌ একবারে ১ থেকে ${MAX_PICK}টি Box নির্বাচন করতে পারবেন!\n\n` +
          "Example:\n" +
          "3 7 12 18 25"
        );
      }

      /* =========================
         VALIDATE
      ========================= */

      const numbers = [];

      for (const part of parts) {

        if (!/^\d+$/.test(part)) {
          return message.reply(
            "❌ শুধু Box Number লিখুন।\n\n" +
            "Example:\n" +
            "3 7 12 18 25"
          );
        }

        const number =
          Number(part);

        if (
          !Number.isInteger(number) ||
          number < 1 ||
          number > GRID_SIZE
        ) {
          return message.reply(
            `❌ Box Number অবশ্যই 1 থেকে ${GRID_SIZE}-এর মধ্যে হতে হবে।`
          );
        }

        numbers.push(number);
      }

      /* =========================
         DUPLICATE CHECK
      ========================= */

      const unique =
        new Set(numbers);

      if (
        unique.size !==
        numbers.length
      ) {
        return message.reply(
          "❌ একই Box একাধিকবার নির্বাচন করা যাবে না!\n\n" +
          "Example:\n" +
          "2 7 13 19 25"
        );
      }

      /* =========================
         INDEXES
      ========================= */

      const selected =
        numbers.map(
          number => number - 1
        );

      /* =========================
         CHECK RESULT
      ========================= */

      const hitMines =
        selected.filter(
          index =>
            game.mines.has(index)
        );

      const safeBoxes =
        selected.filter(
          index =>
            !game.mines.has(index)
        );

      const exploded =
        hitMines.length > 0;

      /* =========================
         LOAD LATEST USER DATA
      ========================= */

      const user =
        await usersData.get(uid) || {};

      const data =
        user.data || {};

      let wallet =
        BigInt(user.money || 0);

      const minesStats = {
        win:
          String(
            data.minesStats?.win || "0"
          ),

        lose:
          String(
            data.minesStats?.lose || "0"
          )
      };

      /* =========================
         GAME ENDS AFTER ONE REPLY
      ========================= */

      activeGames.delete(uid);

      deleteReply(
        game.messageID
      );

      /* =========================
         LOSS
      ========================= */

      if (exploded) {

        minesStats.lose =
          (
            BigInt(
              minesStats.lose
            ) +
            game.bet
          ).toString();

        await usersData.set(uid, {
          ...user,

          data: {
            ...data,
            minesStats
          }
        });

        const board =
          createBoard(
            game,
            selected
          );

        const selectedText =
          numbers.join(", ");

        const mineBoxText =
          hitMines
            .map(
              index => index + 1
            )
            .join(", ");

        const result =
          `💥 BOOM! MINE HIT!\n\n` +

          `👤 Player: ${game.name}\n\n` +

          `${board}\n\n` +

          `🎯 Selected: ${selectedText}\n` +
          `💎 Safe Boxes: ${safeBoxes.length}\n` +
          `💣 Mine Hit: ${hitMines.length}\n` +
          `💥 Mine Box: ${mineBoxText}\n\n` +

          `💸 পুরো Bet Loss!\n` +
          `💸 Lost: -${utils.formatMoney(game.bet)}\n\n` +

          `🏦 Balance: ${utils.formatMoney(wallet)}`;

        try {
          await api.editMessage(
            result,
            game.messageID
          );
        } catch (_) {
          await message.reply(
            result
          );
        }

        return;
      }

      /* =========================
         WIN
      ========================= */

      /*
        সব selected box safe হলে:

        1 box = 1x
        2 box = 2x
        3 box = 3x
        4 box = 4x
        5 box = 5x
      */

      const multiplier =
        BigInt(
          safeBoxes.length
        );

      let basePayout =
        game.bet * multiplier;

      /* =========================
         VIP BONUS
      ========================= */

      let vipBonus = 0n;

      if (game.isVIP) {
        vipBonus =
          (
            basePayout * 30n
          ) / 100n;
      }

      const payout =
        basePayout + vipBonus;

      /*
        Bet শুরুতেই কাটা হয়েছে।
        এখন payout wallet-এ ফেরত যাবে।
      */

      wallet += payout;

      const profit =
        payout - game.bet;

      /* =========================
         STATS
      ========================= */

      if (profit > 0n) {
        minesStats.win =
          (
            BigInt(
              minesStats.win
            ) +
            profit
          ).toString();
      }

      /* =========================
         SAVE MONEY
      ========================= */

      await usersData.set(uid, {
        ...user,

        money:
          wallet.toString(),

        data: {
          ...data,
          minesStats
        }
      });

      /* =========================
         RESULT
      ========================= */

      const board =
        createBoard(
          game,
          selected
        );

      const selectedText =
        numbers.join(", ");

      let result =
        `🎉 MINES WIN!\n\n` +

        `👤 Player: ${game.name}\n\n` +

        `${board}\n\n` +

        `🎯 Selected: ${selectedText}\n` +
        `💎 Safe Boxes: ${safeBoxes.length}\n` +
        `💣 Mine Hit: 0\n\n` +

        `🔥 Multiplier: ${multiplier}x\n\n` +

        `💵 Bet: ${utils.formatMoney(game.bet)}\n`;

      if (game.isVIP) {
        result +=
          `👑 VIP Bonus: +${utils.formatMoney(vipBonus)} (30%)\n`;
      }

      result +=
        `💰 Payout: ${utils.formatMoney(payout)}\n`;

      if (profit > 0n) {
        result +=
          `📈 Profit: +${utils.formatMoney(profit)}\n`;
      } else {
        result +=
          `➖ Profit: ${utils.formatMoney(0n)}\n`;
      }

      result +=
        `\n🏦 Balance: ${utils.formatMoney(wallet)}`;

      try {
        await api.editMessage(
          result,
          game.messageID
        );
      } catch (_) {
        await message.reply(
          result
        );
      }

    } catch (err) {
      console.error(
        "MINES REPLY ERROR:",
        err
      );
    }
  }
};
