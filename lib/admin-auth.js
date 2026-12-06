const crypto = require("node:crypto");

const COOKIE_NAME = "bc_faculty_session";
const SESSION_SECONDS = 60 * 60 * 8;

function getEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  if (name === "SESSION_SECRET" && value.length < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 characters.");
  }
  return value;
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function sign(value) {
  return crypto.createHmac("sha256", getEnv("SESSION_SECRET")).update(value).digest("hex");
}

function createSessionCookie() {
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const value = `${expires}.${sign(String(expires))}`;
  return `${COOKIE_NAME}=${value}; HttpOnly; Secure; SameSite=Strict; Path=/api/admin; Max-Age=${SESSION_SECONDS}`;
}

function clearSessionCookie() {
  return `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=Strict; Path=/api/admin; Max-Age=0`;
}

function readCookie(req, name) {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return decodeURIComponent(part.slice(index + 1).trim());
  }
  return "";
}

function isAdmin(req) {
  try {
    getEnv("ADMIN_PANEL_PASSWORD");
    const [expires, signature] = readCookie(req, COOKIE_NAME).split(".");
    if (!expires || !signature || !/^\d+$/.test(expires)) return false;
    if (Number(expires) <= Math.floor(Date.now() / 1000)) return false;
    return safeEqual(signature, sign(expires));
  } catch {
    return false;
  }
}

function requireAdmin(req, res) {
  if (isAdmin(req)) return true;
  res.status(401).json({ error: "Faculty session expired. Please sign in again." });
  return false;
}

function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

module.exports = {
  COOKIE_NAME,
  SESSION_SECONDS,
  getEnv,
  safeEqual,
  createSessionCookie,
  clearSessionCookie,
  isAdmin,
  requireAdmin,
  readBody
};
