// @description Game Session Tracker — automatically tracks how long you play each game from your Discord presence and displays a personal leaderboard (/gametime)
// @version 1.0.0
// @author Sh3hab
// @permissions gateway

const STORAGE_KEY = "game_tracker_v1";

let totals = phoenix.storage.get(STORAGE_KEY);
if (!totals || typeof totals !== "object" || Array.isArray(totals)) totals = {};

let currentUserId = null;
let activeGame = null; // { name, startedAt }
let panel = null;

function fmtTime(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

function commitActive() {
  if (!activeGame) return;
  const elapsed = Math.max(0, Date.now() - activeGame.startedAt);
  if (elapsed >= 5000) {
    totals[activeGame.name] = (totals[activeGame.name] || 0) + elapsed;
    phoenix.storage.set(STORAGE_KEY, totals);
  }
  activeGame = null;
}

if (phoenix.gateway) {
  if (phoenix.gateway.ready) {
    phoenix.on(phoenix.gateway.ready, (p) => {
      if (p && p.user && p.user.id) currentUserId = p.user.id;
    });
  }

  if (phoenix.gateway.presenceUpdate) {
    phoenix.on(phoenix.gateway.presenceUpdate, (ev) => {
      if (!ev || !ev.user || !ev.user.id) return;
      if (!currentUserId) {
        const here = phoenix.here && phoenix.here();
        if (here && here.userId) currentUserId = here.userId;
      }
      if (!currentUserId || ev.user.id !== currentUserId) return;

      const acts = Array.isArray(ev.activities) ? ev.activities : [];
      const playing = acts.find((a) => a && a.type === 0 && a.name);

      if (playing) {
        if (!activeGame || activeGame.name !== playing.name) {
          commitActive();
          activeGame = { name: playing.name, startedAt: Date.now() };
        }
      } else if (activeGame) {
        commitActive();
      }
      if (panel) renderPanel();
    });
  }
}

function buildSummary() {
  const combined = Object.assign({}, totals);
  if (activeGame) {
    combined[activeGame.name] = (combined[activeGame.name] || 0) + (Date.now() - activeGame.startedAt);
  }
  const sorted = Object.entries(combined).sort((a, b) => b[1] - a[1]);
  const lines = [];
  if (activeGame) {
    lines.push(`▶ NOW PLAYING: ${activeGame.name} (${fmtTime(Date.now() - activeGame.startedAt)})\n`);
  }
  if (sorted.length === 0) {
    lines.push("No game sessions recorded yet. Launch any game with Discord Activity enabled!");
  } else {
    sorted.slice(0, 12).forEach(([name, ms], i) => {
      lines.push(`${i + 1}. ${name} — ${fmtTime(ms)}`);
    });
  }
  return lines.join("\n");
}

function renderPanel() {
  if (!phoenix.ui || typeof phoenix.ui.showFloatingPanel !== "function") return;
  const text = buildSummary();
  const sections = [
    { type: "code", title: "Personal Gaming Leaderboard", text, monospace: true },
    {
      type: "buttons",
      buttons: [
        { label: "Copy Leaderboard", primary: true, onPress() { phoenix.ui.copy(text); phoenix.ui.toast("Copied gaming stats"); } },
        { label: "Refresh", onPress() { renderPanel(); } },
        {
          label: "Reset All",
          danger: true,
          onPress() {
            totals = {};
            activeGame = null;
            phoenix.storage.set(STORAGE_KEY, totals);
            renderPanel();
          },
        },
      ],
    },
  ];
  if (panel) panel.update({ sections });
  else panel = phoenix.ui.showFloatingPanel({ title: "Game Session Tracker", width: 380, dismissOnOutsidePress: true, sections, onClose() { panel = null; } });
}

phoenix.settings.define({
  openTracker: { type: "button", title: "Open Game Session Tracker", onPress() { renderPanel(); } },
});

phoenix.commands.register({
  name: "gametime",
  description: "Open your personal Game Session Tracker leaderboard",
  execute() { renderPanel(); },
});
