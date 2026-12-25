(function () {
  const root = document.documentElement;
  const savedTheme = localStorage.getItem("portfolio_editorial_theme");
  root.setAttribute("data-theme", savedTheme || "light");

  const savedBotanical = localStorage.getItem("portfolio_botanical_fx");
  const botanicalEnabledInit = savedBotanical !== "off";
  root.setAttribute("data-botanical", botanicalEnabledInit ? "on" : "off");

  function updateThemeButton(btn) {
    if (!btn) return;
    const isDark = root.getAttribute("data-theme") === "dark";
    btn.innerHTML = isDark ? "☀ Giao diện sáng" : "☾ Giao diện tối";
    btn.setAttribute("aria-label", isDark ? "Chuyển giao diện sáng" : "Chuyển giao diện tối");
  }

  function updateBotanicalButton(btn) {
    if (!btn) return;
    const isOn = root.getAttribute("data-botanical") === "on";
    btn.innerHTML = isOn ? "✿ Hoa lá: Bật" : "✿ Hoa lá: Tắt";
    btn.setAttribute("aria-pressed", String(isOn));
  }

  function initBotanicalLayer() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (document.getElementById("botanicalLayer")) return;

    const layer = document.createElement("div");
    layer.id = "botanicalLayer";
    layer.className = "botanical-layer";
    layer.setAttribute("aria-hidden", "true");

    const leafSvgs = [
      `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M20 4C11 4 5 10 4 20c10-1 16-7 16-16Z" fill="currentColor" opacity="0.65"/><path d="M4 20L16 8" stroke="currentColor" stroke-width="1.2" opacity="0.85"/></svg>`,
      `<svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 2c2 4 6 6 6 10a6 6 0 1 1-12 0c0-4 4-6 6-10Z" fill="currentColor" opacity="0.55"/></svg>`,
      `<svg viewBox="0 0 24 24" width="15" height="15"><g fill="currentColor" opacity="0.6"><ellipse cx="12" cy="6" rx="2.6" ry="4.6"/><ellipse cx="12" cy="18" rx="2.6" ry="4.6"/><ellipse cx="6" cy="12" rx="4.6" ry="2.6"/><ellipse cx="18" cy="12" rx="4.6" ry="2.6"/><circle cx="12" cy="12" r="2.2" opacity="0.9"/></g></svg>`
    ];

    const colors = ["var(--botanical-green)", "var(--botanical-sage)", "var(--botanical-gold)", "var(--botanical-rose)"];
    const count = 10;

    for (let i = 0; i < count; i++) {
      const mote = document.createElement("span");
      mote.className = "botanical-mote";
      mote.innerHTML = leafSvgs[i % leafSvgs.length];
      mote.style.left = (6 + i * 9.2 + (i % 3) * 1.8) + "%";
      mote.style.color = colors[i % colors.length];
      mote.style.animationDuration = (15 + (i % 5) * 4) + "s";
      mote.style.animationDelay = (-i * 2.4) + "s";
      mote.style.setProperty("--drift", (i % 2 === 0 ? 1 : -1) * (24 + (i % 4) * 14) + "px");
      layer.appendChild(mote);
    }

    document.body.appendChild(layer);
  }

  function initScrollReveal() {
    if (!("IntersectionObserver" in window)) return;
    const targets = document.querySelectorAll(".card, .task-card, .folder-group, .profile-card");
    if (targets.length === 0) return;

    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );

    targets.forEach((el) => {
      el.classList.add("reveal-item");
      obs.observe(el);
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const themeBtn = document.getElementById("themeToggle");
    updateThemeButton(themeBtn);
    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
        root.setAttribute("data-theme", next);
        localStorage.setItem("portfolio_editorial_theme", next);
        updateThemeButton(themeBtn);
      });
    }

    const botBtn = document.getElementById("botanicalToggle");
    updateBotanicalButton(botBtn);
    if (botBtn) {
      botBtn.addEventListener("click", () => {
        const next = root.getAttribute("data-botanical") === "on" ? "off" : "on";
        root.setAttribute("data-botanical", next);
        localStorage.setItem("portfolio_botanical_fx", next);
        updateBotanicalButton(botBtn);
      });
    }

    initBotanicalLayer();
    initScrollReveal();

    const menuBtn = document.getElementById("menuToggle");
    const navLinks = document.getElementById("navLinks");
    if (menuBtn && navLinks) {
      menuBtn.addEventListener("click", () => {
        const open = navLinks.classList.toggle("open");
        menuBtn.setAttribute("aria-expanded", String(open));
      });
    }

    const progressBar = document.getElementById("progressBar");
    const backBtn = document.getElementById("backToTop");
    window.addEventListener("scroll", () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (progressBar && docHeight > 0) {
        progressBar.style.width = Math.min(100, (scrollTop / docHeight) * 100) + "%";
      }
      if (backBtn) {
        backBtn.classList.toggle("show", scrollTop > 320);
      }
    });

    if (backBtn) {
      backBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    }

    ensurePreviewModal();
    document.body.addEventListener("click", (e) => {
      const zoomEl = e.target.closest("[data-zoom-src]");
      if (zoomEl) {
        e.preventDefault();
        window.openPreviewModal(
          zoomEl.getAttribute("data-zoom-title") || "Xem ảnh minh họa",
          zoomEl.getAttribute("data-zoom-src"),
          "image"
        );
      }
    });
  });

  function ensurePreviewModal() {
    if (document.getElementById("previewModal")) return;
    const modal = document.createElement("div");
    modal.id = "previewModal";
    modal.className = "modal-backdrop";
    modal.innerHTML = `
      <div class="modal-dialog" id="previewModalDialog" role="dialog" aria-modal="true" aria-labelledby="previewModalTitle">
        <div class="modal-header">
          <h3 class="modal-title" id="previewModalTitle">Tài liệu</h3>
          <div style="display:flex;gap:0.45rem;align-items:center;flex-wrap:wrap;">
            <button id="previewFullscreenBtn" class="btn-xs" type="button" title="Mở rộng toàn màn hình">⛶ Toàn màn hình</button>
            <a id="previewDownloadBtn" class="btn-xs" href="#" download>Tải xuống</a>
            <a id="previewOpenNew" class="btn-xs" href="#" target="_blank" rel="noopener">Tab mới ↗</a>
            <button id="previewCloseBtn" class="btn-xs btn-xs-primary" type="button">Đóng ✕</button>
          </div>
        </div>
        <div class="modal-body" id="previewModalBody"></div>
      </div>
    `;
    document.body.appendChild(modal);

    const dialog = document.getElementById("previewModalDialog");
    const fsBtn = document.getElementById("previewFullscreenBtn");

    const closeModal = () => {
      modal.classList.remove("open");
      modal.classList.remove("pdf-reader-open");
      dialog.classList.remove("fullscreen");
      dialog.classList.remove("document-reader");
      dialog.classList.remove("pdf-document-reader");
      fsBtn.textContent = "⛶ Toàn màn hình";
      document.getElementById("previewModalBody").innerHTML = "";
      document.body.style.overflow = "";
    };

    function updateFullscreenControls() {
      const isFs = document.fullscreenElement === dialog || dialog.classList.contains("fullscreen");
      fsBtn.textContent = isFs ? "🗗 Thu gọn" : "⛶ Toàn màn hình";
      const pdfFullscreenBtn = dialog.querySelector('[data-act="fullscreen"]');
      if (pdfFullscreenBtn) {
        pdfFullscreenBtn.setAttribute("aria-label", isFs ? "Thoát toàn màn hình" : "Toàn màn hình");
        pdfFullscreenBtn.title = isFs ? "Thoát toàn màn hình" : "Toàn màn hình";
      }
    }

    fsBtn.addEventListener("click", async () => {
      if (dialog.classList.contains("fullscreen") && !document.fullscreenElement) {
        dialog.classList.remove("fullscreen");
        updateFullscreenControls();
        return;
      }
      if (document.fullscreenElement === dialog) {
        await document.exitFullscreen();
        dialog.classList.remove("fullscreen");
      } else if (dialog.requestFullscreen) {
        try {
          await dialog.requestFullscreen();
          dialog.classList.add("fullscreen");
        } catch (err) {
          dialog.classList.add("fullscreen");
          fsBtn.title = `Không thể bật toàn màn hình: ${err.message}`;
          console.warn(fsBtn.title);
        }
      } else {
        dialog.classList.toggle("fullscreen");
      }
      updateFullscreenControls();
    });
    document.addEventListener("fullscreenchange", () => {
      if (document.fullscreenElement !== dialog) dialog.classList.remove("fullscreen");
      updateFullscreenControls();
    });

    document.getElementById("previewCloseBtn").addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("open")) closeModal();
    });
  }

  window.openPreviewModal = function (title, url, type, extra) {
    ensurePreviewModal();
    const modal = document.getElementById("previewModal");
    const dialog = document.getElementById("previewModalDialog");
    const titleEl = document.getElementById("previewModalTitle");
    const bodyEl = document.getElementById("previewModalBody");
    const openNew = document.getElementById("previewOpenNew");
    const downloadBtn = document.getElementById("previewDownloadBtn");
    const isPdf = (type || "").toLowerCase() === "pdf" || /\.pdf(?:[?#]|$)/i.test(title || url);

    titleEl.textContent = title;
    openNew.href = url;
    downloadBtn.href = url;
    downloadBtn.setAttribute("download", title);

    bodyEl.innerHTML = "";
    dialog.classList.add("document-reader");
    dialog.classList.toggle("pdf-document-reader", isPdf);
    modal.classList.toggle("pdf-reader-open", isPdf);
    modal.classList.add("open");
    document.body.style.overflow = "hidden";

    if (window.DocViewer) {
      window.DocViewer.renderInto(bodyEl, {
        title,
        url,
        type: type || "auto",
        fileObj: extra && extra.fileObj ? extra.fileObj : null,
        arrayBuffer: extra && extra.arrayBuffer ? extra.arrayBuffer : null
      });
    } else if (type === "image") {
      bodyEl.innerHTML = `<img src="${url}" alt="${title}">`;
    } else if (type === "video") {
      bodyEl.innerHTML = `<video src="${url}" controls style="max-width:100%;max-height:75vh;"></video>`;
    } else {
      bodyEl.innerHTML = `<iframe class="reader-iframe" src="${url}" title="${title}"></iframe>`;
    }
  };
})();
