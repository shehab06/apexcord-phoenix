// @description Private User Dossier — save private tags & notes on any user, automatically displayed on their profile
// @version 1.0.0
// @author Sh3hab

const DOSSIER_KEY = "user_dossier_v1";

let db = phoenix.storage.get(DOSSIER_KEY);
if (!db || typeof db !== "object" || Array.isArray(db)) db = {};

let panel = null;
let editingUid = null;
let tagDraft = "";
let noteDraft = "";

function openEditor(uid) {
  editingUid = uid;
  const cur = db[uid] || { tag: "", note: "" };
  tagDraft = cur.tag || "";
  noteDraft = cur.note || "";

  const build = () => [
    { type: "field", title: "Short Tag (e.g. Valorant Duo, IRL, Dev)", value: tagDraft, onInput(v) { tagDraft = v; } },
    { type: "field", title: "Private Note", value: noteDraft, multiline: true, onInput(v) { noteDraft = v; } },
    {
      type: "buttons",
      buttons: [
        {
          label: "Save Dossier",
          primary: true,
          onPress() {
            const t = tagDraft.trim();
            const n = noteDraft.trim();
            if (!t && !n) delete db[editingUid];
            else db[editingUid] = { tag: t, note: n, updatedAt: Date.now() };
            phoenix.storage.set(DOSSIER_KEY, db);
            phoenix.ui.toast("Saved user dossier");
            if (panel) { panel.close(); panel = null; }
          },
        },
        {
          label: "Delete Entry",
          danger: true,
          onPress() {
            delete db[editingUid];
            phoenix.storage.set(DOSSIER_KEY, db);
            phoenix.ui.toast("Deleted dossier entry");
            if (panel) { panel.close(); panel = null; }
          },
        },
      ],
    },
  ];

  if (panel) panel.update({ title: `Dossier — ${uid}`, sections: build() });
  else panel = phoenix.ui.showFloatingPanel({ title: `Dossier — ${uid}`, width: 380, sections: build(), onClose() { panel = null; } });
}

phoenix.ui.addProfileSection({
  title: "Private Dossier",
  render(ctx) {
    if (!ctx || !ctx.userId) return "";
    const entry = db[ctx.userId];
    if (!entry) return "";
    const parts = [];
    if (entry.tag) parts.push(`[${entry.tag}]`);
    if (entry.note) parts.push(entry.note);
    return parts.join(" ");
  },
});

if (phoenix.ui && typeof phoenix.ui.addMenuAction === "function") {
  phoenix.ui.addMenuAction({
    target: "user",
    label: "Edit Private Dossier / Tag",
    onPress(ctx) {
      const uid = ctx.userId || ctx.id;
      if (uid) openEditor(uid);
    },
  });
}

phoenix.commands.register({
  name: "dossier",
  description: "View or set a private note/tag on a user",
  options: [
    { name: "user", description: "Target user", type: "user", required: true },
    { name: "note", description: "Optional quick note (omit to open editor)", type: "text", required: false },
  ],
  execute(_args, ctx) {
    const uid = ctx.options && ctx.options.user ? String(ctx.options.user) : "";
    if (!uid) return;
    const note = ctx.options && ctx.options.note ? String(ctx.options.note).trim() : "";
    if (note) {
      const cur = db[uid] || { tag: "" };
      db[uid] = { tag: cur.tag || "", note, updatedAt: Date.now() };
      phoenix.storage.set(DOSSIER_KEY, db);
      ctx.reply(`Saved private dossier note for <@${uid}>: "${note}"`);
      return;
    }
    openEditor(uid);
  },
});
