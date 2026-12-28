// @description Live Pomodoro & Gaming Break Timer — draggable mini countdown widget with 25m/5m/45m/60m presets and desktop alerts
// @version 1.0.0
// @author Sh3hab
// @platform desktop

let panel = null;
let remainingSec = 25 * 60;
let label = "Focus Session";
let running = false;
let loopActive = false;

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function updateHeader() {
  if (!panel || typeof panel.setHeader !== "function") return;
  panel.setHeader([{
    type: "badge",
    text: running ? `⏱ ${fmtTime(remainingSec)}` : `PAUSED ${fmtTime(remainingSec)}`,
    color: running ? 0x38bdf8 : 0x94a3b8,
  }]);
}

async function tickLoop() {
  if (loopActive) return;
  loopActive = true;
  try {
    while (running && remainingSec > 0) {
      await phoenix.sleep(1000);
      if (!running) break;
      remainingSec = Math.max(0, remainingSec - 1);
      if (panel) {
        updateHeader();
        if (remainingSec % 5 === 0 || remainingSec <= 10) renderPanel();
      }
      if (remainingSec === 0) {
        running = false;
        phoenix.ui.notify({
          title: `Timer Finished: ${label}`,
          body: "Time's up! Take a break or start your next session.",
          accent: 0xff22c55e,
          durationMs: 0,
        });
        if (panel) renderPanel();
      }
    }
  } finally {
    loopActive = false;
  }
}

function startPreset(mins, name) {
  remainingSec = mins * 60;
  label = name;
  running = true;
  renderPanel();
  tickLoop();
}

function buildSections() {
  return [
    {
      type: "code",
      title: label,
      text: `   ${fmtTime(remainingSec)}   (${running ? "RUNNING" : "PAUSED"})`,
      monospace: true,
    },
    {
      type: "buttons",
      buttons: [
        {
          label: running ? "Pause" : "Start",
          primary: !running,
          onPress() {
            running = !running;
            renderPanel();
            if (running) tickLoop();
          },
        },
        {
          label: "Reset",
          danger: true,
          onPress() {
            running = false;
            remainingSec = 25 * 60;
            label = "Focus Session";
            renderPanel();
          },
        },
      ],
    },
    {
      type: "buttons",
      title: "Quick Presets",
      buttons: [
        { label: "25m Focus", onPress() { startPreset(25, "Focus Session"); } },
        { label: "5m Break", onPress() { startPreset(5, "Short Break"); } },
        { label: "45m Gaming", onPress() { startPreset(45, "Gaming Session"); } },
        { label: "60m Grind", onPress() { startPreset(60, "Deep Grind"); } },
      ],
    },
  ];
}

function renderPanel() {
  if (!phoenix.ui || typeof phoenix.ui.showFloatingPanel !== "function") return;
  const sections = buildSections();
  if (panel) panel.update({ sections });
  else panel = phoenix.ui.showFloatingPanel({ title: "Focus & Gaming Timer", width: 340, sections, onClose() { panel = null; } });
  updateHeader();
}

phoenix.settings.define({
  openTimer: { type: "button", title: "Open Focus & Gaming Timer", onPress() { renderPanel(); } },
});

phoenix.commands.register({
  name: "timer",
  description: "Open the Pomodoro / Gaming Break Timer (or start a custom minute countdown)",
  options: [
    { name: "minutes", description: "Optional minutes to start immediately", type: "integer", required: false, minValue: 1, maxValue: 180 },
  ],
  execute(_args, ctx) {
    const mins = ctx.options && ctx.options.minutes ? Number(ctx.options.minutes) : 0;
    if (mins > 0) startPreset(mins, `${mins}m Custom Timer`);
    else renderPanel();
  },
});
