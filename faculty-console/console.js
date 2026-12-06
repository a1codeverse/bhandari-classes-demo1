(() => {
  const $ = selector => document.querySelector(selector);
  const loginView = $("#loginView");
  const workspace = $("#workspace");
  const loginStatus = $("#loginStatus");
  const uploadStatus = $("#uploadStatus");
  const assetStatus = $("#assetStatus");
  let activeKind = "video";

  function message(el, text, kind = "") {
    el.textContent = text;
    el.className = "status" + (kind ? " " + kind : "");
  }

  function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function showWorkspace(visible) {
    loginView.classList.toggle("hidden", visible);
    workspace.classList.toggle("hidden", !visible);
    $("#logout").classList.toggle("hidden", !visible);
  }

  async function request(url, options = {}) {
    const response = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Request failed.");
    return data;
  }

  async function checkSession() {
    try {
      const data = await request("/api/admin/session");
      showWorkspace(Boolean(data.authenticated));
      if (data.authenticated) await loadAssets();
    } catch {
      showWorkspace(false);
    }
  }

  $("#loginForm").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;
    message(loginStatus, "Signing in…");
    try {
      await request("/api/admin/session", {
        method: "POST",
        body: JSON.stringify({ password: $("#password").value })
      });
      $("#password").value = "";
      message(loginStatus, "");
      showWorkspace(true);
      await loadAssets();
    } catch (error) {
      message(loginStatus, error.message, "error");
    } finally {
      button.disabled = false;
    }
  });

  $("#logout").addEventListener("click", async () => {
    try { await request("/api/admin/session", { method: "DELETE" }); } catch {}
    showWorkspace(false);
    message(loginStatus, "You have signed out.", "ok");
  });

  $("#mediaType").addEventListener("change", () => {
    const isVideo = $("#mediaType").value === "video";
    $("#mediaFile").accept = isVideo ? "video/*" : "image/*";
  });

  document.querySelectorAll("[data-kind]").forEach(button => {
    button.addEventListener("click", () => {
      activeKind = button.dataset.kind;
      document.querySelectorAll("[data-kind]").forEach(item => item.classList.toggle("active", item === button));
      loadAssets();
    });
  });

  $("#refresh").addEventListener("click", loadAssets);

  function uploadToCloudinary(file, details, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(details.cloudName)}/${details.resourceType}/upload`;
      const form = new FormData();
      form.append("file", file);
      form.append("api_key", details.apiKey);
      Object.entries(details.params).forEach(([key, value]) => form.append(key, String(value)));
      form.append("signature", details.signature);

      xhr.open("POST", endpoint);
      xhr.upload.onprogress = event => {
        if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
      };
      xhr.onload = () => {
        let data = {};
        try { data = JSON.parse(xhr.responseText); } catch {}
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(data.error?.message || `Cloudinary upload failed (${xhr.status}).`));
      };
      xhr.onerror = () => reject(new Error("Network error during upload."));
      xhr.send(form);
    });
  }

  $("#uploadBtn").addEventListener("click", async () => {
    const file = $("#mediaFile").files[0];
    const kind = $("#mediaType").value;
    const title = $("#mediaTitle").value.trim() || file?.name || "lesson";
    if (!file) {
      message(uploadStatus, "Please choose a file first.", "error");
      return;
    }
    if (kind === "video" && !file.type.startsWith("video/")) {
      message(uploadStatus, "Please select a video file.", "error");
      return;
    }
    if (kind === "image" && !file.type.startsWith("image/")) {
      message(uploadStatus, "Please select an image file.", "error");
      return;
    }

    const button = $("#uploadBtn");
    button.disabled = true;
    $("#progressBar").style.width = "0%";
    $("#progressText").textContent = "Preparing secure upload…";
    message(uploadStatus, "Requesting a one-time upload signature…");

    try {
      const signed = await request("/api/admin/cloudinary-signature", {
        method: "POST",
        body: JSON.stringify({ resourceType: kind, fileName: title })
      });
      await uploadToCloudinary(file, signed, percent => {
        $("#progressBar").style.width = percent + "%";
        $("#progressText").textContent = `Uploading: ${percent}%`;
      });
      $("#progressText").textContent = "Upload complete.";
      $("#mediaFile").value = "";
      $("#mediaTitle").value = "";
      message(uploadStatus, "File securely uploaded to Cloudinary.", "ok");
      await loadAssets();
    } catch (error) {
      message(uploadStatus, error.message, "error");
      $("#progressText").textContent = "Upload did not complete.";
    } finally {
      button.disabled = false;
    }
  });

  function formatBytes(bytes = 0) {
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  async function loadAssets() {
    message(assetStatus, "Loading…");
    $("#assetList").innerHTML = '<div class="empty">Loading media assets…</div>';
    try {
      const data = await request(`/api/admin/assets?resourceType=${encodeURIComponent(activeKind)}`);
      if (!data.assets?.length) {
        $("#assetList").innerHTML = '<div class="empty">No uploaded assets in this folder yet.</div>';
      } else {
        $("#assetList").innerHTML = data.assets.map(asset => {
          const title = asset.publicId.split("/").pop();
          const details = [asset.format?.toUpperCase(), formatBytes(asset.bytes), asset.duration ? Math.round(asset.duration) + " sec" : ""].filter(Boolean).join(" · ");
          return `<article class="asset">
            <div><strong>${escapeHtml(title)}</strong><small>${escapeHtml(details)}</small></div>
            <button class="btn danger" data-delete="${escapeHtml(asset.publicId)}">Delete</button>
          </article>`;
        }).join("");
        document.querySelectorAll("[data-delete]").forEach(button => {
          button.addEventListener("click", () => deleteAsset(button.dataset.delete));
        });
      }
      message(assetStatus, `${data.assets.length} asset(s) loaded.`, "ok");
    } catch (error) {
      $("#assetList").innerHTML = '<div class="empty">Could not load assets.</div>';
      message(assetStatus, error.message, "error");
    }
  }

  async function deleteAsset(publicId) {
    if (!window.confirm("Delete this media asset from Cloudinary?")) return;
    try {
      await request("/api/admin/delete-asset", {
        method: "POST",
        body: JSON.stringify({ publicId, resourceType: activeKind })
      });
      message(assetStatus, "Asset deleted.", "ok");
      await loadAssets();
    } catch (error) {
      message(assetStatus, error.message, "error");
    }
  }

  checkSession();
})();
