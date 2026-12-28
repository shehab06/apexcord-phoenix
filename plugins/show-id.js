// @description Displays user Snowflake IDs and creation dates on profiles + Right-Click User Menu Copy ID button (ported from Apexcord ShowID)
// @version 1.1.0
// @author Sh3hab (Apexcord -> Sunbird port)

const DISCORD_EPOCH = 1420070400000;

function snowflakeToTimestamp(id) {
  try {
    if (typeof BigInt === "function") {
      return Number((BigInt(id) >> 22n) + BigInt(DISCORD_EPOCH));
    }
  } catch {
    return null;
  }
  return null;
}

function formatCreated(id) {
  const ts = snowflakeToTimestamp(id);
  if (!ts || !Number.isFinite(ts)) return "Unknown";
  return new Date(ts).toISOString().slice(0, 10);
}

phoenix.ui.addProfileSection({
  title: "User ID",
  render(ctx) {
    if (!ctx || !ctx.userId) return "";
    return `${ctx.userId} (Created ${formatCreated(ctx.userId)})`;
  },
});

if (phoenix.ui && typeof phoenix.ui.addMenuAction === "function") {
  phoenix.ui.addMenuAction({
    target: "user",
    label: "Copy User ID + Creation Date",
    onPress(ctx) {
      const uid = ctx.userId || ctx.id;
      if (!uid) return;
      phoenix.ui.copy(uid);
      phoenix.ui.toast(`Copied ID: ${uid} (Created ${formatCreated(uid)})`);
    },
  });
}

phoenix.commands.register({
  name: "id",
  description: "Inspect and copy a user's Snowflake ID and account creation date",
  options: [{ name: "user", description: "Target user (defaults to yourself)", type: "user", required: false }],
  execute(_args, ctx) {
    const uid = (ctx.options && ctx.options.user) ? String(ctx.options.user) : (ctx.currentUserId || "");
    if (!uid) { ctx.reply("Could not determine user ID."); return; }
    phoenix.ui.copy(uid);
    const ts = snowflakeToTimestamp(uid);
    const createdStr = ts ? `<t:${Math.floor(ts / 1000)}:D> (<t:${Math.floor(ts / 1000)}:R>)` : "Unknown";
    phoenix.ui.toast(`Copied ID: ${uid}`);
    ctx.reply(`**ID:** \`${uid}\` (copied)\n**Created:** ${createdStr}`);
  },
});
