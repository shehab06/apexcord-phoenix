// @description Multiplayer Party & Word Games — /party wordle, wordbomb, unscramble, wordchain, emojiguess, roulette, duel, math, highlow, hangman, trivia, stop (friends need NO plugin!)
// @version 1.1.0
// @author Sh3hab
// @permissions gateway discord-read discord-write

const WORDLE_WORDS = ["FLAME","CYBER","GHOST","BLAZE","STORM","PIXEL","LASER","DRIFT","VENOM","SPARK","CROWN","NEXUS","TITAN","FROST","PULSE"];
const SCRAMBLE_WORDS = ["PHOENIX","DISCORD","GALAXY","KEYBOARD","DIAMOND","QUANTUM","GRAVITY","SHADOW","VOLCANO","ECLIPSE","NEBULA","CONTROLLER"];
const BOMB_PROMPTS = ["ING","STR","PRO","TER","ENT","ION","EST","AND","OUT","ALL","EAR","ART","ONE","ORE","ATE","IGHT","ER","AN"];
const EMOJI_PUZZLES = [
  { clue: "🕷️🧑🏙️", a: ["spiderman", "spider-man", "spider man"] },
  { clue: "⛏️💎🧱🐷", a: ["minecraft"] },
  { clue: "🦇🧑🌃🃏", a: ["batman", "the dark knight"] },
  { clue: "🦁👑🌅", a: ["lion king", "the lion king"] },
  { clue: "🚢🧊💔🌊", a: ["titanic"] },
  { clue: "🔫🚗🏙️💰", a: ["gta", "grand theft auto"] },
  { clue: "⚡👓🧙‍♂️🏰", a: ["harry potter"] },
  { clue: "🦖🦕🏝️", a: ["jurassic park", "jurassic world"] },
  { clue: "👽🚲🌕", a: ["et", "e.t."] },
  { clue: "🚀👨‍🚀🔴🥔", a: ["the martian", "martian"] },
  { clue: "🍄🐢⭐🏰", a: ["mario", "super mario"] },
  { clue: "🎯🔫💣🛡️", a: ["valorant", "csgo", "cs2"] },
];
const TRIVIA = [
  { q: "Which planet is known as the Red Planet?", a: ["mars"] },
  { q: "What year was Discord first released?", a: ["2015"] },
  { q: "Which language is Discord Phoenix written in?", a: ["rust"] },
  { q: "How many bits are in a byte?", a: ["8", "eight"] },
  { q: "What is the largest ocean on Earth?", a: ["pacific", "pacific ocean"] },
  { q: "What is the chemical symbol for Gold?", a: ["au"] },
  { q: "What is the capital of Japan?", a: ["tokyo"] },
  { q: "What is the hardest natural substance on Earth?", a: ["diamond"] },
];
const HANGMAN_STAGES = [
  "```\n  +---+\n      |\n      |\n      |\n     ===\n```",
  "```\n  +---+\n  O   |\n      |\n      |\n     ===\n```",
  "```\n  +---+\n  O   |\n  |   |\n      |\n     ===\n```",
  "```\n  +---+\n  O   |\n /|   |\n      |\n     ===\n```",
  "```\n  +---+\n  O   |\n /|\\  |\n      |\n     ===\n```",
  "```\n  +---+\n  O   |\n /|\\  |\n /    |\n     ===\n```",
  "```\n  +---+\n  O   |\n /|\\  |\n / \\  |\n     ===\n```",
];
const CARD_VALS = [
  { r: "2", v: 2 }, { r: "3", v: 3 }, { r: "4", v: 4 }, { r: "5", v: 5 },
  { r: "6", v: 6 }, { r: "7", v: 7 }, { r: "8", v: 8 }, { r: "9", v: 9 },
  { r: "10", v: 10 }, { r: "J", v: 11 }, { r: "Q", v: 12 }, { r: "K", v: 13 }, { r: "A", v: 14 },
];
const SUITS = ["♠️","♥️","♦️","♣️"];

const active = new Map();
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

function scoreWordle(guess, secret) {
  const res = Array(5).fill("⬛");
  const rem = Array.from(secret);
  for (let i = 0; i < 5; i++) {
    if (guess[i] === secret[i]) { res[i] = "🟩"; rem[i] = null; }
  }
  for (let i = 0; i < 5; i++) {
    if (res[i] === "🟩") continue;
    const j = rem.indexOf(guess[i]);
    if (j >= 0) { res[i] = "🟨"; rem[j] = null; }
  }
  return res.join("");
}

function scramble(word) {
  const arr = Array.from(word);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const s = arr.join("");
  return s === word ? arr.reverse().join("") : s;
}

function randCard() {
  const c = CARD_VALS[Math.floor(Math.random() * CARD_VALS.length)];
  return { r: c.r, v: c.v, s: SUITS[Math.floor(Math.random() * SUITS.length)] };
}

function fmtScores(scores) {
  const arr = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  return arr.length ? arr.map(([u, pts], i) => `${i+1}. <@${u}>: **${pts}**`).join("  •  ") : "No points yet";
}

function makeMathQ() {
  const op = Math.random() < 0.4 ? "×" : Math.random() < 0.5 ? "+" : "-";
  if (op === "×") {
    const a = Math.floor(Math.random() * 14) + 3, b = Math.floor(Math.random() * 9) + 3;
    return { q: `${a} × ${b}`, ans: String(a * b) };
  }
  const a = Math.floor(Math.random() * 80) + 15, b = Math.floor(Math.random() * 60) + 10;
  return op === "+" ? { q: `${a} + ${b}`, ans: String(a + b) } : { q: `${Math.max(a,b)} - ${Math.min(a,b)}`, ans: String(Math.abs(a - b)) };
}

function renderHangman(g, footer) {
  const wd = Array.from(g.word).map((ch) => ch === " " ? "  " : g.guessed.has(ch) ? `**${ch}**` : "\\_").join(" ");
  return `🎯 **Hangman** (host: <@${g.host}>)\n${HANGMAN_STAGES[Math.min(6, g.wrong)]}Word: ${wd}\nWrong: **${g.wrong}/6** • Tried: \`${Array.from(g.guessed).join(", ") || "none"}\`\n${footer}`;
}

if (phoenix.gateway) {
  if (phoenix.gateway.ready) {
    phoenix.on(phoenix.gateway.ready, (p) => { if (p && p.user && p.user.id) currentUserId = p.user.id; });
  }

  if (phoenix.gateway.messageCreate) {
    phoenix.on(phoenix.gateway.messageCreate, async (msg) => {
      if (!msg || !msg.channel_id || !msg.author || !msg.author.id || msg.author.bot) return;
      const g = active.get(msg.channel_id);
      if (!g) return;
      const text = String(msg.content || "").trim();
      const uid = msg.author.id;

      // 1. Multiplayer Wordle
      if (g.type === "wordle") {
        if (g.host && g.custom && uid === g.host) return;
        const guess = text.toUpperCase();
        if (!/^[A-Z]{5}$/.test(guess)) return;
        const tiles = scoreWordle(guess, g.word);
        g.rows.push(`${tiles}  \`${guess}\` (<@${uid}>)`);
        if (guess === g.word) {
          active.delete(msg.channel_id);
          await editMsg(msg.channel_id, g.msgId, `🟩 **Multiplayer Wordle**\n\n${g.rows.join("\n")}\n\n🏆 **<@${uid}> solved it in ${g.rows.length}/6!** Word: **${g.word}**`);
        } else if (g.rows.length >= 6) {
          active.delete(msg.channel_id);
          await editMsg(msg.channel_id, g.msgId, `⬛ **Multiplayer Wordle**\n\n${g.rows.join("\n")}\n\n💀 **Out of tries!** Word was **${g.word}**.`);
        } else {
          await editMsg(msg.channel_id, g.msgId, `🟩🟨⬛ **Multiplayer Wordle** (${g.rows.length}/6)\n\n${g.rows.join("\n")}\n\nType any 5-letter word in chat!`);
        }
        return;
      }

      // 2. Word Bomb (5 rounds)
      if (g.type === "wordbomb") {
        const w = text.toUpperCase();
        if (!/^[A-Z]{3,20}$/.test(w)) return;
        if (!w.includes(g.prompt) || g.used.has(w)) return;
        g.used.add(w);
        g.scores[uid] = (g.scores[uid] || 0) + 1;
        g.round++;
        if (g.round > g.maxRounds) {
          active.delete(msg.channel_id);
          await postMsg(msg.channel_id, `💥 **Word Bomb Finished!**\n${fmtScores(g.scores)}`);
        } else {
          g.prompt = BOMB_PROMPTS[Math.floor(Math.random() * BOMB_PROMPTS.length)];
          await postMsg(msg.channel_id, `✅ <@${uid}> scored with **${w}**!\n💣 **Round ${g.round}/${g.maxRounds}:** Type an unused word containing **\`${g.prompt}\`**!\n${fmtScores(g.scores)}`);
        }
        return;
      }

      // 3. Unscramble Race (5 rounds)
      if (g.type === "unscramble") {
        if (text.toUpperCase() !== g.word) return;
        g.scores[uid] = (g.scores[uid] || 0) + 1;
        g.round++;
        if (g.round > g.maxRounds) {
          active.delete(msg.channel_id);
          await postMsg(msg.channel_id, `🏆 <@${uid}> got **${g.word}**!\n**Final Scoreboard:** ${fmtScores(g.scores)}`);
        } else {
          g.word = SCRAMBLE_WORDS[Math.floor(Math.random() * SCRAMBLE_WORDS.length)];
          await postMsg(msg.channel_id, `✅ <@${uid}> nailed it!\n🔀 **Round ${g.round}/${g.maxRounds}:** Unscramble **\`${scramble(g.word).split("").join(" ")}\`**\n${fmtScores(g.scores)}`);
        }
        return;
      }

      // 4. Word Chain
      if (g.type === "wordchain") {
        const w = text.toLowerCase();
        if (!/^[a-z]{2,20}$/.test(w)) return;
        if (g.lastPlayer === uid) return;
        if (g.used.has(w)) return;
        if (w[0] !== g.nextLetter) return;
        g.used.add(w);
        g.lastPlayer = uid;
        g.nextLetter = w[w.length - 1];
        g.streak++;
        await editMsg(msg.channel_id, g.msgId, `🔗 **Word Chain** (Streak: **${g.streak}**)\nLast word: **${w}** by <@${uid}>\nNext word must start with **\`${g.nextLetter.toUpperCase()}\`** (no repeats, no back-to-back)!`);
        return;
      }

      // 5. Emoji Movie / Game Guesser
      if (g.type === "emojiguess") {
        const clean = text.toLowerCase().trim();
        if (!g.puzzle.a.includes(clean)) return;
        active.delete(msg.channel_id);
        await postMsg(msg.channel_id, `🏆 **<@${uid}> guessed it!** ${g.puzzle.clue} = **${g.puzzle.a[0].toUpperCase()}**`);
        return;
      }

      // 6. Russian Roulette
      if (g.type === "roulette") {
        const low = text.toLowerCase();
        if (g.phase === "lobby") {
          if (low === "join" && !g.players.includes(uid)) {
            g.players.push(uid);
            await editMsg(msg.channel_id, g.msgId, `🔫 **Russian Roulette Lobby**\nPlayers (${g.players.length}): ${g.players.map((p) => `<@${p}>`).join(", ")}\nType \`join\` to enter, or host types \`start\`!`);
          } else if (low === "start" && uid === g.host && g.players.length >= 2) {
            g.phase = "playing";
            g.bullet = Math.floor(Math.random() * 6);
            g.chamber = 0;
            g.idx = 0;
            await editMsg(msg.channel_id, g.msgId, `🔫 **Russian Roulette STARTED!**\nAlive: ${g.players.map((p) => `<@${p}>`).join(", ")}\n👉 <@${g.players[0]}>, type \`pull\`!`);
          }
          return;
        }
        if (g.phase === "playing" && low === "pull" && uid === g.players[g.idx]) {
          if (g.chamber === g.bullet) {
            g.players.splice(g.idx, 1);
            if (g.players.length === 1) {
              active.delete(msg.channel_id);
              await editMsg(msg.channel_id, g.msgId, `💥 **BANG!** <@${uid}> is out!\n🏆 **<@${g.players[0]}> is the last survivor!**`);
              return;
            }
            g.bullet = Math.floor(Math.random() * 6);
            g.chamber = 0;
            g.idx = g.idx % g.players.length;
            await editMsg(msg.channel_id, g.msgId, `💥 **BANG!** <@${uid}> is eliminated! Reloading...\nAlive: ${g.players.map((p) => `<@${p}>`).join(", ")}\n👉 <@${g.players[g.idx]}>, type \`pull\`!`);
          } else {
            g.chamber++;
            g.idx = (g.idx + 1) % g.players.length;
            await editMsg(msg.channel_id, g.msgId, `*click...* 😅 <@${uid}> survived! (${g.chamber}/6)\nAlive: ${g.players.map((p) => `<@${p}>`).join(", ")}\n👉 <@${g.players[g.idx]}>, type \`pull\`!`);
          }
        }
        return;
      }

      // 7. Fastest Finger Reaction Duel
      if (g.type === "duel") {
        if (text.toUpperCase() !== "BANG") return;
        if (!g.ready) {
          await postMsg(msg.channel_id, `🚫 <@${uid}> shot too early (false start)!`);
          return;
        }
        const ms = Date.now() - g.drawTs;
        active.delete(msg.channel_id);
        await editMsg(msg.channel_id, g.msgId, `🔫 **DRAW!**\n🏆 **<@${uid}> wins the Reaction Duel in \`${ms}ms\`!**`);
        return;
      }

      // 8. Math Blitz Race (5 rounds)
      if (g.type === "math") {
        if (text !== g.q.ans) return;
        g.scores[uid] = (g.scores[uid] || 0) + 1;
        g.round++;
        if (g.round > g.maxRounds) {
          active.delete(msg.channel_id);
          await postMsg(msg.channel_id, `🧮 **Math Blitz Over!**\n🏆 ${fmtScores(g.scores)}`);
        } else {
          g.q = makeMathQ();
          await postMsg(msg.channel_id, `✅ <@${uid}> got it!\n🧮 **Round ${g.round}/${g.maxRounds}:** What is **\`${g.q.q}\`**?\n${fmtScores(g.scores)}`);
        }
        return;
      }

      // 9. Higher or Lower (Group Card Streak)
      if (g.type === "highlow") {
        const low = text.toLowerCase();
        if (low !== "higher" && low !== "lower" && low !== "h" && low !== "l") return;
        const guessHigh = low === "higher" || low === "h";
        const next = randCard();
        const right = next.v === g.card.v || (guessHigh ? next.v > g.card.v : next.v < g.card.v);
        if (right) {
          g.streak++;
          g.card = next;
          await editMsg(msg.channel_id, g.msgId, `🃏 **Higher or Lower** (Group Streak: **${g.streak}** 🔥)\n<@${uid}> guessed right! New card: **${g.card.r}${g.card.s}**\nType \`higher\` (\`h\`) or \`lower\` (\`l\`)!`);
        } else {
          active.delete(msg.channel_id);
          await editMsg(msg.channel_id, g.msgId, `💥 **Streak Broken at ${g.streak}!**\n<@${uid}> guessed **${guessHigh?"higher":"lower"}** on ${g.card.r}${g.card.s}, next card was **${next.r}${next.s}**!`);
        }
        return;
      }

      // 10. Hangman
      if (g.type === "hangman") {
        if (uid === g.host) return;
        const up = text.toUpperCase();
        if (/^[A-Z]$/.test(up)) {
          if (g.guessed.has(up)) return;
          g.guessed.add(up);
          if (!g.word.includes(up)) g.wrong++;
        } else if (up === g.word) {
          for (const ch of g.word) if (ch !== " ") g.guessed.add(ch);
        } else return;
        const solved = Array.from(g.word).every((ch) => ch === " " || g.guessed.has(ch));
        if (solved) {
          active.delete(msg.channel_id);
          await editMsg(msg.channel_id, g.msgId, renderHangman(g, `🏆 **<@${uid}> solved it!** Word: **${g.word}**`));
        } else if (g.wrong >= 6) {
          active.delete(msg.channel_id);
          await editMsg(msg.channel_id, g.msgId, renderHangman(g, `💀 **Game Over!** Word was **${g.word}**.`));
        } else {
          await editMsg(msg.channel_id, g.msgId, renderHangman(g, `Last guess by <@${uid}> — type a letter \`A-Z\` or full word!`));
        }
        return;
      }

      // 11. Trivia
      if (g.type === "trivia") {
        const clean = text.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
        if (!g.answers.includes(clean)) return;
        active.delete(msg.channel_id);
        await postMsg(msg.channel_id, `🏆 **<@${uid}> got it first!** Answer: **${g.displayAnswer}**`);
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

async function startPartyGame(sub, ch, me, opts, notify) {
  const say = (msg) => { if (notify) notify(msg); else phoenix.ui.toast(msg, { kind: "info" }); };
  if (!ch || !me) { say("Open a channel first."); return; }
  if (sub === "stop") { say(active.delete(ch) ? "Party game stopped." : "No active party game."); return; }

  if (sub === "wordle") {
    const custom = String((opts && opts.word) || "").toUpperCase().replace(/[^A-Z]/g, "");
    const word = custom.length === 5 ? custom : WORDLE_WORDS[Math.floor(Math.random() * WORDLE_WORDS.length)];
    const g = { type: "wordle", host: me, custom: custom.length === 5, word, rows: [], msgId: null };
    const s = await postMsg(ch, `🟩🟨⬛ **Multiplayer Wordle** (0/6)\nType any **5-letter word** in chat to guess!`);
    if (s && s.id) { g.msgId = s.id; active.set(ch, g); }
    return;
  }
  if (sub === "wordbomb") {
    const prompt = BOMB_PROMPTS[Math.floor(Math.random() * BOMB_PROMPTS.length)];
    active.set(ch, { type: "wordbomb", prompt, used: new Set(), scores: {}, round: 1, maxRounds: 5 });
    await postMsg(ch, `💣 **Word Bomb Started! (Round 1/5)**\nFirst person to type an unused word containing **\`${prompt}\`** scores!`);
    return;
  }
  if (sub === "unscramble") {
    const word = SCRAMBLE_WORDS[Math.floor(Math.random() * SCRAMBLE_WORDS.length)];
    active.set(ch, { type: "unscramble", word, scores: {}, round: 1, maxRounds: 5 });
    await postMsg(ch, `🔀 **Unscramble Race! (Round 1/5)**\nUnscramble: **\`${scramble(word).split("").join(" ")}\`**`);
    return;
  }
  if (sub === "wordchain") {
    const startLetter = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[Math.floor(Math.random() * 26)].toLowerCase();
    const g = { type: "wordchain", nextLetter: startLetter, lastPlayer: null, used: new Set(), streak: 0, msgId: null };
    const s = await postMsg(ch, `🔗 **Word Chain Started!**\nType any word starting with **\`${startLetter.toUpperCase()}\`**!`);
    if (s && s.id) { g.msgId = s.id; active.set(ch, g); }
    return;
  }
  if (sub === "emojiguess") {
    const puzzle = EMOJI_PUZZLES[Math.floor(Math.random() * EMOJI_PUZZLES.length)];
    active.set(ch, { type: "emojiguess", puzzle });
    await postMsg(ch, `🎬 **Emoji Guesser!**\nClue: ${puzzle.clue}\n*First person to guess the movie/game in chat wins!*`);
    return;
  }
  if (sub === "roulette") {
    const g = { type: "roulette", phase: "lobby", host: me, players: [me], msgId: null };
    const s = await postMsg(ch, `🔫 **Russian Roulette Lobby**\nPlayers (1): <@${me}>\nType \`join\` to enter — <@${me}> types \`start\` when ready!`);
    if (s && s.id) { g.msgId = s.id; active.set(ch, g); }
    return;
  }
  if (sub === "duel") {
    const g = { type: "duel", ready: false, drawTs: 0, msgId: null };
    const s = await postMsg(ch, `🤠 **Fastest Finger Reaction Duel!**\nGet ready... **WAIT FOR IT...** *(don't shoot early!)*`);
    if (s && s.id) {
      g.msgId = s.id;
      active.set(ch, g);
      const delay = 2000 + Math.floor(Math.random() * 3500);
      await phoenix.sleep(delay);
      if (active.get(ch) === g) {
        g.ready = true;
        g.drawTs = Date.now();
        await editMsg(ch, g.msgId, `🔫 **DRAW!! TYPE \`BANG\` NOW!!**`);
      }
    }
    return;
  }
  if (sub === "math") {
    const q = makeMathQ();
    active.set(ch, { type: "math", q, scores: {}, round: 1, maxRounds: 5 });
    await postMsg(ch, `🧮 **Math Blitz Race! (Round 1/5)**\nWhat is **\`${q.q}\`**?`);
    return;
  }
  if (sub === "highlow") {
    const card = randCard();
    const g = { type: "highlow", card, streak: 0, msgId: null };
    const s = await postMsg(ch, `🃏 **Higher or Lower** (Streak: **0**)\nCurrent card: **${card.r}${card.s}**\nType \`higher\` (\`h\`) or \`lower\` (\`l\`)!`);
    if (s && s.id) { g.msgId = s.id; active.set(ch, g); }
    return;
  }
  if (sub === "hangman") {
    const custom = String((opts && opts.word) || "").toUpperCase().replace(/[^A-Z ]/g, "").trim();
    const word = custom.length >= 2 ? custom : SCRAMBLE_WORDS[Math.floor(Math.random() * SCRAMBLE_WORDS.length)];
    const g = { type: "hangman", host: me, word, guessed: new Set(), wrong: 0, msgId: null };
    const s = await postMsg(ch, renderHangman(g, "Type any letter `A-Z` or the full word in chat!"));
    if (s && s.id) { g.msgId = s.id; active.set(ch, g); }
    return;
  }
  if (sub === "trivia") {
    const item = TRIVIA[Math.floor(Math.random() * TRIVIA.length)];
    active.set(ch, { type: "trivia", answers: item.a, displayAnswer: item.a[0].toUpperCase() });
    await postMsg(ch, `🧠 **Multiplayer Trivia Race!**\n**Question:** ${item.q}\n*First person to type the right answer wins!*`);
  }
}

phoenix.commands.register({
  name: "party",
  description: "Host multiplayer Word, Brain & Party Games in chat (friends need no plugin!)",
  subcommands: [
    { name: "wordle", description: "Multiplayer Wordle (optional secret 5-letter word)", options: [{ name: "word", description: "Optional 5-letter secret word", type: "text", required: false }] },
    { name: "wordbomb", description: "5-round BombParty word prompt race" },
    { name: "unscramble", description: "5-round Unscramble race with scoreboard" },
    { name: "wordchain", description: "Endless group Word Chain" },
    { name: "emojiguess", description: "Guess the movie/game from emojis" },
    { name: "roulette", description: "Multiplayer Russian Roulette lobby" },
    { name: "duel", description: "Fastest Finger Reaction Duel (measures ms!)" },
    { name: "math", description: "5-round rapid Math Blitz race" },
    { name: "highlow", description: "Higher or Lower group card streak" },
    { name: "hangman", description: "Multiplayer Hangman", options: [{ name: "word", description: "Secret word for friends to guess", type: "text", required: false }] },
    { name: "trivia", description: "Multiplayer Trivia race" },
    { name: "stop", description: "Stop the active /party game in this channel" },
  ],
  async execute(_args, ctx) {
    const ch = ctx.channelId || (phoenix.here && phoenix.here().channelId);
    const me = await ensureMe(ctx);
    const sub = (ctx.subcommand && ctx.subcommand[0]) || "wordle";
    const opts = ctx.options || {};
    await startPartyGame(sub, ch, me, opts, (m) => ctx.reply(m));
  },
});

if (phoenix.ui && phoenix.ui.addMenuAction) {
  const launch = (sub) => async (ctx) => {
    const ch = (ctx && (ctx.channelId || ctx.id)) || (phoenix.here && phoenix.here().channelId);
    const me = await ensureMe(ctx);
    await startPartyGame(sub, ch, me, {});
  };
  phoenix.ui.addMenuAction({
    target: "channel",
    label: "Start Party Game",
    icon: "game",
    children: [
      { label: "Wordle", onPress: launch("wordle") },
      { label: "Word Bomb (5 Rounds)", onPress: launch("wordbomb") },
      { label: "Unscramble Race", onPress: launch("unscramble") },
      { label: "Word Chain", onPress: launch("wordchain") },
      { label: "Emoji Guesser", onPress: launch("emojiguess") },
      { label: "Russian Roulette", onPress: launch("roulette") },
      { label: "Reaction Duel (ms)", onPress: launch("duel") },
      { label: "Math Blitz", onPress: launch("math") },
      { label: "Higher or Lower", onPress: launch("highlow") },
      { label: "Hangman (Random Word)", onPress: launch("hangman") },
      { label: "Trivia Race", onPress: launch("trivia") },
      { label: "Stop Active Game", onPress: launch("stop") },
    ],
  });
}
