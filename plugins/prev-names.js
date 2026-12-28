// @description Records previous usernames, display names, and nicknames per user and shows them on profiles (ported from Nightcord PrevNames)
// @version 1.0.0
// @author Sh3hab (Nightcord -> Sunbird port)
// @permissions gateway

const STORAGE_KEY = "prev_names_map";
const MAX_USERS = 1200;
const MAX_NAMES_PER_USER = 10;

let history = phoenix.storage.get(STORAGE_KEY);
if (!history || typeof history !== "object" || Array.isArray(history)) history = {};

function recordName(userId, name) {
  if (!userId || !name || typeof name !== "string") return;
  const clean = name.trim();
  if (!clean) return;

  let list = history[userId];
  if (!Array.isArray(list)) {
    list = [];
    history[userId] = list;
  }
  if (list[0] === clean) return;

  const filtered = list.filter((n) => n !== clean);
  filtered.unshift(clean);
  if (filtered.length > MAX_NAMES_PER_USER) filtered.length = MAX_NAMES_PER_USER;
  history[userId] = filtered;

  const keys = Object.keys(history);
  if (keys.length > MAX_USERS) {
    delete history[keys[0]];
  }
  phoenix.storage.set(STORAGE_KEY, history);
}

if (phoenix.gateway) {
  if (phoenix.gateway.messageCreate) {
    phoenix.on(phoenix.gateway.messageCreate, (msg) => {
      if (!msg || !msg.author || !msg.author.id) return;
      const uid = msg.author.id;
      if (msg.author.username) recordName(uid, `@${msg.author.username}`);
      if (msg.author.global_name) recordName(uid, msg.author.global_name);
      if (msg.member && msg.member.nick) recordName(uid, msg.member.nick);
    });
  }
  if (phoenix.gateway.guildMemberUpdate) {
    phoenix.on(phoenix.gateway.guildMemberUpdate, (ev) => {
      if (!ev || !ev.user || !ev.user.id) return;
      const uid = ev.user.id;
      if (ev.user.username) recordName(uid, `@${ev.user.username}`);
      if (ev.user.global_name) recordName(uid, ev.user.global_name);
      if (ev.nick) recordName(uid, ev.nick);
    });
  }
  if (phoenix.gateway.userUpdate) {
    phoenix.on(phoenix.gateway.userUpdate, (u) => {
      if (!u || !u.id) return;
      if (u.username) recordName(u.id, `@${u.username}`);
      if (u.global_name) recordName(u.id, u.global_name);
    });
  }
}

phoenix.ui.addProfileSection({
  title: "Previous Names",
  render(ctx) {
    if (!ctx || !ctx.userId) return "";
    const list = history[ctx.userId];
    if (!Array.isArray(list) || list.length <= 1) return "";
    return list.join(" · ");
  },
});

phoenix.commands.register({
  name: "prevnames",
  description: "Show recorded usernames and nicknames for a user",
  options: [
    { name: "user", description: "User to look up", type: "user", required: true },
  ],
  execute(_args, ctx) {
    const uid = ctx.options && ctx.options.user ? String(ctx.options.user) : "";
    const list = history[uid];
    if (!Array.isArray(list) || list.length === 0) {
      ctx.reply(`No previous names recorded yet for <@${uid}>.`);
      return;
    }
    ctx.reply(`Recorded names for <@${uid}>:\n${list.map((n, i) => `${i + 1}. ${n}`).join("\n")}`);
  },
});
