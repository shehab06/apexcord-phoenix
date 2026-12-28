// @description Reliable 1-Click Fake Mute & Fake Deafen for Desktop Phoenix — works before joining VC AND live mid-VC
// @version 6.0.0
// @author Sh3hab
// @platform desktop
// @permissions gateway gateway-send discord-write

const ICON_FAKE_MUTE = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/><line x1="3" x2="21" y1="3" y2="21"/></svg>`;
const ICON_FAKE_DEAFEN = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/><line x1="3" x2="21" y1="3" y2="21"/></svg>`;

const settings = phoenix.settings.define({
  fakeMute: {
    type: "switch",
    title: "Fake Mute",
    description: "Appear muted to everyone while keeping your mic live locally.",
    default: false,
    onChange() { syncButtons(); },
  },
  fakeDeafen: {
    type: "switch",
    title: "Fake Deafen",
    description: "Appear deafened (and muted) to everyone while still hearing & talking locally.",
    default: false,
    onChange() { syncButtons(); },
  },
});

let muteBtn = null;
let deafenBtn = null;
let lastChannelId = null;
let serverMute = false;
let serverDeaf = false;
let pulseStage = 0; // 0 = idle, 1 = sending desired server state, 2 = restoring local audio (DROP op 4)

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

async function pulseVoice(action, turningOn) {
  if (!phoenix.discord || typeof phoenix.discord.voice !== "function") return;
  try {
    if (turningOn) {
      // Stage 1: toggle once -> op 4 rewritten to desired fake state & sent to server
      pulseStage = 1;
      await phoenix.discord.voice(action);
      await phoenix.sleep(400);
      // Stage 2: toggle back -> restores local audio, op 4 is DROPPED so server keeps fake state!
      pulseStage = 2;
      await phoenix.discord.voice(action);
      await phoenix.sleep(350);
    } else {
      // Turning OFF: pulse once so server immediately receives real unmuted/undeafened state
      pulseStage = 0;
      await phoenix.discord.voice(action);
      await phoenix.sleep(350);
      await phoenix.discord.voice(action);
    }
  } catch {
    // Not currently in a voice channel — state will apply automatically on join!
  } finally {
    pulseStage = 0;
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
      await pulseVoice("toggleMute", Boolean(settings.fakeMute));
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
      await pulseVoice("toggleDeafen", Boolean(settings.fakeDeafen));
    },
  });
}

if (phoenix.gateway && typeof phoenix.gateway.onSend === "function") {
  phoenix.gateway.onSend(4, (payload) => {
    if (!payload || typeof payload !== "object") return;

    // Always let voice disconnect pass through
    if (!payload.channel_id) {
      lastChannelId = null;
      serverMute = false;
      serverDeaf = false;
      return;
    }

    const switchingChannel = payload.channel_id !== lastChannelId;
    lastChannelId = payload.channel_id;

    // Normal mode: pass everything through untouched
    if (!settings.fakeMute && !settings.fakeDeafen) {
      serverMute = Boolean(payload.self_mute);
      serverDeaf = Boolean(payload.self_deaf);
      return;
    }

    const wantDeaf = Boolean(settings.fakeDeafen);
    const wantMute = Boolean(settings.fakeMute || settings.fakeDeafen);

    // During stage 2 of our auto-pulse, ALWAYS drop the local-restore frame
    if (pulseStage === 2) {
      return false;
    }

    // Joining/switching VC OR stage 1 of our auto-pulse OR server doesn't match yet:
    // Rewrite in-place and send to server!
    if (switchingChannel || pulseStage === 1 || serverDeaf !== wantDeaf || serverMute !== wantMute) {
      payload.self_deaf = wantDeaf;
      payload.self_mute = wantMute;
      serverDeaf = wantDeaf;
      serverMute = wantMute;
      if (pulseStage === 1) pulseStage = 0;
      return payload;
    }

    // Server already shows our fake state: drop any unmute/undeafen frame so local audio stays live
    if ((wantDeaf && !payload.self_deaf) || (wantMute && !payload.self_mute)) {
      return false;
    }
  });
}

phoenix.commands.register({
  name: "fakemute",
  description: "Toggle Fake Mute",
  async execute(_args, ctx) {
    settings.fakeMute = !settings.fakeMute;
    if (settings.fakeMute) settings.fakeDeafen = false;
    syncButtons();
    await pulseVoice("toggleMute", Boolean(settings.fakeMute));
    ctx.reply(`Fake Mute: **${settings.fakeMute ? "ON" : "OFF"}**`);
  },
});

phoenix.commands.register({
  name: "fakedeafen",
  description: "Toggle Fake Deafen",
  async execute(_args, ctx) {
    settings.fakeDeafen = !settings.fakeDeafen;
    if (settings.fakeDeafen) settings.fakeMute = false;
    syncButtons();
    await pulseVoice("toggleDeafen", Boolean(settings.fakeDeafen));
    ctx.reply(`Fake Deafen: **${settings.fakeDeafen ? "ON" : "OFF"}**`);
  },
});

syncButtons();
