// @description Apexcord Hub — Full Tabbed Command Center with Auto-Quest Completer (skips Launch Activity/in-app quests, fixed /claim-reward, Orbs 3-Day Nitro shortcut), Live Stats, Notes, Macros, and Tools
// @version 3.1.0
// @author Sh3hab
// @platform desktop
// @permissions gateway discord-read discord-write files

const STATS_KEY = "hub_stats_v3";
const NOTES_KEY = "hub_notes_v3";
const MACROS_KEY = "hub_macros_v3";
const CALLS_KEY = "hub_calls_v3";
const DISCORD_EPOCH = 1420070400000;

// Only auto-completable quest task types (Launch Activity / In-App quests are skipped!)
const AUTOCOMPLETE_TASKS = [
  "WATCH_VIDEO",
  "WATCH_VIDEO_ON_MOBILE",
  "PLAY_ON_DESKTOP",
  "STREAM_ON_DESKTOP",
];

const SKIP_TASKS = [
  "PLAY_ACTIVITY",
  "ACHIEVEMENT_IN_ACTIVITY",
  "PLAY_ON_XBOX",
  "PLAY_ON_PLAYSTATION",
];

const settings = phoenix.settings.define({
  autoEnrollQuests: {
    type: "switch",
    title: "Auto-Enroll Quests",
    description: "Automatically enroll in completable active quests.",
    default: true,
  },
  autoClaimQuests: {
    type: "switch",
    title: "Auto-Claim Completed Quests",
    description: "Automatically claim rewards via /claim-reward when a quest finishes.",
    default: true,
  },
  safeQuestPacing: {
    type: "switch",
    title: "Safe 1x Quest Pacing",
    description: "Match official Discord pacing to avoid rate limits.",
    default: true,
  },
  privacyMode: {
    type: "switch",
    title: "StreamProof Privacy Mode",
    description: "Close the Hub panel immediately for streaming or screenshots.",
    default: false,
    onChange() {
      if (settings.privacyMode && panel) {
        panel.close();
        panel = null;
      }
    },
  },
});

// ── State ─────────────────────────────────────────────────────────────────────
let panel = null;
let activeTab = "dashboard";
let currentUser = null;
let currentUserId = null;

let stats = phoenix.storage.get(STATS_KEY);
if (!stats || typeof stats !== "object") {
  stats = { sent: 0, received: 0, words: 0, chars: 0, channels: {}, since: Date.now() };
}
let sessionSent = 0;
let sessionReceived = 0;
let sessionWords = 0;
let dirtyStats = 0;

let calls = phoenix.storage.get(CALLS_KEY);
if (!Array.isArray(calls)) calls = [];
let activeCall = null;

let notes = phoenix.storage.get(NOTES_KEY);
if (!Array.isArray(notes)) notes = [];
let noteDraft = "";

let macros = phoenix.storage.get(MACROS_KEY);
if (!macros || typeof macros !== "object" || Array.isArray(macros)) macros = {};
let macroNameDraft = "";
let macroTextDraft = "";

let snowflakeDraft = "";
let snowflakeResult = "";
let inviteDraft = "";
let inviteResult = "";

// Quests & Orbs
let quests = [];
let orbsBalance = null;
let questStatusText = "Click 'Fetch Quests & Orbs' to load your active Discord Quests and Orbs balance.";
let questRunning = false;
let questStopRequested = false;

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0 ? `${h}h ${m}m ${r}s` : m > 0 ? `${m}m ${r}s` : `${r}s`;
}

function decodeSnowflake(id) {
  const clean = String(id || "").replace(/\D/g, "");
  if (!clean || clean.length < 15) return null;
  try {
    const ms = Number((BigInt(clean) >> 22n) + BigInt(DISCORD_EPOCH));
    if (!Number.isFinite(ms) || ms < DISCORD_EPOCH) return null;
    return { id: clean, date: new Date(ms).toISOString().replace("T", " ").slice(0, 19) + " UTC", ms };
  } catch {
    return null;
  }
}

function isInAppOrActivityQuest(q, taskType, tasks) {
  if (SKIP_TASKS.includes(taskType)) return true;
  if (!AUTOCOMPLETE_TASKS.includes(taskType)) return true;
  if (tasks && (tasks.PLAY_ACTIVITY || tasks.ACHIEVEMENT_IN_ACTIVITY) && !tasks.WATCH_VIDEO && !tasks.WATCH_VIDEO_ON_MOBILE) {
    return true;
  }
  const msgText = JSON.stringify((q && q.config && q.config.messages) || {}).toLowerCase();
  if (msgText.includes("launch activity") || msgText.includes("in the app") || msgText.includes("play activity")) {
    return true;
  }
  return false;
}

function parseQuest(q) {
  if (!q || !q.id || !q.config) return null;
  const exp = q.config.expires_at ? new Date(q.config.expires_at).getTime() : 0;
  if (exp && exp <= Date.now()) return null;

  const tc = q.config.task_config_v2 || q.config.task_config || {};
  const tasks = tc.tasks || {};
  const taskKeys = Object.keys(tasks);
  const taskType = AUTOCOMPLETE_TASKS.find((t) => tasks[t]) || taskKeys[0] || "UNKNOWN";
  const skipped = isInAppOrActivityQuest(q, taskType, tasks);
  const target = (tasks[taskType] && tasks[taskType].target) || 900;

  const us = q.user_status || {};
  const enrolled = Boolean(us.enrolled_at);
  const completed = Boolean(us.completed_at);
  const claimed = Boolean(us.claimed_at);
  let progress = 0;
  if (us.progress && us.progress[taskType] && typeof us.progress[taskType].value === "number") {
    progress = us.progress[taskType].value;
  } else if (typeof us.stream_progress_seconds === "number") {
    progress = us.stream_progress_seconds;
  }

  const name = (q.config.messages && (q.config.messages.quest_name || q.config.messages.game_title)) || `Quest ${q.id}`;
  const rewardsArr = (q.config.rewards_config && q.config.rewards_config.rewards) || [];
  const reward = rewardsArr.map((r) => (r.messages && r.messages.name) || "").filter(Boolean).join(", ") || "Reward";

  return {
    id: q.id,
    name,
    reward,
    taskType,
    skipped,
    target,
    progress: Math.min(target, progress),
    enrolled,
    completed: completed || (target > 0 && progress >= target),
    claimed,
  };
}

async function fetchOrbsBalance() {
  try {
    const res = await phoenix.discord.get("/users/@me/virtual-currency/balance");
    if (res.ok) {
      const b = res.json();
      if (b && typeof b.balance === "number") orbsBalance = b.balance;
    }
  } catch {}
}

async function fetchQuests() {
  questStatusText = "Fetching active quests & Orbs balance...";
  renderPanel();
  try {
    const [qRes] = await Promise.all([
      phoenix.discord.get("/quests/@me"),
      fetchOrbsBalance(),
    ]);
    if (!qRes.ok) {
      questStatusText = `Failed to load quests (HTTP ${qRes.status}).`;
      renderPanel();
      return [];
    }
    const body = qRes.json();
    const raw = Array.isArray(body && body.quests) ? body.quests : [];
    quests = raw.map(parseQuest).filter(Boolean);
    const completable = quests.filter((q) => !q.claimed && !q.skipped);
    const skippedCount = quests.filter((q) => q.skipped && !q.claimed).length;
    questStatusText = `Loaded ${quests.length} quest(s): ${completable.length} auto-completable, ${skippedCount} Activity/in-app skipped.${orbsBalance !== null ? ` Orbs: ${orbsBalance}` : ""}`;
    renderPanel();
    return quests;
  } catch (err) {
    questStatusText = `Error loading quests: ${String(err)}`;
    renderPanel();
    return [];
  }
}

async function claimQuestReward(q) {
  try {
    const res = await phoenix.discord.post(`/quests/${q.id}/claim-reward`, { platform: 0, location: 11 });
    if (res.ok) {
      q.claimed = true;
      await fetchOrbsBalance();
      phoenix.ui.notify({ title: "Quest Reward Claimed!", body: `${q.name} — ${q.reward}`, accent: 0xff22c55e });
      return { ok: true };
    }
    let detail = `HTTP ${res.status}`;
    try {
      const body = res.json();
      if (body && (body.captcha_key || body.captcha_service)) detail = "Captcha required — click Claim in Quests tab";
      else if (body && body.message) detail = body.message;
    } catch {}
    return { ok: false, detail };
  } catch (err) {
    return { ok: false, detail: String(err) };
  }
}

async function buy3DayNitroWithOrbs() {
  questStatusText = "Looking up 3-Day Nitro in the Orbs Shop...";
  renderPanel();
  try {
    await fetchOrbsBalance();
    const res = await phoenix.discord.get("/collectibles-categories?include_unpublished=false&variants_return_style=2");
    let nitroSkuId = null;
    if (res.ok) {
      const cats = res.json();
      const walk = (node) => {
        if (!node || nitroSkuId) return;
        if (Array.isArray(node)) { for (const x of node) walk(x); return; }
        if (typeof node === "object") {
          const name = String(node.name || node.summary || "").toLowerCase();
          if (node.sku_id && (name.includes("3 day") || name.includes("3-day") || name.includes("nitro credit"))) {
            nitroSkuId = String(node.sku_id);
            return;
          }
          for (const k of Object.keys(node)) walk(node[k]);
        }
      };
      walk(cats);
    }

    if (nitroSkuId) {
      const redeem = await phoenix.discord.post(`/virtual-currency/skus/${nitroSkuId}/redeem`, {});
      if (redeem.ok) {
        await fetchOrbsBalance();
        questStatusText = `Redeemed 3-Day Nitro with Orbs! Remaining Orbs: ${orbsBalance ?? "?"}`;
        phoenix.ui.notify({ title: "3-Day Nitro Redeemed!", body: `Remaining Orbs: ${orbsBalance ?? "?"}`, accent: 0xffc084fc });
        renderPanel();
        return;
      }
      let msg = `HTTP ${redeem.status}`;
      try { const b = redeem.json(); if (b && b.message) msg = b.message; } catch {}
      questStatusText = `Orbs redeem returned: ${msg}. Opening Orbs Shop...`;
      renderPanel();
    } else {
      questStatusText = "Opening Discord Orbs Shop so you can redeem 3-Day Nitro directly...";
      renderPanel();
    }

    if (phoenix.ui && typeof phoenix.ui.openUrl === "function") {
      phoenix.ui.openUrl("discord://-/shop");
    }
  } catch (err) {
    questStatusText = `Orbs Shop shortcut error: ${String(err)}`;
    renderPanel();
  }
}

async function runAutoQuest() {
  if (questRunning) return;
  questRunning = true;
  questStopRequested = false;
  renderPanel();

  try {
    if (quests.length === 0) await fetchQuests();
    const todo = quests.filter((q) => !q.claimed && !q.skipped);
    if (todo.length === 0) {
      questStatusText = "No auto-completable quests pending (Activity/in-app quests are automatically skipped).";
      phoenix.ui.toast("No auto-completable quests pending");
      questRunning = false;
      renderPanel();
      return;
    }

    for (const q of todo) {
      if (questStopRequested) break;

      if (!q.enrolled && settings.autoEnrollQuests) {
        questStatusText = `Enrolling in "${q.name}"...`;
        renderPanel();
        const er = await phoenix.discord.post(`/quests/${q.id}/enroll`, { location: 1 });
        if (er.ok) q.enrolled = true;
        else {
          questStatusText = `Could not enroll in "${q.name}" (HTTP ${er.status}), skipping.`;
          renderPanel();
          continue;
        }
      }

      if (!q.completed) {
        if (q.taskType === "WATCH_VIDEO" || q.taskType === "WATCH_VIDEO_ON_MOBILE") {
          const stepSec = settings.safeQuestPacing ? 10 : 15;
          const waitMs = settings.safeQuestPacing ? 10000 : 3000;

          while (q.progress < q.target && !questStopRequested) {
            const nextTs = Math.min(q.target, q.progress + stepSec);
            questStatusText = `Watching "${q.name}" (${Math.round((q.progress / q.target) * 100)}% • ${q.progress}/${q.target}s)...`;
            renderPanel();

            const vr = await phoenix.discord.post(`/quests/${q.id}/video-progress`, { timestamp: nextTs });
            if (vr.ok) {
              q.progress = nextTs;
              const vb = vr.json();
              if (vb && vb.completed_at) {
                q.completed = true;
                q.progress = q.target;
                break;
              }
            } else if (vr.status === 429) {
              questStatusText = `Rate-limited on "${q.name}", backing off 8s...`;
              renderPanel();
              await phoenix.sleep(8000);
              continue;
            } else {
              questStatusText = `Video progress failed for "${q.name}" (HTTP ${vr.status}).`;
              renderPanel();
              break;
            }
            if (q.progress < q.target && !questStopRequested) await phoenix.sleep(waitMs);
          }
          if (q.progress >= q.target) q.completed = true;
        } else {
          const here = phoenix.here && phoenix.here();
          const chId = (here && here.channelId) || "0";
          const streamKey = `call:${chId}:1`;

          while (q.progress < q.target && !questStopRequested) {
            questStatusText = `Heartbeat for "${q.name}" (${q.taskType} • ${q.progress}/${q.target}s)...`;
            renderPanel();

            const hr = await phoenix.discord.post(`/quests/${q.id}/heartbeat`, { stream_key: streamKey, terminal: false });
            if (hr.ok) {
              const hb = hr.json();
              if (hb && hb.progress && hb.progress[q.taskType] && typeof hb.progress[q.taskType].value === "number") {
                q.progress = Math.min(q.target, hb.progress[q.taskType].value);
              } else {
                q.progress = Math.min(q.target, q.progress + 20);
              }
              if (hb && hb.completed_at) {
                q.completed = true;
                q.progress = q.target;
                break;
              }
            } else if (hr.status === 429) {
              await phoenix.sleep(10000);
              continue;
            } else {
              questStatusText = `"${q.name}" (${q.taskType}) returned HTTP ${hr.status}, skipping.`;
              renderPanel();
              break;
            }
            if (q.progress < q.target && !questStopRequested) await phoenix.sleep(20000);
          }
        }
      }

      if (q.completed && !q.claimed && settings.autoClaimQuests && !questStopRequested) {
        questStatusText = `Claiming reward for "${q.name}"...`;
        renderPanel();
        const cr = await claimQuestReward(q);
        if (!cr.ok) {
          questStatusText = `Completed "${q.name}" — ${cr.detail}`;
          phoenix.ui.notify({ title: "Quest Ready to Claim", body: `${q.name}: ${cr.detail}`, accent: 0xff38bdf8 });
        }
      }
    }

    if (!questStopRequested) questStatusText = "Auto-Quest run finished!";
    else questStatusText = "Auto-Quest stopped.";
  } catch (err) {
    questStatusText = `Auto-Quest error: ${String(err)}`;
  } finally {
    questRunning = false;
    renderPanel();
  }
}

// ── Gateway Tracking ──────────────────────────────────────────────────────────
if (phoenix.gateway) {
  if (phoenix.gateway.ready) {
    phoenix.on(phoenix.gateway.ready, (p) => {
      if (p && p.user) { currentUser = p.user; currentUserId = p.user.id; }
    });
  }

  if (phoenix.gateway.messageCreate) {
    phoenix.on(phoenix.gateway.messageCreate, (msg) => {
      if (!msg) return;
      if (!currentUserId) {
        const here = phoenix.here && phoenix.here();
        if (here && here.userId) currentUserId = here.userId;
      }
      const txt = typeof msg.content === "string" ? msg.content.trim() : "";
      const words = txt ? txt.split(/\s+/).length : 0;
      const isMe = currentUserId && msg.author && msg.author.id === currentUserId;

      if (isMe) {
        sessionSent++; stats.sent++;
        sessionWords += words; stats.words += words;
        stats.chars += txt.length;
      } else {
        sessionReceived++; stats.received++;
      }

      if (msg.channel_id) stats.channels[msg.channel_id] = (stats.channels[msg.channel_id] || 0) + 1;
      dirtyStats++;
      if (dirtyStats >= 5) { dirtyStats = 0; phoenix.storage.set(STATS_KEY, stats); }
    });
  }

  if (phoenix.gateway.voiceStateUpdate) {
    phoenix.on(phoenix.gateway.voiceStateUpdate, (ev) => {
      if (!ev || !ev.user_id || !currentUserId || ev.user_id !== currentUserId) return;
      if (ev.channel_id) {
        if (!activeCall || activeCall.channelId !== ev.channel_id) {
          if (activeCall) {
            calls.unshift({ channelId: activeCall.channelId, startedAt: activeCall.startedAt, durationMs: Date.now() - activeCall.startedAt });
            if (calls.length > 40) calls.length = 40;
            phoenix.storage.set(CALLS_KEY, calls);
          }
          activeCall = { channelId: ev.channel_id, startedAt: Date.now() };
        }
      } else if (activeCall) {
        calls.unshift({ channelId: activeCall.channelId, startedAt: activeCall.startedAt, durationMs: Date.now() - activeCall.startedAt });
        if (calls.length > 40) calls.length = 40;
        phoenix.storage.set(CALLS_KEY, calls);
        activeCall = null;
      }
    });
  }
}

// ── UI Builders ───────────────────────────────────────────────────────────────
function buildTabBar() {
  return {
    type: "select",
    title: "Section",
    value: activeTab,
    options: [
      { value: "dashboard", label: "Dashboard & Summary" },
      { value: "quests", label: `Auto-Quest & Orbs (${quests.filter((q) => !q.claimed && !q.skipped).length})` },
      { value: "stats", label: "Message Stats & Calls" },
      { value: "notes", label: `Quick Notes (${notes.length}) & Macros` },
      { value: "tools", label: "Server Backup & Utilities" },
      { value: "options", label: "Hub Options" },
    ],
    onChange(v) {
      activeTab = v;
      if (v === "quests" && quests.length === 0) fetchQuests();
      else renderPanel();
    },
  };
}

function buildDashboard() {
  const here = phoenix.here && phoenix.here();
  const userLabel = currentUser
    ? `${currentUser.global_name || currentUser.username} (@${currentUser.username})`
    : (currentUserId || (here && here.userId) || "Signed In");
  const avgWords = stats.sent > 0 ? (stats.words / stats.sent).toFixed(1) : "0.0";
  const callLine = activeCall ? `In Voice (${fmtDuration(Date.now() - activeCall.startedAt)})` : "Not in voice";

  const summary = [
    `Account:   ${userLabel}`,
    `Orbs:      ${orbsBalance !== null ? `${orbsBalance} Orbs` : "Open Auto-Quest tab to fetch"}`,
    `Voice:     ${callLine} (${calls.length} logged calls)`,
    `Session:   ${sessionSent} sent • ${sessionReceived} received • ${sessionWords} words`,
    `All-Time:  ${stats.sent} sent • ${stats.received} received • ${avgWords} avg words/msg`,
    `Notes:     ${notes.length} saved • Macros: ${Object.keys(macros).length} saved`,
  ].join("\n");

  return [
    buildTabBar(),
    { type: "code", title: "Live Apexcord Summary", text: summary, monospace: true },
    {
      type: "buttons",
      title: "Quick Actions",
      buttons: [
        { label: "Auto-Quest", primary: true, onPress() { activeTab = "quests"; fetchQuests(); } },
        { label: "Buy 3-Day Nitro (Orbs)", onPress() { activeTab = "quests"; buy3DayNitroWithOrbs(); } },
        { label: "Quick Notes", onPress() { activeTab = "notes"; renderPanel(); } },
        { label: "Refresh", onPress() { renderPanel(); } },
      ],
    },
  ];
}

function buildQuestsTab() {
  const lines = quests.length
    ? quests.map((q, i) => {
        const pct = q.target > 0 ? Math.min(100, Math.round((q.progress / q.target) * 100)) : 0;
        const status = q.claimed
          ? "CLAIMED"
          : q.skipped
          ? "SKIPPED (Launch Activity / In-App)"
          : q.completed
          ? "READY TO CLAIM"
          : q.enrolled
          ? `${pct}%`
          : "NOT ENROLLED";
        return `${i + 1}. ${q.name}\n   [${q.taskType}] ${status} • ${q.reward}`;
      })
    : ["No active quests loaded yet. Click 'Fetch Quests & Orbs'."];

  const readyToClaim = quests.filter((q) => q.completed && !q.claimed);

  return [
    buildTabBar(),
    {
      type: "notice",
      title: orbsBalance !== null ? `Orbs Balance: ${orbsBalance} Orbs` : "Auto-Quest & Orbs",
      text: questStatusText,
    },
    {
      type: "buttons",
      buttons: [
        {
          label: questRunning ? "Stop Auto-Quest" : "Complete All Quests",
          primary: !questRunning,
          danger: questRunning,
          onPress() {
            if (questRunning) {
              questStopRequested = true;
              questStatusText = "Stopping after current step...";
              renderPanel();
            } else {
              runAutoQuest();
            }
          },
        },
        { label: "Fetch Quests & Orbs", onPress() { fetchQuests(); } },
        {
          label: "Buy 3-Day Nitro (Orbs)",
          primary: true,
          onPress() { buy3DayNitroWithOrbs(); },
        },
      ],
    },
    ...(readyToClaim.length > 0
      ? [{
          type: "buttons",
          title: `Ready to Claim (${readyToClaim.length})`,
          buttons: readyToClaim.slice(0, 4).map((q) => ({
            label: `Claim: ${q.name.slice(0, 22)}`,
            primary: true,
            async onPress() {
              const r = await claimQuestReward(q);
              questStatusText = r.ok ? `Claimed "${q.name}"!` : `Claim "${q.name}": ${r.detail}`;
              renderPanel();
            },
          })),
        }]
      : []),
    { type: "code", title: `Active Discord Quests (${quests.length})`, text: lines.join("\n"), monospace: false },
  ];
}

function buildStatsTab() {
  const topCh = Object.entries(stats.channels)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, c], i) => `${i + 1}. <#${id}> — ${c} msgs`)
    .join("\n");

  const statsText = [
    `Session:  ${sessionSent} sent | ${sessionReceived} received | ${sessionWords} words`,
    `All-Time: ${stats.sent} sent | ${stats.received} received | ${stats.words} words (${stats.chars} chars)`,
    topCh ? `\nTop Channels:\n${topCh}` : "",
  ].join("\n");

  const callLines = calls.slice(0, 8).map((c) => {
    const dt = new Date(c.startedAt).toISOString().slice(0, 16).replace("T", " ");
    return `[${dt}] <#${c.channelId}> — ${fmtDuration(c.durationMs)}`;
  });

  return [
    buildTabBar(),
    { type: "code", title: "Message Analytics", text: statsText, monospace: true },
    { type: "code", title: `Recent Voice Calls (${calls.length})`, text: callLines.join("\n") || "No calls logged yet.", monospace: true },
    {
      type: "buttons",
      buttons: [
        { label: "Copy Stats", primary: true, onPress() { phoenix.ui.copy(statsText); phoenix.ui.toast("Copied stats"); } },
        {
          label: "Reset Stats",
          danger: true,
          onPress() {
            stats = { sent: 0, received: 0, words: 0, chars: 0, channels: {}, since: Date.now() };
            sessionSent = 0; sessionReceived = 0; sessionWords = 0;
            phoenix.storage.set(STATS_KEY, stats);
            renderPanel();
          },
        },
      ],
    },
  ];
}

function buildNotesTab() {
  const sections = [
    buildTabBar(),
    { type: "field", title: "New Note", value: noteDraft, onInput(v) { noteDraft = v; } },
    {
      type: "buttons",
      buttons: [
        {
          label: "Add Note",
          primary: true,
          onPress() {
            const t = noteDraft.trim();
            if (!t) return;
            notes.unshift({ text: t, ts: Date.now() });
            noteDraft = "";
            phoenix.storage.set(NOTES_KEY, notes);
            renderPanel();
          },
        },
        {
          label: "Copy Notes",
          onPress() {
            phoenix.ui.copy(notes.map((n, i) => `${i + 1}. ${n.text}`).join("\n") || "(empty)");
            phoenix.ui.toast("Copied notes");
          },
        },
        {
          label: "Delete Top",
          danger: true,
          onPress() {
            if (!notes.length) return;
            notes.shift();
            phoenix.storage.set(NOTES_KEY, notes);
            renderPanel();
          },
        },
      ],
    },
    {
      type: "code",
      title: `Saved Notes (${notes.length})`,
      text: notes.length ? notes.slice(0, 10).map((n, i) => `${i + 1}. ${n.text}`).join("\n") : "No notes yet.",
      monospace: false,
    },
    { type: "field", title: "Macro Name", value: macroNameDraft, onInput(v) { macroNameDraft = v; } },
    { type: "field", title: "Macro Text", value: macroTextDraft, onInput(v) { macroTextDraft = v; } },
    {
      type: "buttons",
      buttons: [
        {
          label: "Save Macro",
          primary: true,
          onPress() {
            const k = macroNameDraft.trim().toLowerCase();
            const v = macroTextDraft.trim();
            if (!k || !v) return;
            macros[k] = v;
            macroNameDraft = "";
            macroTextDraft = "";
            phoenix.storage.set(MACROS_KEY, macros);
            renderPanel();
          },
        },
        {
          label: "5m Reminder",
          onPress() {
            const msg = macroTextDraft.trim() || "Apexcord 5-minute reminder!";
            phoenix.ui.toast("5m reminder scheduled");
            phoenix.sleep(5 * 60 * 1000).then(() => {
              phoenix.ui.notify({ title: "Apexcord Reminder", body: msg, accent: 0xff38bdf8, durationMs: 0 });
            });
          },
        },
      ],
    },
  ];

  const mKeys = Object.keys(macros);
  if (mKeys.length > 0) {
    sections.push({
      type: "buttons",
      title: "Click Macro to Send",
      buttons: mKeys.slice(0, 8).map((k) => ({
        label: k,
        async onPress() {
          const here = phoenix.here && phoenix.here();
          if (here && here.channelId) {
            await phoenix.discord.post(`/channels/${here.channelId}/messages`, { content: macros[k] });
            phoenix.ui.toast(`Sent macro "${k}"`);
          } else {
            phoenix.ui.copy(macros[k]);
            phoenix.ui.toast("Copied macro");
          }
        },
      })),
    });
  }
  return sections;
}

function buildToolsTab() {
  return [
    buildTabBar(),
    {
      type: "buttons",
      title: "Current Server Actions",
      buttons: [
        {
          label: "Backup Server JSON",
          primary: true,
          async onPress() {
            const here = phoenix.here && phoenix.here();
            if (!here || !here.guildId) { phoenix.ui.toast("Open a server first"); return; }
            const [gR, cR] = await Promise.all([
              phoenix.discord.get(`/guilds/${here.guildId}`),
              phoenix.discord.get(`/guilds/${here.guildId}/channels`),
            ]);
            if (!gR.ok) { phoenix.ui.toast(`Backup failed (${gR.status})`); return; }
            const g = gR.json();
            const backup = { exportedAt: new Date().toISOString(), guild: g, channels: cR.ok ? cR.json() : [] };
            const safe = String(g.name || g.id).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 32);
            const saved = await phoenix.files.saveAs(`backup-${safe}.json`, JSON.stringify(backup, null, 2));
            if (saved) phoenix.ui.toast(`Saved ${saved}`);
          },
        },
        {
          label: "Copy My ID",
          onPress() {
            const id = currentUserId || (phoenix.here && phoenix.here().userId) || "";
            if (id) { phoenix.ui.copy(id); phoenix.ui.toast(`Copied ID: ${id}`); }
          },
        },
      ],
    },
    { type: "field", title: "Snowflake ID Decoder", value: snowflakeDraft, onInput(v) { snowflakeDraft = v; } },
    {
      type: "buttons",
      buttons: [
        {
          label: "Decode Snowflake",
          onPress() {
            const dec = decodeSnowflake(snowflakeDraft);
            snowflakeResult = dec ? `ID: ${dec.id}\nCreated: ${dec.date}` : "Invalid Discord Snowflake ID.";
            renderPanel();
          },
        },
      ],
    },
    ...(snowflakeResult ? [{ type: "code", title: "Decoded Timestamp", text: snowflakeResult, monospace: true }] : []),
    { type: "field", title: "Invite Code Inspector", value: inviteDraft, onInput(v) { inviteDraft = v; } },
    {
      type: "buttons",
      buttons: [
        {
          label: "Inspect Invite",
          onPress: async () => {
            const code = inviteDraft.trim().replace(/^https?:\/\/(www\.)?(discord\.gg|discord\.com\/invite)\//i, "").split(/[?#/\s]/)[0];
            if (!code) return;
            const res = await phoenix.discord.get(`/invites/${code}?with_counts=true`);
            if (!res.ok) { inviteResult = `Invalid/expired invite (HTTP ${res.status})`; renderPanel(); return; }
            const d = res.json();
            inviteResult = `Server: ${(d.guild && d.guild.name) || "?"}\nMembers: ${d.approximate_member_count ?? "?"} (${d.approximate_presence_count ?? "?"} online)\nInviter: ${(d.inviter && d.inviter.username) || "Vanity"}`;
            renderPanel();
          },
        },
      ],
    },
    ...(inviteResult ? [{ type: "code", title: "Invite Info", text: inviteResult, monospace: true }] : []),
  ];
}

function buildOptionsTab() {
  return [
    buildTabBar(),
    {
      type: "switch",
      title: "Auto-Enroll Quests",
      description: "Enroll in completable quests automatically",
      value: Boolean(settings.autoEnrollQuests),
      onToggle(on) { settings.autoEnrollQuests = on; renderPanel(); },
    },
    {
      type: "switch",
      title: "Auto-Claim Completed Quests",
      description: "Claim rewards via /claim-reward once a quest hits 100%",
      value: Boolean(settings.autoClaimQuests),
      onToggle(on) { settings.autoClaimQuests = on; renderPanel(); },
    },
    {
      type: "switch",
      title: "Safe 1x Quest Pacing",
      description: "Obey human video/heartbeat pacing to prevent rate limits",
      value: Boolean(settings.safeQuestPacing),
      onToggle(on) { settings.safeQuestPacing = on; renderPanel(); },
    },
    {
      type: "switch",
      title: "StreamProof Privacy Mode",
      description: "Close the Hub immediately for streaming/screenshots",
      value: Boolean(settings.privacyMode),
      onToggle(on) {
        settings.privacyMode = on;
        if (on && panel) { panel.close(); panel = null; }
      },
    },
  ];
}

function buildSections() {
  if (activeTab === "quests") return buildQuestsTab();
  if (activeTab === "stats") return buildStatsTab();
  if (activeTab === "notes") return buildNotesTab();
  if (activeTab === "tools") return buildToolsTab();
  if (activeTab === "options") return buildOptionsTab();
  return buildDashboard();
}

function renderPanel() {
  if (!phoenix.ui || typeof phoenix.ui.showFloatingPanel !== "function") return;
  const sections = buildSections();
  if (panel) {
    panel.update({ sections });
  } else {
    panel = phoenix.ui.showFloatingPanel({
      title: "Apexcord Hub",
      width: 440,
      dismissOnOutsidePress: false,
      sections,
      onClose() { panel = null; },
    });
  }
  if (panel && typeof panel.setHeader === "function") {
    const badge = questRunning
      ? { type: "badge", text: "Auto-Quest ON", color: 0x22c55e }
      : orbsBalance !== null
      ? { type: "badge", text: `${orbsBalance} Orbs`, color: 0xc084fc }
      : { type: "badge", text: "PRO", color: 0x38bdf8 };
    panel.setHeader([badge]);
  }
}

if (phoenix.ui && typeof phoenix.ui.addHeaderButton === "function") {
  phoenix.ui.addHeaderButton({
    label: "Apexcord Hub",
    icon: "res://ic_mana_panel_open",
    onPress() {
      if (panel) { panel.close(); panel = null; }
      else renderPanel();
    },
  });
}

phoenix.commands.register({
  name: "hub",
  description: "Open the Apexcord Hub",
  execute() {
    settings.privacyMode = false;
    renderPanel();
  },
});

phoenix.commands.register({
  name: "autoquest",
  description: "Open Auto-Quest & Orbs in Apexcord Hub",
  execute() {
    activeTab = "quests";
    renderPanel();
    fetchQuests();
  },
});
