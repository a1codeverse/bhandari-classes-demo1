const cloudinary = require("cloudinary").v2;
const { getEnv, requireAdmin, readBody } = require("../../lib/admin-auth");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (!requireAdmin(req, res)) return;

  try {
    const body = readBody(req);
    const publicId = String(body.publicId || "");
    const resourceType = body.resourceType === "image" ? "image" : "video";
    const allowedPrefix = resourceType === "video"
      ? "bhandari-classes/lessons/"
      : "bhandari-classes/site-media/";

    if (!publicId.startsWith(allowedPrefix)) {
      return res.status(400).json({ error: "Asset is outside the Bhandari media folders." });
    }

    cloudinary.config({
      cloud_name: getEnv("CLOUDINARY_CLOUD_NAME"),
      api_key: getEnv("CLOUDINARY_API_KEY"),
      api_secret: getEnv("CLOUDINARY_API_SECRET"),
      secure: true
    });

    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
      type: "authenticated",
      invalidate: true
    });

    if (result.result !== "ok" && result.result !== "not found") {
      return res.status(502).json({ error: "Cloudinary could not delete the asset." });
    }
    return res.status(200).json({ success: true, result: result.result });
  } catch (error) {
    return res.status(502).json({ error: error.message || "Asset deletion failed." });
  }
};
