(function () {
  const root = document.documentElement;
  const savedTheme = localStorage.getItem("portfolio_editorial_theme");
  const initialTheme = savedTheme || "light";
  root.setAttribute("data-theme", initialTheme);

  function updateThemeButton(btn) {
    if (!btn) return;
    const isDark = root.getAttribute("data-theme") === "dark";
    btn.innerHTML = isDark ? "☀ Bản in sáng" : "☾ Phòng đọc tối";
    btn.setAttribute("aria-label", isDark ? "Chuyển giao diện sáng" : "Chuyển giao diện tối");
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
      <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="previewModalTitle">
        <div class="modal-header">
          <h3 class="modal-title" id="previewModalTitle">Xem trước tài liệu</h3>
          <div style="display:flex;gap:0.5rem;align-items:center;">
            <a id="previewOpenNew" class="btn-xs" href="#" target="_blank" rel="noopener">Mở tab mới ↗</a>
            <button id="previewCloseBtn" class="btn-xs" type="button">Đóng ✕</button>
          </div>
        </div>
        <div class="modal-body" id="previewModalBody"></div>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => {
      modal.classList.remove("open");
      document.getElementById("previewModalBody").innerHTML = "";
    };

    document.getElementById("previewCloseBtn").addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("open")) closeModal();
    });
  }

  window.openPreviewModal = function (title, url, type) {
    ensurePreviewModal();
    const modal = document.getElementById("previewModal");
    const titleEl = document.getElementById("previewModalTitle");
    const bodyEl = document.getElementById("previewModalBody");
    const openNew = document.getElementById("previewOpenNew");

    titleEl.textContent = title;
    openNew.href = url;

    if (type === "image") {
      bodyEl.innerHTML = `<img src="${url}" alt="${title}">`;
    } else if (type === "video") {
      bodyEl.innerHTML = `<video src="${url}" controls style="max-width:100%;max-height:75vh;"></video>`;
    } else {
      bodyEl.innerHTML = `<iframe src="${url}" title="${title}"></iframe>`;
    }
    modal.classList.add("open");
  };
})();
