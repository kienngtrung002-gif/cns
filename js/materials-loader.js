/**
 * BỘ TỰ ĐỘNG NẠP TÀI LIỆU TỪ THƯ MỤC tai-lieu-hoc-tap/
 * Tầng 1: Đọc chỉ mục tĩnh `data/materials.json` (tự tạo bởi GitHub Actions).
 * Tầng 2: Tự động đồng bộ qua GitHub Contents API (cache 10 phút) khi chạy trên GitHub Pages.
 */
(function () {
  const CFG = window.PORTFOLIO_CONFIG || {};
  const ROOT_FOLDER = CFG.materialsRoot || "tai-lieu-hoc-tap";
  const INDEX_JSON = CFG.materialsIndexJson || "data/materials.json";
  const FOLDER_LABELS = CFG.folderLabels || {};

  function detectGitHubInfo() {
    let user = CFG.githubUser;
    let repo = CFG.githubRepo;
    const host = window.location.hostname;
    const pathParts = window.location.pathname.split("/").filter(Boolean);

    if ((!user || user === "AUTO") && host.endsWith(".github.io")) {
      user = host.replace(".github.io", "");
    }
    if (!repo || repo === "AUTO") {
      if (host.endsWith(".github.io")) {
        if (pathParts.length > 0 && !pathParts[0].endsWith(".html")) {
          repo = pathParts[0];
        } else {
          repo = host;
        }
      }
    }
    return {
      user: user && user !== "AUTO" ? user : "",
      repo: repo && repo !== "AUTO" ? repo : ""
    };
  }

  function encodeRelativePath(path) {
    return "./" + path.split("/").map(encodeURIComponent).join("/");
  }

  function getFileExt(name) {
    const idx = name.lastIndexOf(".");
    return idx >= 0 ? name.slice(idx + 1).toLowerCase() : "";
  }

  function getFileType(name) {
    const ext = getFileExt(name);
    if (["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(ext)) return "image";
    if (ext === "pdf") return "pdf";
    if (["mp4", "webm", "mov"].includes(ext)) return "video";
    if (["doc", "docx", "ppt", "pptx", "xls", "xlsx"].includes(ext)) return "office";
    if (["txt", "md", "csv", "json"].includes(ext)) return "text";
    return "other";
  }

  function getFileBadge(name) {
    const ext = getFileExt(name).toUpperCase() || "FILE";
    return `<span class="file-count">${ext}</span>`;
  }

  function formatSize(bytes) {
    if (!bytes || isNaN(bytes)) return "";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  function buildViewUrl(file) {
    const rel = encodeRelativePath(file.path);
    const type = getFileType(file.name);
    if (type === "office" && window.location.protocol.startsWith("http")) {
      const absUrl = new URL(rel, window.location.href).href;
      return `https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(absUrl)}`;
    }
    return rel;
  }

  async function loadFromStaticJson() {
    const res = await fetch(`./${INDEX_JSON}?t=${Math.floor(Date.now() / 60000)}`);
    if (!res.ok) throw new Error("Không tìm thấy data/materials.json");
    const payload = await res.json();
    if (!payload || !Array.isArray(payload.folders)) throw new Error("Định dạng JSON không hợp lệ");
    return { source: "index", generatedAt: payload.generated_at || "", folders: payload.folders };
  }

  async function fetchGitHubDir(user, repo, path) {
    const url = `https://api.github.com/repos/${user}/${repo}/contents/${path}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`GitHub API lỗi ${res.status}`);
    return res.json();
  }

  async function loadFromGitHubApi() {
    const { user, repo } = detectGitHubInfo();
    if (!user || !repo) throw new Error("Chưa xác định GitHub User/Repo");

    const cacheKey = `gh_editorial_materials_${user}_${repo}`;
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Date.now() - parsed.time < 10 * 60 * 1000) {
        return { source: "github-api-cache", folders: parsed.folders };
      }
    }

    const rootItems = await fetchGitHubDir(user, repo, ROOT_FOLDER);
    const dirs = rootItems.filter((item) => item.type === "dir").sort((a, b) => a.name.localeCompare(b.name));
    const looseFiles = rootItems
      .filter((item) => item.type === "file" && !item.name.startsWith("."))
      .map((f) => ({ name: f.name, path: f.path, size: f.size }));

    const folders = await Promise.all(
      dirs.map(async (dir) => {
        const items = await fetchGitHubDir(user, repo, dir.path);
        return {
          folder: dir.name,
          title: FOLDER_LABELS[dir.name] || dir.name,
          files: items
            .filter((f) => f.type === "file" && !f.name.startsWith("."))
            .map((f) => ({ name: f.name, path: f.path, size: f.size }))
            .sort((a, b) => a.name.localeCompare(b.name))
        };
      })
    );

    if (looseFiles.length > 0) {
      folders.unshift({ folder: "_root", title: "Tài liệu chung", files: looseFiles });
    }

    sessionStorage.setItem(cacheKey, JSON.stringify({ time: Date.now(), folders }));
    return { source: "github-api", folders };
  }

  async function getAllMaterials() {
    let staticData = null;
    try {
      staticData = await loadFromStaticJson();
    } catch (_) {
      staticData = null;
    }

    const { user, repo } = detectGitHubInfo();
    if (user && repo) {
      try {
        const apiData = await loadFromGitHubApi();
        if (apiData && apiData.folders.length > 0) return apiData;
      } catch (_) {}
    }

    if (staticData) return staticData;
    return {
      source: "empty",
      folders: Object.keys(FOLDER_LABELS).map((folder) => ({
        folder,
        title: FOLDER_LABELS[folder],
        files: []
      }))
    };
  }

  function renderFileRow(file) {
    const viewUrl = buildViewUrl(file);
    const downloadUrl = encodeRelativePath(file.path);
    const type = getFileType(file.name);
    const canModal = ["image", "pdf", "video", "office", "text"].includes(type);
    const safeName = file.name.replace(/"/g, "&quot;");

    const previewBtn = canModal
      ? `<button type="button" class="btn-xs btn-xs-primary" data-preview-title="${safeName}" data-preview-url="${viewUrl}" data-preview-type="${type}">Xem tài liệu</button>`
      : `<a class="btn-xs btn-xs-primary" href="${viewUrl}" target="_blank" rel="noopener">Mở</a>`;

    return `
      <li class="file-item">
        <div class="file-info">
          ${getFileBadge(file.name)}
          <span class="file-name">${file.name}</span>
          ${file.size ? `<span class="file-meta">${formatSize(file.size)}</span>` : ""}
        </div>
        <div class="file-actions">
          ${previewBtn}
          <a class="btn-xs" href="${downloadUrl}" download="${safeName}">Tải xuống</a>
        </div>
      </li>
    `;
  }

  function attachPreviewListeners(container) {
    container.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-preview-url]");
      if (!btn) return;
      const title = btn.getAttribute("data-preview-title");
      const url = btn.getAttribute("data-preview-url");
      const type = btn.getAttribute("data-preview-type");
      if (window.openPreviewModal) {
        window.openPreviewModal(title, url, type);
      } else {
        window.open(url, "_blank", "noopener");
      }
    });
  }

  async function initMaterialsLibrary() {
    const container = document.getElementById("materialsLibraryContainer");
    if (!container) return;

    const searchInput = document.getElementById("materialsSearch");
    const folderFilter = document.getElementById("materialsFolderFilter");
    const statsEl = document.getElementById("materialsStats");

    const data = await getAllMaterials();
    const allFolders = data.folders.map((g) => ({
      ...g,
      title: FOLDER_LABELS[g.folder] || g.title || g.folder
    }));

    if (folderFilter) {
      allFolders.forEach((g) => {
        const opt = document.createElement("option");
        opt.value = g.folder;
        opt.textContent = g.title;
        folderFilter.appendChild(opt);
      });
    }

    function render() {
      const q = (searchInput ? searchInput.value : "").trim().toLowerCase();
      const selectedFolder = folderFilter ? folderFilter.value : "ALL";

      let totalFiles = 0;
      const html = allFolders
        .filter((g) => selectedFolder === "ALL" || g.folder === selectedFolder)
        .map((g) => {
          const matched = g.files.filter((f) => !q || f.name.toLowerCase().includes(q));
          totalFiles += matched.length;
          if (q && matched.length === 0) return "";

          const listHtml =
            matched.length === 0
              ? `<li class="empty-state">Chưa có tư liệu trong thư mục <code>${ROOT_FOLDER}/${g.folder}/</code>.</li>`
              : matched.map(renderFileRow).join("");

          return `
            <div class="folder-group">
              <div class="folder-head">
                <h3>${g.title}</h3>
                <span class="file-count">${matched.length} tư liệu</span>
              </div>
              <ul class="file-list">${listHtml}</ul>
            </div>
          `;
        })
        .join("");

      container.innerHTML = html || `<div class="card"><p class="empty-state">Không tìm thấy tư liệu phù hợp với từ khóa "${q}".</p></div>`;

      if (statsEl) {
        const modeLabel =
          data.source === "index"
            ? "Nguồn: Chỉ mục tĩnh tự động (data/materials.json)"
            : data.source.startsWith("github-api")
            ? "Nguồn: Đồng bộ trực tiếp qua GitHub API"
            : "Sẵn sàng đồng bộ";
        statsEl.textContent = `Tổng số tư liệu: ${totalFiles} tệp — ${modeLabel}`;
      }
    }

    render();
    attachPreviewListeners(container);
    if (searchInput) searchInput.addEventListener("input", render);
    if (folderFilter) folderFilter.addEventListener("change", render);
  }

  async function initTaskEmbeddedFolders() {
    const slots = document.querySelectorAll("[data-auto-folder]");
    if (slots.length === 0) return;

    const data = await getAllMaterials();
    const map = {};
    data.folders.forEach((g) => {
      map[g.folder] = g.files || [];
    });

    slots.forEach((slot) => {
      const folderName = slot.getAttribute("data-auto-folder");
      const files = map[folderName] || [];
      const images = files.filter((f) => getFileType(f.name) === "image");
      const docs = files.filter((f) => getFileType(f.name) !== "image");

      if (files.length === 0) {
        slot.innerHTML = `
          <div class="auto-files-title">
            <strong>Phụ lục minh chứng — <code>${ROOT_FOLDER}/${folderName}/</code></strong>
            <span class="file-count">0 tệp</span>
          </div>
          <p class="empty-state" style="margin:0;">Chưa có tư liệu đính kèm. Tải ảnh chụp màn hình hoặc tệp PDF/DOCX vào thư mục <code>${ROOT_FOLDER}/${folderName}/</code> trên GitHub để trang tự động hiển thị tại đây.</p>
        `;
        return;
      }

      const thumbsHtml =
        images.length > 0
          ? `<div class="thumb-grid">${images
              .map((img) => {
                const src = encodeRelativePath(img.path);
                const safeName = img.name.replace(/"/g, "&quot;");
                return `
                  <figure class="thumb-card" style="margin:0;" data-zoom-src="${src}" data-zoom-title="${safeName}">
                    <img src="${src}" alt="${safeName}" loading="lazy">
                    <figcaption class="thumb-caption" title="${safeName}">Hình minh họa: ${img.name}</figcaption>
                  </figure>
                `;
              })
              .join("")}</div>`
          : "";

      const docsHtml =
        docs.length > 0 ? `<ul class="file-list">${docs.map(renderFileRow).join("")}</ul>` : "";

      slot.innerHTML = `
        <div class="auto-files-title">
          <strong>Phụ lục minh chứng — <code>${ROOT_FOLDER}/${folderName}/</code></strong>
          <span class="file-count">${files.length} tệp</span>
        </div>
        ${thumbsHtml}
        ${docsHtml}
      `;
      attachPreviewListeners(slot);
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initMaterialsLibrary();
    initTaskEmbeddedFolders();
  });

  window.MaterialsLoader = { getAllMaterials };
})();
