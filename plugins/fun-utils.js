// @description Fun Chat Utilities — /coinflip, /roll, /8ball, /choose, /shrug, /lenny, /tableflip, /unflip
// @version 1.0.0
// @author Sh3hab

const EIGHT_BALL = [
  "It is certain.",
  "Without a doubt.",
  "Yes — definitely.",
  "Most likely.",
  "Signs point to yes.",
  "Ask again later.",
  "Cannot predict now.",
  "Don't count on it.",
  "My reply is no.",
  "Very doubtful.",
];

phoenix.commands.register({
  name: "coinflip",
  description: "Flip a coin (Heads or Tails)",
  execute() {
    const res = Math.random() < 0.5 ? "Heads 🪙" : "Tails 🪙";
    return `Flipped a coin: **${res}**`;
  },
});

phoenix.commands.register({
  name: "roll",
  description: "Roll a die (default d100)",
  options: [{ name: "sides", description: "Number of sides (default 100)", type: "integer", required: false, minValue: 2, maxValue: 1000000 }],
  execute(_args, ctx) {
    const sides = (ctx.options && Number(ctx.options.sides)) || 100;
    const val = Math.floor(Math.random() * sides) + 1;
    return `🎲 Rolled a **d${sides}**: **${val}**`;
  },
});

phoenix.commands.register({
  name: "8ball",
  description: "Ask the Magic 8-Ball a question",
  options: [{ name: "question", description: "Your question", type: "text", required: true }],
  execute(_args, ctx) {
    const q = String((ctx.options && ctx.options.question) || "").trim();
    const ans = EIGHT_BALL[Math.floor(Math.random() * EIGHT_BALL.length)];
    return `🎱 **Q:** ${q}\n**A:** ${ans}`;
  },
});

phoenix.commands.register({
  name: "choose",
  description: "Pick randomly between comma- or pipe-separated choices",
  options: [{ name: "options", description: "Choices separated by | or , (e.g. Valorant, CS2, Minecraft)", type: "text", required: true }],
  execute(_args, ctx) {
    const raw = String((ctx.options && ctx.options.options) || "");
    const parts = raw.split(/[|,]/).map((s) => s.trim()).filter(Boolean);
    if (parts.length < 2) { ctx.reply("Give at least 2 options separated by `,` or `|`."); return; }
    const pick = parts[Math.floor(Math.random() * parts.length)];
    return `🎯 Between **${parts.join("**, **")}** → I choose: **${pick}**!`;
  },
});

phoenix.commands.register({
  name: "shrug",
  description: "Send ¯\\_(ツ)_/¯",
  options: [{ name: "text", description: "Optional text before shrug", type: "text", required: false }],
  execute(_args, ctx) {
    const t = String((ctx.options && ctx.options.text) || "").trim();
    return t ? `${t} ¯\\_(ツ)_/¯` : "¯\\_(ツ)_/¯";
  },
});

phoenix.commands.register({
  name: "lenny",
  description: "Send ( ͡° ͜ʖ ͡°)",
  options: [{ name: "text", description: "Optional text", type: "text", required: false }],
  execute(_args, ctx) {
    const t = String((ctx.options && ctx.options.text) || "").trim();
    return t ? `${t} ( ͡° ͜ʖ ͡°)` : "( ͡° ͜ʖ ͡°)";
  },
});

phoenix.commands.register({
  name: "tableflip",
  description: "Send (╯°□°)╯︵ ┻━┻",
  execute() { return "(╯°□°)╯︵ ┻━┻"; },
});

phoenix.commands.register({
  name: "unflip",
  description: "Send ┬─┬ノ( º _ ºノ)",
  execute() { return "┬─┬ノ( º _ ºノ)"; },
});
