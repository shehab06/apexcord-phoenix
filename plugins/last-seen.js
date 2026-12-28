// @description Tracks when users were last seen active and displays it on profiles and via /lastseen (ported from Nightcord LastSeen)
// @version 1.0.0
// @author Sh3hab (Nightcord -> Sunbird port)
// @permissions gateway

const STORAGE_KEY = "last_seen_map";
const MAX_USERS = 1500;

let seen = phoenix.storage.get(STORAGE_KEY);
if (!seen || typeof seen !== "object" || Array.isArray(seen)) seen = {};
let writes = 0;

function record(userId, action) {
  if (!userId || typeof userId !== "string") return;
  seen[userId] = { ts: Date.now(), action };
  writes++;
  if (writes >= 10) {
    writes = 0;
    const keys = Object.keys(seen);
    if (keys.length > MAX_USERS) {
      keys.sort((a, b) => (seen[b].ts || 0) - (seen[a].ts || 0));
      const trimmed = {};
      for (let i = 0; i < MAX_USERS - 200; i++) trimmed[keys[i]] = seen[keys[i]];
      seen = trimmed;
    }
    phoenix.storage.set(STORAGE_KEY, seen);
  }
}

function formatAgo(ts) {
  const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

if (phoenix.gateway) {
  if (phoenix.gateway.messageCreate) {
    phoenix.on(phoenix.gateway.messageCreate, (msg) => {
      if (msg && msg.author && msg.author.id) record(msg.author.id, "sent a message");
    });
  }
  if (phoenix.gateway.messageUpdate) {
    phoenix.on(phoenix.gateway.messageUpdate, (msg) => {
      if (msg && msg.author && msg.author.id) record(msg.author.id, "edited a message");
    });
  }
  if (phoenix.gateway.typingStart) {
    phoenix.on(phoenix.gateway.typingStart, (ev) => {
      if (ev && ev.user_id) record(ev.user_id, "typing");
    });
  }
  if (phoenix.gateway.voiceStateUpdate) {
    phoenix.on(phoenix.gateway.voiceStateUpdate, (ev) => {
      if (ev && ev.user_id) record(ev.user_id, ev.channel_id ? "in voice" : "left voice");
    });
  }
  if (phoenix.gateway.presenceUpdate) {
    phoenix.on(phoenix.gateway.presenceUpdate, (ev) => {
      if (ev && ev.user && ev.user.id) record(ev.user.id, `status: ${ev.status || "updated"}`);
    });
  }
}

phoenix.ui.addProfileSection({
  title: "Last Seen",
  render(ctx) {
    if (!ctx || !ctx.userId) return "";
    const entry = seen[ctx.userId];
    if (!entry) return "Not seen yet";
    return `${formatAgo(entry.ts)} (${entry.action})`;
  },
});

phoenix.commands.register({
  name: "lastseen",
  description: "Check when a user was last seen active",
  options: [
    { name: "user", description: "User to look up", type: "user", required: true },
  ],
  execute(_args, ctx) {
    const uid = ctx.options && ctx.options.user ? String(ctx.options.user) : "";
    const entry = seen[uid];
    if (!entry) {
      ctx.reply(`No activity recorded yet for <@${uid}>.`);
      return;
    }
    const unix = Math.floor(entry.ts / 1000);
    ctx.reply(`<@${uid}> was last seen **${formatAgo(entry.ts)}** (<t:${unix}:R>) — ${entry.action}.`);
  },
});
