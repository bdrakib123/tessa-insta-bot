module.exports = {
  config: {
    name: "tttt",
    aliases: ["tictactoe"],
    version: "5.0",
    author: "Hoon",
    countDown: 5,
    role: 0,

    shortDescription: {
      en: "Play tic-tac-toe with bot"
    },

    longDescription: {
      en: "Single player tic-tac-toe game against bot"
    },

    category: "game",
    guide: "{pn}"
  },

  onStart: async function ({
    event,
    message,
    usersData
  }) {

    // ========================================
    // GLOBAL GAME OBJECT
    // ========================================

    if (!global.game)
      global.game = {};


    // ========================================
    // UNIQUE GAME KEY
    // GROUP + PLAYER
    // ========================================

    const gameKey =
      `${event.threadID}_${event.senderID}`;


    // ========================================
    // CHECK EXISTING GAME
    // ========================================

    const oldGame =
      global.game[gameKey];


    if (oldGame) {

      // Old game expired
      if (
        Date.now() >= oldGame.expiresAt
      ) {

        if (oldGame.timer)
          clearTimeout(oldGame.timer);

        delete global.game[gameKey];

      } else {

        return message.reply(
          "⚠️ A game is already running.\n\n" +
          "🎮 Finish your current game first."
        );
      }
    }


    // ========================================
    // PLAYER NAME
    // ========================================

    const playerName =
      await usersData.getName(
        event.senderID
      );


    // ========================================
    // 10 MINUTE TIMER
    // ========================================

    const GAME_TIME =
      10 * 60 * 1000;

    const createdAt =
      Date.now();

    const expiresAt =
      createdAt + GAME_TIME;


    // ========================================
    // GAME OBJECT
    // ========================================

    const game = {

      on: true,

      board: [
        "🔲", "🔲", "🔲",
        "🔲", "🔲", "🔲",
        "🔲", "🔲", "🔲"
      ],

      player: event.senderID,

      playerName,

      threadID: event.threadID,

      turn: event.senderID,

      bid: null,

      createdAt,

      expiresAt,

      timer: null
    };


    // ========================================
    // AUTO DELETE AFTER 10 MINUTES
    // ========================================

    game.timer = setTimeout(() => {

      const currentGame =
        global.game[gameKey];


      if (!currentGame)
        return;


      // Make sure it's the same game
      if (
        currentGame.expiresAt !==
        expiresAt
      ) {
        return;
      }


      currentGame.on = false;

      delete global.game[gameKey];

    }, GAME_TIME);
    game.timer.unref?.();


    // ========================================
    // SAVE GAME
    // ========================================

    global.game[gameKey] = game;


    // ========================================
    // SEND BOARD
    // ========================================

    message.send(
      formatBoard(game.board) +
      "\n\n⏰ Time limit: 10 minutes",

      (err, info) => {

        if (err || !info)
          return;

        game.bid =
          info.messageID;
      }
    );
  },


  // ========================================
  // ON CHAT
  // ========================================

  onChat: async function ({
    event,
    message
  }) {

    if (!global.game)
      return;


    // ========================================
    // USER'S OWN GAME
    // ========================================

    const gameKey =
      `${event.threadID}_${event.senderID}`;


    const game =
      global.game[gameKey];


    // ========================================
    // NO GAME
    // ========================================

    if (!game)
      return;


    if (!game.on)
      return;


    // ========================================
    // CHECK 10 MINUTE EXPIRY
    // ========================================

    if (
      Date.now() >= game.expiresAt
    ) {

      if (game.timer)
        clearTimeout(game.timer);

      game.on = false;

      delete global.game[gameKey];

      return message.reply(
        "⏰ Time Up!\n\n" +
        "Your TicTacToe game expired after 10 minutes.\n\n" +
        "🎮 Start a new game."
      );
    }


    // ========================================
    // ONLY REPLY MESSAGE
    // ========================================

    if (
      event.type !== "message_reply"
    ) {
      return;
    }


    if (
      !event.messageReply ||
      event.messageReply.messageID !== game.bid
    ) {
      return;
    }


    // ========================================
    // PLAYER SECURITY
    // ========================================

    if (
      event.senderID !== game.player
    ) {

      return message.reply(
        "❌ This is not your game."
      );
    }


    // ========================================
    // MOVE
    // ========================================

    const move =
      parseInt(
        String(event.body).trim()
      );


    if (
      isNaN(move) ||
      move < 1 ||
      move > 9
    ) {

      return message.reply(
        "❌ Reply with a number from 1-9."
      );
    }


    // ========================================
    // POSITION CHECK
    // ========================================

    if (
      game.board[move - 1] !== "🔲"
    ) {

      return message.reply(
        "⚠️ That position is already taken."
      );
    }


    // ========================================
    // PLAYER MOVE ❌
    // ========================================

    game.board[move - 1] = "❌";


    // ========================================
    // PLAYER WIN
    // ========================================

    if (
      checkWinner(
        game.board,
        "❌"
      )
    ) {

      game.on = false;

      if (game.timer)
        clearTimeout(game.timer);

      delete global.game[gameKey];

      return message.send(
        formatBoard(game.board) +
        "\n\n🎉 You Win! 🏆"
      );
    }


    // ========================================
    // DRAW
    // ========================================

    if (
      isDraw(game.board)
    ) {

      game.on = false;

      if (game.timer)
        clearTimeout(game.timer);

      delete global.game[gameKey];

      return message.send(
        formatBoard(game.board) +
        "\n\n🤝 Match Draw!"
      );
    }


    // ========================================
    // BOT MOVE ⭕
    // ========================================

    const botMove =
      getBotMove(game.board);


    if (
      botMove === null
    ) {

      game.on = false;

      if (game.timer)
        clearTimeout(game.timer);

      delete global.game[gameKey];

      return message.send(
        formatBoard(game.board) +
        "\n\n🤝 Match Draw!"
      );
    }


    game.board[botMove] = "⭕";


    // ========================================
    // BOT WIN
    // ========================================

    if (
      checkWinner(
        game.board,
        "⭕"
      )
    ) {

      game.on = false;

      if (game.timer)
        clearTimeout(game.timer);

      delete global.game[gameKey];

      return message.send(
        formatBoard(game.board) +
        "\n\n🤖 Bot Wins!"
      );
    }


    // ========================================
    // DRAW AFTER BOT MOVE
    // ========================================

    if (
      isDraw(game.board)
    ) {

      game.on = false;

      if (game.timer)
        clearTimeout(game.timer);

      delete global.game[gameKey];

      return message.send(
        formatBoard(game.board) +
        "\n\n🤝 Match Draw!"
      );
    }


    // ========================================
    // NEW BOARD
    // ========================================

    message.send(
      formatBoard(game.board) +
      "\n\n⏰ Time limit: 10 minutes",

      (err, info) => {

        if (err || !info)
          return;

        game.bid =
          info.messageID;
      }
    );
  }
};


// ========================================
// FORMAT BOARD
// ========================================

function formatBoard(board) {

  return `${board[0]}${board[1]}${board[2]}
${board[3]}${board[4]}${board[5]}
${board[6]}${board[7]}${board[8]}

Reply with number (1-9)

1️⃣2️⃣3️⃣
4️⃣5️⃣6️⃣
7️⃣8️⃣9️⃣`;
}


// ========================================
// WIN CHECK
// ========================================

function checkWinner(
  b,
  symbol
) {

  const wins = [

    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],

    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],

    [0, 4, 8],
    [2, 4, 6]

  ];

  return wins.some(
    combo =>
      b[combo[0]] === symbol &&
      b[combo[1]] === symbol &&
      b[combo[2]] === symbol
  );
}


// ========================================
// DRAW CHECK
// ========================================

function isDraw(board) {

  return board.every(
    cell => cell !== "🔲"
  );
}


// ========================================
// SIMPLE BOT AI
// ========================================

function getBotMove(board) {

  const empty = board
    .map(
      (val, index) =>
        val === "🔲"
          ? index
          : null
    )
    .filter(
      val => val !== null
    );


  if (empty.length === 0)
    return null;


  return empty[
    Math.floor(
      Math.random() * empty.length
    )
  ];
}
