"use strict";

/* Sales Pro server: no external packages required. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const DB_FILE = path.join(ROOT, "data.json");
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;
const sessions = new Map();

function emptyDb() {
  return { users: [], data: { products: [], sales: [], expenses: [], customers: [] } };
}
function readDb() {
  try {
    const db = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    return { ...emptyDb(), ...db, data: { ...emptyDb().data, ...(db.data || {}) } };
  } catch { return emptyDb(); }
}
function writeDb(db) {
  const temporary = `${DB_FILE}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(db, null, 2), { mode: 0o600 });
  fs.renameSync(temporary, DB_FILE);
}
function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  return `${salt}:${crypto.scryptSync(password, salt, 64).toString("hex")}`;
}
function verifyPassword(password, stored) {
  const [salt, expected] = String(stored).split(":");
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
}
function seedAdmin() {
  const db = readDb();
  if (!db.users.some(user => user.role === "admin")) {
    db.users.push({ id: crypto.randomUUID(), name: process.env.ADMIN_NAME || "مدير النظام", email: (process.env.ADMIN_EMAIL || "admin@salespro.local").toLowerCase(), passwordHash: hashPassword(process.env.ADMIN_PASSWORD || "ChangeMe!2026"), role: "admin", createdAt: new Date().toISOString() });
    writeDb(db);
    console.log("Admin created. Change the default password after first login.");
  }
}
function json(res, status, body) { res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(body)); }
function parseCookies(req) { return Object.fromEntries((req.headers.cookie || "").split(";").map(v => v.trim().split(/=(.*)/s)).filter(v => v[0]).map(([k, v]) => [k, decodeURIComponent(v || "")])); }
function currentUser(req) {
  const token = parseCookies(req).sales_pro_session;
  const session = token && sessions.get(token);
  if (!session || session.expiresAt < Date.now()) { if (token) sessions.delete(token); return null; }
  return readDb().users.find(user => user.id === session.userId) || null;
}
function publicUser(user) { return { id: user.id, name: user.name, email: user.email, role: user.role }; }
function session(res, user) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, { userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS });
  res.setHeader("Set-Cookie", `sales_pro_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_MS / 1000}`);
}
function clearSession(req, res) { const token = parseCookies(req).sales_pro_session; if (token) sessions.delete(token); res.setHeader("Set-Cookie", "sales_pro_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"); }
async function body(req) {
  let raw = "";
  for await (const chunk of req) { raw += chunk; if (raw.length > 1_000_000) throw new Error("Request too large"); }
  try { return raw ? JSON.parse(raw) : {}; } catch { throw new Error("Invalid JSON"); }
}
function requireUser(req, res) { const user = currentUser(req); if (!user) { json(res, 401, { error: "يرجى تسجيل الدخول أولًا." }); return null; } return user; }
function serveFile(res, urlPath) {
  const requested = urlPath === "/" ? "/index.html" : urlPath;
  const file = path.resolve(ROOT, `.${requested}`);
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return json(res, 404, { error: "Not found" });
  const types = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
  res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" }); fs.createReadStream(file).pipe(res);
}

seedAdmin();
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (req.method === "POST" && url.pathname === "/api/auth/register") {
      const { name, email, password } = await body(req); const cleanEmail = String(email || "").trim().toLowerCase();
      if (String(name || "").trim().length < 2 || !/^\S+@\S+\.\S+$/.test(cleanEmail) || String(password || "").length < 8) return json(res, 400, { error: "أدخل اسمًا صحيحًا وبريدًا صحيحًا وكلمة مرور من 8 أحرف على الأقل." });
      const db = readDb(); if (db.users.some(user => user.email === cleanEmail)) return json(res, 409, { error: "هذا البريد مسجل بالفعل." });
      const user = { id: crypto.randomUUID(), name: String(name).trim(), email: cleanEmail, passwordHash: hashPassword(password), role: "user", createdAt: new Date().toISOString() }; db.users.push(user); writeDb(db); session(res, user); return json(res, 201, { user: publicUser(user) });
    }
    if (req.method === "POST" && url.pathname === "/api/auth/login") {
      const { email, password } = await body(req); const user = readDb().users.find(item => item.email === String(email || "").trim().toLowerCase());
      if (!user || !verifyPassword(String(password || ""), user.passwordHash)) return json(res, 401, { error: "البريد الإلكتروني أو كلمة المرور غير صحيحة." });
      session(res, user); return json(res, 200, { user: publicUser(user) });
    }
    if (req.method === "POST" && url.pathname === "/api/auth/logout") { clearSession(req, res); return json(res, 200, { ok: true }); }
    if (req.method === "POST" && url.pathname === "/api/auth/password") {
      const user = requireUser(req, res); if (!user) return;
      const { currentPassword, newPassword } = await body(req);
      if (!verifyPassword(String(currentPassword || ""), user.passwordHash)) return json(res, 401, { error: "كلمة المرور الحالية غير صحيحة." });
      if (String(newPassword || "").length < 8) return json(res, 400, { error: "يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل." });
      const db = readDb(); const stored = db.users.find(item => item.id === user.id); stored.passwordHash = hashPassword(newPassword); writeDb(db); return json(res, 200, { ok: true });
    }
    if (req.method === "GET" && url.pathname === "/api/auth/me") { const user = currentUser(req); return json(res, 200, { user: user ? publicUser(user) : null }); }
    if (url.pathname === "/api/data") {
      const user = requireUser(req, res); if (!user) return;
      if (req.method === "GET") return json(res, 200, { data: readDb().data, readOnly: user.role !== "admin" });
      if (req.method === "PUT") {
        if (user.role !== "admin") return json(res, 403, { error: "هذه العملية متاحة للمدير فقط." });
        const incoming = await body(req); const source = incoming.data;
        if (!source || !["products", "sales", "expenses", "customers"].every(key => Array.isArray(source[key]))) return json(res, 400, { error: "بيانات غير صالحة." });
        const db = readDb(); db.data = { products: source.products, sales: source.sales, expenses: source.expenses, customers: source.customers }; writeDb(db); return json(res, 200, { ok: true });
      }
    }
    if (url.pathname.startsWith("/api/")) return json(res, 404, { error: "Not found" });
    if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { error: "Method not allowed" });
    serveFile(res, decodeURIComponent(url.pathname));
  } catch (error) { console.error(error); json(res, 400, { error: error.message || "حدث خطأ غير متوقع." }); }
}).listen(PORT, () => console.log(`Sales Pro running on http://localhost:${PORT}`));
