// Watchtower : widget pour l'app Scriptable (iPhone).
// Ce script ne contient aucun code ni aucune donnée. Au premier lancement, il demande ton code
// d'accès et le garde dans le trousseau de l'iPhone. Il lit seulement le résumé, sans données client.
// Champ "Parameter" du widget : écris test pour inclure les ventes test.

const API = "https://aventicum-quest-api.vollenweiderbjorn.workers.dev/watchtower/summary";
const APP = "https://watchtower.aventicumquest.ch/";
const KEY = "watchtower-code", SAVED = "watchtower-resume";
const GREEN = new Color("#122b1e"), GOLD = new Color("#d5ab4e"), SOFT = new Color("#c3d2c8"), WHITE = Color.white();
const STATE = {
  ok: ["Tout va bien", "checkmark.circle.fill", new Color("#7fdc9f")],
  surveiller: ["À surveiller", "exclamationmark.circle.fill", new Color("#f0ac45")],
  probleme: ["Problème", "xmark.circle.fill", new Color("#ff8378")],
  inconnu: ["État inconnu", "clock.fill", new Color("#c3d2c8")],
};
const tests = String(args.widgetParameter || "").trim().toLowerCase() === "test";
let family = config.widgetFamily;

/* ---------- données ---------- */
async function load(code) {
  const r = new Request(API + (tests ? "?test=1" : ""));
  r.headers = { Authorization: "Bearer " + encodeURIComponent(code) };
  r.timeoutInterval = 12;
  const d = await r.loadJSON();
  const status = r.response.statusCode;
  if (status === 200 && d && d.periodes) return d;
  const e = new Error((d && d.error) || "Erreur " + status);
  e.status = status;
  throw e;
}
// Renvoie { d: résumé, live: vrai si reçu à l'instant, error: message court }
async function read() {
  if (!Keychain.contains(KEY)) return { d: null, error: "Ouvre Scriptable et lance Watchtower" };
  const slot = SAVED + (tests ? "-test" : "");
  try {
    const d = await load(Keychain.get(KEY));
    Keychain.set(slot, JSON.stringify(d));
    return { d, live: true };
  } catch (e) {
    if (e.status === 401) return { d: null, error: "Code refusé. Lance Watchtower dans Scriptable" };
    let d = null;
    if (Keychain.contains(slot)) { try { d = JSON.parse(Keychain.get(slot)); } catch (_) {} }
    return { d, live: false, error: e.status ? "Serveur indisponible" : "Pas de réseau" };
  }
}

/* ---------- textes ---------- */
const fmt = (f) => { const x = new DateFormatter(); x.locale = "fr_CH"; x.dateFormat = f; return x; };
const sameDay = (a, b) => fmt("yyyyMMdd").string(a) === fmt("yyyyMMdd").string(b);
const hour = (iso) => { const t = new Date(iso); return sameDay(t, new Date()) ? fmt("HH:mm").string(t) : fmt("d MMM, HH:mm").string(t); };
const chf = (c) => {
  const whole = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+$)/g, "’");
  return "CHF " + whole + (c % 100 ? "." + String(c % 100).padStart(2, "0") : "");
};
const many = (n, w) => n + " " + w + (n > 1 ? "s" : "");
// des données d'hier ne doivent jamais passer pour celles d'aujourd'hui
const current = (r) => r.live || (r.d && sameDay(new Date(r.d.generatedAt), new Date()));
// sans données fraîches, l'état affiché n'est plus certain après 30 minutes
function stateOf(r) {
  const old = Date.now() - new Date(r.d.generatedAt).getTime() > 30 * 60e3;
  return STATE[!r.live && old ? "inconnu" : r.d.etat] || STATE.inconnu;
}
const updated = (r) => (r.live ? "Mis à jour à " : r.error + ", données : ") + hour(r.d.generatedAt);
const lastSale = (d) => d.activite.find((a) => a.type === "vente");

/* ---------- dessin ---------- */
function text(box, s, size, weight, color, lines = 1) {
  const t = box.addText(String(s));
  t.font = { bold: Font.boldSystemFont, semi: Font.semiboldSystemFont, normal: Font.systemFont }[weight](size);
  if (color) t.textColor = color;
  t.lineLimit = lines;
  t.minimumScaleFactor = 0.6;
  return t;
}
function icon(box, name, size, color) {
  const i = box.addImage(SFSymbol.named(name).image);
  i.imageSize = new Size(size, size);
  if (color) i.tintColor = color;
}
function column(box) { const s = box.addStack(); s.layoutVertically(); return s; }
function header(w, r) {
  const [label, symbol, color] = stateOf(r), s = w.addStack();
  s.centerAlignContent();
  icon(s, symbol, 17, color);
  s.addSpacer(6);
  text(s, label, 15, "bold", WHITE);
  s.addSpacer();
  if (family !== "small") icon(s, "building.columns.fill", 18, GOLD);
}
function today(box, r, size) {
  const n = current(r) ? r.d.periodes.jour.ventes : null;
  text(box, n === null ? "–" : n, size, "bold", WHITE);
  text(box, (n > 1 ? "ventes" : "vente") + " aujourd'hui", 13, "normal", SOFT);
}
function month(box, r) {
  text(box, chf(r.d.periodes.mois.montant), 19, "bold", WHITE);
  text(box, "en " + fmt("MMMM").string(new Date(r.d.generatedAt)), 13, "normal", SOFT);
}
function chart(values, width, height) {
  const c = new DrawContext(), gap = 8, w = (width - gap * (values.length - 1)) / values.length, max = Math.max(1, ...values);
  c.size = new Size(width, height); c.opaque = false; c.respectScreenScale = true;
  values.forEach((v, i) => {
    const h = v ? Math.max(4, (v / max) * height) : 2, p = new Path();
    p.addRoundedRect(new Rect(i * (w + gap), height - h, w, h), v ? 3 : 0, v ? 3 : 0);
    c.addPath(p); c.setFillColor(v ? GOLD : new Color("#3d5a49")); c.fillPath();
  });
  return c.getImage();
}
const alertOf = (r) => (r.live ? r.d.attention.find((a) => a.niveau !== "info") : null);

function home(r) {
  const w = new ListWidget();
  w.backgroundColor = GREEN;
  w.url = APP;
  w.setPadding(15, 15, 13, 15);
  if (!r.d) {
    text(w, "Watchtower", 15, "bold", GOLD);
    w.addSpacer(8);
    text(w, r.error, 14, "normal", WHITE, 4);
    return w;
  }
  const d = r.d, al = alertOf(r), sale = lastSale(d);
  header(w, r);
  if (family === "small") {
    w.addSpacer();
    today(w, r, 38);
    w.addSpacer();
    text(w, al ? al.titre : (r.live ? "" : "Hors réseau, ") + hour(d.generatedAt), 12, "normal", al ? WHITE : SOFT);
    return w;
  }
  w.addSpacer(family === "large" ? 16 : 10);
  const row = w.addStack(), a = column(row);
  today(a, r, 38);
  row.addSpacer();
  const b = column(row);
  month(b, r);
  if (family === "large") {
    w.addSpacer(16);
    const img = w.addImage(chart(d.semaine.map((x) => x.montant), 300, 90));
    img.imageSize = new Size(300, 90);
    w.addSpacer(6);
    const ax = w.addStack(), sum = d.semaine.reduce((s, x) => s + x.montant, 0);
    text(ax, "7 jours", 13, "normal", SOFT);
    ax.addSpacer();
    text(ax, chf(sum), 13, "normal", SOFT);
    w.addSpacer(12);
    text(w, al ? "Attention" : "Dernière vente", 13, "normal", SOFT);
    text(w, al ? al.titre : sale ? `${sale.texte}, ${chf(sale.montant)}, ${hour(sale.quand)}` : "Aucune pour l'instant", 14, "semi", WHITE, 2);
  } else {
    w.addSpacer(8);
    text(w, al ? al.titre : sale ? `${sale.texte}, ${chf(sale.montant)}, ${hour(sale.quand)}` : "Aucune vente pour l'instant", 13, "semi", WHITE);
  }
  w.addSpacer();
  text(w, updated(r), 12, "normal", SOFT);
  return w;
}
// Écran verrouillé : iOS impose une seule couleur
function lockScreen(r) {
  const w = new ListWidget(), n = r.d && current(r) ? r.d.periodes.jour.ventes : null;
  w.url = APP;
  if (family === "accessoryInline") {
    text(w, !r.d ? "Watchtower à configurer" : `${stateOf(r)[0]}, ${n === null ? "données du " + hour(r.d.generatedAt) : many(n, "vente")}`, 14, "normal");
    return w;
  }
  w.addAccessoryWidgetBackground = true;
  if (family === "accessoryCircular") {
    const s = column(w), l1 = s.addStack(), l2 = s.addStack();
    [l1, l2].forEach((l) => l.addSpacer());
    if (r.d && stateOf(r) !== STATE.ok) icon(l1, stateOf(r)[1], 20); else text(l1, n === null ? "–" : n, 24, "bold");
    text(l2, n === null ? "Watch" : (stateOf(r) !== STATE.ok ? n + " " : "") + (n > 1 ? "ventes" : "vente"), 11, "normal");
    [l1, l2].forEach((l) => l.addSpacer());
    return w;
  }
  w.setPadding(6, 10, 6, 10);
  if (!r.d) { text(w, "Watchtower", 14, "bold"); text(w, r.error, 12, "normal", null, 2); return w; }
  const s = w.addStack();
  s.centerAlignContent(); icon(s, stateOf(r)[1], 14); s.addSpacer(4); text(s, stateOf(r)[0], 14, "bold");
  text(w, n === null ? "Pas de données aujourd'hui" : `${many(n, "vente")}, ${chf(r.d.periodes.jour.montant)}`, 13, "normal");
  text(w, (r.live ? "à " : "données : ") + hour(r.d.generatedAt), 12, "normal");
  return w;
}

/* ---------- premier lancement, dans l'app Scriptable ---------- */
async function setup(message) {
  const a = new Alert();
  a.title = "Watchtower";
  a.message = message;
  a.addSecureTextField("Code d'accès");
  a.addAction("Enregistrer");
  a.addCancelAction("Annuler");
  if ((await a.presentAlert()) < 0) return false;
  const code = a.textFieldValue(0).trim();
  if (!code) return setup("Le code est vide. Réessaie.");
  try { await load(code); } catch (e) { return setup(e.status ? e.message : "Pas de réseau. Réessaie."); }
  Keychain.set(KEY, code);
  return true;
}
async function menu() {
  const a = new Alert();
  a.title = "Watchtower";
  a.message = "Le code est enregistré. Tu peux ajouter le widget.";
  ["Aperçu petit", "Aperçu moyen", "Aperçu grand", "Changer le code"].forEach((x) => a.addAction(x));
  a.addDestructiveAction("Effacer le code");
  a.addCancelAction("Fermer");
  return a.presentSheet();
}

if (config.runsInWidget) {
  const r = await read();
  const w = String(family).startsWith("accessory") ? lockScreen(r) : home(r);
  w.refreshAfterDate = new Date(Date.now() + 15 * 60e3);
  Script.setWidget(w);
} else {
  let ok = Keychain.contains(KEY) || (await setup("Entre ton code d'accès. Il reste dans le trousseau de cet iPhone."));
  while (ok) {
    const c = await menu();
    if (c === 3) { await setup("Entre le nouveau code."); continue; }
    if (c === 4) { [KEY, SAVED, SAVED + "-test"].forEach((k) => Keychain.contains(k) && Keychain.remove(k)); break; }
    if (c < 0) break;
    family = ["small", "medium", "large"][c];
    const w = home(await read());
    await [w.presentSmall, w.presentMedium, w.presentLarge][c].call(w);
  }
}
Script.complete();
