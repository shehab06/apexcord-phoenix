// @description Quick Favorites — pin your favorite channels & DMs with right-click or /favs and jump to any of them in 1 click
// @version 1.0.0
// @author Sh3hab

const FAV_KEY = "quick_favs_v1";

let favs = phoenix.storage.get(FAV_KEY);
if (!Array.isArray(favs)) favs = [];

let panel = null;
let labelDraft = "";

function jump(item) {
  const uri = `discord://-/channels/${item.guildId || "@me"}/${item.channelId}`;
  if (phoenix.ui && typeof phoenix.ui.openUrl === "function") {
    try {
      phoenix.ui.openUrl(uri);
      if (panel) { panel.close(); panel = null; }
      return;
    } catch {}
  }
  phoenix.ui.copy(`https://discord.com/channels/${item.guildId || "@me"}/${item.channelId}`);
  phoenix.ui.toast("Copied channel link");
}

function addFavorite(guildId, channelId, label) {
  if (!channelId) { phoenix.ui.toast("Open a channel first"); return; }
  const cleanLabel = (label || "").trim() || `Channel ${channelId.slice(-4)}`;
  favs = favs.filter((f) => f.channelId !== channelId);
  favs.unshift({ guildId: guildId || null, channelId, label: cleanLabel });
  if (favs.length > 15) favs.length = 15;
  phoenix.storage.set(FAV_KEY, favs);
  phoenix.ui.toast(`Pinned "${cleanLabel}" to Favorites`);
  if (panel) renderPanel();
}

function buildSections() {
  const here = phoenix.here && phoenix.here();
  const sections = [
    { type: "field", title: "Pin Current Channel As...", value: labelDraft, onInput(v) { labelDraft = v; } },
    {
      type: "buttons",
      buttons: [
        {
          label: "Pin Current Channel",
          primary: true,
          onPress() {
            if (!here || !here.channelId) { phoenix.ui.toast("No active channel"); return; }
            addFavorite(here.guildId, here.channelId, labelDraft);
            labelDraft = "";
          },
        },
        {
          label: "Remove Top",
          danger: true,
          onPress() {
            if (!favs.length) return;
            favs.shift();
            phoenix.storage.set(FAV_KEY, favs);
            renderPanel();
          },
        },
      ],
    },
  ];

  if (favs.length === 0) {
    sections.push({ type: "text", title: "Favorites (0)", text: "Right-click any channel -> Pin to Quick Favorites, or click 'Pin Current Channel' above." });
  } else {
    sections.push({
      type: "buttons",
      title: `Click to Jump (${favs.length})`,
      buttons: favs.map((f) => ({
        label: `★ ${f.label}`,
        onPress() { jump(f); },
      })),
    });
  }
  return sections;
}

function renderPanel() {
  if (!phoenix.ui || typeof phoenix.ui.showFloatingPanel !== "function") return;
  const sections = buildSections();
  if (panel) panel.update({ sections });
  else panel = phoenix.ui.showFloatingPanel({ title: "Quick Favorites", width: 380, dismissOnOutsidePress: true, sections, onClose() { panel = null; } });
}

if (phoenix.ui && typeof phoenix.ui.addMenuAction === "function") {
  phoenix.ui.addMenuAction({
    target: "channel",
    label: "Pin to Quick Favorites",
    onPress(ctx) {
      const ch = ctx.channelId || ctx.id;
      const g = ctx.guildId || (phoenix.here && phoenix.here().guildId) || null;
      addFavorite(g, ch, `Channel ${String(ch).slice(-4)}`);
    },
  });
}

phoenix.settings.define({
  openFavs: { type: "button", title: "Open Quick Favorites", onPress() { renderPanel(); } },
});

phoenix.commands.register({
  name: "favs",
  description: "Open or manage your Quick Favorites channels/DMs",
  subcommands: [
    { name: "open", description: "Open the 1-click Favorites switcher" },
    { name: "add", description: "Pin current channel with a custom name", options: [{ name: "label", description: "Short name", type: "text", required: true }] },
    { name: "clear", description: "Clear all favorites" },
  ],
  execute(_args, ctx) {
    const sub = (ctx.subcommand && ctx.subcommand[0]) || "open";
    if (sub === "add") {
      const here = phoenix.here && phoenix.here();
      addFavorite(here && here.guildId, ctx.channelId || (here && here.channelId), ctx.options && String(ctx.options.label));
      return;
    }
    if (sub === "clear") {
      favs = [];
      phoenix.storage.set(FAV_KEY, favs);
      ctx.reply("Cleared Quick Favorites.");
      return;
    }
    renderPanel();
  },
});
