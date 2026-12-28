// @description Apexcord Hub — 1-Click Command Center for ALL features (Silent Typing, Auto-Quest + Orbs 3-Day Nitro, Chat FX, Translator, Banners, Quick Games, Notes, Macros, Timer, Server Backup — ZERO commands needed!)
// @version 4.0.0
// @author Sh3hab
// @platform desktop
// @permissions gateway discord-read discord-write files http messages

const STATS_KEY = "hub_stats_v3";
const NOTES_KEY = "hub_notes_v3";
const MACROS_KEY = "hub_macros_v3";
const CALLS_KEY = "hub_calls_v3";
const DISCORD_EPOCH = 1420070400000;

const AUTOCOMPLETE_TASKS = ["WATCH_VIDEO", "WATCH_VIDEO_ON_MOBILE", "PLAY_ON_DESKTOP", "STREAM_ON_DESKTOP"];
const SKIP_TASKS = ["PLAY_ACTIVITY", "ACHIEVEMENT_IN_ACTIVITY", "PLAY_ON_XBOX", "PLAY_ON_PLAYSTATION"];

const settings = phoenix.settings.define({
  silentTyping: {
    type: "switch",
    title: "Silent Typing",
    description: "Hide your typing indicator from everyone (intercepts POST /typing with 204).",
    default: true,
  },
  chatFxMode: {
    type: "select",
    title: "Outgoing Chat FX",
    description: "Stylize every message you send (leave 'off' for normal chat).",
    default: "off",
    options: [
      { value: "off", label: "Off (Normal)" },
      { value: "mock", label: "Mocking (mOcKiNg)" },
      { value: "vaporwave", label: "Vaporwave (ａｅｓｔｈｅｔｉｃ)" },
      { value: "upsidedown", label: "Upside Down (uʍopǝpısdn)" },
      { value: "spoiler", label: "Spoiler Every Letter" },
      { value: "uwu", label: "UWU-ifier" },
      { value: "clap", label: "Clap (👏)" },
      { value: "regional", label: "Regional Emoji" },
    ],
  },
  autoEnrollQuests: { type: "switch", title: "Auto-Enroll Quests", default: true },
  autoClaimQuests: { type: "switch", title: "Auto-Claim Completed Quests", default: true },
  safeQuestPacing: { type: "switch", title: "Safe 1x Quest Pacing", default: true },
  privacyMode: {
    type: "switch",
    title: "StreamProof Privacy Mode",
    default: false,
    onChange() { if (settings.privacyMode && panel) { panel.close(); panel = null; } },
  },
});

// ── Rock-Solid Silent Typing (204 No Content response, never sent to Discord!) ─
if (phoenix.discord && typeof phoenix.discord.onRequest === "function") {
  phoenix.discord.onRequest({ method: "POST", pathSuffix: "/typing" }, () => {
    if (settings.silentTyping) {
      return { response: { status: 204, body: "" } };
    }
  });
}

// ── Chat FX Outgoing Transformer ──────────────────────────────────────────────
const FLIP = {
  a:"ɐ",b:"q",c:"ɔ",d:"p",e:"ǝ",f:"ɟ",g:"ƃ",h:"ɥ",i:"ı",j:"ɾ",k:"ʞ",l:"l",m:"ɯ",
  n:"u",o:"o",p:"d",q:"b",r:"ɹ",s:"s",t:"ʇ",u:"n",v:"ʌ",w:"ʍ",x:"x",y:"ʎ",z:"z",
  "!":"¡","?":"¿",".":"˙",",":"'","(": ")",")":"(",
};
function applyFx(text, mode) {
  if (!text || !mode || mode === "off") return text;
  if (mode === "mock") {
    let up = false;
    return Array.from(text).map((c) => (/[a-zA-Z]/.test(c) ? ((up = !up) ? c.toUpperCase() : c.toLowerCase()) : c)).join("");
  }
  if (mode === "vaporwave") {
    return Array.from(text).map((c) => { const n = c.charCodeAt(0); return n === 32 ? "　" : (n >= 33 && n <= 126) ? String.fromCharCode(n + 0xfee0) : c; }).join("");
  }
  if (mode === "upsidedown") return Array.from(text).reverse().map((c) => FLIP[c] || FLIP[c.toLowerCase()] || c).join("");
  if (mode === "spoiler") return Array.from(text).map((c) => (c === " " ? " " : `||${c}||`)).join("");
  if (mode === "uwu") return text.replace(/[rl]/g, "w").replace(/[RL]/g, "W").replace(/n([aeiou])/gi, "ny$1") + " uwu";
  if (mode === "clap") return text.trim().split(/\s+/).join(" 👏 ");
  if (mode === "regional") return Array.from(text.toLowerCase()).map((c) => (c >= "a" && c <= "z" ? `:regional_indicator_${c}:` : c === " " ? "   " : c)).join(" ");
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

// Chat Tools state
let translateLang = "es";
let translateDraft = "";
let bannerDraft = "";

// Timer state
let timerSec = 25 * 60;
let timerRunning = false;
let timerLoop = false;
let timerName = "Focus";

// Tools state
let snowflakeDraft = "", snowflakeResult = "";
let inviteDraft = "", inviteResult = "";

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
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
async function sendChat(content) {
  const here = phoenix.here && phoenix.here();
  if (!here || !here.channelId) { phoenix.ui.copy(content); phoenix.ui.toast("Copied (open a channel to send)"); return false; }
  const r = await phoenix.discord.post(`/channels/${here.channelId}/messages`, { content });
  return r.ok;
}
function decodeSnowflake(id) {
  const clean = String(id || "").replace(/\D/g, "");
  if (!clean || clean.length < 15) return null;
  try {
    const ms = Number((BigInt(clean) >> 22n) + BigInt(DISCORD_EPOCH));
    if (!Number.isFinite(ms) || ms < DISCORD_EPOCH) return null;
    return { id: clean, date: new Date(ms).toISOString().replace("T", " ").slice(0, 19) + " UTC" };
  } catch { return null; }
}
function makeBox(title, body) {
  const lines = String(body || "").split("\n");
  const header = title ? ` ${title.toUpperCase()} ` : "";
  const w = Math.max(header.length + 4, ...lines.map((l) => l.length + 2), 20);
  const pad = Math.max(0, w - header.length);
  return "```\n" + [
    "╔" + "═".repeat(Math.floor(pad / 2)) + header + "═".repeat(Math.ceil(pad / 2)) + "╗",
    ...lines.map((l) => "║ " + l.padEnd(w - 2, " ") + " ║"),
    "╚" + "═".repeat(w) + "╝",
  ].join("\n") + "\n```";
}

// ── Timer Engine ──────────────────────────────────────────────────────────────
async function runTimerLoop() {
  if (timerLoop) return;
  timerLoop = true;
  try {
    while (timerRunning && timerSec > 0) {
      await phoenix.sleep(1000);
      if (!timerRunning) break;
      timerSec = Math.max(0, timerSec - 1);
      if (panel && activeTab === "stats" && (timerSec % 5 === 0 || timerSec <= 10)) renderPanel();
      if (timerSec === 0) {
        timerRunning = false;
        phoenix.ui.notify({ title: `Timer Done: ${timerName}`, body: "Time's up!", accent: 0xff22c55e, durationMs: 0 });
        if (panel) renderPanel();
      }
    }
  } finally { timerLoop = false; }
}

// ── Quests & Orbs Engine ──────────────────────────────────────────────────────
function isSkippedQuest(q, taskType, tasks) {
  if (SKIP_TASKS.includes(taskType) || !AUTOCOMPLETE_TASKS.includes(taskType)) return true;
  if (tasks && (tasks.PLAY_ACTIVITY || tasks.ACHIEVEMENT_IN_ACTIVITY) && !tasks.WATCH_VIDEO && !tasks.WATCH_VIDEO_ON_MOBILE) return true;
  const txt = JSON.stringify((q && q.config && q.config.messages) || {}).toLowerCase();
  return txt.includes("launch activity") || txt.includes("in the app") || txt.includes("play activity");
}
function parseQuest(q) {
  if (!q || !q.id || !q.config) return null;
  const exp = q.config.expires_at ? new Date(q.config.expires_at).getTime() : 0;
  if (exp && exp <= Date.now()) return null;
  const tc = q.config.task_config_v2 || q.config.task_config || {};
  const tasks = tc.tasks || {};
  const taskType = AUTOCOMPLETE_TASKS.find((t) => tasks[t]) || Object.keys(tasks)[0] || "UNKNOWN";
  const skipped = isSkippedQuest(q, taskType, tasks);
  const target = (tasks[taskType] && tasks[taskType].target) || 900;
  const us = q.user_status || {};
  let progress = 0;
  if (us.progress && us.progress[taskType] && typeof us.progress[taskType].value === "number") progress = us.progress[taskType].value;
  else if (typeof us.stream_progress_seconds === "number") progress = us.stream_progress_seconds;
  const name = (q.config.messages && (q.config.messages.quest_name || q.config.messages.game_title)) || `Quest ${q.id}`;
  const rewardsArr = (q.config.rewards_config && q.config.rewards_config.rewards) || [];
  const reward = rewardsArr.map((r) => (r.messages && r.messages.name) || "").filter(Boolean).join(", ") || "Reward";
  return {
    id: q.id, name, reward, taskType, skipped, target, progress: Math.min(target, progress),
    enrolled: Boolean(us.enrolled_at), completed: Boolean(us.completed_at) || (target > 0 && progress >= target), claimed: Boolean(us.claimed_at),
  };
}
async function fetchOrbsBalance() {
  try {
    const r = await phoenix.discord.get("/users/@me/virtual-currency/balance");
    if (r.ok) { const b = r.json(); if (b && typeof b.balance === "number") orbsBalance = b.balance; }
  } catch {}
}
async function fetchQuests() {
  questStatusText = "Fetching active quests & Orbs...";
  renderPanel();
  try {
    const [qRes] = await Promise.all([phoenix.discord.get("/quests/@me"), fetchOrbsBalance()]);
    if (!qRes.ok) { questStatusText = `Failed (HTTP ${qRes.status}).`; renderPanel(); return []; }
    const body = qRes.json();
    quests = (Array.isArray(body && body.quests) ? body.quests : []).map(parseQuest).filter(Boolean);
    const todo = quests.filter((q) => !q.claimed && !q.skipped).length;
    const sk = quests.filter((q) => q.skipped && !q.claimed).length;
    questStatusText = `Loaded ${quests.length} quest(s): ${todo} completable, ${sk} Activity/in-app skipped.${orbsBalance !== null ? ` Orbs: ${orbsBalance}` : ""}`;
    renderPanel();
    return quests;
  } catch (e) { questStatusText = `Error: ${String(e)}`; renderPanel(); return []; }
}
async function claimQuestReward(q) {
  try {
    const r = await phoenix.discord.post(`/quests/${q.id}/claim-reward`, { platform: 0, location: 11 });
    if (r.ok) { q.claimed = true; await fetchOrbsBalance(); phoenix.ui.notify({ title: "Quest Claimed!", body: `${q.name} — ${q.reward}`, accent: 0xff22c55e }); return { ok: true }; }
    let detail = `HTTP ${r.status}`;
    try { const b = r.json(); if (b && (b.captcha_key || b.captcha_service)) detail = "Captcha required — claim in Quests tab"; else if (b && b.message) detail = b.message; } catch {}
    return { ok: false, detail };
  } catch (e) { return { ok: false, detail: String(e) }; }
}
async function buy3DayNitroWithOrbs() {
  questStatusText = "Checking Orbs Shop for 3-Day Nitro...";
  renderPanel();
  try {
    await fetchOrbsBalance();
    const res = await phoenix.discord.get("/collectibles-categories?include_unpublished=false&variants_return_style=2");
    let sku = null;
    if (res.ok) {
      const walk = (n) => {
        if (!n || sku) return;
        if (Array.isArray(n)) { for (const x of n) walk(x); return; }
        if (typeof n === "object") {
          const nm = String(n.name || n.summary || "").toLowerCase();
          if (n.sku_id && (nm.includes("3 day") || nm.includes("3-day") || nm.includes("nitro credit"))) { sku = String(n.sku_id); return; }
          for (const k of Object.keys(n)) walk(n[k]);
        }
      };
      walk(res.json());
    }
    if (sku) {
      const rd = await phoenix.discord.post(`/virtual-currency/skus/${sku}/redeem`, {});
      if (rd.ok) { await fetchOrbsBalance(); questStatusText = `Redeemed 3-Day Nitro! Remaining Orbs: ${orbsBalance ?? "?"}`; renderPanel(); return; }
    }
    questStatusText = "Opening Discord Orbs Shop...";
    renderPanel();
    if (phoenix.ui && typeof phoenix.ui.openUrl === "function") phoenix.ui.openUrl("discord://-/shop");
  } catch (e) { questStatusText = `Orbs Shop error: ${String(e)}`; renderPanel(); }
}
async function runAutoQuest() {
  if (questRunning) return;
  questRunning = true; questStopRequested = false; renderPanel();
  try {
    if (quests.length === 0) await fetchQuests();
    const todo = quests.filter((q) => !q.claimed && !q.skipped);
    if (!todo.length) { questStatusText = "No auto-completable quests pending."; questRunning = false; renderPanel(); return; }
    for (const q of todo) {
      if (questStopRequested) break;
      if (!q.enrolled && settings.autoEnrollQuests) {
        questStatusText = `Enrolling in "${q.name}"...`; renderPanel();
        const er = await phoenix.discord.post(`/quests/${q.id}/enroll`, { location: 1 });
        if (er.ok) q.enrolled = true; else continue;
      }
      if (!q.completed) {
        if (q.taskType === "WATCH_VIDEO" || q.taskType === "WATCH_VIDEO_ON_MOBILE") {
          const step = settings.safeQuestPacing ? 10 : 15;
          const wait = settings.safeQuestPacing ? 10000 : 3000;
          while (q.progress < q.target && !questStopRequested) {
            const ts = Math.min(q.target, q.progress + step);
            questStatusText = `Watching "${q.name}" (${Math.round((q.progress / q.target) * 100)}%)...`; renderPanel();
            const vr = await phoenix.discord.post(`/quests/${q.id}/video-progress`, { timestamp: ts });
            if (vr.ok) { q.progress = ts; if (vr.json()?.completed_at) { q.completed = true; q.progress = q.target; break; } }
            else if (vr.status === 429) { await phoenix.sleep(8000); continue; }
            else break;
            if (q.progress < q.target && !questStopRequested) await phoenix.sleep(wait);
          }
          if (q.progress >= q.target) q.completed = true;
        } else {
          const chId = (phoenix.here && phoenix.here().channelId) || "0";
          while (q.progress < q.target && !questStopRequested) {
            questStatusText = `Heartbeat "${q.name}" (${q.progress}/${q.target}s)...`; renderPanel();
            const hr = await phoenix.discord.post(`/quests/${q.id}/heartbeat`, { stream_key: `call:${chId}:1`, terminal: false });
            if (hr.ok) {
              const hb = hr.json();
              q.progress = (hb?.progress?.[q.taskType]?.value !== undefined) ? Math.min(q.target, hb.progress[q.taskType].value) : Math.min(q.target, q.progress + 20);
              if (hb?.completed_at) { q.completed = true; q.progress = q.target; break; }
            } else if (hr.status === 429) { await phoenix.sleep(10000); continue; }
            else break;
            if (q.progress < q.target && !questStopRequested) await phoenix.sleep(20000);
          }
        }
      }
      if (q.completed && !q.claimed && settings.autoClaimQuests && !questStopRequested) {
        const cr = await claimQuestReward(q);
        if (!cr.ok) questStatusText = `Completed "${q.name}" — ${cr.detail}`;
      }
    }
    questStatusText = questStopRequested ? "Auto-Quest stopped." : "Auto-Quest finished!";
  } catch (e) { questStatusText = `Error: ${String(e)}`; }
  finally { questRunning = false; renderPanel(); }
}

// ── Gateway Tracking ──────────────────────────────────────────────────────────
if (phoenix.gateway) {
  if (phoenix.gateway.ready) phoenix.on(phoenix.gateway.ready, (p) => { if (p && p.user) { currentUser = p.user; currentUserId = p.user.id; } });
  if (phoenix.gateway.messageCreate) {
    phoenix.on(phoenix.gateway.messageCreate, (msg) => {
      if (!msg) return;
      if (!currentUserId) { const h = phoenix.here && phoenix.here(); if (h && h.userId) currentUserId = h.userId; }
      const txt = typeof msg.content === "string" ? msg.content.trim() : "";
      const words = txt ? txt.split(/\s+/).length : 0;
      if (currentUserId && msg.author && msg.author.id === currentUserId) {
        sessionSent++; stats.sent++; sessionWords += words; stats.words += words; stats.chars += txt.length;
      } else { sessionReceived++; stats.received++; }
      if (msg.channel_id) stats.channels[msg.channel_id] = (stats.channels[msg.channel_id] || 0) + 1;
      if (++dirtyStats >= 5) { dirtyStats = 0; phoenix.storage.set(STATS_KEY, stats); }
    });
  }
  if (phoenix.gateway.voiceStateUpdate) {
    phoenix.on(phoenix.gateway.voiceStateUpdate, (ev) => {
      if (!ev || !ev.user_id || !currentUserId || ev.user_id !== currentUserId) return;
      if (ev.channel_id) {
        if (!activeCall || activeCall.channelId !== ev.channel_id) {
          if (activeCall) { calls.unshift({ channelId: activeCall.channelId, startedAt: activeCall.startedAt, durationMs: Date.now() - activeCall.startedAt }); phoenix.storage.set(CALLS_KEY, calls.slice(0, 40)); }
          activeCall = { channelId: ev.channel_id, startedAt: Date.now() };
        }
      } else if (activeCall) {
        calls.unshift({ channelId: activeCall.channelId, startedAt: activeCall.startedAt, durationMs: Date.now() - activeCall.startedAt });
        phoenix.storage.set(CALLS_KEY, calls.slice(0, 40));
        activeCall = null;
      }
    });
  }
}

// ── UI Tabs (Zero Slash Commands Required!) ──────────────────────────────────
function buildTabBar() {
  return {
    type: "select",
    title: "Apexcord Menu",
    value: activeTab,
    options: [
      { value: "dashboard", label: "Dashboard & Quick Toggles" },
      { value: "quests", label: `Auto-Quest & Orbs (${quests.filter((q) => !q.claimed && !q.skipped).length})` },
      { value: "chat", label: "Chat FX, Translate, Banners & Fun" },
      { value: "notes", label: `Notes (${notes.length}) & Macros (${Object.keys(macros).length})` },
      { value: "stats", label: "Stats, Calls & Focus Timer" },
      { value: "tools", label: "Server Backup, Decoder & Purge" },
      { value: "options", label: "Hub Settings" },
    ],
    onChange(v) {
      activeTab = v;
      if (v === "quests" && quests.length === 0) fetchQuests();
      else renderPanel();
    },
  };
}

function buildDashboard() {
  const userLabel = currentUser ? `${currentUser.global_name || currentUser.username} (@${currentUser.username})` : (currentUserId || "Signed In");
  const summary = [
    `Account:       ${userLabel}`,
    `Silent Typing: ${settings.silentTyping ? "ON (204 blocked)" : "OFF"}`,
    `Chat FX:       ${settings.chatFxMode}`,
    `Orbs Balance:  ${orbsBalance !== null ? `${orbsBalance} Orbs` : "Click Auto-Quest to fetch"}`,
    `Session Msgs:  ${sessionSent} sent • ${sessionReceived} received`,
    `All-Time Msgs: ${stats.sent} sent • ${stats.received} received`,
    `Voice:         ${activeCall ? `In VC (${fmtDuration(Date.now() - activeCall.startedAt)})` : "Not in voice"}`,
  ].join("\n");

  return [
    buildTabBar(),
    {
      type: "switch",
      title: "Silent Typing (Guaranteed 204 Block)",
      description: "Prevents Discord from sending typing indicators to anyone",
      value: Boolean(settings.silentTyping),
      onToggle(on) { settings.silentTyping = on; phoenix.ui.toast(`Silent Typing: ${on ? "ON" : "OFF"}`); renderPanel(); },
    },
    { type: "code", title: "Live Summary", text: summary, monospace: true },
    {
      type: "buttons",
      title: "1-Click Jump",
      buttons: [
        { label: "Auto-Quest & Orbs", primary: true, onPress() { activeTab = "quests"; fetchQuests(); } },
        { label: "Chat FX & Translate", onPress() { activeTab = "chat"; renderPanel(); } },
        { label: "Notes & Macros", onPress() { activeTab = "notes"; renderPanel(); } },
        { label: "Timer & Stats", onPress() { activeTab = "stats"; renderPanel(); } },
      ],
    },
  ];
}

function buildChatTab() {
  return [
    buildTabBar(),
    {
      type: "select",
      title: "Active Chat FX (Auto-Transforms Messages)",
      value: settings.chatFxMode,
      options: [
        { value: "off", label: "Off (Normal Typing)" },
        { value: "mock", label: "Mocking (mOcKiNg)" },
        { value: "vaporwave", label: "Vaporwave (ａｅｓｔｈｅｔｉｃ)" },
        { value: "upsidedown", label: "Upside Down (uʍopǝpısdn)" },
        { value: "spoiler", label: "Spoiler Every Letter" },
        { value: "uwu", label: "UWU-ifier" },
        { value: "clap", label: "Clap (👏)" },
        { value: "regional", label: "Regional Indicator Emoji" },
      ],
      onChange(v) { settings.chatFxMode = v; phoenix.ui.toast(`Chat FX: ${v}`); renderPanel(); },
    },
    { type: "field", title: "Live Translate & Send (Text)", value: translateDraft, onInput(v) { translateDraft = v; } },
    {
      type: "select",
      title: "Target Language",
      value: translateLang,
      options: [
        { value: "es", label: "Spanish (es)" }, { value: "fr", label: "French (fr)" },
        { value: "ar", label: "Arabic (ar)" }, { value: "de", label: "German (de)" },
        { value: "ja", label: "Japanese (ja)" }, { value: "ru", label: "Russian (ru)" },
        { value: "en", label: "English (en)" },
      ],
      onChange(v) { translateLang = v; renderPanel(); },
    },
    {
      type: "buttons",
      buttons: [
        {
          label: "Translate & Send",
          primary: true,
          async onPress() {
            const t = translateDraft.trim();
            if (!t) return;
            try {
              const r = await phoenix.fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(translateLang)}&dt=t&q=${encodeURIComponent(t)}`);
              if (!r.ok) { phoenix.ui.toast(`Translate failed (${r.status})`); return; }
              const out = (r.json()[0] || []).map((x) => x[0]).join("");
              if (out) { await sendChat(out); translateDraft = ""; renderPanel(); phoenix.ui.toast("Sent translation"); }
            } catch (e) { phoenix.ui.toast(String(e)); }
          },
        },
        {
          label: "Send Cyber Box",
          async onPress() {
            const t = translateDraft.trim() || bannerDraft.trim();
            if (!t) { phoenix.ui.toast("Type text above first"); return; }
            await sendChat(makeBox("APEXCORD", t));
            translateDraft = ""; renderPanel();
          },
        },
      ],
    },
    {
      type: "buttons",
      title: "1-Click Fun Actions",
      buttons: [
        { label: "Flip Coin", onPress() { sendChat(`Flipped a coin: **${Math.random() < 0.5 ? "Heads 🪙" : "Tails 🪙"}**`); } },
        { label: "Roll d100", onPress() { sendChat(`🎲 Rolled **d100**: **${Math.floor(Math.random() * 100) + 1}**`); } },
        { label: "Shrug", onPress() { sendChat("¯\\_(ツ)_/¯"); } },
        { label: "Tableflip", onPress() { sendChat("(╯°□°)╯︵ ┻━┻"); } },
      ],
    },
  ];
}

function buildQuestsTab() {
  const lines = quests.length
    ? quests.map((q, i) => {
        const pct = q.target > 0 ? Math.min(100, Math.round((q.progress / q.target) * 100)) : 0;
        const st = q.claimed ? "CLAIMED" : q.skipped ? "SKIPPED (Activity/In-App)" : q.completed ? "READY TO CLAIM" : q.enrolled ? `${pct}%` : "NOT ENROLLED";
        return `${i + 1}. ${q.name}\n   [${q.taskType}] ${st} • ${q.reward}`;
      })
    : ["Click 'Fetch Quests & Orbs' below to load active quests."];
  const ready = quests.filter((q) => q.completed && !q.claimed);

  return [
    buildTabBar(),
    { type: "notice", title: orbsBalance !== null ? `Orbs: ${orbsBalance}` : "Auto-Quest & Orbs", text: questStatusText },
    {
      type: "buttons",
      buttons: [
        {
          label: questRunning ? "Stop Auto-Quest" : "Complete All Quests",
          primary: !questRunning,
          danger: questRunning,
          onPress() { if (questRunning) { questStopRequested = true; renderPanel(); } else runAutoQuest(); },
        },
        { label: "Fetch Quests & Orbs", onPress() { fetchQuests(); } },
        { label: "Buy 3-Day Nitro (Orbs)", primary: true, onPress() { buy3DayNitroWithOrbs(); } },
      ],
    },
    ...(ready.length ? [{
      type: "buttons",
      title: `Ready to Claim (${ready.length})`,
      buttons: ready.slice(0, 4).map((q) => ({
        label: `Claim: ${q.name.slice(0, 22)}`,
        primary: true,
        async onPress() { const r = await claimQuestReward(q); questStatusText = r.ok ? `Claimed "${q.name}"!` : r.detail; renderPanel(); },
      })),
    }] : []),
    { type: "code", title: `Active Quests (${quests.length})`, text: lines.join("\n"), monospace: false },
  ];
}

function buildStatsTab() {
  const statsText = `Session:  ${sessionSent} sent | ${sessionReceived} received | ${sessionWords} words\nAll-Time: ${stats.sent} sent | ${stats.received} received | ${stats.words} words`;
  const callLines = calls.slice(0, 6).map((c) => `[${new Date(c.startedAt).toISOString().slice(0, 16).replace("T", " ")}] <#${c.channelId}> — ${fmtDuration(c.durationMs)}`);

  return [
    buildTabBar(),
    { type: "code", title: `Focus / Gaming Timer (${timerName})`, text: `   ${fmtClock(timerSec)}   (${timerRunning ? "RUNNING" : "PAUSED"})`, monospace: true },
    {
      type: "buttons",
      buttons: [
        { label: timerRunning ? "Pause" : "Start", primary: !timerRunning, onPress() { timerRunning = !timerRunning; renderPanel(); if (timerRunning) runTimerLoop(); } },
        { label: "25m Focus", onPress() { timerSec = 1500; timerName = "Focus"; timerRunning = true; renderPanel(); runTimerLoop(); } },
        { label: "5m Break", onPress() { timerSec = 300; timerName = "Break"; timerRunning = true; renderPanel(); runTimerLoop(); } },
        { label: "45m Game", onPress() { timerSec = 2700; timerName = "Gaming"; timerRunning = true; renderPanel(); runTimerLoop(); } },
      ],
    },
    { type: "code", title: "Message Analytics", text: statsText, monospace: true },
    { type: "code", title: `Recent Voice Calls (${calls.length})`, text: callLines.join("\n") || "No calls logged yet.", monospace: true },
  ];
}

function buildNotesTab() {
  const sections = [
    buildTabBar(),
    { type: "field", title: "New Note", value: noteDraft, onInput(v) { noteDraft = v; } },
    {
      type: "buttons",
      buttons: [
        { label: "Add Note", primary: true, onPress() { const t = noteDraft.trim(); if (!t) return; notes.unshift({ text: t, ts: Date.now() }); noteDraft = ""; phoenix.storage.set(NOTES_KEY, notes); renderPanel(); } },
        { label: "Copy Notes", onPress() { phoenix.ui.copy(notes.map((n, i) => `${i + 1}. ${n.text}`).join("\n") || "(empty)"); phoenix.ui.toast("Copied"); } },
        { label: "Delete Top", danger: true, onPress() { if (!notes.length) return; notes.shift(); phoenix.storage.set(NOTES_KEY, notes); renderPanel(); } },
      ],
    },
    { type: "code", title: `Saved Notes (${notes.length})`, text: notes.length ? notes.slice(0, 8).map((n, i) => `${i + 1}. ${n.text}`).join("\n") : "No notes yet.", monospace: false },
    { type: "field", title: "Macro Name", value: macroNameDraft, onInput(v) { macroNameDraft = v; } },
    { type: "field", title: "Macro Text", value: macroTextDraft, onInput(v) { macroTextDraft = v; } },
    {
      type: "buttons",
      buttons: [
        { label: "Save Macro", primary: true, onPress() { const k = macroNameDraft.trim().toLowerCase(), v = macroTextDraft.trim(); if (!k || !v) return; macros[k] = v; macroNameDraft = ""; macroTextDraft = ""; phoenix.storage.set(MACROS_KEY, macros); renderPanel(); } },
      ],
    },
  ];
  const mKeys = Object.keys(macros);
  if (mKeys.length) {
    sections.push({
      type: "buttons",
      title: "Click Macro to Send",
      buttons: mKeys.slice(0, 8).map((k) => ({ label: k, async onPress() { await sendChat(macros[k]); phoenix.ui.toast(`Sent "${k}"`); } })),
    });
  }
  return sections;
}

function buildToolsTab() {
  return [
    buildTabBar(),
    {
      type: "buttons",
      title: "1-Click Channel & Server Utilities",
      buttons: [
        {
          label: "Backup Server JSON",
          primary: true,
          async onPress() {
            const h = phoenix.here && phoenix.here();
            if (!h || !h.guildId) { phoenix.ui.toast("Open a server first"); return; }
            const [gR, cR] = await Promise.all([phoenix.discord.get(`/guilds/${h.guildId}`), phoenix.discord.get(`/guilds/${h.guildId}/channels`)]);
            if (!gR.ok) { phoenix.ui.toast(`Failed (${gR.status})`); return; }
            const g = gR.json();
            const saved = await phoenix.files.saveAs(`backup-${String(g.name || g.id).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 32)}.json`, JSON.stringify({ exportedAt: new Date().toISOString(), guild: g, channels: cR.ok ? cR.json() : [] }, null, 2));
            if (saved) phoenix.ui.toast(`Saved ${saved}`);
          },
        },
        {
          label: "Purge My Last 5 Msgs",
          danger: true,
          async onPress() {
            const h = phoenix.here && phoenix.here();
            const me = currentUserId || (h && h.userId);
            if (!h || !h.channelId || !me) return;
            const r = await phoenix.discord.get(`/channels/${h.channelId}/messages?limit=50`);
            if (!r.ok) return;
            const mine = (r.json() || []).filter((m) => m && m.author && m.author.id === me && (m.type === 0 || m.type === 19)).slice(0, 5);
            let del = 0;
            for (const m of mine) { const d = await phoenix.discord.delete(`/channels/${h.channelId}/messages/${m.id}`); if (d.ok) del++; await phoenix.sleep(450); }
            phoenix.ui.toast(`Purged ${del} message(s)`);
          },
        },
        {
          label: "Copy My ID",
          onPress() { const id = currentUserId || (phoenix.here && phoenix.here().userId) || ""; if (id) { phoenix.ui.copy(id); phoenix.ui.toast(`Copied ${id}`); } },
        },
      ],
    },
    { type: "field", title: "Snowflake ID Decoder", value: snowflakeDraft, onInput(v) { snowflakeDraft = v; } },
    { type: "buttons", buttons: [{ label: "Decode Snowflake", onPress() { const d = decodeSnowflake(snowflakeDraft); snowflakeResult = d ? `ID: ${d.id}\nCreated: ${d.date}` : "Invalid ID"; renderPanel(); } }] },
    ...(snowflakeResult ? [{ type: "code", title: "Decoded", text: snowflakeResult, monospace: true }] : []),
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

function buildOptionsTab() {
  return [
    buildTabBar(),
    { type: "switch", title: "Silent Typing", value: Boolean(settings.silentTyping), onToggle(on) { settings.silentTyping = on; renderPanel(); } },
    { type: "switch", title: "Auto-Enroll Quests", value: Boolean(settings.autoEnrollQuests), onToggle(on) { settings.autoEnrollQuests = on; renderPanel(); } },
    { type: "switch", title: "Auto-Claim Quests", value: Boolean(settings.autoClaimQuests), onToggle(on) { settings.autoClaimQuests = on; renderPanel(); } },
    { type: "switch", title: "Safe 1x Quest Pacing", value: Boolean(settings.safeQuestPacing), onToggle(on) { settings.safeQuestPacing = on; renderPanel(); } },
    { type: "switch", title: "StreamProof Privacy Mode", value: Boolean(settings.privacyMode), onToggle(on) { settings.privacyMode = on; if (on && panel) { panel.close(); panel = null; } } },
  ];
}

function buildSections() {
  if (activeTab === "quests") return buildQuestsTab();
  if (activeTab === "chat") return buildChatTab();
  if (activeTab === "notes") return buildNotesTab();
  if (activeTab === "stats") return buildStatsTab();
  if (activeTab === "tools") return buildToolsTab();
  if (activeTab === "options") return buildOptionsTab();
  return buildDashboard();
}

function renderPanel() {
  if (!phoenix.ui || typeof phoenix.ui.showFloatingPanel !== "function") return;
  const sections = buildSections();
  if (panel) panel.update({ sections });
  else panel = phoenix.ui.showFloatingPanel({ title: "Apexcord Hub", width: 440, dismissOnOutsidePress: false, sections, onClose() { panel = null; } });
  if (panel && typeof panel.setHeader === "function") {
    const badge = questRunning
      ? { type: "badge", text: "Auto-Quest ON", color: 0x22c55e }
      : timerRunning
      ? { type: "badge", text: `⏱ ${fmtClock(timerSec)}`, color: 0x38bdf8 }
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
    onPress() { if (panel) { panel.close(); panel = null; } else renderPanel(); },
  });
}

phoenix.commands.register({ name: "hub", description: "Open Apexcord Hub", execute() { settings.privacyMode = false; renderPanel(); } });
phoenix.commands.register({ name: "autoquest", description: "Open Auto-Quest & Orbs", execute() { activeTab = "quests"; renderPanel(); fetchQuests(); } });
