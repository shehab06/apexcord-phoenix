// @description AFK Auto-Responder — auto-replies once per channel when DMed/pinged while AFK and logs missed pings
// @version 1.0.0
// @author Sh3hab
// @permissions gateway discord-write

const settings = phoenix.settings.define({
  enabled: {
    type: "switch",
    title: "AFK Mode Active",
    description: "Automatically reply when someone DMs or directly pings you.",
    default: false,
    onChange(v) {
      if (v) { afkSince = Date.now(); repliedChannels.clear(); missed = []; }
    },
  },
  reason: {
    type: "text",
    title: "AFK Message",
    description: "Reason included in your automatic AFK reply.",
    default: "I'm away right now, I'll reply when I'm back!",
  },
  autoDisableOnSend: {
    type: "switch",
    title: "Auto-Disable AFK When I Type",
    description: "Turn AFK mode off automatically as soon as you send a message.",
    default: true,
  },
});

let currentUserId = null;
let afkSince = Date.now();
const repliedChannels = new Map(); // channelId -> lastReplyTs
let missed = [];
const COOLDOWN_MS = 120000; // 2 min cooldown per channel

function fmtAway() {
  const m = Math.max(1, Math.floor((Date.now() - afkSince) / 60000));
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

if (phoenix.gateway) {
  if (phoenix.gateway.ready) {
    phoenix.on(phoenix.gateway.ready, (p) => {
      if (p && p.user && p.user.id) currentUserId = p.user.id;
    });
  }

  if (phoenix.gateway.messageCreate) {
    phoenix.on(phoenix.gateway.messageCreate, async (msg) => {
      if (!settings.enabled || !msg || !msg.author || !msg.author.id || msg.author.bot) return;
      if (!currentUserId) {
        const here = phoenix.here && phoenix.here();
        if (here && here.userId) currentUserId = here.userId;
      }

      // Auto-disable when the user sends a non-AFK message
      if (currentUserId && msg.author.id === currentUserId) {
        if (settings.autoDisableOnSend && Date.now() - afkSince > 4000 && !(msg.content || "").startsWith("💤")) {
          settings.enabled = false;
          phoenix.ui.notify({
            title: "Welcome Back — AFK OFF",
            body: missed.length ? `${missed.length} person(s) pinged you while away: ${missed.slice(0, 4).join(", ")}` : "No missed pings while you were away.",
            accent: 0xff22c55e,
          });
          missed = [];
        }
        return;
      }

      const isDM = !msg.guild_id;
      const isPing = Boolean(currentUserId && Array.isArray(msg.mentions) && msg.mentions.some((m) => m && m.id === currentUserId));
      if (!isDM && !isPing) return;

      const who = msg.author.global_name || msg.author.username || "Someone";
      if (!missed.includes(who)) missed.push(who);

      const last = repliedChannels.get(msg.channel_id) || 0;
      if (Date.now() - last < COOLDOWN_MS) return;
      repliedChannels.set(msg.channel_id, Date.now());

      try {
        await phoenix.discord.post(`/channels/${msg.channel_id}/messages`, {
          content: `💤 **AFK** (${fmtAway()}): ${settings.reason || "Away right now."}`,
          message_reference: { message_id: msg.id },
        });
      } catch {}
    });
  }
}

phoenix.commands.register({
  name: "afk",
  description: "Toggle AFK auto-responder on or off",
  options: [
    { name: "reason", description: "Optional AFK reason", type: "text", required: false },
  ],
  execute(_args, ctx) {
    const customReason = ctx.options && ctx.options.reason ? String(ctx.options.reason).trim() : "";
    if (customReason) {
      settings.reason = customReason;
      settings.enabled = true;
      afkSince = Date.now();
      repliedChannels.clear();
      missed = [];
      phoenix.ui.toast("AFK Mode: ON");
      ctx.reply(`💤 AFK Mode **ON**: "${settings.reason}"`);
      return;
    }
    settings.enabled = !settings.enabled;
    if (settings.enabled) {
      afkSince = Date.now();
      repliedChannels.clear();
      missed = [];
      phoenix.ui.toast("AFK Mode: ON");
      ctx.reply(`💤 AFK Mode **ON**: "${settings.reason}"`);
    } else {
      phoenix.ui.toast("AFK Mode: OFF");
      ctx.reply(`AFK Mode **OFF**.${missed.length ? ` Missed pings from: ${missed.join(", ")}` : ""}`);
      missed = [];
    }
  },
});
