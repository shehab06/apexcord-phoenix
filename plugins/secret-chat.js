// @description Encrypted Secret Chat — send salted encrypted messages with /secret and auto-decrypt them inline under messages
// @version 1.0.0
// @author Sh3hab

const PREFIX = "🔒[AC:";
const SUFFIX = "]";
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

const settings = phoenix.settings.define({
  passphrase: {
    type: "secret",
    title: "Shared Secret Passphrase",
    description: "Share this passphrase with friends using Secret Chat so messages auto-decrypt inline.",
  },
});

function utf8ToBytes(str) {
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  return out;
}

function bytesToUtf8(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    if (b < 0x80) out += String.fromCharCode(b);
    else if ((b & 0xe0) === 0xc0) out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i++] & 0x3f));
    else out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f));
  }
  return out;
}

function toBase64(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1] ?? 0, c = bytes[i + 2] ?? 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : "=") + (i + 2 < bytes.length ? B64[n & 63] : "=");
  }
  return out;
}

function fromBase64(str) {
  const clean = str.replace(/[^A-Za-z0-9+/=]/g, "");
  const out = [];
  for (let i = 0; i < clean.length; i += 4) {
    const a = B64.indexOf(clean[i]), b = B64.indexOf(clean[i + 1]);
    const c = clean[i + 2] === "=" ? -1 : B64.indexOf(clean[i + 2]);
    const d = clean[i + 3] === "=" ? -1 : B64.indexOf(clean[i + 3]);
    out.push((a << 2) | (b >> 4));
    if (c >= 0) out.push(((b & 15) << 4) | (c >> 2));
    if (d >= 0) out.push(((c & 3) << 6) | d);
  }
  return out;
}

function keystream(keyStr, salt, len) {
  const key = utf8ToBytes(keyStr + ":" + salt);
  let s = 2166136261;
  for (let i = 0; i < key.length; i++) { s ^= key[i]; s = Math.imul(s, 16777619) >>> 0; }
  const out = new Array(len);
  for (let i = 0; i < len; i++) {
    s = (Math.imul(s ^ (i + 1), 1664525) + 1013904223) >>> 0;
    out[i] = (s >>> 16) & 0xff;
  }
  return out;
}

function encrypt(plain, pass) {
  const saltBytes = phoenix.randomBytes ? phoenix.randomBytes(4) : [17, 42, 99, 201];
  const salt = Array.from(saltBytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  const data = utf8ToBytes(plain);
  const ks = keystream(pass, salt, data.length);
  const enc = data.map((b, i) => b ^ ks[i]);
  return `${PREFIX}${salt}.${toBase64(enc)}${SUFFIX}`;
}

function decrypt(cipher, pass) {
  const start = cipher.indexOf(PREFIX);
  if (start < 0) return null;
  const end = cipher.indexOf(SUFFIX, start);
  if (end < 0) return null;
  const body = cipher.slice(start + PREFIX.length, end);
  const dot = body.indexOf(".");
  if (dot < 0) return null;
  const salt = body.slice(0, dot);
  const b64 = body.slice(dot + 1);
  const enc = fromBase64(b64);
  const ks = keystream(pass, salt, enc.length);
  const dec = enc.map((b, i) => b ^ ks[i]);
  return bytesToUtf8(dec);
}

phoenix.ui.addMessageAccessory({
  placement: "content",
  render(ctx) {
    const content = ctx.message && ctx.message.content;
    if (!content || !content.includes(PREFIX)) return "";
    const pass = settings.passphrase || phoenix.storage.get("passphrase");
    if (!pass) return { text: "🔒 Encrypted message — set passphrase with /secretkey", color: 0xff94a3b8 };
    const plain = decrypt(content, String(pass));
    if (!plain) return "";
    return { text: `🔓 ${plain}`, color: 0xff38bdf8 };
  },
});

phoenix.commands.register({
  name: "secretkey",
  description: "Set your shared passphrase for Encrypted Secret Chat",
  options: [{ name: "key", description: "Shared secret passphrase", type: "text", required: true }],
  execute(_args, ctx) {
    const k = String((ctx.options && ctx.options.key) || "").trim();
    if (!k) return;
    phoenix.storage.set("passphrase", k);
    phoenix.ui.toast("Secret Chat passphrase updated");
    ctx.reply("Secret Chat passphrase saved locally.");
  },
});

phoenix.commands.register({
  name: "secret",
  description: "Send an encrypted message that auto-decrypts for friends with your passphrase",
  options: [{ name: "message", description: "Secret message text", type: "text", required: true }],
  execute(_args, ctx) {
    const pass = settings.passphrase || phoenix.storage.get("passphrase");
    if (!pass) {
      ctx.reply("Set a passphrase first using `/secretkey <passphrase>` (or in Settings → Sunbird → secret-chat).");
      return;
    }
    const text = String((ctx.options && ctx.options.message) || "").trim();
    if (!text) return;
    return encrypt(text, String(pass));
  },
});
