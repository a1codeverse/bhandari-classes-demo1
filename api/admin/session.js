const {
  getEnv,
  safeEqual,
  createSessionCookie,
  clearSessionCookie,
  isAdmin,
  readBody
} = require("../../lib/admin-auth");

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method === "GET") {
    return res.status(200).json({ authenticated: isAdmin(req) });
  }

  if (req.method === "DELETE") {
    res.setHeader("Set-Cookie", clearSessionCookie());
    return res.status(200).json({ success: true });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const password = String(readBody(req).password || "");
    const expected = getEnv("ADMIN_PANEL_PASSWORD");

    if (!password || !safeEqual(password, expected)) {
      return res.status(401).json({ error: "Incorrect password." });
    }

    res.setHeader("Set-Cookie", createSessionCookie());
    return res.status(200).json({ success: true });
  } catch (error) {
    return res.status(503).json({ error: error.message || "Faculty sign-in is not configured." });
  }
};
