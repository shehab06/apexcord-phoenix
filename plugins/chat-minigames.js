// @description Multiplayer 1v1 Board & Card Games — /play ttt, ttt4, c4, battleship, checkers, othello, nim, rps, blackjack, stop (friends need NO plugin!)
// @version 3.1.0
// @author Sh3hab
// @permissions gateway discord-read discord-write

const NUM = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣"];
const COLS_L = ["A","B","C","D","E","F","G","H"];
const WINS3 = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const SUITS = ["♠️","♥️","♦️","♣️"];
const RANKS = ["A","2","3","4","5","6","7","8","9","10","J","Q","K"];

const games = new Map();
let currentUserId = null;

async function postMsg(ch, content) {
  const r = await phoenix.discord.post(`/channels/${ch}/messages`, { content });
  if (!r.ok) return null;
  try { return r.json(); } catch { return null; }
}
async function editMsg(ch, id, content) {
  if (!id) return postMsg(ch, content);
  const r = await phoenix.discord.patch(`/channels/${ch}/messages/${id}`, { content });
  if (!r.ok) return postMsg(ch, content);
  return true;
}

// ── 1. Tic-Tac-Toe (3x3) ──────────────────────────────────────────────────────
function win3(b) {
  for (const [a,c,d] of WINS3) if (b[a] && b[a]===b[c] && b[a]===b[d]) return b[a];
  return b.every(Boolean) ? "DRAW" : null;
}
function renderTtt(g, footer) {
  const c = (i) => g.board[i]==="X" ? "❌" : g.board[i]==="O" ? "⭕" : NUM[i];
  return `🎮 **Tic-Tac-Toe:** <@${g.p1}> (❌) vs <@${g.p2}> (⭕)\n\n${c(0)} ${c(1)} ${c(2)}\n${c(3)} ${c(4)} ${c(5)}\n${c(6)} ${c(7)} ${c(8)}\n\n${footer}`;
}

// ── 2. Ultimate Tic-Tac-Toe (4x4, 4-in-a-row) ────────────────────────────────
function win4(b) {
  const lines = [
    [0,1,2,3],[4,5,6,7],[8,9,10,11],[12,13,14,15],
    [0,4,8,12],[1,5,9,13],[2,6,10,14],[3,7,11,15],
    [0,5,10,15],[3,6,9,12],
  ];
  for (const [a,c,d,e] of lines) if (b[a] && b[a]===b[c] && b[a]===b[d] && b[a]===b[e]) return b[a];
  return b.every(Boolean) ? "DRAW" : null;
}
function renderTtt4(g, footer) {
  const rows = [];
  for (let r = 0; r < 4; r++) {
    let line = `${COLS_L[r]} `;
    for (let c = 0; c < 4; c++) {
      const v = g.board[r*4+c];
      line += v==="X" ? "❌" : v==="O" ? "⭕" : "⬜";
    }
    rows.push(line);
  }
  return `🎮 **4×4 Tic-Tac-Toe:** <@${g.p1}> (❌) vs <@${g.p2}> (⭕)\n\`  1 2 3 4\`\n${rows.join("\n")}\n\n${footer}`;
}

// ── 3. Connect-4 ──────────────────────────────────────────────────────────────
function winC4(grid, m) {
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
    if (grid[r][c] !== m) continue;
    if (c+3<7 && grid[r][c+1]===m && grid[r][c+2]===m && grid[r][c+3]===m) return true;
    if (r+3<6 && grid[r+1][c]===m && grid[r+2][c]===m && grid[r+3][c]===m) return true;
    if (r+3<6 && c+3<7 && grid[r+1][c+1]===m && grid[r+2][c+2]===m && grid[r+3][c+3]===m) return true;
    if (r+3<6 && c-3>=0 && grid[r+1][c-1]===m && grid[r+2][c-2]===m && grid[r+3][c-3]===m) return true;
  }
  return false;
}
function renderC4(g, footer) {
  const rows = g.grid.map((r) => r.map((v) => v==="R" ? "🔴" : v==="Y" ? "🟡" : "⚫").join(""));
  rows.push("1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣");
  return `🎮 **Connect-4:** <@${g.p1}> (🔴) vs <@${g.p2}> (🟡)\n\n${rows.join("\n")}\n\n${footer}`;
}

// ── 4. Battleship (5x5 Co-op / Competitive Hunt) ──────────────────────────────
function makeShips() {
  const set = new Set();
  while (set.size < 5) {
    const r = Math.floor(Math.random() * 5);
    const c = Math.floor(Math.random() * 5);
    set.add(`${r},${c}`);
  }
  return set;
}
function renderBattleship(g, footer) {
  const rows = ["`  1 2 3 4 5`"];
  for (let r = 0; r < 5; r++) {
    let line = `${COLS_L[r]} `;
    for (let c = 0; c < 5; c++) {
      const k = `${r},${c}`;
      line += g.shots.has(k) ? (g.ships.has(k) ? "💥" : "🌊") : "🟦";
    }
    rows.push(line);
  }
  return `🚢 **Battleship (5×5):** <@${g.p1}> (${g.s1} hits) vs <@${g.p2}> (${g.s2} hits)\nShips left: **${5 - g.s1 - g.s2}**\n${rows.join("\n")}\n\n${footer}`;
}

// ── 5. Othello / Reversi (6x6) ────────────────────────────────────────────────
const DIRS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
function othelloFlips(grid, r, c, me) {
  if (grid[r][c]) return [];
  const opp = me === "B" ? "W" : "B";
  const all = [];
  for (const [dr, dc] of DIRS) {
    const line = [];
    let nr = r + dr, nc = c + dc;
    while (nr >= 0 && nr < 6 && nc >= 0 && nc < 6 && grid[nr][nc] === opp) {
      line.push([nr, nc]); nr += dr; nc += dc;
    }
    if (line.length && nr >= 0 && nr < 6 && nc >= 0 && nc < 6 && grid[nr][nc] === me) all.push(...line);
  }
  return all;
}
function hasOthelloMove(grid, me) {
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) if (othelloFlips(grid, r, c, me).length) return true;
  return false;
}
function renderOthello(g, footer) {
  let bCount = 0, wCount = 0;
  const rows = ["`  1 2 3 4 5 6`"];
  for (let r = 0; r < 6; r++) {
    let line = `${COLS_L[r]} `;
    for (let c = 0; c < 6; c++) {
      const v = g.grid[r][c];
      if (v === "B") { bCount++; line += "⚫"; }
      else if (v === "W") { wCount++; line += "⚪"; }
      else line += "🟩";
    }
    rows.push(line);
  }
  return `⚫⚪ **Othello (6×6):** <@${g.p1}> (⚫ ${bCount}) vs <@${g.p2}> (⚪ ${wCount})\n${rows.join("\n")}\n\n${footer}`;
}

// ── 6. Checkers (6x6 Fast Checkers) ───────────────────────────────────────────
function makeCheckers() {
  const g = Array.from({ length: 6 }, () => Array(6).fill(""));
  for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) if ((r + c) % 2 === 1) g[r][c] = "r";
  for (let r = 4; r < 6; r++) for (let c = 0; c < 6; c++) if ((r + c) % 2 === 1) g[r][c] = "b";
  return g;
}
function renderCheckers(g, footer) {
  const rows = ["`  1 2 3 4 5 6`"];
  for (let r = 0; r < 6; r++) {
    let line = `${COLS_L[r]} `;
    for (let c = 0; c < 6; c++) {
      const v = g.grid[r][c];
      line += v==="r" ? "🔴" : v==="R" ? "👑" : v==="b" ? "🔵" : v==="B" ? "💠" : ((r+c)%2 ? "⬛" : "⬜");
    }
    rows.push(line);
  }
  return `♟️ **Checkers:** <@${g.p1}> (🔵) vs <@${g.p2}> (🔴)\n${rows.join("\n")}\n\n${footer}`;
}

// ── 7. Nim (Last Matchstick) ──────────────────────────────────────────────────
function renderNim(g, footer) {
  const rows = g.piles.map((n, i) => `Row **${i+1}**: ${n > 0 ? "🔥".repeat(n) : "*(empty)*"} (${n})`);
  return `🔥 **Nim (Don't take the last 🔥!):** <@${g.p1}> vs <@${g.p2}>\n\n${rows.join("\n")}\n\n${footer}`;
}

// ── 8. Blackjack (21 vs Dealer) ───────────────────────────────────────────────
function drawCard() {
  return { r: RANKS[Math.floor(Math.random() * RANKS.length)], s: SUITS[Math.floor(Math.random() * SUITS.length)] };
}
function handVal(cards) {
  let sum = 0, aces = 0;
  for (const c of cards) {
    if (c.r === "A") { sum += 11; aces++; }
    else if (["K","Q","J"].includes(c.r)) sum += 10;
    else sum += Number(c.r);
  }
  while (sum > 21 && aces > 0) { sum -= 10; aces--; }
  return sum;
}
function fmtHand(cards) { return cards.map((c) => `${c.r}${c.s}`).join(" "); }

// ── Gateway Move Handler ──────────────────────────────────────────────────────
if (phoenix.gateway) {
  if (phoenix.gateway.ready) {
    phoenix.on(phoenix.gateway.ready, (p) => { if (p && p.user && p.user.id) currentUserId = p.user.id; });
  }

  if (phoenix.gateway.messageCreate) {
    phoenix.on(phoenix.gateway.messageCreate, async (msg) => {
      if (!msg || !msg.channel_id || !msg.author || !msg.author.id || msg.author.bot) return;
      const g = games.get(msg.channel_id);
      if (!g) return;
      const text = String(msg.content || "").trim();
      const uid = msg.author.id;

      // Tic-Tac-Toe 3x3
      if (g.type === "ttt") {
        if (uid !== (g.turn === "X" ? g.p1 : g.p2)) return;
        const m = text.match(/^([1-9])$/);
        if (!m) return;
        const idx = Number(m[1]) - 1;
        if (g.board[idx]) return;
        g.board[idx] = g.turn;
        const w = win3(g.board);
        if (w === "X" || w === "O") {
          games.delete(msg.channel_id);
          await editMsg(msg.channel_id, g.msgId, renderTtt(g, `🏆 **<@${w==="X"?g.p1:g.p2}> wins!**`));
        } else if (w === "DRAW") {
          games.delete(msg.channel_id);
          await editMsg(msg.channel_id, g.msgId, renderTtt(g, "🤝 **Draw!**"));
        } else {
          g.turn = g.turn === "X" ? "O" : "X";
          await editMsg(msg.channel_id, g.msgId, renderTtt(g, `Turn: <@${g.turn==="X"?g.p1:g.p2}> (${g.turn==="X"?"❌":"⭕"}) — type \`1-9\``));
        }
        return;
      }

      // 4x4 Tic-Tac-Toe
      if (g.type === "ttt4") {
        if (uid !== (g.turn === "X" ? g.p1 : g.p2)) return;
        const m = text.toUpperCase().match(/^([A-D])([1-4])$/);
        if (!m) return;
        const idx = COLS_L.indexOf(m[1]) * 4 + (Number(m[2]) - 1);
        if (g.board[idx]) return;
        g.board[idx] = g.turn;
        const w = win4(g.board);
        if (w === "X" || w === "O") {
          games.delete(msg.channel_id);
          await editMsg(msg.channel_id, g.msgId, renderTtt4(g, `🏆 **<@${w==="X"?g.p1:g.p2}> wins 4-in-a-row!**`));
        } else if (w === "DRAW") {
          games.delete(msg.channel_id);
          await editMsg(msg.channel_id, g.msgId, renderTtt4(g, "🤝 **Draw!**"));
        } else {
          g.turn = g.turn === "X" ? "O" : "X";
          await editMsg(msg.channel_id, g.msgId, renderTtt4(g, `Turn: <@${g.turn==="X"?g.p1:g.p2}> — type coords like \`B3\``));
        }
        return;
      }

      // Connect-4
      if (g.type === "c4") {
        if (uid !== (g.turn === "R" ? g.p1 : g.p2)) return;
        const m = text.match(/^([1-7])$/);
        if (!m) return;
        const col = Number(m[1]) - 1;
        let row = -1;
        for (let r = 5; r >= 0; r--) if (!g.grid[r][col]) { row = r; break; }
        if (row < 0) return;
        g.grid[row][col] = g.turn;
        if (winC4(g.grid, g.turn)) {
          games.delete(msg.channel_id);
          await editMsg(msg.channel_id, g.msgId, renderC4(g, `🏆 **<@${g.turn==="R"?g.p1:g.p2}> connected 4 and wins!**`));
        } else if (g.grid[0].every(Boolean)) {
          games.delete(msg.channel_id);
          await editMsg(msg.channel_id, g.msgId, renderC4(g, "🤝 **Draw!**"));
        } else {
          g.turn = g.turn === "R" ? "Y" : "R";
          await editMsg(msg.channel_id, g.msgId, renderC4(g, `Turn: <@${g.turn==="R"?g.p1:g.p2}> (${g.turn==="R"?"🔴":"🟡"}) — type \`1-7\``));
        }
        return;
      }

      // Battleship 5x5
      if (g.type === "battleship") {
        if (uid !== (g.turn === 1 ? g.p1 : g.p2)) return;
        const m = text.toUpperCase().match(/^([A-E])([1-5])$/);
        if (!m) return;
        const k = `${COLS_L.indexOf(m[1])},${Number(m[2]) - 1}`;
        if (g.shots.has(k)) return;
        g.shots.add(k);
        const hit = g.ships.has(k);
        if (hit) { if (g.turn === 1) g.s1++; else g.s2++; }
        if (g.s1 + g.s2 >= 5) {
          games.delete(msg.channel_id);
          const winTxt = g.s1 > g.s2 ? `<@${g.p1}> wins (${g.s1}-${g.s2})!` : g.s2 > g.s1 ? `<@${g.p2}> wins (${g.s2}-${g.s1})!` : "Tie!";
          await editMsg(msg.channel_id, g.msgId, renderBattleship(g, `🏆 **All ships sunk! ${winTxt}**`));
        } else {
          g.turn = g.turn === 1 ? 2 : 1;
          await editMsg(msg.channel_id, g.msgId, renderBattleship(g, `${hit ? "💥 **HIT!**" : "🌊 Miss."} Turn: <@${g.turn===1?g.p1:g.p2}> — fire like \`C3\``));
        }
        return;
      }

      // Othello 6x6
      if (g.type === "othello") {
        if (uid !== (g.turn === "B" ? g.p1 : g.p2)) return;
        const m = text.toUpperCase().match(/^([A-F])([1-6])$/);
        if (!m) return;
        const r = COLS_L.indexOf(m[1]), c = Number(m[2]) - 1;
        const flips = othelloFlips(g.grid, r, c, g.turn);
        if (!flips.length) return;
        g.grid[r][c] = g.turn;
        for (const [fr, fc] of flips) g.grid[fr][fc] = g.turn;

        let next = g.turn === "B" ? "W" : "B";
        if (!hasOthelloMove(g.grid, next)) {
          if (!hasOthelloMove(g.grid, g.turn)) {
            games.delete(msg.channel_id);
            let b = 0, w = 0;
            for (const row of g.grid) for (const v of row) { if (v==="B") b++; else if (v==="W") w++; }
            const res = b > w ? `<@${g.p1}> wins!` : w > b ? `<@${g.p2}> wins!` : "Draw!";
            await editMsg(msg.channel_id, g.msgId, renderOthello(g, `🏆 **Game Over! ${res}**`));
            return;
          }
          next = g.turn;
        }
        g.turn = next;
        await editMsg(msg.channel_id, g.msgId, renderOthello(g, `Turn: <@${g.turn==="B"?g.p1:g.p2}> (${g.turn==="B"?"⚫":"⚪"}) — type coords like \`C4\``));
        return;
      }

      // Checkers 6x6
      if (g.type === "checkers") {
        if (uid !== (g.turn === "b" ? g.p1 : g.p2)) return;
        const m = text.toUpperCase().match(/^([A-F])([1-6])\s+([A-F])([1-6])$/);
        if (!m) return;
        const r1 = COLS_L.indexOf(m[1]), c1 = Number(m[2]) - 1;
        const r2 = COLS_L.indexOf(m[3]), c2 = Number(m[4]) - 1;
        const piece = g.grid[r1][c1];
        if (!piece || piece.toLowerCase() !== g.turn || g.grid[r2][c2]) return;
        const dr = r2 - r1, dc = c2 - c1;
        const isKing = piece === piece.toUpperCase();
        if (!isKing && ((g.turn === "b" && dr >= 0) || (g.turn === "r" && dr <= 0))) return;

        if (Math.abs(dr) === 1 && Math.abs(dc) === 1) {
          g.grid[r2][c2] = (g.turn === "b" && r2 === 0) ? "B" : (g.turn === "r" && r2 === 5) ? "R" : piece;
          g.grid[r1][c1] = "";
        } else if (Math.abs(dr) === 2 && Math.abs(dc) === 2) {
          const mr = (r1 + r2) / 2, mc = (c1 + c2) / 2;
          const mid = g.grid[mr][mc];
          if (!mid || mid.toLowerCase() === g.turn) return;
          g.grid[mr][mc] = "";
          g.grid[r2][c2] = (g.turn === "b" && r2 === 0) ? "B" : (g.turn === "r" && r2 === 5) ? "R" : piece;
          g.grid[r1][c1] = "";
        } else return;

        let bLeft = 0, rLeft = 0;
        for (const row of g.grid) for (const v of row) { if (v.toLowerCase()==="b") bLeft++; else if (v.toLowerCase()==="r") rLeft++; }
        if (bLeft === 0 || rLeft === 0) {
          games.delete(msg.channel_id);
          await editMsg(msg.channel_id, g.msgId, renderCheckers(g, `🏆 **<@${bLeft>0?g.p1:g.p2}> wins!**`));
        } else {
          g.turn = g.turn === "b" ? "r" : "b";
          await editMsg(msg.channel_id, g.msgId, renderCheckers(g, `Turn: <@${g.turn==="b"?g.p1:g.p2}> (${g.turn==="b"?"🔵":"🔴"}) — move like \`E2 D3\``));
        }
        return;
      }

      // Nim
      if (g.type === "nim") {
        if (uid !== (g.turn === 1 ? g.p1 : g.p2)) return;
        const m = text.match(/^([1-3])\s+([1-3])$/);
        if (!m) return;
        const row = Number(m[1]) - 1, take = Number(m[2]);
        if (g.piles[row] < take) return;
        g.piles[row] -= take;
        const total = g.piles[0] + g.piles[1] + g.piles[2];
        if (total === 0) {
          games.delete(msg.channel_id);
          const winner = g.turn === 1 ? g.p2 : g.p1;
          await editMsg(msg.channel_id, g.msgId, renderNim(g, `💥 <@${uid}> took the last 🔥! 🏆 **<@${winner}> wins!**`));
        } else {
          g.turn = g.turn === 1 ? 2 : 1;
          await editMsg(msg.channel_id, g.msgId, renderNim(g, `Turn: <@${g.turn===1?g.p1:g.p2}> — type \`row count\` (e.g. \`2 3\`)`));
        }
        return;
      }

      // Secret RPS Duel
      if (g.type === "rps") {
        if (uid !== g.opponent) return;
        const move = text.toLowerCase();
        if (!["rock","paper","scissors"].includes(move)) return;
        games.delete(msg.channel_id);
        const me = g.myMove;
        const win = (me==="rock"&&move==="scissors")||(me==="paper"&&move==="rock")||(me==="scissors"&&move==="paper");
        const out = me===move ? "🤝 **Tie!**" : win ? `🏆 **<@${g.host}> wins!**` : `🏆 **<@${g.opponent}> wins!**`;
        await editMsg(msg.channel_id, g.msgId, `🪨📄✂️ **RPS Duel:** <@${g.host}> (**${me}**) vs <@${g.opponent}> (**${move}**)\n${out}`);
        return;
      }

      // Blackjack (21 vs Dealer)
      if (g.type === "blackjack") {
        if (uid !== g.player) return;
        const act = text.toLowerCase();
        if (act !== "hit" && act !== "stand") return;
        if (act === "hit") {
          g.hand.push(drawCard());
          const val = handVal(g.hand);
          if (val > 21) {
            games.delete(msg.channel_id);
            await editMsg(msg.channel_id, g.msgId, `🃏 **Blackjack (<@${g.player}>)**\nYour Hand: ${fmtHand(g.hand)} (**${val}** — BUST 💥)\nDealer: ${fmtHand(g.dealer)} (**${handVal(g.dealer)}**)\n❌ **Dealer wins!**`);
            return;
          }
          if (val === 21) {
            // Auto-stand on 21
          } else {
            await editMsg(msg.channel_id, g.msgId, `🃏 **Blackjack (<@${g.player}>)**\nYour Hand: ${fmtHand(g.hand)} (**${val}**)\nDealer Shows: ${g.dealer[0].r}${g.dealer[0].s} 🂠\nType \`hit\` or \`stand\`!`);
            return;
          }
        }
        // Dealer plays to 17
        while (handVal(g.dealer) < 17) g.dealer.push(drawCard());
        const pv = handVal(g.hand), dv = handVal(g.dealer);
        games.delete(msg.channel_id);
        const res = dv > 21 || pv > dv ? "🏆 **You WIN!**" : pv < dv ? "❌ **Dealer wins!**" : "🤝 **Push (Tie)!**";
        await editMsg(msg.channel_id, g.msgId, `🃏 **Blackjack (<@${g.player}>)**\nYour Hand: ${fmtHand(g.hand)} (**${pv}**)\nDealer: ${fmtHand(g.dealer)} (**${dv}**)\n${res}`);
      }
    });
  }
}

async function ensureMe(ctx) {
  let me = (ctx && ctx.currentUserId) || currentUserId || (phoenix.here && phoenix.here().userId);
  if (me) { currentUserId = me; return me; }
  try {
    const r = await phoenix.discord.get("/users/@me");
    if (r.ok) {
      const u = r.json();
      if (u && u.id) { currentUserId = u.id; return u.id; }
    }
  } catch {}
  return null;
}

async function startPlayGame(sub, ch, me, opp, opts, notify) {
  const say = (msg) => { if (notify) notify(msg); else phoenix.ui.toast(msg, { kind: "info" }); };
  if (!ch || !me) { say("Open a channel first."); return; }
  if (sub === "stop") { say(games.delete(ch) ? "Game stopped." : "No active game."); return; }

  if (sub === "ttt") {
    const g = { type: "ttt", p1: me, p2: opp, turn: "X", board: Array(9).fill(""), msgId: null };
    const s = await postMsg(ch, renderTtt(g, `Turn: <@${me}> (❌) — type \`1-9\``));
    if (s && s.id) { g.msgId = s.id; games.set(ch, g); }
    return;
  }
  if (sub === "ttt4") {
    const g = { type: "ttt4", p1: me, p2: opp, turn: "X", board: Array(16).fill(""), msgId: null };
    const s = await postMsg(ch, renderTtt4(g, `Turn: <@${me}> (❌) — type coords like \`A1\``));
    if (s && s.id) { g.msgId = s.id; games.set(ch, g); }
    return;
  }
  if (sub === "c4") {
    const g = { type: "c4", p1: me, p2: opp, turn: "R", grid: Array.from({ length: 6 }, () => Array(7).fill("")), msgId: null };
    const s = await postMsg(ch, renderC4(g, `Turn: <@${me}> (🔴) — type \`1-7\``));
    if (s && s.id) { g.msgId = s.id; games.set(ch, g); }
    return;
  }
  if (sub === "battleship") {
    const g = { type: "battleship", p1: me, p2: opp, turn: 1, s1: 0, s2: 0, ships: makeShips(), shots: new Set(), msgId: null };
    const s = await postMsg(ch, renderBattleship(g, `Turn: <@${me}> — fire coords like \`B4\``));
    if (s && s.id) { g.msgId = s.id; games.set(ch, g); }
    return;
  }
  if (sub === "othello") {
    const grid = Array.from({ length: 6 }, () => Array(6).fill(""));
    grid[2][2] = "W"; grid[3][3] = "W"; grid[2][3] = "B"; grid[3][2] = "B";
    const g = { type: "othello", p1: me, p2: opp, turn: "B", grid, msgId: null };
    const s = await postMsg(ch, renderOthello(g, `Turn: <@${me}> (⚫) — type coords like \`C2\``));
    if (s && s.id) { g.msgId = s.id; games.set(ch, g); }
    return;
  }
  if (sub === "checkers") {
    const g = { type: "checkers", p1: me, p2: opp, turn: "b", grid: makeCheckers(), msgId: null };
    const s = await postMsg(ch, renderCheckers(g, `Turn: <@${me}> (🔵) — move like \`E2 D3\``));
    if (s && s.id) { g.msgId = s.id; games.set(ch, g); }
    return;
  }
  if (sub === "nim") {
    const g = { type: "nim", p1: me, p2: opp, turn: 1, piles: [3, 5, 7], msgId: null };
    const s = await postMsg(ch, renderNim(g, `Turn: <@${me}> — type \`row count\` (1-3, e.g. \`3 2\`)`));
    if (s && s.id) { g.msgId = s.id; games.set(ch, g); }
    return;
  }
  if (sub === "rps") {
    const myMove = String((opts && opts.move) || "rock").toLowerCase();
    const g = { type: "rps", host: me, opponent: opp, myMove, msgId: null };
    const s = await postMsg(ch, `🪨📄✂️ **RPS Duel:** <@${me}> locked in a secret move vs <@${opp}>!\n<@${opp}>, type \`rock\`, \`paper\`, or \`scissors\`!`);
    if (s && s.id) { g.msgId = s.id; games.set(ch, g); }
    return;
  }
  if (sub === "blackjack") {
    const player = opp || me;
    const g = { type: "blackjack", player, hand: [drawCard(), drawCard()], dealer: [drawCard(), drawCard()], msgId: null };
    const s = await postMsg(ch, `🃏 **Blackjack (<@${player}>)**\nYour Hand: ${fmtHand(g.hand)} (**${handVal(g.hand)}**)\nDealer Shows: ${g.dealer[0].r}${g.dealer[0].s} 🂠\nType \`hit\` or \`stand\`!`);
    if (s && s.id) { g.msgId = s.id; games.set(ch, g); }
  }
}

phoenix.commands.register({
  name: "play",
  description: "Play multiplayer 1v1 board & card games WITH friends in chat",
  subcommands: [
    { name: "ttt", description: "3×3 Tic-Tac-Toe vs a friend", options: [{ name: "opponent", description: "Friend", type: "user", required: true }] },
    { name: "ttt4", description: "4×4 Ultimate Tic-Tac-Toe vs a friend", options: [{ name: "opponent", description: "Friend", type: "user", required: true }] },
    { name: "c4", description: "Connect-4 vs a friend", options: [{ name: "opponent", description: "Friend", type: "user", required: true }] },
    { name: "battleship", description: "5×5 Battleship Hunt vs a friend", options: [{ name: "opponent", description: "Friend", type: "user", required: true }] },
    { name: "othello", description: "6×6 Othello / Reversi vs a friend", options: [{ name: "opponent", description: "Friend", type: "user", required: true }] },
    { name: "checkers", description: "6×6 Checkers vs a friend", options: [{ name: "opponent", description: "Friend", type: "user", required: true }] },
    { name: "nim", description: "Nim (Last Matchstick) vs a friend", options: [{ name: "opponent", description: "Friend", type: "user", required: true }] },
    {
      name: "rps",
      description: "Secret Rock-Paper-Scissors duel vs a friend",
      options: [
        { name: "opponent", description: "Friend", type: "user", required: true },
        { name: "move", description: "Your secret move", type: "text", required: true, choices: [{ name: "Rock", value: "rock" }, { name: "Paper", value: "paper" }, { name: "Scissors", value: "scissors" }] },
      ],
    },
    { name: "blackjack", description: "Start a Blackjack (21) table for yourself or a friend", options: [{ name: "player", description: "Who plays (defaults to you)", type: "user", required: false }] },
    { name: "stop", description: "Stop the active /play game in this channel" },
  ],
  async execute(_args, ctx) {
    const ch = ctx.channelId || (phoenix.here && phoenix.here().channelId);
    const me = await ensureMe(ctx);
    const sub = (ctx.subcommand && ctx.subcommand[0]) || "ttt";
    const opts = ctx.options || {};
    const opp = String(opts.opponent || opts.player || "");
    await startPlayGame(sub, ch, me, opp, opts, (m) => ctx.reply(m));
  },
});

if (phoenix.ui && phoenix.ui.addMenuAction) {
  const challenge = (sub) => async (ctx) => {
    const ch = (ctx && ctx.channelId) || (phoenix.here && phoenix.here().channelId);
    const me = await ensureMe(ctx);
    const opp = String((ctx && (ctx.userId || ctx.id)) || "");
    if (!opp) { phoenix.ui.toast("Could not detect target user.", { kind: "warning" }); return; }
    await startPlayGame(sub, ch, me, opp, {});
  };
  phoenix.ui.addMenuAction({
    target: "user",
    label: "Challenge to Game",
    icon: "game",
    children: [
      { label: "Tic-Tac-Toe (3×3)", onPress: challenge("ttt") },
      { label: "4×4 Tic-Tac-Toe", onPress: challenge("ttt4") },
      { label: "Connect-4", onPress: challenge("c4") },
      { label: "Battleship (5×5)", onPress: challenge("battleship") },
      { label: "Othello / Reversi", onPress: challenge("othello") },
      { label: "Checkers (6×6)", onPress: challenge("checkers") },
      { label: "Nim (Matchsticks)", onPress: challenge("nim") },
      { label: "Blackjack Table", onPress: challenge("blackjack") },
    ],
  });
}
