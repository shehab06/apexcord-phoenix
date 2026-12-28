// @description Safe Message Purge — delete your own last N messages in the current channel with automatic rate-limit pacing (/purge)
// @version 1.0.0
// @author Sh3hab
// @permissions discord-read discord-write

let purging = false;
let stopRequested = false;

phoenix.commands.register({
  name: "purge",
  description: "Safely delete your own last N messages in this channel (1-50)",
  options: [
    { name: "count", description: "How many of your recent messages to delete (1-50)", type: "integer", required: true, minValue: 1, maxValue: 50 },
  ],
  async execute(_args, ctx) {
    if (purging) {
      stopRequested = true;
      ctx.reply("Stopping active purge...");
      return;
    }
    const count = Math.min(50, Math.max(1, Number((ctx.options && ctx.options.count) || 5)));
    const ch = ctx.channelId || (phoenix.here && phoenix.here().channelId);
    const me = ctx.currentUserId || (phoenix.here && phoenix.here().userId);
    if (!ch || !me) {
      ctx.reply("Open a channel first before running `/purge`.");
      return;
    }

    purging = true;
    stopRequested = false;
    let deleted = 0;

    try {
      ctx.reply(`Starting safe purge of up to **${count}** of your messages... (run \`/purge\` again to stop)`);
      const res = await phoenix.discord.get(`/channels/${ch}/messages?limit=100`);
      if (!res.ok) {
        phoenix.ui.toast(`Purge fetch failed (HTTP ${res.status})`);
        return;
      }
      const msgs = res.json();
      if (!Array.isArray(msgs)) return;
      const mine = msgs.filter((m) => m && m.author && m.author.id === me && (m.type === 0 || m.type === 19)).slice(0, count);

      if (mine.length === 0) {
        phoenix.ui.toast("No recent messages from you found in last 100");
        return;
      }

      for (const m of mine) {
        if (stopRequested) break;
        const del = await phoenix.discord.delete(`/channels/${ch}/messages/${m.id}`);
        if (del.ok) {
          deleted++;
        } else if (del.status === 429) {
          await phoenix.sleep(3000);
          const retry = await phoenix.discord.delete(`/channels/${ch}/messages/${m.id}`);
          if (retry.ok) deleted++;
        }
        await phoenix.sleep(500);
      }

      phoenix.ui.toast(`Purged ${deleted}/${mine.length} messages`);
    } catch (err) {
      phoenix.ui.toast(`Purge error: ${String(err)}`);
    } finally {
      purging = false;
      stopRequested = false;
    }
  },
});
