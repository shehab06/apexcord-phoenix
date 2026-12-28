// @description ASCII & Big Banner Text — turn any message into crisp Unicode boxes or big block banners (/banner, /box)
// @version 1.0.0
// @author Sh3hab

const BIG = {
  A: ["█▀█","█▀█","▀ ▀"], B: ["█▀▄","█▀▄","▀▀ "], C: ["█▀▀","█  ","▀▀▀"],
  D: ["█▀▄","█ █","▀▀ "], E: ["█▀▀","█▀▀","▀▀▀"], F: ["█▀▀","█▀▀","▀  "],
  G: ["█▀▀","█ █","▀▀▀"], H: ["█ █","█▀█","▀ ▀"], I: ["▀█▀"," █ ","▀▀▀"],
  J: ["  █","  █","▀▀ "], K: ["█ █","█▀▄","▀ ▀"], L: ["█  ","█  ","▀▀▀"],
  M: ["█▄█","█ █","▀ ▀"], N: ["█▀█","█ █","▀ ▀"], O: ["█▀█","█ █","▀▀▀"],
  P: ["█▀█","█▀▀","▀  "], Q: ["█▀█","█▄█","  ▀"], R: ["█▀█","█▀▄","▀ ▀"],
  S: ["█▀▀","▀▀█","▀▀▀"], T: ["▀█▀"," █ "," ▀ "], U: ["█ █","█ █","▀▀▀"],
  V: ["█ █","█ █"," ▀ "], W: ["█ █","█▄█","▀ ▀"], X: ["█ █"," ▄ ","▀ ▀"],
  Y: ["█ █"," █ "," ▀ "], Z: ["▀▀█"," █ ","▀▀▀"], " ": ["  ","  ","  "],
  "0": ["█▀█","█ █","▀▀▀"], "1": ["▄█ "," █ ","▀▀▀"], "2": ["▀▀█","█▀▀","▀▀▀"],
  "3": ["▀▀█"," ▀█","▀▀▀"], "4": ["█ █","▀▀█","  ▀"], "5": ["█▀▀","▀▀█","▀▀▀"],
  "6": ["█▀▀","█▀█","▀▀▀"], "7": ["▀▀█","  █","  ▀"], "8": ["█▀█","█▀█","▀▀▀"],
  "9": ["█▀█","▀▀█","▀▀▀"], "!": ["█","█","▄"], "?": ["▀█"," ▄"," ▄"],
};

function renderBig(text) {
  const clean = String(text || "").toUpperCase().slice(0, 14);
  const rows = ["", "", ""];
  for (const ch of clean) {
    const g = BIG[ch] || BIG[" "];
    rows[0] += g[0] + " ";
    rows[1] += g[1] + " ";
    rows[2] += g[2] + " ";
  }
  return "```\n" + rows.join("\n") + "\n```";
}

function renderBox(title, body) {
  const lines = String(body || "").split("\n");
  const header = title ? ` ${title.toUpperCase()} ` : "";
  const width = Math.max(header.length + 4, ...lines.map((l) => l.length + 2), 20);
  const topPad = Math.max(0, width - header.length);
  const top = "╔" + "═".repeat(Math.floor(topPad / 2)) + header + "═".repeat(Math.ceil(topPad / 2)) + "╗";
  const mid = lines.map((l) => "║ " + l.padEnd(width - 2, " ") + " ║");
  const bot = "╚" + "═".repeat(width) + "╝";
  return "```\n" + [top, ...mid, bot].join("\n") + "\n```";
}

phoenix.commands.register({
  name: "banner",
  description: "Turn text into a big block ASCII banner (max 14 chars)",
  options: [{ name: "text", description: "Banner text", type: "text", required: true }],
  execute(_args, ctx) {
    const t = String((ctx.options && ctx.options.text) || "").trim();
    if (!t) return;
    return renderBig(t);
  },
});

phoenix.commands.register({
  name: "box",
  description: "Wrap an announcement in a sleek cyber border box",
  options: [
    { name: "title", description: "Box header title", type: "text", required: true },
    { name: "text", description: "Box message text", type: "text", required: true },
  ],
  execute(_args, ctx) {
    const title = String((ctx.options && ctx.options.title) || "INFO").trim();
    const text = String((ctx.options && ctx.options.text) || "").trim();
    if (!text) return;
    return renderBox(title, text);
  },
});
