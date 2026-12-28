// @description Apexcord Notification Hub — captures DMs, @mentions, and @everyone with avatars, unread badge, filter tabs, live search, and clickable jump redirect
// @version 2.1.0
// @author Sh3hab
// @permissions gateway

const LOG_KEY = "apex_notif_hub_v2";
const MAX_ITEMS = 250;

const settings = phoenix.settings.define({
  captureDMs: {
    type: "switch",
    title: "Capture Direct Messages",
    description: "Log all incoming DMs into Notification Hub.",
    default: true,
  },
  captureEveryone: {
    type: "switch",
    title: "Capture @everyone / @here",
    description: "Log @everyone and @here pings.",
    default: true,
  },
  desktopPopups: {
    type: "switch",
    title: "Show Avatar Popups",
    description: "Show a clickable notification banner with sender avatar that jumps straight to the message.",
    default: true,
  },
});

let items = phoenix.storage.get(LOG_KEY);
if (!Array.isArray(items)) items = [];

let currentUserId = null;
let panel = null;
let filterTab = "all";
let searchQuery = "";

function unreadCount() {
  let n = 0;
  for (const it of items) if (it && it.unread) n++;
  return n;
}

function getAvatarUrl(author) {
  if (!author || !author.id || !author.avatar) return undefined;
  return `https://cdn.discordapp.com/avatars/${author.id}/${author.avatar}.png?size=64`;
}

function timeAgo(ts) {
  const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diff < 60) return `${diff}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

function jumpToMessage(item) {
  if (!item) return;
  item.unread = false;
  phoenix.storage.set(LOG_KEY, items);
  updatePanelHeader();

  const guild = item.guildId || "@me";
  const discordUri = `discord://-/channels/${guild}/${item.channelId}/${item.id}`;
  if (phoenix.ui && typeof phoenix.ui.openUrl === "function") {
    try {
      phoenix.ui.openUrl(discordUri);
      if (panel) {
        panel.close();
        panel = null;
      }
      return;
    } catch {}
  }
  phoenix.ui.copy(`https://discord.com/channels/${guild}/${item.channelId}/${item.id}`);
  phoenix.ui.toast("Opened / copied jump link");
}

function filteredItems() {
  const q = searchQuery.trim().toLowerCase();
  return items.filter((it) => {
    if (!it) return false;
    if (filterTab === "dms" && !it.isDM) return false;
    if (filterTab === "mentions" && it.isDM) return false;
    if (q) {
      const hay = `${it.authorName || ""} ${it.content || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function updatePanelHeader() {
  if (!panel || typeof panel.setHeader !== "function") return;
  const u = unreadCount();
  panel.setHeader(
    u > 0
      ? [{ type: "badge", text: `${u} unread`, color: 0x38bdf8 }]
      : [{ type: "badge", text: "All caught up", color: 0x22c55e }]
  );
}

function buildSections() {
  const list = filteredItems();
  const sections = [
    {
      type: "select",
      title: "Filter",
      value: filterTab,
      options: [
        { value: "all", label: `All (${items.length})` },
        { value: "mentions", label: `Mentions (${items.filter((i) => !i.isDM).length})` },
        { value: "dms", label: `DMs (${items.filter((i) => i.isDM).length})` },
      ],
      onChange(v) {
        filterTab = v;
        renderPanel();
      },
    },
    {
      type: "field",
      title: "Search Pings & DMs",
      value: searchQuery,
      onInput(v) {
        searchQuery = v;
        renderPanel();
      },
    },
    {
      type: "buttons",
      buttons: [
        {
          label: "Mark All Read",
          primary: true,
          onPress() {
            for (const it of items) it.unread = false;
            phoenix.storage.set(LOG_KEY, items);
            renderPanel();
            phoenix.ui.toast("Marked all read");
          },
        },
        {
          label: "Clear All",
          danger: true,
          onPress() {
            items = [];
            phoenix.storage.set(LOG_KEY, items);
            renderPanel();
            phoenix.ui.toast("Notification Hub cleared");
          },
        },
      ],
    },
  ];

  if (list.length === 0) {
    sections.push({
      type: "text",
      title: "Inbox",
      text: searchQuery ? `No notifications matched "${searchQuery}".` : "No captured pings or DMs yet.",
    });
  } else {
    const visible = list.slice(0, 10);
    const notifButtons = visible.map((it) => {
      const dot = it.unread ? "● " : "";
      const kind = it.isDM ? "DM" : it.everyone ? "@ALL" : "@";
      const preview = it.content.length > 36 ? it.content.slice(0, 36) + "…" : it.content;
      return {
        label: `${dot}[${kind} ${timeAgo(it.ts)}] ${it.authorName}: ${preview}`,
        primary: Boolean(it.unread),
        onPress() {
          jumpToMessage(it);
        },
      };
    });

    sections.push({
      type: "buttons",
      title: `Click any notification to jump (${list.length})`,
      buttons: notifButtons,
    });
  }

  return sections;
}

function renderPanel() {
  if (!phoenix.ui || typeof phoenix.ui.showFloatingPanel !== "function") return;
  const sections = buildSections();
  if (panel) {
    panel.update({ sections });
    updatePanelHeader();
    return;
  }
  panel = phoenix.ui.showFloatingPanel({
    title: "Notification Hub",
    width: 440,
    dismissOnOutsidePress: true,
    sections,
    onClose() { panel = null; },
  });
  updatePanelHeader();
}

if (phoenix.gateway) {
  if (phoenix.gateway.ready) {
    phoenix.on(phoenix.gateway.ready, (p) => {
      if (p && p.user && p.user.id) currentUserId = p.user.id;
    });
  }

  if (phoenix.gateway.messageCreate) {
    phoenix.on(phoenix.gateway.messageCreate, (msg) => {
      if (!msg || !msg.author || !msg.author.id) return;
      if (!currentUserId) {
        const here = phoenix.here && phoenix.here();
        if (here && here.userId) currentUserId = here.userId;
      }
      if (currentUserId && msg.author.id === currentUserId) return;

      const isDM = !msg.guild_id;
      const isDirectMention = Boolean(
        currentUserId && Array.isArray(msg.mentions) && msg.mentions.some((m) => m && m.id === currentUserId)
      );
      const isEveryone = Boolean(msg.mention_everyone);

      const shouldCapture =
        isDirectMention ||
        (isDM && settings.captureDMs) ||
        (isEveryone && settings.captureEveryone);

      if (!shouldCapture) return;

      const authorName = msg.author.global_name || msg.author.username || "Unknown";
      const content = (msg.content || "[Attachment / Embed]").replace(/\s+/g, " ").slice(0, 140);
      const entry = {
        id: msg.id,
        channelId: msg.channel_id || "",
        guildId: msg.guild_id || null,
        authorId: msg.author.id,
        authorName,
        content,
        isDM,
        everyone: isEveryone && !isDirectMention,
        ts: Date.now(),
        unread: true,
      };

      items.unshift(entry);
      if (items.length > MAX_ITEMS) items.length = MAX_ITEMS;
      phoenix.storage.set(LOG_KEY, items);

      if (panel) renderPanel();

      if (settings.desktopPopups) {
        phoenix.ui.notify({
          title: isDM ? `DM from ${authorName}` : `${authorName} pinged you`,
          body: content,
          image: getAvatarUrl(msg.author),
          imageShape: "circle",
          accent: isDM ? 0xff38bdf8 : 0xfff43f5e,
          onPress() { jumpToMessage(entry); },
        });
      }
    });
  }
}

if (phoenix.ui && typeof phoenix.ui.addHeaderButton === "function") {
  phoenix.ui.addHeaderButton({
    label: "Notification Hub",
    icon: "res://ic_mana_inbox",
    onPress() {
      if (panel) {
        panel.close();
        panel = null;
      } else {
        renderPanel();
      }
    },
  });
}

phoenix.settings.define({
  openHub: {
    type: "button",
    title: "Open Notification Hub",
    onPress() { renderPanel(); },
  },
});

phoenix.commands.register({
  name: "notifhub",
  description: "Open Notification Hub (clickable DMs & Pings)",
  execute() { renderPanel(); },
});
