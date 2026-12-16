// Gym Tracker — fonction « push » (Supabase Edge Function, Deno, sans dépendance)
// Envoie les notifications sur les iPhone, sans spam. Elle est réveillée par la base (pg_cron,
// voir supabase/migrations/20261215000000_push.sql) seulement quand il y a quelque chose à faire.
//
// À déployer avec « Verify JWT » DÉSACTIVÉ : c'est la base qui l'appelle, avec son propre mot de
// passe (x-push-tok) ; un appel sans ce mot de passe ne fait rien.
// Aucun secret à ajouter : les clés VAPID sont créées au premier passage et rangées dans la base.
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par Supabase.
//
// Garde-fous (aussi annoncés dans l'app) :
//  - une seule notification par passage et par personne : tout est regroupé ;
//  - 3 notifications max par jour, au moins 45 min entre deux ;
//  - rien entre 22 h et 8 h (ce qui arrive la nuit part à 8 h, regroupé) ;
//  - rien si l'app est ouverte (elle l'affiche déjà) ;
//  - chaque type se coupe dans les réglages ; rappels et « amis à la salle » sont coupés par défaut.

const APP = "https://kamesennin27.github.io/gym-tracker/";
const SUBJECT = (typeof Deno !== "undefined" && Deno.env.get("VAPID_SUBJECT")) || APP;
export const RULES = { perDay: 3, gapMin: 45, quietFrom: 22, quietTo: 8, inAppMin: 2, hour: 18 };

/* ---------- Octets ---------- */
const te = new TextEncoder();
export const b64u = (u8: Uint8Array) => {
  let s = "";
  for (const b of u8) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const unb64u = (s: string) => {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
};
const cat = (...a: Uint8Array[]) => {
  const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
  let i = 0;
  for (const x of a) { o.set(x, i); i += x.length; }
  return o;
};

/* ---------- Clés VAPID (RFC 8292) ---------- */
export async function vapidKeys() {
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  return { pub: b64u(pub), priv: await crypto.subtle.exportKey("jwk", kp.privateKey) };
}
const signers = new Map<string, CryptoKey>();
export async function vapidAuth(endpoint: string, keys: { pub: string; priv: JsonWebKey }, now = Date.now()) {
  let key = signers.get(keys.pub);
  if (!key) {
    const { kty, crv, x, y, d } = keys.priv;
    key = await crypto.subtle.importKey("jwk", { kty, crv, x, y, d }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    signers.set(keys.pub, key);
  }
  const head = b64u(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: SUBJECT })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, te.encode(`${head}.${body}`)));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${keys.pub}`;
}

/* ---------- Chiffrement du message (RFC 8291, aes128gcm) ---------- */
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
}
/** `fixed` ne sert qu'aux tests (vecteurs de la RFC). */
export async function encrypt(plain: Uint8Array, p256dh: string, authSecret: string, fixed?: { salt: Uint8Array; as: CryptoKeyPair }) {
  const ua = unb64u(p256dh), auth = unb64u(authSecret);
  const salt = fixed ? fixed.salt : crypto.getRandomValues(new Uint8Array(16));
  const as = fixed ? fixed.as : await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(te.encode("WebPush: info\0"), ua, asPub), 32);
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(plain, new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([asPub.length]), asPub, ct);
}

/* ---------- Heure locale ---------- */
const fmts = new Map<string, Intl.DateTimeFormat>();
/** Jour (même numérotation que l'app : jours depuis 1970, date locale), heure et minute à `tz`. */
export function localNow(at: Date, tz: string) {
  let f = fmts.get(tz);
  if (!f) {
    try { f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); }
    catch { f = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); }
    fmts.set(tz, f);
  }
  const p: Record<string, string> = {};
  for (const x of f.formatToParts(at)) p[x.type] = x.value;
  return { day: Math.round(Date.parse(`${p.year}-${p.month}-${p.day}T00:00:00Z`) / 864e5), h: +p.hour % 24, m: +p.minute };
}

/* ---------- Décision : qui reçoit quoi, maintenant ---------- */
type Ev = { id?: number; owner: string; kind: string; who: string | null; info: Record<string, unknown>; at?: string };
type Sub = { endpoint: string; p256dh: string; auth: string; prefs: Record<string, unknown>; tz: string; app: string | null; seen: string };
type Owner = { owner: string; subs: Sub[]; sends: { at: string; kinds: string[] }[]; unseen: number;
  prof: { s: number[]; nx: [number, string | number][]; lv: number | null } | null };
export type Work = { keys: { pub: string; priv: JsonWebKey } | null; events: Ev[]; owners: Owner[] };

// réglage qui commande chaque type : r réactions, p relances et pacte, a nouveaux amis, s rappel de séance, g amis à la salle
const PREF: Record<string, string> = { react: "r", comment: "c", nudge: "p", invite: "p", signed: "p", pk: "p", friend: "a", remind: "s", gym: "g" };
const DEF: Record<string, boolean> = { r: true, c: true, p: true, a: true, s: false, g: false };
const on = (prefs: Record<string, unknown>, k: string) => (prefs && prefs[k] != null ? !!Number(prefs[k]) : DEF[k]);
const SOCIAL = new Set(["react", "comment", "nudge", "invite", "signed", "friend", "gym"]);

export function plan(work: Work, now = new Date()) {
  const t = now.getTime();
  const out = { msgs: [] as { owner: string; subs: Sub[]; items: Ev[]; badge: number }[], events: [] as { id: number; st: string; due?: string }[], add: [] as Record<string, unknown>[] };
  const evBy = new Map<string, Ev[]>();
  for (const e of work.events) (evBy.get(e.owner) || evBy.set(e.owner, []).get(e.owner)!).push(e);
  const owners = new Map(work.owners.map((o) => [o.owner, o]));
  // un événement sans abonnement (désabonné entre-temps) : terminé
  for (const [o, list] of evBy) if (!owners.has(o) || !owners.get(o)!.subs?.length) list.forEach((e) => out.events.push({ id: e.id!, st: "nosub" }));

  for (const O of work.owners) {
    if (!O.subs?.length) continue;
    const evs = evBy.get(O.owner) || [];
    const S0 = O.subs[0], prefs = S0.prefs || {}, tz = S0.tz || "Europe/Paris";
    const L = localNow(now, tz);
    const seen = Math.max(...O.subs.map((s) => Date.parse(s.seen) || 0));
    const inApp = t - seen < RULES.inAppMin * 60e3;
    const quiet = L.h >= RULES.quietFrom || L.h < RULES.quietTo;
    // les essais et les commentaires ne comptent pas dans les 3 par jour ni dans les 45 min
    const real = (O.sends || []).filter((s) => !(s.kinds.length && s.kinds.every((k) => k === "test" || k === "comment")));
    const today = real.filter((s) => localNow(new Date(s.at), tz).day === L.day);
    const doneToday = new Set(today.flatMap((s) => s.kinds));
    const last = real.length ? Math.max(...real.map((s) => Date.parse(s.at))) : 0;
    const until8 = ((L.h >= RULES.quietFrom ? 24 - L.h + RULES.quietTo : RULES.quietTo - L.h) * 60 - L.m) * 60e3;

    // rappels du jour (créés ici, jamais en file) : séance prévue, et flamme du pacte en fin de semaine
    const syn: Ev[] = [];
    const P = O.prof, hr = Math.min(21, Math.max(8, Number(prefs.h) || RULES.hour));
    const trained = !!P && P.s.includes(L.day), live = !!P && !!P.lv && t - P.lv < 30 * 60e3;
    if (!quiet && !inApp && P && !trained && !live && L.h >= hr) {
      if (on(prefs, "s") && !doneToday.has("remind")) {
        const x = (P.nx || []).find((y) => Array.isArray(y) && y[0] === L.day && y[1]);
        if (x) syn.push({ owner: O.owner, kind: "remind", who: null, info: { n: String(x[1]).slice(0, 40) } });
      }
      const pk = prefs.pk as Record<string, unknown> | undefined;
      if (on(prefs, "p") && pk && typeof pk === "object" && !doneToday.has("pk")) {
        const from = Number(pk.from), wk = Number(pk.wk), n = Number(pk.n);
        if (from <= L.day && L.day <= from + 7 * wk - 1 && n > 0) {
          const a0 = from + 7 * Math.floor((L.day - from) / 7), a1 = a0 + 6;
          const left = n - P.s.filter((d) => d >= a0 && d <= L.day).length;
          // samedi et dimanche du pacte, seulement si c'est encore jouable
          if (left > 0 && L.day >= a1 - 1 && left <= a1 - L.day + 1) {
            syn.push({ owner: O.owner, kind: "pk", who: String(pk.who || "ton binôme").slice(0, 24), info: { left, last: L.day === a1 } });
          }
        }
      }
    }

    const tests: Ev[] = [], normal: Ev[] = [], free: Ev[] = [];
    for (const e of evs) {
      if (e.kind === "test") { tests.push(e); continue; }
      if (!on(prefs, PREF[e.kind])) { out.events.push({ id: e.id!, st: "off" }); continue; }
      if (e.kind === "gym" && t - Date.parse(e.at || "") > 2 * 3600e3) { out.events.push({ id: e.id!, st: "stale" }); continue; }
      if (inApp) { out.events.push({ id: e.id!, st: "inapp" }); continue; }
      if (quiet) {
        if (e.kind === "gym") out.events.push({ id: e.id!, st: "stale" });
        else out.events.push({ id: e.id!, st: "defer", due: new Date(t + until8).toISOString() });
        continue;
      }
      (e.kind === "comment" ? free : normal).push(e);   // commentaires : sans limite (mais jamais la nuit)
    }
    const items = [...normal, ...syn];
    let send: Ev[] = [];
    if (items.length) {
      if (today.length >= RULES.perDay) normal.forEach((e) => out.events.push({ id: e.id!, st: "cap" }));
      else if (last && t - last < RULES.gapMin * 60e3) {
        const due = new Date(last + RULES.gapMin * 60e3).toISOString();
        normal.forEach((e) => out.events.push({ id: e.id!, st: "defer", due }));
      } else send = items;
    }
    send = [...send, ...free, ...tests];
    if (!send.length) continue;
    const fresh = send.filter((e) => SOCIAL.has(e.kind)).length;
    out.msgs.push({ owner: O.owner, subs: O.subs, items: send, badge: fresh ? O.unseen + fresh : 0 });
    send.forEach((e) => {
      if (e.id != null) out.events.push({ id: e.id, st: "sent" });
      else out.add.push({ owner: O.owner, kind: e.kind, who: e.who, info: e.info, st: "sent", dedupe: `${e.kind}|${O.owner}|${L.day}` });
    });
  }
  return out;
}

/* ---------- Le texte ---------- */
const PRIO = ["invite", "signed", "nudge", "comment", "pk", "remind", "react", "friend", "gym", "test"];
const names = (l: string[]) => {
  const u = [...new Set(l.filter(Boolean))];
  return u.length <= 1 ? (u[0] || "Un ami") : u.length === 2 ? `${u[0]} et ${u[1]}` : `${u[0]}, ${u[1]} et ${u.length - 2} autre${u.length > 3 ? "s" : ""}`;
};
export function compose(items: Ev[], badge: number) {
  const by = new Map<string, Ev[]>();
  for (const e of items) (by.get(e.kind) || by.set(e.kind, []).get(e.kind)!).push(e);
  const parts = PRIO.filter((k) => by.has(k)).map((k) => {
    const L = by.get(k)!, who = names(L.map((e) => e.who || "")), many = new Set(L.map((e) => e.who)).size > 1;
    const i0 = L[0].info || {};
    switch (k) {
      case "react": {
        const em = [...new Set(L.map((e) => String(e.info?.e || "")))].join("").slice(0, 12) || "🔥";
        const ss = [...new Set(L.map((e) => String(e.info?.n || "")).filter(Boolean))];
        return { k, go: "amis", t: `${em} ${who} ${many ? "ont" : "a"} réagi à ${ss.length > 1 ? "tes séances" : "ta séance"}`, b: ss.length === 1 ? `${ss[0]} : ça fait plaisir 💪` : "Ouvre l'app pour voir qui t'encourage." };
      }
      case "comment": {
        // toucher la notif ouvre la discussion (le dernier message)
        const go = "c" + Math.max(0, ...L.map((e) => Number(e.info?.id) || 0));
        const ss = [...new Set(L.map((e) => String(e.info?.n || "")).filter(Boolean))], rep = L.every((e) => e.info?.r);
        if (L.length === 1) return { k, go, t: rep ? `↩️ ${who} t'a répondu` : `💬 ${who} a commenté ${i0.n ? `ta séance ${i0.n}` : "ta séance"}`, b: `« ${String(i0.t || "").replace(/\s+/g, " ").trim()} »` };
        return { k, go, t: `💬 ${who} ${many ? "ont" : "a"} écrit`, b: `${L.length} nouveaux messages${ss.length === 1 ? ` sur ${ss[0]}` : ""}. Ouvre la discussion pour répondre.` };
      }
      case "nudge": return { k, go: "pacte", t: `👊 ${who} te ${many ? "relancent" : "relance"}`, b: "Votre pacte compte sur toi : une séance et la flamme continue." };
      case "invite": return { k, go: "pacte", t: `🤝 ${who} te propose un pacte à deux`, b: `${Number(i0.wk) || 6} semaines ensemble. Ouvre l'app pour signer (ou refuser).` };
      case "signed": return { k, go: "pacte", t: `🔥 ${who} a signé votre pacte`, b: "C'est parti : votre flamme s'allume. Chaque semaine tenue à deux la fait grandir." };
      case "pk": {
        const left = Number(i0.left) || 1, when = i0.last ? "aujourd'hui" : "d'ici demain soir";
        return { k, go: "pacte", t: "🔥 Votre flamme compte sur toi", b: `Encore ${left} séance${left > 1 ? "s" : ""} ${when} pour tenir la semaine avec ${L[0].who || "ton binôme"}.` };
      }
      case "remind": return { k, go: "seance", t: `💪 C'est jour de ${String(i0.n || "séance")}`, b: "Ta séance prévue t'attend. Même courte, elle compte." };
      case "friend": return { k, go: "amis", t: `👋 ${who} ${many ? "t'ont" : "t'a"} ajouté en ami`, b: "Vous voyez maintenant les progrès l'un de l'autre." };
      case "gym": return { k, go: "amis", t: `🏋️ ${who} ${many ? "sont" : "est"} à la salle`, b: i0.n ? `${i0.n} en cours. Envoie-lui de la force !` : "Envoie-lui de la force !" };
      default: return { k, go: "amis", t: "🔔 Notifications activées", b: "Sans spam : 3 max par jour, jamais entre 22 h et 8 h, et tu choisis lesquelles." };
    }
  });
  const top = parts[0], more = parts.slice(1, 4).map((p) => p.t);
  return { title: top.t, body: [top.b, ...more].join("\n"), go: top.go, tag: `gt-${top.k}`, badge, kinds: parts.map((p) => p.k) };
}

/* ---------- Envoi ---------- */
export async function sendOne(sub: Sub, msg: ReturnType<typeof compose>, keys: { pub: string; priv: JsonWebKey }) {
  const base = sub.app && /^https:\/\//.test(sub.app) ? sub.app : APP;
  const url = `${base.split("?")[0]}?go=${msg.go}`;
  const n: Record<string, unknown> = { title: msg.title, body: msg.body, navigate: url, tag: msg.tag, lang: "fr", dir: "ltr", silent: false };
  if (msg.badge > 0) n.app_badge = String(Math.min(99, msg.badge));
  const body = await encrypt(te.encode(JSON.stringify({ web_push: 8030, notification: n })), sub.p256dh, sub.auth);
  const ttl = msg.kinds.includes("test") ? 600 : msg.kinds.some((k) => k === "remind" || k === "pk") ? 7200 : 43200;
  const r = await fetch(sub.endpoint, {
    method: "POST",
    headers: { TTL: String(ttl), Urgency: "normal", "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", Authorization: await vapidAuth(sub.endpoint, keys) },
    body,
  });
  const txt = r.ok ? "" : (await r.text()).slice(0, 200);
  if (!r.ok) console.error("push", r.status, new URL(sub.endpoint).host, txt);
  return r.status;
}

/* ---------- Le passage ---------- */
async function rpc(name: string, args: Record<string, unknown>) {
  const url = Deno.env.get("SUPABASE_URL")!, service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const r = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    // les nouvelles clés secrètes (sb_secret_…) ne sont pas des JWT : on ne les met que dans « apikey »
    headers: { apikey: service, ...(service.startsWith("eyJ") ? { Authorization: `Bearer ${service}` } : {}), "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${name} ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

async function run(tok: string) {
  const work = await rpc("push_work", { p_tok: tok }) as Work | null;
  if (!work) return { status: 401, body: { error: "non" } };
  let keys = work.keys;
  if (!keys) {
    const k = await vapidKeys();
    keys = await rpc("push_set_keys", { p_tok: tok, p_pub: k.pub, p_priv: k.priv });
  }
  const P = plan(work);
  const gone: string[] = [], fail: string[] = [], ok: string[] = [], sends: { owner: string; kinds: string[] }[] = [];
  for (const m of P.msgs) {
    const msg = compose(m.items, m.badge);
    let any = false;
    for (const s of m.subs) {
      try {
        const st = await sendOne(s, msg, keys!);
        if (st === 404 || st === 410) gone.push(s.endpoint);
        else if (st >= 200 && st < 300) { ok.push(s.endpoint); any = true; }
        else fail.push(s.endpoint);
      } catch (e) { console.error("push", String(e).slice(0, 200)); fail.push(s.endpoint); }
    }
    if (any) sends.push({ owner: m.owner, kinds: msg.kinds });
  }
  await rpc("push_done", { p_tok: tok, p: { events: P.events, add: P.add, sends, gone, fail, ok } });
  return { status: 200, body: { msgs: P.msgs.length, sent: sends.length, gone: gone.length, fail: fail.length } };
}

if (typeof Deno !== "undefined" && typeof Deno.serve === "function") {
  Deno.serve(async (req) => {
    try {
      const r = await run(req.headers.get("x-push-tok") || "");
      return new Response(JSON.stringify(r.body), { status: r.status, headers: { "Content-Type": "application/json" } });
    } catch (e) {
      console.error("push", String(e).slice(0, 300));
      return new Response(JSON.stringify({ error: "erreur" }), { status: 500, headers: { "Content-Type": "application/json" } });
    }
  });
}
