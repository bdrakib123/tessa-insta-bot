const fs = require("fs");
const { loadImage, createCanvas } = require("canvas");

const AIMove = { current: null };

const AI_MODES = {
  easy: "easy",
  medium: "medium",
  hard: "hard"
};

const GAME_TIME = 10 * 60 * 1000; // 10 minutes


// ========================================
// BOARD
// ========================================

function createBoard() {
  return Array.from({ length: 3 }, () => Array(3).fill(0));
}

function startBoard(isX) {
  return {
    board: createBoard(),
    isX,
    gameOn: true
  };
}


// ========================================
// DISPLAY BOARD
// ========================================

async function displayBoard(data) {
  const path = `${__dirname}/cache/ttt-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}.png`;

  const canvas = createCanvas(1200, 1200);
  const ctx = canvas.getContext("2d");

  const bg = await loadImage(
    "https://drive.google.com/uc?export=download&id=1VKcobV7gy61CBGQkT_oLi7MWyabBsX5w"
  );

  const O = await loadImage(
    "https://drive.google.com/uc?export=download&id=15bKGBC6vpjhl7WXO8bdtNEiZiHbgfa7c"
  );

  const X = await loadImage(
    "https://drive.google.com/uc?export=download&id=1widguWSE69VIAl81Fx7Vxt6Fg-mvm3oA"
  );

  ctx.drawImage(bg, 0, 0, 1200, 1200);

  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const piece = data.board[i][j];

      const x = 54 + 366 * j;
      const y = 54 + 366 * i;

      if (piece === 1)
        ctx.drawImage(X, x, y, 360, 360);

      if (piece === 2)
        ctx.drawImage(O, x, y, 360, 360);
    }
  }

  fs.mkdirSync(require("path").dirname(path), { recursive: true });
  fs.writeFileSync(path, canvas.toBuffer("image/png"));

  return fs.createReadStream(path);
}


// ========================================
// GAME FUNCTIONS
// ========================================

function getAvailable(board) {
  const moves = [];

  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      if (board[i][j] === 0)
        moves.push([i, j]);
    }
  }

  return moves;
}

function placeMove(board, move, player) {
  board[move[0]][move[1]] = player;
}

function checkWin(board, player) {
  for (let i = 0; i < 3; i++) {
    if (board[i].every(v => v === player))
      return true;

    if (board.every(row => row[i] === player))
      return true;
  }

  if ([0, 1, 2].every(i => board[i][i] === player))
    return true;

  if ([0, 1, 2].every(i => board[i][2 - i] === player))
    return true;

  return false;
}

function checkDraw(board) {
  return (
    getAvailable(board).length === 0 &&
    !checkWin(board, 1) &&
    !checkWin(board, 2)
  );
}


// ========================================
// MINIMAX AI
// ========================================

function minimax(board, depth, isAI) {
  if (checkWin(board, 1))
    return 10 - depth;

  if (checkWin(board, 2))
    return depth - 10;

  if (checkDraw(board))
    return 0;


  // AI
  if (isAI) {
    let best = -Infinity;

    for (const move of getAvailable(board)) {
      placeMove(board, move, 1);

      const score = minimax(
        board,
        depth + 1,
        false
      );

      placeMove(board, move, 0);

      if (score > best)
        best = score;

      if (depth === 0 && score === best)
        AIMove.current = move;
    }

    return best;
  }


  // PLAYER
  let best = Infinity;

  for (const move of getAvailable(board)) {
    placeMove(board, move, 2);

    const score = minimax(
      board,
      depth + 1,
      true
    );

    placeMove(board, move, 0);

    best = Math.min(best, score);
  }

  return best;
}


// ========================================
// AI HELPERS
// ========================================

function findWinningMove(board, player) {
  for (const move of getAvailable(board)) {
    placeMove(board, move, player);

    const win = checkWin(board, player);

    placeMove(board, move, 0);

    if (win)
      return move;
  }

  return null;
}


// ========================================
// EASY AI
// Random move
// ========================================

function easyMove(board) {
  const moves = getAvailable(board);

  if (!moves.length)
    return null;

  return moves[
    Math.floor(Math.random() * moves.length)
  ];
}


// ========================================
// MEDIUM AI
// Win > Block > Random
// ========================================

function mediumMove(board) {

  const winningMove =
    findWinningMove(board, 1);

  if (winningMove)
    return winningMove;


  const blockingMove =
    findWinningMove(board, 2);

  if (blockingMove)
    return blockingMove;


  return easyMove(board);
}


// ========================================
// HARD AI
// Perfect Minimax
// ========================================

function hardMove(board) {

  AIMove.current = null;

  minimax(
    board,
    0,
    true
  );

  return AIMove.current;
}


// ========================================
// GET AI MOVE
// ========================================

function getAIMove(board, mode) {

  switch (mode) {

    case AI_MODES.easy:
      return easyMove(board);

    case AI_MODES.medium:
      return mediumMove(board);

    case AI_MODES.hard:
      return hardMove(board);

    default:
      return mediumMove(board);
  }
}


// ========================================
// UNIQUE GAME KEY
// ========================================
//
// Same group + different user
// = different game
//

function getGameKey(threadID, senderID) {
  return `${threadID}:${senderID}`;
}


// ========================================
// DELETE GAME
// ========================================

function deleteGame(gameKey) {
  const data = global.GoatBot.tictactoe?.get(gameKey);

  if (!data)
    return false;

  if (data.timeout) {
    clearTimeout(data.timeout);
  }

  global.GoatBot.tictactoe.delete(gameKey);

  return true;
}


// ========================================
// MODULE
// ========================================

module.exports = {
  config: {
    name: "ttt",
    version: "5.1",
    author: "Hoon",
    role: 0,
    shortDescription: "TicTacToe Pro",
    category: "game"
  },


  // ========================================
  // START GAME
  // ========================================

  onStart: async function ({
    message,
    args,
    event
  }) {
    const {
      threadID,
      senderID
    } = event;


    
    // ========================================
    // AI MODE
    // ========================================

    const requestedMode =
      String(args[0] || "hard").toLowerCase();

    if (
      !["easy", "medium", "hard"].includes(
        requestedMode
      ) &&
      requestedMode !== "delete"
    ) {
      return message.reply(
        "❌ Invalid mode!\n\n" +
        "🎮 Available modes:\n" +
        "• ttt easy\n" +
        "• ttt medium\n" +
        "• ttt hard\n\n" +
        "💡 Default: hard"
      );
    }

    const mode = requestedMode;

// Create map
    global.GoatBot.tictactoe ??= new Map();


    // Unique game key
    const gameKey = getGameKey(
      threadID,
      senderID
    );


    // ========================================
    // DELETE COMMAND
    // ========================================

    if (
      args[0]?.toLowerCase() === "delete"
    ) {
      if (
        !global.GoatBot.tictactoe.has(
          gameKey
        )
      ) {
        return message.reply(
          "❌ You don't have an active TicTacToe game!"
        );
      }

      deleteGame(gameKey);

      return message.reply(
        "🗑️ Your TicTacToe game has been deleted."
      );
    }


    // ========================================
    // CHECK EXISTING GAME
    // ========================================

    const oldGame =
      global.GoatBot.tictactoe.get(gameKey);


    if (oldGame) {

      // Check expiry
      if (
        !oldGame.expiresAt ||
        Date.now() >= oldGame.expiresAt
      ) {
        deleteGame(gameKey);
      } else {
        return message.reply(
          "⚠️ You already have a TicTacToe game running!\n\n" +
          "🎮 Finish your current game first.\n" +
          "🗑️ Or use `ttt delete` to delete it."
        );
      }
    }


    // ========================================
    // CREATE GAME
    // ========================================

    const data = startBoard(true);

    const createdAt = Date.now();

    const expiresAt =
      createdAt + GAME_TIME;


    // ========================================
    // AUTO DELETE AFTER 10 MINUTES
    // ========================================

    const timeout = setTimeout(() => {

      const currentGame =
        global.GoatBot.tictactoe.get(
          gameKey
        );

      if (!currentGame)
        return;


      // Don't delete a newer game
      if (
        currentGame.expiresAt !==
        expiresAt
      ) {
        return;
      }


      global.GoatBot.tictactoe.delete(
        gameKey
      );

    }, GAME_TIME);


    // ========================================
    // SAVE GAME
    // ========================================

    global.GoatBot.tictactoe.set(
      gameKey,
      {
        ...data,

        player: senderID,

        threadID,


        mode,
        createdAt,

        expiresAt,

        timeout
      }
    );


    // ========================================
    // SEND BOARD
    // ========================================

    const img =
      await displayBoard(data);


    return message.reply(
      {
        body:
          "🎮 TicTacToe started!\n\n" +
          "❌ X = AI\n" +
          "⭕ O = You\n\n" +
          `🤖 Difficulty: ${mode.toUpperCase()}\n\n` +
          "🔢 Reply with a number from 1-9\n" +
          "⏰ Time limit: 10 minutes",

        attachment: img
      },

      (err, info) => {

        if (err || !info)
          return;


        global.GoatBot.onReply.set(
          info.messageID,
          {
            commandName: "ttt",

            player: senderID,

            gameKey
          }
        );
      }
    );
  },


  // ========================================
  // REPLY / PLAYER MOVE
  // ========================================

  onReply: async function ({
    message,
    event,
    Reply
  }) {

    const {
      threadID,
      senderID,
      body
    } = event;


    // ========================================
    // PLAYER SECURITY
    // ========================================

    if (
      Reply.player !== senderID
    ) {
      return message.reply(
        "❌ This is not your game!\n\n" +
        "🎮 Start your own game with `ttt`."
      );
    }


    // ========================================
    // GAME KEY
    // ========================================

    const gameKey =
      Reply.gameKey ||
      getGameKey(
        threadID,
        senderID
      );


    // ========================================
    // GET GAME
    // ========================================

    const data =
      global.GoatBot.tictactoe.get(
        gameKey
      );


    if (!data) {
      return message.reply(
        "❌ Your TicTacToe game is no longer active.\n\n" +
        "🎮 Start a new game with `ttt`."
      );
    }


    // ========================================
    // THREAD SECURITY
    // ========================================

    if (
      data.threadID !== threadID
    ) {
      return message.reply(
        "❌ This game belongs to another group."
      );
    }


    // ========================================
    // PLAYER SECURITY
    // ========================================

    if (
      data.player !== senderID
    ) {
      return message.reply(
        "❌ This is not your game!"
      );
    }


    // ========================================
    // EXPIRY CHECK
    // ========================================

    if (
      !data.expiresAt ||
      Date.now() >= data.expiresAt
    ) {

      deleteGame(gameKey);

      return message.reply(
        "⏰ Time Up!\n\n" +
        "Your TicTacToe game expired after 10 minutes.\n\n" +
        "🎮 Start a new game with `ttt`."
      );
    }


    // ========================================
    // INPUT
    // ========================================

    const num =
      parseInt(
        String(body).trim()
      );


    if (
      isNaN(num) ||
      num < 1 ||
      num > 9
    ) {
      return message.reply(
        "❌ Choose a number from 1-9."
      );
    }


    // ========================================
    // CONVERT 1-9 TO BOARD POSITION
    // ========================================

    const row =
      Math.floor(
        (num - 1) / 3
      );

    const col =
      (num - 1) % 3;


    // ========================================
    // CELL CHECK
    // ========================================

    if (
      data.board[row][col] !== 0
    ) {
      return message.reply(
        "⚠️ Cell already taken!"
      );
    }


    // ========================================
    // PLAYER MOVE
    // ========================================

    placeMove(
      data.board,
      [row, col],
      2
    );


    // ========================================
    // PLAYER WINS
    // ========================================

    if (
      checkWin(
        data.board,
        2
      )
    ) {

      deleteGame(gameKey);

      const img =
        await displayBoard(data);

      return message.reply({
        body:
          "🎉 You Win! 🏆\n\n" +
          "Congratulations!",

        attachment: img
      });
    }


    // ========================================
    // DRAW AFTER PLAYER MOVE
    // ========================================

    if (
      checkDraw(data.board)
    ) {

      deleteGame(gameKey);

      const img =
        await displayBoard(data);

      return message.reply({
        body:
          "🤝 Draw!\n\n" +
          "Nobody wins.",

        attachment: img
      });
    }


    // ========================================
    // AI MOVE
    // ========================================

    // ========================================
    // AI MOVE
    // ========================================

    const aiMove =
      getAIMove(
        data.board,
        data.mode || "hard"
      );

    if (aiMove) {

      placeMove(
        data.board,
        aiMove,
        1
      );
    }


    // ========================================
    // AI WINS
    // ========================================

    if (
      checkWin(
        data.board,
        1
      )
    ) {

      deleteGame(gameKey);

      const img =
        await displayBoard(data);

      return message.reply({
        body:
          "🤖 AI Wins! 😈\n\n" +
          "Better luck next time!",

        attachment: img
      });
    }


    // ========================================
    // DRAW AFTER AI MOVE
    // ========================================

    if (
      checkDraw(data.board)
    ) {

      deleteGame(gameKey);

      const img =
        await displayBoard(data);

      return message.reply({
        body:
          "🤝 Draw!\n\n" +
          "Nobody wins.",

        attachment: img
      });
    }


    // ========================================
    // CONTINUE GAME
    // ========================================

    const img =
      await displayBoard(data);


    return message.reply(
      {
        body:
          "🎮 Your move!\n\n" +
          `🤖 Difficulty: ${(data.mode || "hard").toUpperCase()}\n\n` +
          "🔢 Reply with a number from 1-9\n" +
          "⏰ 10 minute time limit",

        attachment: img
      },

      (err, info) => {

        if (err || !info)
          return;


        global.GoatBot.onReply.set(
          info.messageID,
          {
            commandName: "ttt",

            player: senderID,

            gameKey
          }
        );
      }
    );
  }
};
