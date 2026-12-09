(function (global) {
  const KNIGHT_STEPS = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KING_STEPS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const BISHOP_DIRECTIONS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const ROOK_DIRECTIONS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const inside = (row, col) => row >= 0 && row < 8 && col >= 0 && col < 8;

  function createGame() {
    const backRank = "rnbqkbnr";
    const board = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (let col = 0; col < 8; col++) {
      board[0][col] = { type: backRank[col], color: "b" };
      board[1][col] = { type: "p", color: "b" };
      board[6][col] = { type: "p", color: "w" };
      board[7][col] = { type: backRank[col], color: "w" };
    }
    return {
      board,
      turn: "w",
      castling: { wK: true, wQ: true, bK: true, bQ: true },
      enPassant: null,
      moves: 0,
      status: "playing"
    };
  }

  function isSquareAttacked(game, row, col, byColor) {
    const pawnRow = row + (byColor === "w" ? 1 : -1);
    for (const pawnCol of [col - 1, col + 1]) {
      if (inside(pawnRow, pawnCol) && game.board[pawnRow][pawnCol]?.color === byColor && game.board[pawnRow][pawnCol]?.type === "p") return true;
    }
    for (const [dr, dc] of KNIGHT_STEPS) {
      const piece = inside(row + dr, col + dc) ? game.board[row + dr][col + dc] : null;
      if (piece?.color === byColor && piece.type === "n") return true;
    }
    for (const [dr, dc] of KING_STEPS) {
      const piece = inside(row + dr, col + dc) ? game.board[row + dr][col + dc] : null;
      if (piece?.color === byColor && piece.type === "k") return true;
    }
    for (const [directions, types] of [[BISHOP_DIRECTIONS, ["b", "q"]], [ROOK_DIRECTIONS, ["r", "q"]]]) {
      for (const [dr, dc] of directions) {
        let nextRow = row + dr;
        let nextCol = col + dc;
        while (inside(nextRow, nextCol)) {
          const piece = game.board[nextRow][nextCol];
          if (piece) {
            if (piece.color === byColor && types.includes(piece.type)) return true;
            break;
          }
          nextRow += dr;
          nextCol += dc;
        }
      }
    }
    return false;
  }

  function isInCheck(game, color) {
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = game.board[row][col];
        if (piece?.color === color && piece.type === "k") return isSquareAttacked(game, row, col, color === "w" ? "b" : "w");
      }
    }
    return true;
  }

  function pseudoMoves(game, row, col) {
    const piece = game.board[row][col];
    if (!piece) return [];
    const moves = [];
    const add = (toRow, toCol, extra = {}) => {
      if (inside(toRow, toCol)) moves.push({ from: { r: row, c: col }, to: { r: toRow, c: toCol }, ...extra });
    };
    const canLand = (toRow, toCol) => inside(toRow, toCol) && game.board[toRow][toCol]?.color !== piece.color;

    if (piece.type === "p") {
      const direction = piece.color === "w" ? -1 : 1;
      const startRow = piece.color === "w" ? 6 : 1;
      const nextRow = row + direction;
      if (inside(nextRow, col) && !game.board[nextRow][col]) {
        add(nextRow, col, { promotion: nextRow === 0 || nextRow === 7 ? "q" : null });
        if (row === startRow && !game.board[row + direction * 2][col]) add(row + direction * 2, col);
      }
      for (const nextCol of [col - 1, col + 1]) {
        if (!inside(nextRow, nextCol)) continue;
        const target = game.board[nextRow][nextCol];
        if (target && target.color !== piece.color) add(nextRow, nextCol, { promotion: nextRow === 0 || nextRow === 7 ? "q" : null });
        else if (game.enPassant?.r === nextRow && game.enPassant?.c === nextCol) add(nextRow, nextCol, { enPassant: true });
      }
    } else if (piece.type === "n") {
      for (const [dr, dc] of KNIGHT_STEPS) if (canLand(row + dr, col + dc)) add(row + dr, col + dc);
    } else if (piece.type === "k") {
      for (const [dr, dc] of KING_STEPS) if (canLand(row + dr, col + dc)) add(row + dr, col + dc);
      const homeRow = piece.color === "w" ? 7 : 0;
      const enemy = piece.color === "w" ? "b" : "w";
      if (row === homeRow && col === 4 && !isSquareAttacked(game, row, col, enemy)) {
        const kingSide = `${piece.color}K`;
        if (game.castling[kingSide] && !game.board[row][5] && !game.board[row][6] &&
            game.board[row][7]?.type === "r" && game.board[row][7]?.color === piece.color &&
            !isSquareAttacked(game, row, 5, enemy) && !isSquareAttacked(game, row, 6, enemy)) add(row, 6, { castle: "king" });
        const queenSide = `${piece.color}Q`;
        if (game.castling[queenSide] && !game.board[row][1] && !game.board[row][2] && !game.board[row][3] &&
            game.board[row][0]?.type === "r" && game.board[row][0]?.color === piece.color &&
            !isSquareAttacked(game, row, 3, enemy) && !isSquareAttacked(game, row, 2, enemy)) add(row, 2, { castle: "queen" });
      }
    } else {
      const directions = piece.type === "b" ? BISHOP_DIRECTIONS
        : piece.type === "r" ? ROOK_DIRECTIONS
          : [...BISHOP_DIRECTIONS, ...ROOK_DIRECTIONS];
      for (const [dr, dc] of directions) {
        let nextRow = row + dr;
        let nextCol = col + dc;
        while (inside(nextRow, nextCol)) {
          const target = game.board[nextRow][nextCol];
          if (target?.color === piece.color) break;
          add(nextRow, nextCol);
          if (target) break;
          nextRow += dr;
          nextCol += dc;
        }
      }
    }
    return moves;
  }

  function applyMove(game, move) {
    const board = game.board.map(row => row.slice());
    const moving = board[move.from.r][move.from.c];
    const captured = move.enPassant ? board[move.from.r][move.to.c] : board[move.to.r][move.to.c];
    board[move.from.r][move.from.c] = null;
    if (move.enPassant) board[move.from.r][move.to.c] = null;
    board[move.to.r][move.to.c] = move.promotion ? { type: move.promotion, color: moving.color } : moving;

    if (move.castle === "king") {
      board[move.to.r][5] = board[move.to.r][7];
      board[move.to.r][7] = null;
    } else if (move.castle === "queen") {
      board[move.to.r][3] = board[move.to.r][0];
      board[move.to.r][0] = null;
    }

    const castling = { ...game.castling };
    if (moving.type === "k") {
      castling[`${moving.color}K`] = false;
      castling[`${moving.color}Q`] = false;
    }
    if (moving.type === "r") clearRookRight(castling, moving.color, move.from.r, move.from.c);
    if (captured?.type === "r") clearRookRight(castling, captured.color, move.to.r, move.to.c);
    const enPassant = moving.type === "p" && Math.abs(move.to.r - move.from.r) === 2
      ? { r: (move.from.r + move.to.r) / 2, c: move.from.c }
      : null;
    return { board, castling, enPassant, moving, captured };
  }

  function clearRookRight(castling, color, row, col) {
    const homeRow = color === "w" ? 7 : 0;
    if (row !== homeRow) return;
    if (col === 0) castling[`${color}Q`] = false;
    if (col === 7) castling[`${color}K`] = false;
  }

  function getLegalMoves(game, color = game.turn) {
    const moves = [];
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = game.board[row][col];
        if (piece?.color !== color) continue;
        for (const move of pseudoMoves(game, row, col)) {
          const next = applyMove(game, move);
          if (!isInCheck({ ...game, ...next }, color)) moves.push(move);
        }
      }
    }
    return moves;
  }

  function makeMove(game, from, to) {
    const move = getLegalMoves(game).find(candidate =>
      candidate.from.r === from.r && candidate.from.c === from.c &&
      candidate.to.r === to.r && candidate.to.c === to.c
    );
    if (!move) throw new Error("That is not a legal move.");
    const result = applyMove(game, move);
    game.board = result.board;
    game.castling = result.castling;
    game.enPassant = result.enPassant;
    game.turn = game.turn === "w" ? "b" : "w";
    game.moves++;
    const check = isInCheck(game, game.turn);
    const replies = getLegalMoves(game);
    game.status = replies.length ? check ? "check" : "playing" : check ? "checkmate" : "stalemate";
    return {
      move,
      piece: result.moving,
      captured: result.captured,
      check,
      checkmate: game.status === "checkmate",
      stalemate: game.status === "stalemate",
      status: game.status
    };
  }

  function classifyDialogueLine(line) {
    const text = String(line || "");
    if (/\bcheck[\s-]?mate\b|\bmate\b/i.test(text)) return "checkmate";
    if (/\b(capture|captured|captures|capturing|take|takes|took|taken|snatched|sacrifice|sacrificed)\b/i.test(text)) return "capture";
    if (/\b(check|checking|threat|threatened)\b/i.test(text)) return "check";
    return "general";
  }

  function selectDialogueLine(lines, event, lastLine = null) {
    const preferences = {
      checkmate: ["checkmate", "check", "capture", "general"],
      capture: ["capture", "general"],
      check: ["check", "general"],
      move: ["general"]
    }[event] || ["general"];
    for (const category of preferences) {
      const candidates = lines.filter(line => classifyDialogueLine(line) === category);
      if (candidates.length) {
        const freshCandidates = candidates.filter(line => line !== lastLine);
        const choices = freshCandidates.length ? freshCandidates : candidates;
        return choices[Math.floor(Math.random() * choices.length)];
      }
    }
    return null;
  }

  const api = { createGame, getLegalMoves, makeMove, classifyDialogueLine, selectDialogueLine };
  global.ChessGame = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
