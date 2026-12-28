// @description Message Bookmark Vault — right-click any message to Bookmark, search bookmarks with /bookmarks, and click any bookmark to jump straight to it
// @version 1.0.0
// @author Sh3hab

const VAULT_KEY = "bookmark_vault_v1";
const MAX_BOOKMARKS = 200;

let vault = phoenix.storage.get(VAULT_KEY);
if (!Array.isArray(vault)) vault = [];

let panel = null;
let query = "";

function jumpTo(b) {
  const uri = `discord://-/channels/${b.guildId || "@me"}/${b.channelId}/${b.id}`;
  if (phoenix.ui && typeof phoenix.ui.openUrl === "function") {
    try {
      phoenix.ui.openUrl(uri);
      if (panel) { panel.close(); panel = null; }
      return;
    } catch {}
  }
  phoenix.ui.copy(`https://discord.com/channels/${b.guildId || "@me"}/${b.channelId}/${b.id}`);
  phoenix.ui.toast("Copied bookmark link");
}

function buildSections() {
  const q = query.trim().toLowerCase();
  const list = vault.filter((b) => !q || `${b.author} ${b.content}`.toLowerCase().includes(q));

  const sections = [
    { type: "field", title: "Search Bookmarks", value: query, onInput(v) { query = v; renderPanel(); } },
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
          label: "Clear All",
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
      title: `Bookmarks (${vault.length})`,
      text: q ? `No bookmarks matched "${query}".` : "Right-click any message and pick 'Bookmark Message' to save it here.",
    });
  } else {
    sections.push({
      type: "buttons",
      title: `Click any bookmark to jump (${list.length})`,
      buttons: list.slice(0, 12).map((b) => {
        const preview = b.content.length > 36 ? b.content.slice(0, 36) + "…" : b.content;
        return {
          label: `${b.author}: ${preview}`,
          onPress() { jumpTo(b); },
        };
      }),
    });
  }

  return sections;
}

function renderPanel() {
  if (!phoenix.ui || typeof phoenix.ui.showFloatingPanel !== "function") return;
  const sections = buildSections();
  if (panel) panel.update({ sections });
  else panel = phoenix.ui.showFloatingPanel({ title: "Bookmark Vault", width: 420, dismissOnOutsidePress: true, sections, onClose() { panel = null; } });
}

if (phoenix.ui && typeof phoenix.ui.addMessageAction === "function") {
  phoenix.ui.addMessageAction({
    label: "Bookmark Message",
    onPress(ctx) {
      if (!ctx.messageId || !ctx.channelId) return;
      if (vault.some((b) => b.id === ctx.messageId)) {
        phoenix.ui.toast("Already bookmarked");
        return;
      }
      const here = phoenix.here && phoenix.here();
      const author = (ctx.message && ctx.message.author && (ctx.message.author.global_name || ctx.message.author.username)) || "Message";
      const content = ((ctx.message && ctx.message.content) || "[Attachment / Embed]").replace(/\s+/g, " ").slice(0, 140);
      vault.unshift({
        id: ctx.messageId,
        channelId: ctx.channelId,
        guildId: (here && here.guildId) || null,
        author,
        content,
        ts: Date.now(),
      });
      if (vault.length > MAX_BOOKMARKS) vault.length = MAX_BOOKMARKS;
      phoenix.storage.set(VAULT_KEY, vault);
      if (panel) renderPanel();
      phoenix.ui.toast("Message bookmarked");
    },
  });
}

phoenix.settings.define({
  openVault: { type: "button", title: "Open Bookmark Vault", onPress() { renderPanel(); } },
});

phoenix.commands.register({
  name: "bookmarks",
  description: "Open your searchable Message Bookmark Vault",
  execute() { renderPanel(); },
});
