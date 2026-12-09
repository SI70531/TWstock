/* LINE notifications (LINE Official Account, Messaging API). Secrets: LINE_TOKEN (channel access token), LINE_SECRET (channel secret).
   Each person adds the official account as a friend and sends their 4-digit login code; that binds their LINE to that account.
   Replies to their messages are free; pushes count against the plan's monthly allowance (200 on the free plan).
   Who gets what is decided here only (never shown on the site): the owner account gets everything,
   the other accounts get the pre-market analysis, the closing summary and the weekly review.
   In a message, a line that starts with \u0001 is for the owner only (it is about the owner's own holdings and watchlist). */
import { pmStore } from "./do.js";

const OWNER = "0301";
const FREE = 200, KEEP = 30;          /* the monthly allowance, and what stays reserved for the owner's own messages */
const SHARED = new Set(["pm", "close", "week"]);
const API = "https://api.line.me/v2/bot/";

const kv = async (env, k) => ((await pmStore(env, "kv", { k }).catch(() => ({}))).v);
const put = (env, k, v) => pmStore(env, "kv", { k, set: v });
const month = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 7);

/* the site's messages are written in Telegram's HTML; LINE takes plain text */
export function lineText(html) {
  return String(html || "")
    .replace(/<a href="([^"]+)">([^<]*)<\/a>/g, "$2 $1")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}
const forWho = (text, owner) => text.split("\n").filter(l => owner || l[0] !== "\u0001").map(l => l.replace(/^\u0001/, "")).join("\n").replace(/\n{3,}/g, "\n\n").trim();

async function call(env, path, body) {
  return fetch(API + path, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + env.LINE_TOKEN }, body: JSON.stringify(body) });
}

/* kind: "owner" (alerts, notices, errors, the midday analysis), or "pm" / "close" / "week" (also sent to the other accounts while the month's allowance lasts) */
export async function lineSend(env, html, kind = "owner") {
  if (!env.LINE_TOKEN) return "no LINE_TOKEN";
  const bind = (await kv(env, "line")) || {}, m = month();
  let cnt = (await kv(env, "linecnt")) || {}; if (cnt.m !== m) cnt = { m, n: 0 };
  const text = lineText(html), to = [];
  if (bind[OWNER]) to.push([OWNER, bind[OWNER]]);
  if (SHARED.has(kind)) {
    const others = Object.entries(bind).filter(([a]) => a !== OWNER);
    if (cnt.n + others.length <= FREE - KEEP) to.push(...others);
  }
  if (!to.length) return bind[OWNER] ? "allowance used" : "no LINE bound";
  let sent = 0, err = "";
  for (const [a, uid] of to) {
    if (a !== OWNER && cnt.n + 1 > FREE - KEEP) break;
    if (a === OWNER && cnt.n + 1 > FREE) { err = "allowance used"; continue; }
    try {
      const r = await call(env, "message/push", { to: uid, messages: [{ type: "text", text: forWho(text, a === OWNER).slice(0, 4900) }] });
      if (r.ok) { sent++; cnt.n++; } else if (a === OWNER) err = "LINE " + r.status;
    } catch (e) { if (a === OWNER) err = "LINE failed"; }
  }
  await put(env, "linecnt", cnt);
  return err || (sent ? "sent" : "not sent");
}

/* the site's own status line for the signed-in account */
export async function lineStatus(env, acct) {
  if (!env.LINE_TOKEN) return { on: false };
  let id = await kv(env, "lineid");
  if (!id) { try { const r = await fetch(API + "info", { headers: { Authorization: "Bearer " + env.LINE_TOKEN } }); const j = await r.json(); if (j.basicId) { id = j.basicId; await put(env, "lineid", id); } } catch (e) {} }
  const bind = (await kv(env, "line")) || {};
  return { on: true, id: id || "", bound: !!(acct && bind[acct]), full: acct === OWNER };
}

async function sigOk(env, body, sig) {
  if (!env.LINE_SECRET || !sig) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.LINE_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  return btoa(String.fromCharCode(...mac)) === sig;
}

/* POST /line/hook: LINE's webhook. Binding is by the 4-digit login code; wrong codes are limited per LINE user */
export async function lineHook(env, req) {
  const body = await req.text();
  if (!(await sigOk(env, body, req.headers.get("X-Line-Signature")))) return new Response("bad signature", { status: 401 });
  let j; try { j = JSON.parse(body); } catch (e) { return new Response("ok"); }
  const reply = (tok, t) => tok ? call(env, "message/reply", { replyToken: tok, messages: [{ type: "text", text: t }] }).catch(() => {}) : null;
  for (const ev of j.events || []) {
    const uid = ev.source && ev.source.userId; if (!uid) continue;
    const bind = (await kv(env, "line")) || {}, mine = Object.keys(bind).find(a => bind[a] === uid);
    if (ev.type === "follow") { await reply(ev.replyToken, mine ? "歡迎回來！這個 LINE 已經綁定你的 TWstock 帳號。" : "歡迎！請傳你在 TWstock 的四位數登入碼，綁定後就會收到你的分析通知。"); continue; }
    if (ev.type === "unfollow") { if (mine) { delete bind[mine]; await put(env, "line", bind); } continue; }
    if (ev.type !== "message" || !ev.message || ev.message.type !== "text") continue;
    const t = String(ev.message.text || "").trim();
    if (/^解除(綁定)?$/.test(t)) { if (mine) { delete bind[mine]; await put(env, "line", bind); } await reply(ev.replyToken, mine ? "已解除綁定，不會再收到通知。" : "這個 LINE 還沒有綁定帳號。"); continue; }
    if (/^\d{4}$/.test(t)) {
      const tries = (await kv(env, "linetry")) || {}, h = Math.floor(Date.now() / 3600e3), my = tries[uid] && tries[uid].h === h ? tries[uid] : { h, n: 0 };
      if (my.n >= 5) { await reply(ev.replyToken, "輸入錯誤太多次，請一小時後再試。"); continue; }
      const accts = (await kv(env, "accts")) || {};
      if (!accts[t]) { my.n++; tries[uid] = my; Object.keys(tries).forEach(k => { if (tries[k].h !== h) delete tries[k]; }); await put(env, "linetry", tries); await reply(ev.replyToken, "找不到這組登入碼，請確認後再傳一次。"); continue; }
      if (mine && mine !== t) delete bind[mine];
      bind[t] = uid; await put(env, "line", bind);
      await reply(ev.replyToken, "綁定完成！之後會收到這個帳號的分析通知。傳「解除綁定」可以取消。");
      continue;
    }
    await reply(ev.replyToken, mine ? "已綁定 TWstock 帳號。傳「解除綁定」可以取消。" : "請傳你在 TWstock 的四位數登入碼來綁定帳號。");
  }
  return new Response("ok");
}
