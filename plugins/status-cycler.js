// @description Animated Custom Status Cycler — rotates custom statuses with live {time} / {date} tokens
// @version 1.0.0
// @author Sh3hab
// @permissions discord-write

const LIST_KEY = "status_list_v1";

const settings = phoenix.settings.define({
  enabled: {
    type: "switch",
    title: "Enable Status Cycler",
    description: "Rotate your Discord custom status automatically.",
    default: false,
    onChange(v) { if (v) startLoop(); },
  },
  intervalSec: {
    type: "number",
    title: "Interval (seconds)",
    description: "Minimum 20 seconds to stay safe from Discord rate limits.",
    default: 30,
  },
});

let list = phoenix.storage.get(LIST_KEY);
if (!Array.isArray(list) || list.length === 0) {
  list = [
    { text: "Apexcord on Phoenix ⚡ {time}", emoji: "⚡" },
    { text: "Online • {date}", emoji: "🌌" },
  ];
}

let running = false;
let index = 0;

function formatTokens(str) {
  const now = new Date();
  const time = now.toTimeString().slice(0, 5);
  const date = now.toISOString().slice(0, 10);
  return String(str).replace(/\{time\}/g, time).replace(/\{date\}/g, date);
}

async function startLoop() {
  if (running) return;
  running = true;
  try {
    while (settings.enabled) {
      if (list.length > 0) {
        const item = list[index % list.length];
        index = (index + 1) % list.length;
        try {
          await phoenix.discord.patch("/users/@me/settings", {
            custom_status: {
              text: formatTokens(item.text),
              emoji_name: item.emoji || null,
            },
          });
        } catch {}
      }
      const sec = Math.max(20, Number(settings.intervalSec) || 30);
      await phoenix.sleep(sec * 1000);
    }
  } finally {
    running = false;
  }
}

phoenix.commands.register({
  name: "statuscycle",
  description: "Manage your Animated Custom Status Cycler",
  subcommands: [
    { name: "on", description: "Start cycling custom statuses" },
    { name: "off", description: "Stop cycling custom statuses" },
    {
      name: "add",
      description: "Add a status line (supports {time} and {date})",
      options: [
        { name: "text", description: "Status text", type: "text", required: true },
        { name: "emoji", description: "Optional emoji", type: "text", required: false },
      ],
    },
    { name: "list", description: "List all queued statuses" },
    { name: "clear", description: "Clear all queued statuses" },
  ],
  execute(_args, ctx) {
    const sub = (ctx.subcommand && ctx.subcommand[0]) || "list";
    if (sub === "on") {
      settings.enabled = true;
      startLoop();
      phoenix.ui.toast("Status Cycler: ON");
      ctx.reply("Animated Status Cycler is now **ON**.");
      return;
    }
    if (sub === "off") {
      settings.enabled = false;
      phoenix.ui.toast("Status Cycler: OFF");
      ctx.reply("Animated Status Cycler is now **OFF**.");
      return;
    }
    if (sub === "add") {
      const text = String((ctx.options && ctx.options.text) || "").trim();
      const emoji = String((ctx.options && ctx.options.emoji) || "").trim() || null;
      if (!text) return;
      list.push({ text, emoji });
      phoenix.storage.set(LIST_KEY, list);
      ctx.reply(`Added status #${list.length}: ${emoji ? emoji + " " : ""}${text}`);
      return;
    }
    if (sub === "clear") {
      list = [];
      phoenix.storage.set(LIST_KEY, list);
      ctx.reply("Cleared status list.");
      return;
    }
    ctx.reply(list.length ? list.map((s, i) => `**${i + 1}.** ${s.emoji ? s.emoji + " " : ""}${s.text}`).join("\n") : "Status list is empty.");
  },
});

if (settings.enabled) startLoop();
