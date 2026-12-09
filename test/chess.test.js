const test = require("node:test");
const assert = require("node:assert/strict");
const ChessGame = require("../chess.js");

function move(game, from, to) {
  return ChessGame.makeMove(game, { r: from[0], c: from[1] }, { r: to[0], c: to[1] });
}

test("initial position has 20 legal moves", () => {
  const game = ChessGame.createGame();
  assert.equal(ChessGame.getLegalMoves(game).length, 20);
});

test("captures return the captured piece and update the board", () => {
  const game = ChessGame.createGame();
  move(game, [6, 4], [4, 4]);
  move(game, [1, 3], [3, 3]);
  const result = move(game, [4, 4], [3, 3]);
  assert.deepEqual(result.captured, { type: "p", color: "b" });
  assert.deepEqual(game.board[3][3], { type: "p", color: "w" });
});

test("checkmate is recognized after Fool's Mate", () => {
  const game = ChessGame.createGame();
  move(game, [6, 5], [5, 5]);
  move(game, [1, 4], [3, 4]);
  move(game, [6, 6], [4, 6]);
  const result = move(game, [0, 3], [4, 7]);
  assert.equal(result.checkmate, true);
  assert.equal(game.status, "checkmate");
  assert.equal(ChessGame.getLegalMoves(game).length, 0);
});

test("en passant captures the passed pawn", () => {
  const game = ChessGame.createGame();
  move(game, [6, 4], [4, 4]);
  move(game, [1, 0], [2, 0]);
  move(game, [4, 4], [3, 4]);
  move(game, [1, 3], [3, 3]);
  const result = move(game, [3, 4], [2, 3]);
  assert.deepEqual(result.captured, { type: "p", color: "b" });
  assert.equal(game.board[3][3], null);
});

test("castling moves both the king and rook", () => {
  const game = ChessGame.createGame();
  move(game, [6, 4], [4, 4]);
  move(game, [1, 4], [3, 4]);
  move(game, [7, 6], [5, 5]);
  move(game, [0, 1], [2, 2]);
  move(game, [7, 5], [6, 4]);
  move(game, [0, 6], [2, 5]);
  move(game, [7, 4], [7, 6]);
  assert.deepEqual(game.board[7][6], { type: "k", color: "w" });
  assert.deepEqual(game.board[7][5], { type: "r", color: "w" });
});

test("illegal moves are rejected without changing the position", () => {
  const game = ChessGame.createGame();
  const before = JSON.stringify(game);
  assert.throws(() => move(game, [6, 4], [3, 4]), /legal move/);
  assert.equal(JSON.stringify(game), before);
});

test("higher Elo searches deeper to avoid a material trap", () => {
  const game = ChessGame.createGame();
  game.board = Array.from({ length: 8 }, () => Array(8).fill(null));
  game.board[7][7] = { type: "k", color: "w" };
  game.board[0][7] = { type: "k", color: "b" };
  game.board[3][3] = { type: "q", color: "b" };
  game.board[4][0] = { type: "r", color: "w" };
  game.board[4][4] = { type: "p", color: "w" };
  game.turn = "b";

  const originalRandom = Math.random;
  try {
    Math.random = () => 0.99;
    assert.deepEqual(ChessGame.chooseBotMove(game, 700).to, { r: 4, c: 4 });
    assert.notDeepEqual(ChessGame.chooseBotMove(game, 2800).to, { r: 4, c: 4 });
  } finally {
    Math.random = originalRandom;
  }
});

test("dialogue selection uses the assigned event category and can use random lines", () => {
  const originalRandom = Math.random;
  const dialogue = {
    botInCheck: ["I need to defend."],
    botGivesCheck: ["Check!"],
    botCapture: ["Got that one."],
    playerCapture: ["You found a piece."],
    botWins: ["Victory."],
    botLoses: ["Well played."],
    draw: ["A fair draw."],
    random: ["A thought for any moment."]
  };
  try {
    Math.random = () => 0;
    assert.equal(ChessGame.selectDialogueLine(dialogue, "botInCheck"), dialogue.botInCheck[0]);
    assert.equal(ChessGame.selectDialogueLine(dialogue, "botGivesCheck"), dialogue.botGivesCheck[0]);
    assert.equal(ChessGame.selectDialogueLine(dialogue, "botCapture"), dialogue.botCapture[0]);
    assert.equal(ChessGame.selectDialogueLine(dialogue, "playerCapture"), dialogue.playerCapture[0]);
    assert.equal(ChessGame.selectDialogueLine(dialogue, "botWins"), dialogue.botWins[0]);
    assert.equal(ChessGame.selectDialogueLine(dialogue, "botLoses"), dialogue.botLoses[0]);
    assert.equal(ChessGame.selectDialogueLine(dialogue, "draw"), dialogue.draw[0]);
    assert.equal(ChessGame.selectDialogueLine(dialogue, "random"), dialogue.random[0]);
    assert.equal(ChessGame.selectDialogueLine({ random: ["Anytime."] }, "botCapture"), "Anytime.");
    assert.equal(ChessGame.selectDialogueLine({}, "draw"), null);
  } finally {
    Math.random = originalRandom;
  }
});

test("event-specific dialogue takes priority over random lines", () => {
  const originalRandom = Math.random;
  const dialogue = { botWins: ["Victory."], random: ["A thought for any moment."] };
  try {
    Math.random = () => 0.99;
    assert.equal(ChessGame.selectDialogueLine(dialogue, "botWins"), dialogue.botWins[0]);
  } finally {
    Math.random = originalRandom;
  }
});
