// @description Emoji & Sticker Hoarder — right-click any message with custom emojis/stickers to save them to your personal vault and send them anywhere in 1 click
// @version 1.0.0
// @author Sh3hab
// @permissions discord-write

const VAULT_KEY = "emoji_vault_v1";

let vault = phoenix.storage.get(VAULT_KEY);
if (!Array.isArray(vault)) vault = [];

let panel = null;
let filter = "";

async function sendItem(item) {
  const here = phoenix.here && phoenix.here();
  const ch = here && here.channelId;
  if (!ch) {
    phoenix.ui.copy(item.url);
    phoenix.ui.toast(`Copied ${item.name} URL`);
    return;
  }
  try {
    const res = await phoenix.discord.post(`/channels/${ch}/messages`, { content: item.url });
    if (res.ok) phoenix.ui.toast(`Sent :${item.name}:`);
    else { phoenix.ui.copy(item.url); phoenix.ui.toast("Copied URL"); }
  } catch {
    phoenix.ui.copy(item.url);
    phoenix.ui.toast("Copied URL");
  }
}

function buildSections() {
  const q = filter.trim().toLowerCase();
  const list = vault.filter((e) => !q || e.name.toLowerCase().includes(q));

  const sections = [
    { type: "field", title: "Filter Saved Emojis & Stickers", value: filter, onInput(v) { filter = v; renderPanel(); } },
    {
      type: "buttons",
      buttons: [
        {
          label: "Delete Top",
          danger: true,
          onPress() {
            if (!vault.length) return;
            vault.shift();
            phoenix.storage.set(VAULT_KEY, vault);
            renderPanel();
          },
        },
        {
          label: "Clear Vault",
          danger: true,
          onPress() {
            vault = [];
            phoenix.storage.set(VAULT_KEY, vault);
            renderPanel();
          },
        },
      ],
    },
  ];

  if (list.length === 0) {
    sections.push({
      type: "text",
      title: `Emoji Vault (${vault.length})`,
      text: "Right-click any message containing a custom emoji or sticker -> 'Hoard Emoji/Sticker' to save it here.",
    });
  } else {
    sections.push({
      type: "buttons",
      title: `Click to Send (${list.length})`,
      buttons: list.slice(0, 16).map((item) => ({
        label: `${item.animated ? "🎞 " : ""}:${item.name}:`,
        onPress() { sendItem(item); },
      })),
    });
  }
  return sections;
}

function renderPanel() {
  if (!phoenix.ui || typeof phoenix.ui.showFloatingPanel !== "function") return;
  const sections = buildSections();
  if (panel) panel.update({ sections });
  else panel = phoenix.ui.showFloatingPanel({ title: "Emoji & Sticker Vault", width: 400, dismissOnOutsidePress: true, sections, onClose() { panel = null; } });
}

function extractFromMessage(msg) {
  const found = [];
  if (!msg) return found;
  const content = String(msg.content || "");
  for (const m of content.matchAll(/<(a?):([a-zA-Z0-9_]+):(\d+)>/g)) {
    const animated = m[1] === "a";
    const name = m[2];
    const id = m[3];
    const ext = animated ? "gif" : "webp";
    found.push({ id, name, animated, url: `https://cdn.discordapp.com/emojis/${id}.${ext}?size=96&quality=lossless` });
  }
  if (Array.isArray(msg.sticker_items)) {
    for (const s of msg.sticker_items) {
      if (s && s.id) {
        found.push({
          id: s.id,
          name: s.name || `sticker_${s.id}`,
          animated: s.format_type === 2 || s.format_type === 4,
          url: `https://media.discordapp.net/stickers/${s.id}.png?size=160`,
        });
      }
    }
  }
  return found;
}

if (phoenix.ui && typeof phoenix.ui.addMessageAction === "function") {
  phoenix.ui.addMessageAction({
    label: "Hoard Emoji / Sticker to Vault",
    visible(ctx) {
      return extractFromMessage(ctx.message).length > 0;
    },
    onPress(ctx) {
      const items = extractFromMessage(ctx.message);
      let added = 0;
      for (const it of items) {
        if (!vault.some((v) => v.id === it.id)) {
          vault.unshift(it);
          added++;
        }
      }
      if (vault.length > 120) vault.length = 120;
      phoenix.storage.set(VAULT_KEY, vault);
      if (panel) renderPanel();
      phoenix.ui.toast(added > 0 ? `Saved ${added} emoji/sticker(s) to Vault!` : "Already in your Vault");
    },
  });
}

phoenix.settings.define({
  openVault: { type: "button", title: "Open Emoji & Sticker Vault", onPress() { renderPanel(); } },
});

phoenix.commands.register({
  name: "emojis",
  description: "Open your hoarded Emoji & Sticker Vault",
  execute() { renderPanel(); },
});
