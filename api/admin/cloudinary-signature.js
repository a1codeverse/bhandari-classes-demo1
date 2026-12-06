const crypto = require("node:crypto");
const cloudinary = require("cloudinary").v2;
const { getEnv, requireAdmin, readBody } = require("../../lib/admin-auth");

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (!requireAdmin(req, res)) return;

  try {
    const cloudName = getEnv("CLOUDINARY_CLOUD_NAME");
    const apiKey = getEnv("CLOUDINARY_API_KEY");
    const apiSecret = getEnv("CLOUDINARY_API_SECRET");
    const body = readBody(req);
    const resourceType = body.resourceType === "image" ? "image" : "video";
    const safeName = String(body.fileName || "lesson")
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 55) || "lesson";

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = resourceType === "video"
      ? "bhandari-classes/lessons"
      : "bhandari-classes/site-media";
    const publicId = `${safeName}-${timestamp}-${crypto.randomBytes(4).toString("hex")}`;

    const paramsToSign = {
      folder,
      public_id: publicId,
      tags: "bhandari_lms,faculty_console",
      timestamp,
      type: "authenticated"
    };

    const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

    return res.status(200).json({
      cloudName,
      apiKey,
      resourceType,
      signature,
      params: paramsToSign
    });
  } catch (error) {
    return res.status(503).json({ error: error.message || "Cloudinary is not configured." });
  }
};
