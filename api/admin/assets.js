const cloudinary = require("cloudinary").v2;
const { getEnv, requireAdmin } = require("../../lib/admin-auth");

function configureCloudinary() {
  cloudinary.config({
    cloud_name: getEnv("CLOUDINARY_CLOUD_NAME"),
    api_key: getEnv("CLOUDINARY_API_KEY"),
    api_secret: getEnv("CLOUDINARY_API_SECRET"),
    secure: true
  });
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (!requireAdmin(req, res)) return;

  try {
    configureCloudinary();
    const resourceType = req.query.resourceType === "image" ? "image" : "video";
    const prefix = resourceType === "video"
      ? "bhandari-classes/lessons/"
      : "bhandari-classes/site-media/";

    const result = await cloudinary.api.resources({
      resource_type: resourceType,
      type: "authenticated",
      prefix,
      max_results: 100
    });

    const assets = (result.resources || []).map(asset => ({
      publicId: asset.public_id,
      resourceType: asset.resource_type,
      format: asset.format,
      bytes: asset.bytes,
      duration: asset.duration || null,
      width: asset.width || null,
      height: asset.height || null,
      createdAt: asset.created_at
    }));

    return res.status(200).json({ assets });
  } catch (error) {
    return res.status(502).json({ error: error.message || "Could not load Cloudinary assets." });
  }
};
