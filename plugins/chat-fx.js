// @description Fun Chat FX & Text Stylizer — Mocking, Vaporwave, Upside-Down, Spoiler-Every-Letter, UWU, Clap, and Regional Emoji via /fx or /sayfx
// @version 1.0.0
// @author Sh3hab
// @permissions messages

const settings = phoenix.settings.define({
  mode: {
    type: "select",
    title: "Active Outgoing Text Effect",
    description: "Automatically transforms messages you send (leave 'off' for normal typing).",
    default: "off",
    options: [
      { value: "off", label: "Off (Normal)" },
      { value: "mock", label: "Mocking (mOcKiNg)" },
      { value: "vaporwave", label: "Vaporwave (ａｅｓｔｈｅｔｉｃ)" },
      { value: "upsidedown", label: "Upside Down (uʍopǝpısdn)" },
      { value: "spoiler", label: "Spoiler Every Letter" },
      { value: "uwu", label: "UWU-ifier" },
      { value: "clap", label: "Clap Emphasis (👏)" },
      { value: "regional", label: "Regional Indicator Emoji" },
    ],
  },
});

const FLIP_MAP = {
  a: "ɐ", b: "q", c: "ɔ", d: "p", e: "ǝ", f: "ɟ", g: "ƃ", h: "ɥ", i: "ı",
  j: "ɾ", k: "ʞ", l: "l", m: "ɯ", n: "u", o: "o", p: "d", q: "b", r: "ɹ",
  s: "s", t: "ʇ", u: "n", v: "ʌ", w: "ʍ", x: "x", y: "ʎ", z: "z",
  A: "∀", B: "𐐒", C: "Ɔ", D: "◖", E: "Ǝ", F: "Ⅎ", G: "פ", H: "H", I: "I",
  J: "ſ", K: "ʞ", L: "˥", M: "W", N: "N", O: "O", P: "Ԁ", Q: "Q", R: "ɹ",
  S: "S", T: "┴", U: "∩", V: "Λ", W: "M", X: "X", Y: "⅄", Z: "Z",
  "!": "¡", "?": "¿", ".": "˙", ",": "'", "'": ",", "(": ")", ")": "(",
};

function transform(text, mode) {
  if (!text || mode === "off") return text;
  if (mode === "mock") {
    let up = false;
    return Array.from(text).map((ch) => {
      if (/[a-zA-Z]/.test(ch)) { up = !up; return up ? ch.toUpperCase() : ch.toLowerCase(); }
      return ch;
    }).join("");
  }
  if (mode === "vaporwave") {
    return Array.from(text).map((ch) => {
      const c = ch.charCodeAt(0);
      if (c === 32) return "　";
      if (c >= 33 && c <= 126) return String.fromCharCode(c + 0xfee0);
      return ch;
    }).join("");
  }
  if (mode === "upsidedown") {
    return Array.from(text).reverse().map((ch) => FLIP_MAP[ch] || ch).join("");
  }
  if (mode === "spoiler") {
    return Array.from(text).map((ch) => (ch === " " ? " " : `||${ch}||`)).join("");
  }
  if (mode === "uwu") {
    return text
      .replace(/[rl]/g, "w")
      .replace(/[RL]/g, "W")
      .replace(/n([aeiou])/gi, "ny$1")
      .replace(/ove/gi, "uv") + " uwu";
  }
  if (mode === "clap") {
    return text.trim().split(/\s+/).join(" 👏 ");
  }
  if (mode === "regional") {
    return Array.from(text.toLowerCase()).map((ch) => {
      if (ch >= "a" && ch <= "z") return `:regional_indicator_${ch}:`;
      if (ch === " ") return "   ";
      return ch;
    }).join(" ");
  }
  return text;
}

if (phoenix.messages && typeof phoenix.messages.onSend === "function") {
  phoenix.messages.onSend((text) => {
    if (!settings.mode || settings.mode === "off") return;
    if (!text || text.startsWith("/") || text.startsWith("http")) return;
    return transform(text, settings.mode);
  });
}

phoenix.commands.register({
  name: "fx",
  description: "Set active outgoing Chat FX mode (or 'off')",
  options: [{
    name: "mode",
    description: "Effect mode",
    type: "text",
    required: true,
    choices: [
      { name: "Off", value: "off" },
      { name: "Mocking SpongeBob", value: "mock" },
      { name: "Vaporwave", value: "vaporwave" },
      { name: "Upside Down", value: "upsidedown" },
      { name: "Spoiler Every Letter", value: "spoiler" },
      { name: "UWU", value: "uwu" },
      { name: "Clap", value: "clap" },
      { name: "Regional Emoji", value: "regional" },
    ],
  }],
  execute(_args, ctx) {
    const m = String((ctx.options && ctx.options.mode) || "off");
    settings.mode = m;
    phoenix.ui.toast(`Chat FX: ${m}`);
    ctx.reply(`Chat FX mode set to **${m}**.`);
  },
});

phoenix.commands.register({
  name: "sayfx",
  description: "Send a single stylized message without changing your default mode",
  options: [
    {
      name: "mode",
      description: "Text style",
      type: "text",
      required: true,
      choices: [
        { name: "Mocking SpongeBob", value: "mock" },
        { name: "Vaporwave", value: "vaporwave" },
        { name: "Upside Down", value: "upsidedown" },
        { name: "Spoiler Every Letter", value: "spoiler" },
        { name: "UWU", value: "uwu" },
        { name: "Clap", value: "clap" },
        { name: "Regional Emoji", value: "regional" },
      ],
    },
    { name: "text", description: "Message to transform", type: "text", required: true },
  ],
  execute(_args, ctx) {
    const mode = String((ctx.options && ctx.options.mode) || "mock");
    const text = String((ctx.options && ctx.options.text) || "");
    if (!text) return;
    return transform(text, mode);
  },
});
