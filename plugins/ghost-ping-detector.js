// @description Ghost Ping Detector — catches deleted mentions with sender avatar popup and 1-click jump redirect
// @version 1.0.0
// @author Sh3hab
// @permissions gateway

const LOG_KEY = "ghost_pings_v1";
const MAX_LOGS = 50;
const CACHE_TTL_MS = 180000; // 3 minutes

let logs = phoenix.storage.get(LOG_KEY);
if (!Array.isArray(logs)) logs = [];

const recentPings = new Map();
let currentUserId = null;
let panel = null;

function jumpTo(item) {
  const uri = `discord://-/channels/${item.guildId || "@me"}/${item.channelId}`;
  if (phoenix.ui && typeof phoenix.ui.openUrl === "function") {
    try { phoenix.ui.openUrl(uri); } catch {}
  }
}

function renderPanel() {
  if (!phoenix.ui || typeof phoenix.ui.showFloatingPanel !== "function") return;
  const sections = [];
  if (logs.length === 0) {
    sections.push({ type: "text", title: "Ghost Ping Detector", text: "No ghost pings caught yet. Watching all incoming mentions..." });
  } else {
    const btns = logs.slice(0, 10).map((it) => {
      const t = new Date(it.ts).toTimeString().slice(0, 5);
      const preview = it.content.length > 34 ? it.content.slice(0, 34) + "…" : it.content;
      return {
        label: `[${t}] ${it.authorName}: ${preview}`,
        onPress() { jumpTo(it); },
      };
    });
    sections.push({ type: "buttons", title: `Caught Ghost Pings (${logs.length}) — click to jump`, buttons: btns });
    sections.push({
      type: "buttons",
      buttons: [{
        label: "Clear Log",
        danger: true,
        onPress() {
          logs = [];
          phoenix.storage.set(LOG_KEY, logs);
          renderPanel();
        },
      }],
    });
  }
  if (panel) panel.update({ sections });
  else panel = phoenix.ui.showFloatingPanel({ title: "Ghost Ping Detector", width: 420, dismissOnOutsidePress: true, sections, onClose() { panel = null; } });
}

if (phoenix.gateway) {
  if (phoenix.gateway.ready) {
    phoenix.on(phoenix.gateway.ready, (p) => {
      if (p && p.user && p.user.id) currentUserId = p.user.id;
    });
  }

  if (phoenix.gateway.messageCreate) {
    phoenix.on(phoenix.gateway.messageCreate, (msg) => {
      if (!msg || !msg.id || !msg.author || !msg.author.id) return;
      if (!currentUserId) {
        const here = phoenix.here && phoenix.here();
        if (here && here.userId) currentUserId = here.userId;
      }
      if (currentUserId && msg.author.id === currentUserId) return;

      const pingedMe =
        Boolean(msg.mention_everyone) ||
        Boolean(currentUserId && Array.isArray(msg.mentions) && msg.mentions.some((m) => m && m.id === currentUserId));

      if (!pingedMe) return;

      recentPings.set(msg.id, {
        id: msg.id,
        channelId: msg.channel_id || "",
        guildId: msg.guild_id || null,
        authorName: msg.author.global_name || msg.author.username || "Unknown",
        avatar: msg.author.avatar ? `https://cdn.discordapp.com/avatars/${msg.author.id}/${msg.author.avatar}.png?size=64` : undefined,
        content: (msg.content || "[attachment]").slice(0, 140),
        ts: Date.now(),
      });

      // Prune old cache entries
      if (recentPings.size > 150) {
        const now = Date.now();
        for (const [k, v] of recentPings.entries()) {
          if (now - v.ts > CACHE_TTL_MS) recentPings.delete(k);
        }
      }
    });
  }

  if (phoenix.gateway.messageDelete) {
    phoenix.on(phoenix.gateway.messageDelete, (ev) => {
      if (!ev || !ev.id) return;
      const hit = recentPings.get(ev.id);
      if (!hit) return;
      recentPings.delete(ev.id);
      if (Date.now() - hit.ts > CACHE_TTL_MS) return;

      logs.unshift(hit);
      if (logs.length > MAX_LOGS) logs.length = MAX_LOGS;
      phoenix.storage.set(LOG_KEY, logs);
      if (panel) renderPanel();

      phoenix.ui.notify({
        title: `Ghost Ping by ${hit.authorName}!`,
        body: hit.content,
        image: hit.avatar,
        imageShape: "circle",
        accent: 0xffef4444,
        durationMs: 8000,
        onPress() { jumpTo(hit); },
      });
    });
  }
}

phoenix.settings.define({
  openLog: { type: "button", title: "Open Ghost Ping Log", onPress() { renderPanel(); } },
});

phoenix.commands.register({
  name: "ghostpings",
  description: "View caught ghost pings (click any to jump)",
  execute() { renderPanel(); },
});
