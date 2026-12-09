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

test("dialogue is classified and selected for matching move events", () => {
  const lines = ["A sharp capture!", "Checkmate.", "A quiet move.", "You are in check."];
  assert.equal(ChessGame.classifyDialogueLine(lines[0]), "capture");
  assert.equal(ChessGame.classifyDialogueLine(lines[1]), "checkmate");
  assert.equal(ChessGame.classifyDialogueLine(lines[3]), "check");
  assert.equal(ChessGame.selectDialogueLine(lines, "capture"), lines[0]);
  assert.equal(ChessGame.selectDialogueLine(lines, "checkmate"), lines[1]);
  assert.equal(ChessGame.selectDialogueLine(lines, "move"), lines[2]);
  assert.equal(ChessGame.selectDialogueLine(lines, "check"), lines[3]);
  assert.equal(ChessGame.selectDialogueLine(["Nice one!"], "capture"), "Nice one!");
});
