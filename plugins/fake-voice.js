// @description Reliable 1-Click Fake Mute & Fake Deafen for Desktop Phoenix — works before joining VC AND live mid-VC
// @version 6.1.0
// @author Sh3hab
// @platform desktop
// @permissions gateway gateway-send discord discord-write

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
let pulseStage = 0; // 0 = idle, 1 = waiting for stage-1 op4 (rewrite & send), 2 = waiting for stage-2 op4 (DROP restore)
let waitOp4Resolve = null;
let interceptedCount = 0;

function waitForOp4(timeoutMs) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (seen) => {
      if (settled) return;
      settled = true;
      if (waitOp4Resolve === finish) waitOp4Resolve = null;
      resolve(seen);
    };
    waitOp4Resolve = finish;
    phoenix.sleep(timeoutMs).then(() => finish(false));
  });
}

function notifyOp4Seen() {
  if (waitOp4Resolve) {
    const fn = waitOp4Resolve;
    waitOp4Resolve = null;
    fn(true);
  }
}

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

async function pulseVoice(action, turningOn, modeLabel) {
  if (!phoenix.discord || typeof phoenix.discord.voice !== "function") {
    phoenix.ui.toast(`${modeLabel}: ${turningOn ? "ARMED (toggle Discord mute/deafen ON then OFF in VC)" : "OFF"}`);
    return;
  }
  try {
    if (turningOn) {
      // Stage 1: toggle local voice button once -> op 4 rewritten to fake state & sent to Discord
      pulseStage = 1;
      const p1 = waitForOp4(1200);
      await phoenix.discord.voice(action);
      const saw1 = await p1;

      if (!saw1) {
        // Not currently in a voice channel (or voice() didn't emit op 4 yet)
        pulseStage = 0;
        phoenix.ui.toast(`${modeLabel}: ARMED (joins VC fake-muted/deafened automatically)`);
        return;
      }

      // Brief pause so Discord applies local toggle cleanly, then Stage 2 restores local audio while DROPPING op 4
      await phoenix.sleep(200);
      pulseStage = 2;
      const p2 = waitForOp4(1200);
      await phoenix.discord.voice(action);
      const saw2 = await p2;
      pulseStage = 0;

      if (saw2) {
        phoenix.ui.toast(`${modeLabel}: LIVE! Server sees you fake-${action === "toggleDeafen" ? "deafened" : "muted"}, your audio is active.`);
      } else {
        phoenix.ui.toast(`${modeLabel}: ON — if you can't hear/talk, click Discord's ${action === "toggleDeafen" ? "Deafen" : "Mute"} once to restore local audio.`);
      }
    } else {
      // Turning OFF: pulse once so server immediately receives real unmuted/undeafened state
      pulseStage = 0;
      const p1 = waitForOp4(900);
      await phoenix.discord.voice(action);
      const saw1 = await p1;
      if (saw1) {
        await phoenix.sleep(200);
        await phoenix.discord.voice(action);
      }
      phoenix.ui.toast(`${modeLabel}: OFF (real voice state synced)`);
    }
  } catch {
    pulseStage = 0;
    phoenix.ui.toast(`${modeLabel}: ${turningOn ? "ARMED (will apply when you join VC)" : "OFF"}`);
  } finally {
    pulseStage = 0;
  }
}

if (phoenix.ui && typeof phoenix.ui.addAccountButton === "function") {
  muteBtn = phoenix.ui.addAccountButton({
    label: settings.fakeMute ? "Fake Mute: ON" : "Fake Mute: OFF",
    icon: ICON_FAKE_MUTE,
    tint: settings.fakeMute ? 0xff38bdf8 : undefined,
    async onPress() {
      settings.fakeMute = !settings.fakeMute;
      if (settings.fakeMute) settings.fakeDeafen = false;
      syncButtons();
      await pulseVoice("toggleMute", Boolean(settings.fakeMute), "Fake Mute");
    },
  });

  deafenBtn = phoenix.ui.addAccountButton({
    label: settings.fakeDeafen ? "Fake Deafen: ON" : "Fake Deafen: OFF",
    icon: ICON_FAKE_DEAFEN,
    tint: settings.fakeDeafen ? 0xfff43f5e : undefined,
    async onPress() {
      settings.fakeDeafen = !settings.fakeDeafen;
      if (settings.fakeDeafen) settings.fakeMute = false;
      syncButtons();
      await pulseVoice("toggleDeafen", Boolean(settings.fakeDeafen), "Fake Deafen");
    },
  });
}

if (phoenix.gateway && typeof phoenix.gateway.onSend === "function") {
  phoenix.gateway.onSend(4, (payload) => {
    if (!payload || typeof payload !== "object") return;
    interceptedCount++;

    // Always let voice disconnect pass through untouched
    if (!payload.channel_id) {
      lastChannelId = null;
      serverMute = false;
      serverDeaf = false;
      notifyOp4Seen();
      return;
    }

    const switchingChannel = payload.channel_id !== lastChannelId;
    lastChannelId = payload.channel_id;

    // Normal mode: pass everything through untouched and track real server state
    if (!settings.fakeMute && !settings.fakeDeafen) {
      serverMute = Boolean(payload.self_mute);
      serverDeaf = Boolean(payload.self_deaf);
      notifyOp4Seen();
      return;
    }

    const wantDeaf = Boolean(settings.fakeDeafen);
    const wantMute = Boolean(settings.fakeMute || settings.fakeDeafen);

    // Stage 2 of auto-pulse: ALWAYS drop the local-restore frame so server keeps fake state!
    if (pulseStage === 2) {
      pulseStage = 0;
      notifyOp4Seen();
      return false;
    }

    // Joining/switching VC OR Stage 1 of auto-pulse OR server doesn't match yet:
    // Mutate payload in-place AND return a shallow clone with updated fields.
    if (switchingChannel || pulseStage === 1 || serverDeaf !== wantDeaf || serverMute !== wantMute) {
      payload.self_deaf = wantDeaf;
      payload.self_mute = wantMute;
      serverDeaf = wantDeaf;
      serverMute = wantMute;
      if (pulseStage === 1) pulseStage = 0;
      notifyOp4Seen();
      return payload;
    }

    // Server already shows our fake state: drop any unmute/undeafen frame so local audio stays live
    if ((wantDeaf && !payload.self_deaf) || (wantMute && !payload.self_mute)) {
      notifyOp4Seen();
      return false;
    }

    notifyOp4Seen();
  });
}

phoenix.commands.register({
  name: "fakemute",
  description: "Toggle Fake Mute",
  async execute(_args, ctx) {
    settings.fakeMute = !settings.fakeMute;
    if (settings.fakeMute) settings.fakeDeafen = false;
    syncButtons();
    await pulseVoice("toggleMute", Boolean(settings.fakeMute), "Fake Mute");
    ctx.reply(`Fake Mute: **${settings.fakeMute ? "ON" : "OFF"}** (op4 frames seen: ${interceptedCount})`);
  },
});

phoenix.commands.register({
  name: "fakedeafen",
  description: "Toggle Fake Deafen",
  async execute(_args, ctx) {
    settings.fakeDeafen = !settings.fakeDeafen;
    if (settings.fakeDeafen) settings.fakeMute = false;
    syncButtons();
    await pulseVoice("toggleDeafen", Boolean(settings.fakeDeafen), "Fake Deafen");
    ctx.reply(`Fake Deafen: **${settings.fakeDeafen ? "ON" : "OFF"}** (op4 frames seen: ${interceptedCount})`);
  },
});
