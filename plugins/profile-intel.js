// @description Profile Intel & Mutual Server Finder — inspect mutual servers, account age, badges, and connected accounts via right-click or /whois
// @version 1.0.0
// @author Sh3hab
// @permissions discord-read

const DISCORD_EPOCH = 1420070400000;

const BADGE_FLAGS = [
  [1 << 0, "Discord Staff"],
  [1 << 1, "Partner"],
  [1 << 2, "HypeSquad Events"],
  [1 << 3, "Bug Hunter I"],
  [1 << 6, "Bravery"],
  [1 << 7, "Brilliance"],
  [1 << 8, "Balance"],
  [1 << 9, "Early Supporter"],
  [1 << 14, "Bug Hunter II"],
  [1 << 17, "Early Verified Bot Dev"],
  [1 << 18, "Certified Mod"],
  [1 << 22, "Active Developer"],
];

function decodeCreated(id) {
  try {
    const ms = Number((BigInt(id) >> 22n) + BigInt(DISCORD_EPOCH));
    const days = Math.floor((Date.now() - ms) / 86400000);
    const yrs = (days / 365.25).toFixed(1);
    return `${new Date(ms).toISOString().slice(0, 10)} (${yrs}y ago)`;
  } catch {
    return "Unknown";
  }
}

function decodeBadges(flags) {
  const n = Number(flags || 0);
  return BADGE_FLAGS.filter(([bit]) => (n & bit) !== 0).map(([, name]) => name);
}

async function inspectUser(uid) {
  if (!uid) return;
  try {
    const res = await phoenix.discord.get(`/users/${uid}/profile?with_mutual_guilds=true&with_mutual_friends_count=true`);
    if (!res.ok) {
      phoenix.ui.toast(`Profile intel failed (HTTP ${res.status})`);
      return;
    }
    const p = res.json();
    const u = p.user || {};
    const badges = decodeBadges(u.public_flags);
    const mutualGuilds = Array.isArray(p.mutual_guilds) ? p.mutual_guilds : [];
    const connected = Array.isArray(p.connected_accounts) ? p.connected_accounts : [];

    const lines = [
      `User:     ${u.global_name || u.username || uid} (@${u.username || "?"})`,
      `ID:       ${uid}`,
      `Created:  ${decodeCreated(uid)}`,
      `Badges:   ${badges.length ? badges.join(", ") : "None"}`,
      `Mutuals:  ${mutualGuilds.length} mutual server(s) • ${p.mutual_friends_count ?? "?"} mutual friend(s)`,
    ];

    if (p.premium_since) {
      lines.push(`Nitro:    Since ${String(p.premium_since).slice(0, 10)}`);
    }
    if (connected.length > 0) {
      lines.push(`\nConnected Accounts (${connected.length}):`);
      for (const c of connected.slice(0, 8)) {
        lines.push(`• ${c.type}: ${c.name}`);
      }
    }
    if (mutualGuilds.length > 0) {
      lines.push(`\nMutual Server IDs (${mutualGuilds.length}):`);
      for (const g of mutualGuilds.slice(0, 10)) {
        lines.push(`• ${g.id}${g.nick ? ` (nick: ${g.nick})` : ""}`);
      }
    }

    const text = lines.join("\n");
    phoenix.ui.showSheet({
      title: `Account Intel — ${u.username || uid}`,
      text,
      monospace: true,
      options: ["Copy Intel"],
    }).then((idx) => {
      if (idx === 0) { phoenix.ui.copy(text); phoenix.ui.toast("Copied account intel"); }
    });
  } catch (err) {
    phoenix.ui.toast(`Intel error: ${String(err)}`);
  }
}

if (phoenix.ui && typeof phoenix.ui.addMenuAction === "function") {
  phoenix.ui.addMenuAction({
    target: "user",
    label: "Account Intel & Mutual Servers",
    onPress(ctx) { inspectUser(ctx.userId || ctx.id); },
  });
}

phoenix.commands.register({
  name: "whois",
  description: "Inspect a user's mutual servers, account age, badges, and connections",
  options: [{ name: "user", description: "Target user", type: "user", required: true }],
  async execute(_args, ctx) {
    await inspectUser(ctx.options && String(ctx.options.user));
  },
});
