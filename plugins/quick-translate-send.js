// @description Outgoing Live Translator — translate and send messages in any language with /tr <lang> <text>
// @version 1.0.0
// @author Sh3hab
// @permissions http discord-write

phoenix.commands.register({
  name: "tr",
  description: "Translate your message to another language and send it (e.g. /tr es Hello!)",
  options: [
    { name: "lang", description: "Target language code (e.g. en, es, fr, de, ar, ja, ru, pt, tr)", type: "text", required: true },
    { name: "text", description: "Message text to translate", type: "text", required: true },
  ],
  async execute(_args, ctx) {
    const lang = String((ctx.options && ctx.options.lang) || "en").trim().toLowerCase();
    const text = String((ctx.options && ctx.options.text) || "").trim();
    if (!text) return;

    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(lang)}&dt=t&q=${encodeURIComponent(text)}`;
      const res = await phoenix.fetch(url);
      if (!res.ok) {
        ctx.reply(`Translate failed (HTTP ${res.status}).`);
        return;
      }
      const data = res.json();
      const translated = Array.isArray(data && data[0])
        ? data[0].map((part) => (Array.isArray(part) ? part[0] : "")).join("")
        : "";
      if (!translated) {
        ctx.reply("Could not parse translation.");
        return;
      }
      if (ctx.channelId) {
        await phoenix.discord.post(`/channels/${ctx.channelId}/messages`, { content: translated });
      } else {
        phoenix.ui.copy(translated);
        ctx.reply(`Translated (${lang}, copied): ${translated}`);
      }
    } catch (err) {
      ctx.reply(`Translate error: ${String(err)}`);
    }
  },
});
