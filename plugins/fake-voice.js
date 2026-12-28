// @description 1-Click In-VC Fake Mute & Fake Deafen using phoenix.discord.voice() + gateway op 4 interception
// @version 5.0.0
// @author Sh3hab
// @platform desktop
// @permissions gateway gateway-send discord-write

const ICON_FAKE_MUTE = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/><line x1="3" x2="21" y1="3" y2="21"/></svg>`;
const ICON_FAKE_DEAFEN = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/><line x1="3" x2="21" y1="3" y2="21"/></svg>`;

const settings = phoenix.settings.define({
  fakeMute: {
    type: "switch",
    title: "Fake Mute",
    description: "1-click Fake Mute (works both before joining and while already in VC).",
    default: false,
    onChange() { syncButtons(); },
  },
  fakeDeafen: {
    type: "switch",
    title: "Fake Deafen",
    description: "1-click Fake Deafen (works both before joining and while already in VC).",
    default: false,
    onChange() { syncButtons(); },
  },
});

let muteBtn = null;
let deafenBtn = null;
let currentUserId = null;
let lastChannelId = null;
let serverMute = false;
let serverDeaf = false;
let syncingNow = false;

function syncButtons() {
  if (muteBtn && muteBtn.update) {
    muteBtn.update({
      label: settings.fakeMute ? "Fake Mute: ON" : "Fake Mute: OFF",
      tint: settings.fakeMute ? 0xff38bdf8 : null,
    });
  }
  if (deafenBtn && deafenBtn.update) {
    deafenBtn.update({
      label: settings.fakeDeafen ? "Fake Deafen: ON" : "Fake Deafen: OFF",
      tint: settings.fakeDeafen ? 0xfff43f5e : null,
    });
  }
}

// Automatically pulse Discord's native voice toggle when already in VC so the server updates immediately
// while our op 4 hook keeps local audio live!
async function applyMidVcChange(action) {
  if (!lastChannelId || syncingNow) return;
  if (!phoenix.discord || typeof phoenix.discord.voice !== "function") return;
  syncingNow = true;
  try {
    await phoenix.discord.voice(action);
    await phoenix.sleep(180);
    await phoenix.discord.voice(action);
  } catch (err) {
    phoenix.ui.toast(`Toggle ${action === "toggleDeafen" ? "Deafen" : "Mute"} twice in VC to apply`);
  } finally {
    syncingNow = false;
  }
}

if (phoenix.gateway) {
  if (phoenix.gateway.ready) {
    phoenix.on(phoenix.gateway.ready, (p) => {
      if (p && p.user && p.user.id) currentUserId = p.user.id;
    });
  }
  if (phoenix.gateway.voiceStateUpdate) {
    phoenix.on(phoenix.gateway.voiceStateUpdate, (ev) => {
      if (!ev || !ev.user_id) return;
      if (!currentUserId) {
        const here = phoenix.here && phoenix.here();
        if (here && here.userId) currentUserId = here.userId;
      }
      if (!currentUserId || ev.user_id !== currentUserId) return;
      if (!ev.channel_id) {
        lastChannelId = null;
        serverMute = false;
        serverDeaf = false;
      } else {
        lastChannelId = ev.channel_id;
        serverMute = Boolean(ev.self_mute);
        serverDeaf = Boolean(ev.self_deaf);
      }
    });
  }
}

if (phoenix.ui && typeof phoenix.ui.addAccountButton === "function") {
  muteBtn = phoenix.ui.addAccountButton({
    label: "Fake Mute",
    icon: ICON_FAKE_MUTE,
    tint: settings.fakeMute ? 0xff38bdf8 : undefined,
    async onPress() {
      settings.fakeMute = !settings.fakeMute;
      if (settings.fakeMute) settings.fakeDeafen = false;
      syncButtons();
      phoenix.ui.toast(settings.fakeMute ? "Fake Mute: ON" : "Fake Mute: OFF");
      await applyMidVcChange("toggleMute");
    },
  });

  deafenBtn = phoenix.ui.addAccountButton({
    label: "Fake Deafen",
    icon: ICON_FAKE_DEAFEN,
    tint: settings.fakeDeafen ? 0xfff43f5e : undefined,
    async onPress() {
      settings.fakeDeafen = !settings.fakeDeafen;
      if (settings.fakeDeafen) settings.fakeMute = false;
      syncButtons();
      phoenix.ui.toast(settings.fakeDeafen ? "Fake Deafen: ON" : "Fake Deafen: OFF");
      await applyMidVcChange("toggleDeafen");
    },
  });
}

if (phoenix.gateway && typeof phoenix.gateway.onSend === "function") {
  phoenix.gateway.onSend(4, (payload) => {
    if (!payload || typeof payload !== "object") return;

    // Always allow disconnecting cleanly
    if (!payload.channel_id) {
      lastChannelId = null;
      serverMute = false;
      serverDeaf = false;
      return;
    }

    const switchingChannel = payload.channel_id !== lastChannelId;
    lastChannelId = payload.channel_id;

    // Normal mode: pass everything through and track state
    if (!settings.fakeMute && !settings.fakeDeafen) {
      serverMute = Boolean(payload.self_mute);
      serverDeaf = Boolean(payload.self_deaf);
      return;
    }

    const wantDeaf = Boolean(settings.fakeDeafen);
    const wantMute = Boolean(settings.fakeMute || settings.fakeDeafen);

    // 1. Joining or switching VC: rewrite outgoing join frame directly
    if (switchingChannel) {
      payload.self_deaf = wantDeaf;
      payload.self_mute = wantMute;
      serverDeaf = wantDeaf;
      serverMute = wantMute;
      return payload;
    }

    // 2. Already in VC — first frame when desired fake state differs from server state:
    // rewrite so server updates immediately!
    if (serverDeaf !== wantDeaf || serverMute !== wantMute) {
      payload.self_deaf = wantDeaf;
      payload.self_mute = wantMute;
      serverDeaf = wantDeaf;
      serverMute = wantMute;
      return payload;
    }

    // 3. Server already matches desired fake state:
    // DROP outgoing unmute/undeafen frames so local audio stays live!
    if ((wantDeaf && !payload.self_deaf) || (wantMute && !payload.self_mute)) {
      return false;
    }
  });
}

phoenix.commands.register({
  name: "fakemute",
  description: "Toggle Fake Mute (works instantly in VC)",
  async execute(_args, ctx) {
    settings.fakeMute = !settings.fakeMute;
    if (settings.fakeMute) settings.fakeDeafen = false;
    syncButtons();
    await applyMidVcChange("toggleMute");
    ctx.reply(`Fake Mute is now **${settings.fakeMute ? "ON" : "OFF"}**.`);
  },
});

phoenix.commands.register({
  name: "fakedeafen",
  description: "Toggle Fake Deafen (works instantly in VC)",
  async execute(_args, ctx) {
    settings.fakeDeafen = !settings.fakeDeafen;
    if (settings.fakeDeafen) settings.fakeMute = false;
    syncButtons();
    await applyMidVcChange("toggleDeafen");
    ctx.reply(`Fake Deafen is now **${settings.fakeDeafen ? "ON" : "OFF"}**.`);
  },
});

syncButtons();
