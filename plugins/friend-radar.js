// @description Friend Radar & Voice Stalker — right-click any user to get instant avatar popups + 1-click VC jump when they come online, join voice, or type
// @version 2.0.0
// @author Sh3hab
// @permissions gateway

const RADAR_KEY = "friend_radar_v2";

const settings = phoenix.settings.define({
  alertVoice: { type: "switch", title: "Alert on Voice Join", default: true },
  alertOnline: { type: "switch", title: "Alert When Online", default: true },
  alertTyping: { type: "switch", title: "Alert When Typing", default: false },
});

let watched = phoenix.storage.get(RADAR_KEY);
if (!Array.isArray(watched)) watched = [];

const cooldown = new Map();
function canPing(uid, kind) {
  const k = `${uid}:${kind}`;
  const now = Date.now();
  if ((cooldown.get(k) || 0) + 15000 > now) return false;
  cooldown.set(k, now);
  return true;
}

function toggleUser(uid) {
  if (!uid) return;
  if (watched.includes(uid)) {
    watched = watched.filter((id) => id !== uid);
    phoenix.storage.set(RADAR_KEY, watched);
    phoenix.ui.toast("Removed from Friend Radar");
  } else {
    watched.push(uid);
    phoenix.storage.set(RADAR_KEY, watched);
    phoenix.ui.toast("Added to Friend Radar");
  }
}

if (phoenix.gateway) {
  if (phoenix.gateway.voiceStateUpdate) {
    phoenix.on(phoenix.gateway.voiceStateUpdate, (ev) => {
      if (!settings.alertVoice || !ev || !ev.user_id || !ev.channel_id) return;
      if (!watched.includes(ev.user_id) || !canPing(ev.user_id, "vc")) return;
      const uri = `discord://-/channels/${ev.guild_id || "@me"}/${ev.channel_id}`;
      phoenix.ui.notify({
        title: "Friend Radar: Voice Join",
        body: `Watched friend joined <#${ev.channel_id}> — click to jump`,
        accent: 0xff22c55e,
        onPress() {
          if (phoenix.ui && typeof phoenix.ui.openUrl === "function") {
            try { phoenix.ui.openUrl(uri); } catch {}
          }
        },
      });
    });
  }

  if (phoenix.gateway.presenceUpdate) {
    phoenix.on(phoenix.gateway.presenceUpdate, (ev) => {
      if (!settings.alertOnline || !ev || !ev.user || !ev.user.id) return;
      if (ev.status !== "online" || !watched.includes(ev.user.id) || !canPing(ev.user.id, "online")) return;
      phoenix.ui.notify({
        title: "Friend Radar: Online",
        body: `${ev.user.global_name || ev.user.username || ev.user.id} just came online!`,
        image: ev.user.avatar ? `https://cdn.discordapp.com/avatars/${ev.user.id}/${ev.user.avatar}.png?size=64` : undefined,
        imageShape: "circle",
        accent: 0xff38bdf8,
      });
    });
  }

  if (phoenix.gateway.typingStart) {
    phoenix.on(phoenix.gateway.typingStart, (ev) => {
      if (!settings.alertTyping || !ev || !ev.user_id) return;
      if (!watched.includes(ev.user_id) || !canPing(ev.user_id, "typing")) return;
      phoenix.ui.notify({
        title: "Friend Radar: Typing",
        body: `Watched friend is typing in <#${ev.channel_id}>`,
        accent: 0xffc084fc,
      });
    });
  }
}

if (phoenix.ui && typeof phoenix.ui.addMenuAction === "function") {
  phoenix.ui.addMenuAction({
    target: "user",
    label: "Toggle Friend Radar Watch",
    onPress(ctx) { toggleUser(ctx.userId || ctx.id); },
  });
}

phoenix.commands.register({
  name: "radar",
  description: "Manage Friend Radar watched users",
  subcommands: [
    { name: "add", description: "Watch a user", options: [{ name: "user", description: "User", type: "user", required: true }] },
    { name: "remove", description: "Unwatch a user", options: [{ name: "user", description: "User", type: "user", required: true }] },
    { name: "list", description: "List watched users" },
  ],
  execute(_args, ctx) {
    const sub = (ctx.subcommand && ctx.subcommand[0]) || "list";
    const uid = ctx.options && ctx.options.user ? String(ctx.options.user) : "";
    if (sub === "add") {
      if (!watched.includes(uid)) { watched.push(uid); phoenix.storage.set(RADAR_KEY, watched); }
      ctx.reply(`Watching <@${uid}> on Friend Radar.`);
      return;
    }
    if (sub === "remove") {
      watched = watched.filter((id) => id !== uid);
      phoenix.storage.set(RADAR_KEY, watched);
      ctx.reply(`Removed <@${uid}> from Friend Radar.`);
      return;
    }
    ctx.reply(watched.length ? `Friend Radar (${watched.length}):\n${watched.map((id) => `• <@${id}>`).join("\n")}` : "Friend Radar is empty.");
  },
});
