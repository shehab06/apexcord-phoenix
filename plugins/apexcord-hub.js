// @description Apexcord Hub — Global 1-Click Control Center (Silent Typing 204, Real StreamProof Privacy, Auto-Quest + Orbs Nitro, Fixed Chat FX & Spoilers, Translator, Timestamps, Party Games, Voice & Spotify Tweaks, Notes, Macros, Focus Timer, Purge, Backup)
// @version 5.0.0
// @author Sh3hab
// @platform desktop
// @permissions gateway discord discord-read discord-write files http messages

const STATS_KEY = "hub_stats_v3";
const NOTES_KEY = "hub_notes_v3";
const MACROS_KEY = "hub_macros_v3";
const CALLS_KEY = "hub_calls_v3";
const DISCORD_EPOCH = 1420070400000;

const ICON_HUB_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;

const AUTOCOMPLETE_TASKS = ["WATCH_VIDEO", "WATCH_VIDEO_ON_MOBILE", "PLAY_ON_DESKTOP", "STREAM_ON_DESKTOP"];
const SKIP_TASKS = ["PLAY_ACTIVITY", "ACHIEVEMENT_IN_ACTIVITY", "PLAY_ON_XBOX", "PLAY_ON_PLAYSTATION"];

const settings = phoenix.settings.define({
  silentTyping: {
    type: "switch",
    title: "Silent Typing",
    description: "Blocks outgoing POST /typing with 204 No Content so nobody sees 'is typing...'.",
    default: true,
  },
  chatFxMode: {
    type: "select",
    title: "Outgoing Chat FX",
    description: "Stylize every message you send (leave 'off' for normal chat).",
    default: "off",
    options: [
      { value: "off", label: "Off (Normal)" },
      { value: "spoiler_word", label: "Spoiler Every Word (||word||)" },
      { value: "spoiler_char", label: "Spoiler Every Letter (fixed!)" },
      { value: "spoiler_full", label: "Full Message Spoiler (||msg||)" },
      { value: "mock", label: "Mocking (mOcKiNg)" },
      { value: "smallcaps", label: "Small Caps (ᴀᴘᴇxᴄᴏʀᴅ)" },
      { value: "vaporwave", label: "Vaporwave (ａｅｓｔｈｅｔｉｃ)" },
      { value: "upsidedown", label: "Upside Down (uʍopǝpısdn)" },
      { value: "uwu", label: "UWU-ifier" },
      { value: "clap", label: "Clap (👏)" },
      { value: "regional", label: "Regional Emoji" },
      { value: "codeblock", label: "Code Block (```)" },
    ],
  },
  privacyMode: {
    type: "switch",
    title: "StreamProof Privacy Mode (Ctrl+Shift+P)",
    description: "Collapses DMs/channel sidebar, hides friend/DM request badges, closes Hub & mutes toasts.",
    default: false,
    onChange(on) { applyPrivacyMode(on); },
  },
  unlockStreamHd: {
    type: "switch",
    title: "Unlock HD / Source 60 FPS Streaming",
    description: "Unlocks Go Live Nitro & boost quality tiers locally.",
    default: true,
    onChange() { syncNativeTweaks(); },
  },
  noCallIdle: {
    type: "switch",
    title: "Never Disconnect Solo / AFK Calls",
    description: "Disables 3-minute solo DM call disconnect and guild AFK move.",
    default: true,
    onChange() { syncNativeTweaks(); },
  },
  unlockAvatars: {
    type: "switch",
    title: "Unlock Avatar Save & Copy",
    description: "Allows saving and copying avatars in the media viewer.",
    default: true,
    onChange() { syncNativeTweaks(); },
  },
  stayAfterForward: {
    type: "switch",
    title: "Stay in Channel After Forwarding",
    description: "Keeps your current channel open when forwarding a message.",
    default: true,
    onChange() { syncNativeTweaks(); },
  },
  spotifyKeepPlaying: {
    type: "switch",
    title: "Spotify: Never Pause in Voice",
    description: "Stops Discord from pausing Spotify after 30s of talking.",
    default: true,
    onChange() { syncNativeTweaks(); },
  },
  spotifyKeepIdle: {
    type: "switch",
    title: "Spotify: Keep Status When Idle",
    description: "Keeps your Spotify listening status visible while idle.",
    default: true,
    onChange() { syncNativeTweaks(); },
  },
  autoEnrollQuests: { type: "switch", title: "Auto-Enroll Quests", default: true },
  autoClaimQuests: { type: "switch", title: "Auto-Claim Completed Quests", default: true },
  safeQuestPacing: { type: "switch", title: "Safe 1x Quest Pacing", default: true },
});

// ── Native Sunbird Tweaks & Real StreamProof Privacy Mode ────────────────────
let privacyRemovers = [];
let tweakRemovers = [];

function clearRemovers(arr) {
  while (arr.length) {
    const fn = arr.pop();
    try { if (typeof fn === "function") fn(); } catch {}
  }
}

function applyPrivacyMode(on) {
  clearRemovers(privacyRemovers);
  if (on) {
    if (panel) { panel.close(); panel = null; }
    if (phoenix.ui) {
      if (typeof phoenix.ui.collapseChannels === "function") {
        try { privacyRemovers.push(phoenix.ui.collapseChannels()); } catch {}
      }
      if (typeof phoenix.ui.hideCount === "function") {
        try { privacyRemovers.push(phoenix.ui.hideCount("friendRequests")); } catch {}
        try { privacyRemovers.push(phoenix.ui.hideCount("messageRequests")); } catch {}
      }
    }
    if (acctHubBtn && acctHubBtn.update) acctHubBtn.update({ tint: 0xfff43f5e, label: "Apexcord Hub (Privacy ON)" });
  } else {
    if (acctHubBtn && acctHubBtn.update) acctHubBtn.update({ tint: null, label: "Apexcord Hub (Ctrl+Shift+H)" });
    safeToast("StreamProof Privacy Mode: OFF (sidebar restored)");
  }
}

function syncNativeTweaks() {
  clearRemovers(tweakRemovers);
  if (phoenix.ui) {
    if (settings.unlockStreamHd && typeof phoenix.ui.unlockStreamQuality === "function") {
      try { tweakRemovers.push(phoenix.ui.unlockStreamQuality()); } catch {}
    }
    if (settings.noCallIdle && typeof phoenix.ui.disableCallIdle === "function") {
      try { tweakRemovers.push(phoenix.ui.disableCallIdle("dmCall")); } catch {}
      try { tweakRemovers.push(phoenix.ui.disableCallIdle("guildAfk")); } catch {}
    }
    if (settings.unlockAvatars && typeof phoenix.ui.unlockAvatarViewer === "function") {
      try { tweakRemovers.push(phoenix.ui.unlockAvatarViewer()); } catch {}
    }
    if (settings.stayAfterForward && typeof phoenix.ui.stayAfterForward === "function") {
      try { tweakRemovers.push(phoenix.ui.stayAfterForward()); } catch {}
    }
  }
  if (phoenix.spotify) {
    if (settings.spotifyKeepPlaying && typeof phoenix.spotify.keepPlayingInVoice === "function") {
      try { tweakRemovers.push(phoenix.spotify.keepPlayingInVoice()); } catch {}
    }
    if (settings.spotifyKeepIdle && typeof phoenix.spotify.keepActivityWhenIdle === "function") {
      try { tweakRemovers.push(phoenix.spotify.keepActivityWhenIdle()); } catch {}
    }
  }
}

function safeToast(msg) {
  if (settings.privacyMode) return;
  if (phoenix.ui && typeof phoenix.ui.toast === "function") phoenix.ui.toast(msg);
}

// ── Rock-Solid Silent Typing (requires `discord` permission!) ────────────────
let typingBlockedCount = 0;
if (phoenix.discord && typeof phoenix.discord.onRequest === "function") {
  phoenix.discord.onRequest({ method: "POST", pathSuffix: "/typing" }, () => {
    if (settings.silentTyping) {
      typingBlockedCount++;
      return { response: { status: 204, body: "" } };
    }
  });
}

// ── Fixed Outgoing Chat FX Transformer ───────────────────────────────────────
const FLIP = {
  a:"ɐ",b:"q",c:"ɔ",d:"p",e:"ǝ",f:"ɟ",g:"ƃ",h:"ɥ",i:"ı",j:"ɾ",k:"ʞ",l:"l",m:"ɯ",
  n:"u",o:"o",p:"d",q:"b",r:"ɹ",s:"s",t:"ʇ",u:"n",v:"ʌ",w:"ʍ",x:"x",y:"ʎ",z:"z",
  "!":"¡","?":"¿",".":"˙",",":"'","(": ")",")":"(",
};
const SMALLCAPS = {
  a:"ᴀ",b:"ʙ",c:"ᴄ",d:"ᴅ",e:"ᴇ",f:"ғ",g:"ɢ",h:"ʜ",i:"ɪ",j:"ᴊ",k:"ᴋ",l:"ʟ",m:"ᴍ",
  n:"ɴ",o:"ᴏ",p:"ᴘ",q:"ǫ",r:"ʀ",s:"s",t:"ᴛ",u:"ᴜ",v:"ᴠ",w:"ᴡ",x:"x",y:"ʏ",z:"ᴢ",
};
function applyFx(text, mode) {
  if (!text || !mode || mode === "off") return text;
  if (mode === "spoiler_word") {
    return text.split(/(\s+)/).map((tok) => (!tok || /^\s+$/.test(tok) ? tok : `||${tok}||`)).join("");
  }
  if (mode === "spoiler_char") {
    // Separate adjacent spoilers with U+200B so Discord never sees `||||` and breaks parsing!
    return Array.from(text).map((c) => (c === " " ? " " : `||${c}||`)).join("\u200B");
  }
  if (mode === "spoiler_full") {
    return `||${text}||`;
  }
  if (mode === "mock") {
    let up = false;
    return Array.from(text).map((c) => (/[a-zA-Z]/.test(c) ? ((up = !up) ? c.toUpperCase() : c.toLowerCase()) : c)).join("");
  }
  if (mode === "smallcaps") {
    return Array.from(text).map((c) => SMALLCAPS[c.toLowerCase()] || c).join("");
  }
  if (mode === "vaporwave") {
    return Array.from(text).map((c) => { const n = c.charCodeAt(0); return n === 32 ? "　" : (n >= 33 && n <= 126) ? String.fromCharCode(n + 0xfee0) : c; }).join("");
  }
  if (mode === "upsidedown") {
    return Array.from(text).reverse().map((c) => FLIP[c] || FLIP[c.toLowerCase()] || c).join("");
  }
  if (mode === "uwu") {
    return text.replace(/[rl]/g, "w").replace(/[RL]/g, "W").replace(/n([aeiou])/gi, "ny$1") + " uwu";
  }
  if (mode === "clap") {
    return text.trim().split(/\s+/).join(" 👏 ");
  }
  if (mode === "regional") {
    return Array.from(text.toLowerCase()).map((c) => (c >= "a" && c <= "z" ? `:regional_indicator_${c}:` : c === " " ? "   " : c)).join(" ");
  }
  if (mode === "codeblock") {
    return "```\n" + text + "\n```";
  }
  return text;
}

if (phoenix.messages && typeof phoenix.messages.onSend === "function") {
  phoenix.messages.onSend((text) => {
    if (!settings.chatFxMode || settings.chatFxMode === "off") return;
    if (!text || text.startsWith("/") || text.startsWith("http")) return;
    return applyFx(text, settings.chatFxMode);
  });
}

// ── State ─────────────────────────────────────────────────────────────────────
let panel = null;
let acctHubBtn = null;
let activeTab = "dashboard";
let currentUser = null;
let currentUserId = null;

let stats = phoenix.storage.get(STATS_KEY);
if (!stats || typeof stats !== "object") stats = { sent: 0, received: 0, words: 0, chars: 0, channels: {}, since: Date.now() };
let sessionSent = 0, sessionReceived = 0, sessionWords = 0, dirtyStats = 0;

let calls = phoenix.storage.get(CALLS_KEY);
if (!Array.isArray(calls)) calls = [];
let activeCall = null;

let notes = phoenix.storage.get(NOTES_KEY);
if (!Array.isArray(notes)) notes = [];
let noteDraft = "";

let macros = phoenix.storage.get(MACROS_KEY);
if (!macros || typeof macros !== "object" || Array.isArray(macros)) macros = {};
let macroNameDraft = "", macroTextDraft = "";

// Chat Studio state
let translateLang = "es";
let translateDraft = "";
let bannerDraft = "";
let fxPreviewInput = "Hello Discord Phoenix!";

// Timer state
let timerSec = 25 * 60;
let timerRunning = false;
let timerLoop = false;
let timerName = "Focus";

// Tools state
let snowflakeDraft = "", snowflakeResult = "";
let inviteDraft = "", inviteResult = "";
let customStatusDraft = "";

// Quests & Orbs state
let quests = [];
let orbsBalance = null;
let questStatusText = "Click 'Fetch Quests & Orbs' to load active Discord Quests & Orbs.";
let questRunning = false;
let questStopRequested = false;

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h > 0 ? `${h}h ${m}m ${r}s` : m > 0 ? `${m}m ${r}s` : `${r}s`;
}
function fmtClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60), r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}
function saveStats() { phoenix.storage.set(STATS_KEY, stats); dirtyStats = 0; }
function saveNotes() { phoenix.storage.set(NOTES_KEY, notes.slice(0, 60)); }
function saveMacros() { phoenix.storage.set(MACROS_KEY, macros); }
function saveCalls() { phoenix.storage.set(CALLS_KEY, calls.slice(0, 30)); }
function getOpenChannel() { return (phoenix.here && phoenix.here().channelId) || null; }

async function sendToCurrentChannel(content) {
  const ch = getOpenChannel();
  if (!ch) { safeToast("Open a text channel or DM first!"); return false; }
  const r = await phoenix.discord.post(`/channels/${ch}/messages`, { content });
  if (!r.ok) { safeToast(`Send failed (HTTP ${r.status})`); return false; }
  return true;
}

async function timerLoopTick() {
  while (timerRunning) {
    await phoenix.sleep(1000);
    if (!timerRunning) break;
    timerSec = Math.max(0, timerSec - 1);
    if (panel && activeTab === "stats") renderPanel();
    if (timerSec === 0) {
      timerRunning = false;
      if (!settings.privacyMode && phoenix.ui && phoenix.ui.notify) {
        phoenix.ui.notify({ title: `⏱ ${timerName} Complete!`, body: "Your Apexcord timer has finished.", accent: 0xff38bdf8 });
      }
      if (timerLoop) {
        timerSec = 25 * 60;
        timerRunning = true;
      } else {
        if (panel) renderPanel();
        break;
      }
    }
  }
}

// ── Gateway Listeners ─────────────────────────────────────────────────────────
if (phoenix.gateway) {
  if (phoenix.gateway.ready) {
    phoenix.on(phoenix.gateway.ready, (p) => {
      if (p && p.user && p.user.id) { currentUser = p.user; currentUserId = p.user.id; }
    });
  }
  if (phoenix.gateway.messageCreate) {
    phoenix.on(phoenix.gateway.messageCreate, (msg) => {
      if (!msg || !msg.author) return;
      const content = String(msg.content || "");
      const words = content.trim() ? content.trim().split(/\s+/).length : 0;
      if (currentUserId && msg.author.id === currentUserId) {
        stats.sent++; sessionSent++; stats.words += words; sessionWords += words; stats.chars += content.length;
      } else if (!msg.author.bot) {
        stats.received++; sessionReceived++;
      }
      if (msg.channel_id) stats.channels[msg.channel_id] = (stats.channels[msg.channel_id] || 0) + 1;
      dirtyStats++;
      if (dirtyStats >= 10) saveStats();
    });
  }
  if (phoenix.gateway.voiceStateUpdate) {
    phoenix.on(phoenix.gateway.voiceStateUpdate, (vs) => {
      if (!vs || !currentUserId || vs.user_id !== currentUserId) return;
      if (vs.channel_id && !activeCall) {
        activeCall = { channelId: vs.channel_id, guildId: vs.guild_id || null, startedAt: Date.now() };
      } else if (!vs.channel_id && activeCall) {
        calls.unshift({ channelId: activeCall.channelId, guildId: activeCall.guildId, startedAt: activeCall.startedAt, endedAt: Date.now(), durationMs: Date.now() - activeCall.startedAt });
        saveCalls();
        activeCall = null;
      }
    });
  }
}

// ── Quests & Orbs Engine ──────────────────────────────────────────────────────
function getQuestTasks(q) {
  const tc = (q.config && (q.config.task_config_v2 || q.config.task_config)) || null;
  if (!tc || !tc.tasks) return [];
  return Object.entries(tc.tasks).map(([type, info]) => ({ type, target: Number(info.target || 0) }));
}
function getQuestName(q) {
  return (q.config && q.config.messages && q.config.messages.quest_name) || (q.config && q.config.application && q.config.application.name) || q.id;
}
function getQuestReward(q) {
  const rewards = q.config && q.config.rewards_config && q.config.rewards_config.rewards;
  if (!Array.isArray(rewards) || !rewards.length) return "Reward";
  const r = rewards[0];
  return (r.messages && r.messages.name) || (r.orb_quantity ? `${r.orb_quantity} Orbs` : "Reward");
}
function getQuestProgress(q, taskType) {
  const p = q.user_status && q.user_status.progress && q.user_status.progress[taskType];
  return Number((p && p.value) || 0);
}
function isQuestExpired(q) {
  const exp = q.config && q.config.expires_at;
  return exp ? Date.parse(exp) < Date.now() : false;
}
function pickCompletableTask(q) {
  const tasks = getQuestTasks(q);
  for (const t of tasks) if (AUTOCOMPLETE_TASKS.includes(t.type) && t.target > 0) return t;
  return null;
}

async function fetchOrbsBalance() {
  try {
    const r = await phoenix.discord.get("/users/@me/virtual-currency/balance");
    if (r.ok) {
      const d = r.json();
      if (d && typeof d.balance === "number") orbsBalance = d.balance;
    }
  } catch {}
}

async function fetchQuests() {
  questStatusText = "Loading active Discord Quests & Orbs...";
  renderPanel();
  await fetchOrbsBalance();
  try {
    const r = await phoenix.discord.get("/quests/@me");
    if (!r.ok) { questStatusText = `Failed to load quests (HTTP ${r.status}).`; renderPanel(); return; }
    const data = r.json();
    const list = Array.isArray(data && data.quests) ? data.quests : [];
    quests = list.filter((q) => !isQuestExpired(q));
    const eligible = quests.filter((q) => !(q.user_status && q.user_status.claimed_at) && pickCompletableTask(q)).length;
    questStatusText = `Loaded ${quests.length} active quests (${eligible} auto-completable).${orbsBalance !== null ? ` Orbs: ${orbsBalance}` : ""}`;
  } catch (e) {
    questStatusText = `Error: ${e.message || e}`;
  }
  renderPanel();
}

async function enrollQuest(q) {
  if (q.user_status && q.user_status.enrolled_at) return true;
  const r = await phoenix.discord.post(`/quests/${q.id}/enroll`, { location: 11, is_targeted: false, metadata_raw: null });
  if (r.ok) {
    q.user_status = Object.assign({}, q.user_status, { enrolled_at: new Date().toISOString() });
    return true;
  }
  return false;
}

async function claimQuest(q) {
  const r = await phoenix.discord.post(`/quests/${q.id}/claim-reward`, { platform: 0, location: 11 });
  if (r.ok) {
    q.user_status = Object.assign({}, q.user_status, { claimed_at: new Date().toISOString() });
    await fetchOrbsBalance();
    return true;
  }
  return false;
}

async function runSingleQuest(q) {
  const task = pickCompletableTask(q);
  const name = getQuestName(q);
  if (!task) { questStatusText = `Skipped "${name}" (console/activity quest).`; renderPanel(); return false; }

  if (!(q.user_status && q.user_status.enrolled_at)) {
    if (!settings.autoEnrollQuests) { questStatusText = `Not enrolled in "${name}".`; renderPanel(); return false; }
    questStatusText = `Enrolling in "${name}"...`;
    renderPanel();
    const ok = await enrollQuest(q);
    if (!ok) { questStatusText = `Could not enroll in "${name}".`; renderPanel(); return false; }
  }

  let current = getQuestProgress(q, task.type);
  const target = task.target;

  if (task.type === "WATCH_VIDEO" || task.type === "WATCH_VIDEO_ON_MOBILE") {
    const step = settings.safeQuestPacing ? 7 : 10;
    const waitMs = settings.safeQuestPacing ? 7000 : 1200;
    while (current < target && !questStopRequested) {
      current = Math.min(target, current + step);
      questStatusText = `Video "${name}": ${Math.floor(current)}/${target}s (${Math.round((current / target) * 100)}%)`;
      renderPanel();
      const r = await phoenix.discord.post(`/quests/${q.id}/video-progress`, { timestamp: current });
      if (r.ok) {
        try {
          const j = r.json();
          if (j && j.completed_at) { q.user_status = Object.assign({}, q.user_status, { completed_at: j.completed_at }); current = target; break; }
        } catch {}
      } else if (r.status === 429) {
        await phoenix.sleep(10000);
        continue;
      }
      if (current < target) await phoenix.sleep(waitMs);
    }
  } else {
    const appId = q.config && q.config.application && q.config.application.id;
    const streamKey = `call:0:${appId || q.id}`;
    while (current < target && !questStopRequested) {
      questStatusText = `Heartbeat "${name}": ${Math.floor(current)}/${target}s (${Math.round((current / target) * 100)}%)`;
      renderPanel();
      const r = await phoenix.discord.post(`/quests/${q.id}/heartbeat`, { stream_key: streamKey, terminal: false });
      if (r.ok) {
        try {
          const j = r.json();
          const val = j && j.progress && j.progress[task.type] && j.progress[task.type].value;
          if (typeof val === "number") current = val;
          else current += 20;
          if (j && j.completed_at) { q.user_status = Object.assign({}, q.user_status, { completed_at: j.completed_at }); current = target; break; }
        } catch { current += 20; }
      } else if (r.status === 429) {
        await phoenix.sleep(15000);
        continue;
      } else {
        questStatusText = `Heartbeat rejected for "${name}" (HTTP ${r.status}).`;
        renderPanel();
        return false;
      }
      if (current < target) await phoenix.sleep(20000);
    }
    await phoenix.discord.post(`/quests/${q.id}/heartbeat`, { stream_key: streamKey, terminal: true });
  }

  if (current >= target) {
    if (settings.autoClaimQuests) {
      const claimed = await claimQuest(q);
      questStatusText = claimed ? `Completed & Claimed "${name}"!` : `Completed "${name}" — click Claim Reward.`;
    } else {
      questStatusText = `Completed "${name}"!`;
    }
    renderPanel();
    return true;
  }
  return false;
}

async function runAllEligibleQuests() {
  if (questRunning) return;
  questRunning = true;
  questStopRequested = false;
  if (!quests.length) await fetchQuests();
  const todo = quests.filter((q) => !(q.user_status && q.user_status.claimed_at) && pickCompletableTask(q));
  let done = 0;
  for (const q of todo) {
    if (questStopRequested) break;
    if (q.user_status && q.user_status.completed_at) {
      if (await claimQuest(q)) done++;
    } else {
      if (await runSingleQuest(q)) done++;
    }
  }
  questRunning = false;
  questStatusText = questStopRequested ? `Stopped (${done} done).` : `Finished! ${done}/${todo.length} quests completed.${orbsBalance !== null ? ` Orbs: ${orbsBalance}` : ""}`;
  renderPanel();
}

// ── UI Tab Bar (2 clean rows of 4 buttons) ───────────────────────────────────
function buildTabBar() {
  return [
    {
      type: "buttons",
      buttons: [
        { label: "Home", primary: activeTab === "dashboard", onPress() { activeTab = "dashboard"; renderPanel(); } },
        { label: "Quests", primary: activeTab === "quests", onPress() { activeTab = "quests"; renderPanel(); if (!quests.length) fetchQuests(); } },
        { label: "Chat FX", primary: activeTab === "chat", onPress() { activeTab = "chat"; renderPanel(); } },
        { label: "Games", primary: activeTab === "games", onPress() { activeTab = "games"; renderPanel(); } },
      ],
    },
    {
      type: "buttons",
      buttons: [
        { label: "Notes", primary: activeTab === "notes", onPress() { activeTab = "notes"; renderPanel(); } },
        { label: "Voice/Stats", primary: activeTab === "stats", onPress() { activeTab = "stats"; renderPanel(); } },
        { label: "Tools", primary: activeTab === "tools", onPress() { activeTab = "tools"; renderPanel(); } },
        { label: "Settings", primary: activeTab === "options", onPress() { activeTab = "options"; renderPanel(); } },
      ],
    },
  ];
}

// ── Tab 1: Home Dashboard ────────────────────────────────────────────────────
function buildDashboard() {
  const userLabel = currentUser ? `${currentUser.global_name || currentUser.username}` : "Connected";
  const here = (phoenix.here && phoenix.here()) || {};
  return [
    ...buildTabBar(),
    {
      type: "notice",
      title: `Apexcord Hub v5.0 — ${userLabel}`,
      text: `Silent Typing: ${settings.silentTyping ? `ON (${typingBlockedCount} blocked)` : "OFF"} • Chat FX: ${settings.chatFxMode} • Privacy: ${settings.privacyMode ? "ON" : "OFF"}\nSession: ${sessionSent} sent / ${sessionReceived} recv • Channel: ${here.channelId ? "Open" : "Home/Friends"}`,
    },
    {
      type: "switch",
      title: "Silent Typing (Guaranteed 204)",
      description: `Intercepts POST /typing before it leaves Discord (${typingBlockedCount} pings blocked this session).`,
      value: Boolean(settings.silentTyping),
      onToggle(on) { settings.silentTyping = on; safeToast(`Silent Typing: ${on ? "ON" : "OFF"}`); renderPanel(); },
    },
    {
      type: "switch",
      title: "StreamProof Privacy Mode (Ctrl+Shift+P)",
      description: "Collapses DMs & channel sidebar, hides request badges, closes Hub & mutes toasts.",
      value: Boolean(settings.privacyMode),
      onToggle(on) { settings.privacyMode = on; applyPrivacyMode(on); if (!on) renderPanel(); },
    },
    {
      type: "switch",
      title: "Unlock HD / Source 60 FPS Streaming",
      value: Boolean(settings.unlockStreamHd),
      onToggle(on) { settings.unlockStreamHd = on; syncNativeTweaks(); renderPanel(); },
    },
    {
      type: "switch",
      title: "Never Disconnect Solo / AFK Voice Calls",
      value: Boolean(settings.noCallIdle),
      onToggle(on) { settings.noCallIdle = on; syncNativeTweaks(); renderPanel(); },
    },
    {
      type: "buttons",
      title: "Quick Launch",
      buttons: [
        { label: "Quests & Orbs", primary: true, onPress() { activeTab = "quests"; renderPanel(); fetchQuests(); } },
        { label: "Chat FX & Translate", onPress() { activeTab = "chat"; renderPanel(); } },
        { label: "Party Games", onPress() { activeTab = "games"; renderPanel(); } },
      ],
    },
    {
      type: "buttons",
      buttons: [
        { label: "Toggle Mute", onPress() { if (phoenix.discord.voice) phoenix.discord.voice("toggleMute"); } },
        { label: "Toggle Deafen", onPress() { if (phoenix.discord.voice) phoenix.discord.voice("toggleDeafen"); } },
        { label: "Leave VC", danger: true, onPress() { if (phoenix.discord.voice) phoenix.discord.voice("leave"); } },
      ],
    },
  ];
}

// ── Tab 2: Quests & Orbs ─────────────────────────────────────────────────────
function buildQuestsTab() {
  const sections = [
    ...buildTabBar(),
    { type: "notice", title: `Auto-Quest & Orbs${orbsBalance !== null ? ` (${orbsBalance} Orbs)` : ""}`, text: questStatusText },
    {
      type: "buttons",
      buttons: [
        { label: "Fetch Quests & Orbs", onPress() { fetchQuests(); } },
        { label: questRunning ? "Running..." : "Auto-Complete All", primary: !questRunning, onPress() { runAllEligibleQuests(); } },
        ...(questRunning ? [{ label: "Stop", danger: true, onPress() { questStopRequested = true; } }] : []),
      ],
    },
    {
      type: "buttons",
      title: "Orbs Shop & Nitro",
      buttons: [
        {
          label: "Buy 3-Day Nitro (Orbs Shop)",
          primary: true,
          onPress() {
            if (phoenix.ui && typeof phoenix.ui.openUrl === "function") phoenix.ui.openUrl("discord://shop");
            safeToast("Opened Discord Shop — redeem Orbs for 3-Day Nitro!");
          },
        },
        { label: "Refresh Orbs", onPress() { fetchOrbsBalance().then(() => renderPanel()); } },
      ],
    },
  ];

  for (const q of quests.slice(0, 8)) {
    const name = getQuestName(q);
    const reward = getQuestReward(q);
    const task = pickCompletableTask(q);
    const claimed = Boolean(q.user_status && q.user_status.claimed_at);
    const completed = Boolean(q.user_status && q.user_status.completed_at);
    const pct = task ? Math.min(100, Math.round((getQuestProgress(q, task.type) / task.target) * 100)) : 0;
    const status = claimed ? "Claimed" : completed ? "Ready to Claim!" : task ? `${pct}% (${task.type})` : "Console/Activity (Skipped)";
    sections.push({ type: "text", title: `${name} — ${reward}`, text: `Status: ${status}` });
    if (!claimed && (completed || task)) {
      sections.push({
        type: "buttons",
        buttons: completed
          ? [{ label: "Claim Reward", primary: true, async onPress() { const ok = await claimQuest(q); safeToast(ok ? `Claimed ${name}!` : "Claim failed"); renderPanel(); } }]
          : [{ label: "Complete This Quest", primary: true, async onPress() { if (questRunning) return; questRunning = true; questStopRequested = false; await runSingleQuest(q); questRunning = false; renderPanel(); } }],
      });
    }
  }
  return sections;
}

// ── Tab 3: Chat FX, Translator, Banners, Timestamps & Fun ────────────────────
function buildChatTab() {
  const preview = applyFx(fxPreviewInput || "Hello Discord!", settings.chatFxMode);
  return [
    ...buildTabBar(),
    {
      type: "select",
      title: "Outgoing Chat FX (Auto-Stylize Messages)",
      description: "Spoiler Every Word & Spoiler Every Letter are fixed for Discord's parser!",
      value: settings.chatFxMode || "off",
      options: [
        { value: "off", label: "Off (Normal)" },
        { value: "spoiler_word", label: "Spoiler Every Word (||word||)" },
        { value: "spoiler_char", label: "Spoiler Every Letter (fixed!)" },
        { value: "spoiler_full", label: "Full Message Spoiler (||msg||)" },
        { value: "mock", label: "Mocking (mOcKiNg)" },
        { value: "smallcaps", label: "Small Caps (ᴀᴘᴇxᴄᴏʀᴅ)" },
        { value: "vaporwave", label: "Vaporwave (ａｅｓｔｈｅｔｉｃ)" },
        { value: "upsidedown", label: "Upside Down (uʍopǝpısdn)" },
        { value: "uwu", label: "UWU-ifier" },
        { value: "clap", label: "Clap (👏)" },
        { value: "regional", label: "Regional Emoji" },
        { value: "codeblock", label: "Code Block (```)" },
      ],
      onChange(v) { settings.chatFxMode = v; safeToast(`Chat FX: ${v}`); renderPanel(); },
    },
    ...(settings.chatFxMode !== "off" ? [{ type: "code", title: "Live Chat FX Preview", text: preview }] : []),
    {
      type: "select",
      title: "Quick Translate & Send",
      value: translateLang,
      options: [
        { value: "es", label: "Spanish" }, { value: "fr", label: "French" },
        { value: "de", label: "German" }, { value: "ar", label: "Arabic" },
        { value: "ja", label: "Japanese" }, { value: "ko", label: "Korean" },
        { value: "ru", label: "Russian" }, { value: "tr", label: "Turkish" },
        { value: "pt", label: "Portuguese" }, { value: "it", label: "Italian" },
        { value: "zh-CN", label: "Chinese" }, { value: "en", label: "English" },
      ],
      onChange(v) { translateLang = v; renderPanel(); },
    },
    { type: "field", title: "Text to Translate", value: translateDraft, onInput(v) { translateDraft = v; } },
    {
      type: "buttons",
      buttons: [
        {
          label: "Translate & Send",
          primary: true,
          async onPress() {
            const text = translateDraft.trim();
            if (!text) return;
            try {
              const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(translateLang)}&dt=t&q=${encodeURIComponent(text)}`;
              const r = await phoenix.fetch(url);
              const d = r.json();
              const out = Array.isArray(d && d[0]) ? d[0].map((s) => s[0]).join("") : text;
              if (await sendToCurrentChannel(out)) { translateDraft = ""; renderPanel(); }
            } catch { safeToast("Translation failed."); }
          },
        },
        {
          label: "Translate & Copy",
          async onPress() {
            const text = translateDraft.trim();
            if (!text) return;
            try {
              const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(translateLang)}&dt=t&q=${encodeURIComponent(text)}`;
              const r = await phoenix.fetch(url);
              const d = r.json();
              const out = Array.isArray(d && d[0]) ? d[0].map((s) => s[0]).join("") : text;
              phoenix.ui.copy(out);
              safeToast(`Copied: ${out.slice(0, 40)}`);
            } catch { safeToast("Translation failed."); }
          },
        },
      ],
    },
    { type: "field", title: "Styled Banner / Box", value: bannerDraft, onInput(v) { bannerDraft = v; } },
    {
      type: "buttons",
      buttons: [
        {
          label: "Send Cyber Box",
          async onPress() {
            const t = bannerDraft.trim();
            if (!t) return;
            const bar = "═".repeat(Math.min(36, t.length + 4));
            if (await sendToCurrentChannel("```\n╔" + bar + "╗\n║  " + t + "  ║\n╚" + bar + "╝\n```")) { bannerDraft = ""; renderPanel(); }
          },
        },
        {
          label: "Send Big Header",
          async onPress() {
            const t = bannerDraft.trim();
            if (!t) return;
            if (await sendToCurrentChannel(`# ✨ ${t} ✨`)) { bannerDraft = ""; renderPanel(); }
          },
        },
      ],
    },
    {
      type: "buttons",
      title: "1-Click Dynamic Timestamps (Copy)",
      buttons: [
        { label: "Now", onPress() { const ts = `<t:${Math.floor(Date.now()/1000)}:F>`; phoenix.ui.copy(ts); safeToast(`Copied ${ts}`); } },
        { label: "+15m", onPress() { const ts = `<t:${Math.floor(Date.now()/1000)+900}:R>`; phoenix.ui.copy(ts); safeToast(`Copied ${ts}`); } },
        { label: "+1h", onPress() { const ts = `<t:${Math.floor(Date.now()/1000)+3600}:R>`; phoenix.ui.copy(ts); safeToast(`Copied ${ts}`); } },
        { label: "+24h", onPress() { const ts = `<t:${Math.floor(Date.now()/1000)+86400}:F>`; phoenix.ui.copy(ts); safeToast(`Copied ${ts}`); } },
      ],
    },
    {
      type: "buttons",
      title: "1-Click Fun & Emotes",
      buttons: [
        { label: "Coinflip", onPress() { sendToCurrentChannel(Math.random() < 0.5 ? "🪙 **Heads!**" : "🪙 **Tails!**"); } },
        { label: "Roll d100", onPress() { sendToCurrentChannel(`🎲 Rolled **${Math.floor(Math.random() * 100) + 1}** / 100`); } },
        {
          label: "8-Ball",
          onPress() {
            const ans = ["Yes, definitely!", "No chance.", "Ask again later.", "100%!", "Doubtful.", "Absolutely!"];
            sendToCurrentChannel(`🎱 **Magic 8-Ball:** ${ans[Math.floor(Math.random() * ans.length)]}`);
          },
        },
        { label: "Shrug", onPress() { sendToCurrentChannel("¯\\_(ツ)_/¯"); } },
        { label: "Tableflip", onPress() { sendToCurrentChannel("(╯°□°)╯︵ ┻━┻"); } },
      ],
    },
  ];
}

// ── Tab 4: 1-Click Games Launcher ────────────────────────────────────────────
function buildGamesTab() {
  const triggerParty = (cmd) => async () => {
    const ch = getOpenChannel();
    if (!ch) { safeToast("Open a text channel or DM first!"); return; }
    safeToast(`Right-click any channel → "Start Party Game" → ${cmd}, or type /party ${cmd}`);
  };
  return [
    ...buildTabBar(),
    {
      type: "notice",
      title: "Multiplayer Games (Friends Need NO Plugin!)",
      text: "• 1v1 Board Games: Right-click ANY friend → 'Challenge to Game' (Tic-Tac-Toe, 4×4 TTT, Connect-4, Battleship, Othello, Checkers, Nim, Blackjack)\n• Group Party Games: Right-click ANY channel → 'Start Party Game' (Wordle, Word Bomb, Unscramble, Word Chain, Emoji Guesser, Roulette, Reaction Duel, Math Blitz, High/Low, Hangman, Trivia)",
    },
    {
      type: "buttons",
      title: "Instant Chat Mini-Games (Send to Open Channel)",
      buttons: [
        {
          label: "Quick Trivia",
          primary: true,
          onPress() {
            const qs = [
              "🧠 **Quick Trivia:** Which planet has the most moons? *(Answer: ||Saturn||)*",
              "🧠 **Quick Trivia:** What is the fastest land animal? *(Answer: ||Cheetah||)*",
              "🧠 **Quick Trivia:** What year was Minecraft released? *(Answer: ||2009 / 2011||)*",
              "🧠 **Quick Trivia:** What element has the symbol Au? *(Answer: ||Gold||)*",
            ];
            sendToCurrentChannel(qs[Math.floor(Math.random() * qs.length)]);
          },
        },
        {
          label: "Would You Rather",
          onPress() {
            const wyr = [
              "🤔 **Would You Rather:** Always have 1ms ping forever OR never lose a 50/50 again?",
              "🤔 **Would You Rather:** Only play one game for the rest of your life OR never play your favorite game again?",
              "🤔 **Would You Rather:** Have unlimited Discord Nitro forever OR unlimited Steam wallet?",
              "🤔 **Would You Rather:** Speak every language fluently OR master every musical instrument?",
            ];
            sendToCurrentChannel(wyr[Math.floor(Math.random() * wyr.length)]);
          },
        },
        {
          label: "Truth or Dare",
          onPress() {
            const tod = [
              "🔥 **Truth:** What's the most embarrassing thing you've sent in the wrong Discord channel?",
              "🔥 **Truth:** What's a game you pretend to be good at?",
              "⚡ **Dare:** Change your Discord status to something weird for 10 minutes!",
              "⚡ **Dare:** Send the 5th emoji in your recently used list with zero context!",
            ];
            sendToCurrentChannel(tod[Math.floor(Math.random() * tod.length)]);
          },
        },
      ],
    },
    {
      type: "buttons",
      title: "Copy Slash Shortcut (Optional)",
      buttons: [
        { label: "/party wordle", onPress() { phoenix.ui.copy("/party wordle"); triggerParty("wordle")(); } },
        { label: "/party wordbomb", onPress() { phoenix.ui.copy("/party wordbomb"); triggerParty("wordbomb")(); } },
        { label: "/party duel", onPress() { phoenix.ui.copy("/party duel"); triggerParty("duel")(); } },
        { label: "/party roulette", onPress() { phoenix.ui.copy("/party roulette"); triggerParty("roulette")(); } },
      ],
    },
  ];
}

// ── Tab 5: Notes & Macros ────────────────────────────────────────────────────
function buildNotesTab() {
  const sections = [
    ...buildTabBar(),
    { type: "field", title: "New Scratchpad Note", value: noteDraft, multiline: true, onInput(v) { noteDraft = v; } },
    {
      type: "buttons",
      buttons: [{
        label: "Save Note",
        primary: true,
        onPress() {
          const t = noteDraft.trim();
          if (!t) return;
          notes.unshift({ id: String(Date.now()), text: t, at: Date.now() });
          noteDraft = "";
          saveNotes();
          renderPanel();
        },
      }],
    },
  ];
  for (const n of notes.slice(0, 6)) {
    sections.push({ type: "text", title: new Date(n.at).toLocaleString(), text: n.text });
    sections.push({
      type: "buttons",
      buttons: [
        { label: "Copy", onPress() { phoenix.ui.copy(n.text); safeToast("Copied!"); } },
        { label: "Send to Chat", onPress() { sendToCurrentChannel(n.text); } },
        { label: "Delete", danger: true, onPress() { notes = notes.filter((x) => x.id !== n.id); saveNotes(); renderPanel(); } },
      ],
    });
  }
  sections.push({ type: "field", title: "New Macro Name", value: macroNameDraft, onInput(v) { macroNameDraft = v; } });
  sections.push({ type: "field", title: "Macro Message", value: macroTextDraft, multiline: true, onInput(v) { macroTextDraft = v; } });
  sections.push({
    type: "buttons",
    buttons: [{
      label: "Save Macro",
      primary: true,
      onPress() {
        const k = macroNameDraft.trim().toLowerCase().replace(/\s+/g, "-");
        const v = macroTextDraft.trim();
        if (!k || !v) return;
        macros[k] = v;
        macroNameDraft = ""; macroTextDraft = "";
        saveMacros();
        renderPanel();
      },
    }],
  });
  for (const [k, v] of Object.entries(macros).slice(0, 6)) {
    sections.push({ type: "text", title: `Macro: ${k}`, text: v });
    sections.push({
      type: "buttons",
      buttons: [
        { label: "Send Now", primary: true, onPress() { sendToCurrentChannel(v); } },
        { label: "Copy", onPress() { phoenix.ui.copy(v); safeToast("Copied!"); } },
        { label: "Delete", danger: true, onPress() { delete macros[k]; saveMacros(); renderPanel(); } },
      ],
    });
  }
  return sections;
}

// ── Tab 6: Voice, Stats & Focus Timer ────────────────────────────────────────
function buildStatsTab() {
  const avg = stats.sent ? (stats.words / stats.sent).toFixed(1) : "0";
  const callLines = calls.slice(0, 5).map((c) => `• ${new Date(c.startedAt).toLocaleTimeString()} — ${fmtDuration(c.durationMs)}`);
  return [
    ...buildTabBar(),
    {
      type: "notice",
      title: `⏱ ${timerName} Timer — ${fmtClock(timerSec)} ${timerRunning ? "(RUNNING)" : "(PAUSED)"}`,
      text: `Loop: ${timerLoop ? "ON" : "OFF"}`,
    },
    {
      type: "buttons",
      buttons: [
        { label: timerRunning ? "Pause" : "Start", primary: !timerRunning, onPress() { timerRunning = !timerRunning; if (timerRunning) timerLoopTick(); renderPanel(); } },
        { label: "5m", onPress() { timerSec = 300; timerName = "Break"; renderPanel(); } },
        { label: "25m", onPress() { timerSec = 1500; timerName = "Focus"; renderPanel(); } },
        { label: "45m", onPress() { timerSec = 2700; timerName = "Deep Work"; renderPanel(); } },
        { label: timerLoop ? "Loop: ON" : "Loop: OFF", onPress() { timerLoop = !timerLoop; renderPanel(); } },
      ],
    },
    {
      type: "text",
      title: "Message Analytics",
      text: `Session: ${sessionSent} sent • ${sessionReceived} recv • ${sessionWords} words\nLifetime: ${stats.sent} sent • ${stats.received} recv • ${stats.words} words (avg ${avg}/msg)`,
    },
    {
      type: "text",
      title: activeCall ? `Active Call: ${fmtDuration(Date.now() - activeCall.startedAt)}` : "Recent Voice Calls",
      text: callLines.length ? callLines.join("\n") : "No calls recorded yet.",
    },
  ];
}

// ── Tab 7: Power Tools ───────────────────────────────────────────────────────
async function purgeMyMessages(count) {
  const ch = getOpenChannel();
  if (!ch) { safeToast("Open a channel first!"); return; }
  if (!currentUserId) {
    try { const r = await phoenix.discord.get("/users/@me"); if (r.ok) currentUserId = r.json().id; } catch {}
  }
  const r = await phoenix.discord.get(`/channels/${ch}/messages?limit=50`);
  if (!r.ok) { safeToast("Could not read channel messages."); return; }
  const mine = (r.json() || []).filter((m) => m.author && m.author.id === currentUserId).slice(0, count);
  let del = 0;
  for (const m of mine) {
    const d = await phoenix.discord.delete(`/channels/${ch}/messages/${m.id}`);
    if (d.ok) del++;
    await phoenix.sleep(380);
  }
  safeToast(`Purged ${del} of your messages.`);
}

function buildToolsTab() {
  const here = (phoenix.here && phoenix.here()) || {};
  return [
    ...buildTabBar(),
    {
      type: "buttons",
      title: "Quick Message Purge (Open Channel)",
      buttons: [
        { label: "Purge Last 3", danger: true, onPress() { purgeMyMessages(3); } },
        { label: "Purge Last 5", danger: true, onPress() { purgeMyMessages(5); } },
        { label: "Purge Last 10", danger: true, onPress() { purgeMyMessages(10); } },
      ],
    },
    {
      type: "buttons",
      title: "Quick Copy IDs & Backup",
      buttons: [
        { label: "Copy Channel ID", onPress() { if (here.channelId) { phoenix.ui.copy(here.channelId); safeToast(`Copied ${here.channelId}`); } else safeToast("No channel open."); } },
        { label: "Copy Server ID", onPress() { if (here.guildId) { phoenix.ui.copy(here.guildId); safeToast(`Copied ${here.guildId}`); } else safeToast("Not in a server."); } },
        {
          label: "Backup Server JSON",
          primary: true,
          async onPress() {
            if (!here.guildId) { safeToast("Open a server first!"); return; }
            const [g, c, ro] = await Promise.all([
              phoenix.discord.get(`/guilds/${here.guildId}`),
              phoenix.discord.get(`/guilds/${here.guildId}/channels`),
              phoenix.discord.get(`/guilds/${here.guildId}/roles`),
            ]);
            const json = JSON.stringify({ backedUpAt: new Date().toISOString(), guild: g.ok ? g.json() : null, channels: c.ok ? c.json() : [], roles: ro.ok ? ro.json() : [] }, null, 2);
            if (phoenix.files && phoenix.files.saveAs) await phoenix.files.saveAs(`server-${here.guildId}.json`, json);
            else { phoenix.ui.copy(json); safeToast("Copied backup JSON!"); }
          },
        },
      ],
    },
    { type: "field", title: "Quick Custom Status", value: customStatusDraft, onInput(v) { customStatusDraft = v; } },
    {
      type: "buttons",
      buttons: [
        {
          label: "Set Custom Status",
          primary: true,
          async onPress() {
            const text = customStatusDraft.trim();
            const r = await phoenix.discord.patch("/users/@me/settings", { custom_status: text ? { text } : null });
            safeToast(r.ok ? (text ? `Status set: ${text}` : "Status cleared!") : `Failed (HTTP ${r.status})`);
          },
        },
        {
          label: "Clear Status",
          onPress: async () => {
            customStatusDraft = "";
            await phoenix.discord.patch("/users/@me/settings", { custom_status: null });
            safeToast("Status cleared!");
            renderPanel();
          },
        },
      ],
    },
    { type: "field", title: "Snowflake ID Decoder", value: snowflakeDraft, onInput(v) { snowflakeDraft = v; } },
    {
      type: "buttons",
      buttons: [{
        label: "Decode ID",
        onPress() {
          const clean = snowflakeDraft.trim().replace(/\D/g, "");
          if (clean.length < 16) { snowflakeResult = "Enter a valid 17-20 digit Discord ID."; renderPanel(); return; }
          const ms = Number(BigInt(clean) >> 22n) + DISCORD_EPOCH;
          snowflakeResult = `ID: ${clean}\nCreated: ${new Date(ms).toLocaleString()}\nAge: ${Math.floor((Date.now() - ms) / 86400000)} days`;
          renderPanel();
        },
      }],
    },
    ...(snowflakeResult ? [{ type: "code", title: "Decoded Snowflake", text: snowflakeResult, monospace: true }] : []),
    { type: "field", title: "Invite Inspector", value: inviteDraft, onInput(v) { inviteDraft = v; } },
    {
      type: "buttons",
      buttons: [{
        label: "Inspect Invite",
        async onPress() {
          const code = inviteDraft.trim().replace(/^https?:\/\/(www\.)?(discord\.gg|discord\.com\/invite)\//i, "").split(/[?#/\s]/)[0];
          if (!code) return;
          const r = await phoenix.discord.get(`/invites/${code}?with_counts=true`);
          if (!r.ok) { inviteResult = `Invalid/expired (${r.status})`; renderPanel(); return; }
          const d = r.json();
          inviteResult = `Server: ${d.guild?.name || "?"}\nMembers: ${d.approximate_member_count ?? "?"} (${d.approximate_presence_count ?? "?"} online)\nInviter: ${d.inviter?.username || "Vanity"}`;
          renderPanel();
        },
      }],
    },
    ...(inviteResult ? [{ type: "code", title: "Invite Info", text: inviteResult, monospace: true }] : []),
  ];
}

// ── Tab 8: Settings & Tweaks ─────────────────────────────────────────────────
function buildOptionsTab() {
  return [
    ...buildTabBar(),
    {
      type: "notice",
      title: "Global Hotkeys (Work Anywhere in Discord)",
      text: "• Ctrl+Shift+H — Open / Close Apexcord Hub\n• Ctrl+Shift+P — Panic StreamProof Privacy Mode\n• Server List ('Apexcord' under Home) & Bottom-Left Account Bar star icon open Hub from anywhere!",
    },
    { type: "switch", title: "Silent Typing (204)", value: Boolean(settings.silentTyping), onToggle(on) { settings.silentTyping = on; renderPanel(); } },
    { type: "switch", title: "StreamProof Privacy Mode", value: Boolean(settings.privacyMode), onToggle(on) { settings.privacyMode = on; applyPrivacyMode(on); if (!on) renderPanel(); } },
    { type: "switch", title: "Unlock HD / 60fps Streaming", value: Boolean(settings.unlockStreamHd), onToggle(on) { settings.unlockStreamHd = on; syncNativeTweaks(); renderPanel(); } },
    { type: "switch", title: "Never Disconnect Solo / AFK Calls", value: Boolean(settings.noCallIdle), onToggle(on) { settings.noCallIdle = on; syncNativeTweaks(); renderPanel(); } },
    { type: "switch", title: "Unlock Avatar Save/Copy", value: Boolean(settings.unlockAvatars), onToggle(on) { settings.unlockAvatars = on; syncNativeTweaks(); renderPanel(); } },
    { type: "switch", title: "Stay in Channel After Forwarding", value: Boolean(settings.stayAfterForward), onToggle(on) { settings.stayAfterForward = on; syncNativeTweaks(); renderPanel(); } },
    { type: "switch", title: "Spotify: Never Pause in Voice", value: Boolean(settings.spotifyKeepPlaying), onToggle(on) { settings.spotifyKeepPlaying = on; syncNativeTweaks(); renderPanel(); } },
    { type: "switch", title: "Spotify: Keep Status When Idle", value: Boolean(settings.spotifyKeepIdle), onToggle(on) { settings.spotifyKeepIdle = on; syncNativeTweaks(); renderPanel(); } },
    { type: "switch", title: "Auto-Enroll Quests", value: Boolean(settings.autoEnrollQuests), onToggle(on) { settings.autoEnrollQuests = on; renderPanel(); } },
    { type: "switch", title: "Auto-Claim Quests", value: Boolean(settings.autoClaimQuests), onToggle(on) { settings.autoClaimQuests = on; renderPanel(); } },
    { type: "switch", title: "Safe 1x Quest Pacing", value: Boolean(settings.safeQuestPacing), onToggle(on) { settings.safeQuestPacing = on; renderPanel(); } },
  ];
}

function buildSections() {
  if (activeTab === "quests") return buildQuestsTab();
  if (activeTab === "chat") return buildChatTab();
  if (activeTab === "games") return buildGamesTab();
  if (activeTab === "notes") return buildNotesTab();
  if (activeTab === "stats") return buildStatsTab();
  if (activeTab === "tools") return buildToolsTab();
  if (activeTab === "options") return buildOptionsTab();
  return buildDashboard();
}

function toggleHub() {
  if (panel) { panel.close(); panel = null; return; }
  if (settings.privacyMode) {
    settings.privacyMode = false;
    applyPrivacyMode(false);
  }
  renderPanel();
}

function renderPanel() {
  if (!phoenix.ui || typeof phoenix.ui.showFloatingPanel !== "function") return;
  const sections = buildSections();
  if (panel) panel.update({ sections });
  else panel = phoenix.ui.showFloatingPanel({ title: "Apexcord Hub", width: 460, dismissOnOutsidePress: false, sections, onClose() { panel = null; } });
  if (panel && typeof panel.setHeader === "function") {
    const badge = questRunning
      ? { type: "badge", text: "Auto-Quest ON", color: 0x22c55e }
      : timerRunning
      ? { type: "badge", text: `⏱ ${fmtClock(timerSec)}`, color: 0x38bdf8 }
      : orbsBalance !== null
      ? { type: "badge", text: `${orbsBalance} Orbs`, color: 0xc084fc }
      : { type: "badge", text: "PRO v5", color: 0x38bdf8 };
    panel.setHeader([badge]);
  }
}

// ── Global Launchers (Works on Home, Friends, DMs, AND Servers!) ─────────────
if (phoenix.ui) {
  // 1. Server list button right under Home (always visible!)
  if (typeof phoenix.ui.addServerListButton === "function") {
    try { phoenix.ui.addServerListButton({ label: "Apexcord", onPress: toggleHub }); } catch {}
  }
  // 2. Bottom-left account bar star button (always visible!)
  if (typeof phoenix.ui.addAccountButton === "function") {
    try {
      acctHubBtn = phoenix.ui.addAccountButton({
        label: "Apexcord Hub (Ctrl+Shift+H)",
        icon: ICON_HUB_SVG,
        tint: settings.privacyMode ? 0xfff43f5e : undefined,
        onPress: toggleHub,
      });
    } catch {}
  }
  // 3. Top-right channel header button
  if (typeof phoenix.ui.addHeaderButton === "function") {
    phoenix.ui.addHeaderButton({ label: "Apexcord Hub", icon: "res://ic_mana_panel_open", onPress: toggleHub });
  }
  // 4. Global Discord hotkeys: Ctrl+Shift+H (Hub) & Ctrl+Shift+P (Privacy Panic)
  if (typeof phoenix.ui.addShortcut === "function") {
    try { phoenix.ui.addShortcut({ key: "h", ctrl: true, shift: true, run: toggleHub }); } catch {}
    try {
      phoenix.ui.addShortcut({
        key: "p",
        ctrl: true,
        shift: true,
        run() {
          settings.privacyMode = !settings.privacyMode;
          applyPrivacyMode(Boolean(settings.privacyMode));
        },
      });
    } catch {}
  }
}

// Apply native tweaks & saved privacy state on boot
syncNativeTweaks();
if (settings.privacyMode) applyPrivacyMode(true);

phoenix.onUnload(() => {
  clearRemovers(privacyRemovers);
  clearRemovers(tweakRemovers);
  if (panel) { panel.close(); panel = null; }
});

phoenix.commands.register({ name: "hub", description: "Open Apexcord Hub", execute() { toggleHub(); } });
phoenix.commands.register({ name: "autoquest", description: "Open Auto-Quest & Orbs", execute() { activeTab = "quests"; renderPanel(); fetchQuests(); } });
phoenix.commands.register({
  name: "privacy",
  description: "Toggle StreamProof Privacy Mode",
  execute(_a, ctx) {
    settings.privacyMode = !settings.privacyMode;
    applyPrivacyMode(Boolean(settings.privacyMode));
    ctx.reply(`StreamProof Privacy Mode: **${settings.privacyMode ? "ON" : "OFF"}**`);
  },
});
