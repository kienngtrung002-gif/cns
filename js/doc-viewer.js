/**
 */
(function () {
  const loadedScripts = {};
  const loadedStyles = {};

  function loadScript(urls) {
    const key = urls[0];
    if (loadedScripts[key]) return loadedScripts[key];

    loadedScripts[key] = new Promise((resolve, reject) => {
      let idx = 0;
      function tryNext() {
        if (idx >= urls.length) {
          reject(new Error("Không thể nạp thư viện từ CDN."));
          return;
        }
        const script = document.createElement("script");
        script.src = urls[idx++];
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => {
          script.remove();
          tryNext();
        };
        document.head.appendChild(script);
      }
      tryNext();
    });
    return loadedScripts[key];
  }

  function loadStyle(url) {
    if (loadedStyles[url]) return;
    loadedStyles[url] = true;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = url;
    document.head.appendChild(link);
  }

  const LIBS = {
    pdfjs: [
      "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js",
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"
    ],
    pdfWorker: "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js",
    marked: [
      "https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js",
      "https://cdnjs.cloudflare.com/ajax/libs/marked/12.0.2/marked.min.js"
    ],
    purify: [
      "https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.min.js",
      "https://cdnjs.cloudflare.com/ajax/libs/dompurify/3.1.6/purify.min.js"
    ],
    mammoth: [
      "https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js",
      "https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js"
    ],
    xlsx: [
      "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js",
      "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"
    ],
    jszip: [
      "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js",
      "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"
    ],
    hljs: [
      "https://cdn.jsdelivr.net/npm/@highlightjs/cdn-assets@11.9.0/highlight.min.js",
      "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js"
    ],
    hljsCss: "https://cdn.jsdelivr.net/npm/@highlightjs/cdn-assets@11.9.0/styles/github.min.css"
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getExt(name) {
    const clean = String(name || "").split("?")[0].split("#")[0];
    const i = clean.lastIndexOf(".");
    return i >= 0 ? clean.slice(i + 1).toLowerCase() : "";
  }

  function detectType(name, explicitType) {
    if (explicitType && explicitType !== "auto") return explicitType;
    const ext = getExt(name);
    if (ext === "pdf") return "pdf";
    if (["png", "jpg", "jpeg", "webp", "gif", "svg", "bmp"].includes(ext)) return "image";
    if (["mp4", "webm", "mov", "ogv"].includes(ext)) return "video";
    if (["mp3", "wav", "ogg", "m4a", "aac"].includes(ext)) return "audio";
    if (ext === "docx") return "docx";
    if (ext === "pptx") return "pptx";
    if (["xlsx", "xls", "csv", "ods"].includes(ext)) return "sheet";
    if (["md", "markdown"].includes(ext)) return "markdown";
    if (ext === "zip") return "zip";
    if (["doc", "ppt"].includes(ext)) return "legacy-office";
    if (
      [
        "txt", "json", "js", "ts", "jsx", "tsx", "css", "scss", "html", "htm",
        "py", "java", "c", "cpp", "h", "cs", "go", "rs", "php", "rb", "sh",
        "xml", "yml", "yaml", "sql", "log", "ini", "toml"
      ].includes(ext)
    ) {
      return "text";
    }
    return "other";
  }

  function toAbsoluteUrl(url) {
    try {
      return new URL(url, window.location.href).href;
    } catch (_) {
      return url;
    }
  }

  async function fetchArrayBuffer(source) {
    if (source.arrayBuffer) return source.arrayBuffer;
    if (source.fileObj) return await source.fileObj.arrayBuffer();
    const res = await fetch(source.url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.arrayBuffer();
  }

  async function fetchText(source) {
    if (typeof source.textContent === "string") return source.textContent;
    if (source.fileObj) return await source.fileObj.text();
    const res = await fetch(source.url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  }

  function sanitizeHtml(html) {
    if (window.DOMPurify) return window.DOMPurify.sanitize(html);
    return html;
  }

  /* 1. PDF — Mozilla PDF.js với thanh điều khiển hoàn chỉnh */
  async function renderPdf(container, source) {
    container.innerHTML = `
      <div class="pdf-reader-shell" data-reader-theme="light">
        <button type="button" class="pdf-close-btn" data-act="close-reader" aria-label="Đóng trình đọc" title="Đóng">×</button>
        <div class="pdf-stage" data-role="stage" tabindex="0"></div>
        <div class="pdf-floating-toolbar" data-role="toolbar" aria-label="Điều khiển tài liệu PDF">
          <div class="pdf-toolbar-group">
            <button type="button" class="pdf-tool-btn" data-act="prev" title="Trang trước (←)" aria-label="Trang trước">←</button>
            <label class="pdf-page-indicator">
              <input type="number" data-act="page-input" min="1" value="1" aria-label="Số trang">
              <span>/</span><span data-role="page-count">…</span>
            </label>
            <button type="button" class="pdf-tool-btn" data-act="next" title="Trang sau (→)" aria-label="Trang sau">→</button>
          </div>
          <span class="pdf-toolbar-divider" aria-hidden="true"></span>
          <div class="pdf-toolbar-group">
            <button type="button" class="pdf-tool-btn" data-act="zoom-out" title="Thu nhỏ (−)" aria-label="Thu nhỏ">−</button>
            <span class="pdf-zoom-label" data-role="zoom-label">100%</span>
            <button type="button" class="pdf-tool-btn" data-act="zoom-in" title="Phóng to (+)" aria-label="Phóng to">+</button>
            <button type="button" class="pdf-tool-btn pdf-tool-text" data-act="fit" title="Vừa khung">Vừa khung</button>
            <button type="button" class="pdf-tool-btn pdf-tool-text" data-act="mode-toggle">Cuộn tất cả</button>
          </div>
          <span class="pdf-toolbar-divider" aria-hidden="true"></span>
          <div class="pdf-toolbar-group">
            <button type="button" class="pdf-tool-btn" data-act="theme-toggle" title="Đổi nền trình đọc" aria-label="Đổi nền trình đọc">◐</button>
            ${source.url ? `<a class="pdf-tool-btn" href="${escapeHtml(source.url)}" download aria-label="Tải PDF" title="Tải xuống">↓</a>` : ""}
            <button type="button" class="pdf-tool-btn" data-act="fullscreen" title="Toàn màn hình" aria-label="Toàn màn hình">⛶</button>
          </div>
        </div>
      </div>
    `;

    const shell = container.querySelector(".pdf-reader-shell");
    const isModalReader = Boolean(container.closest(".modal-backdrop"));
    const stage = container.querySelector('[data-role="stage"]');
    const pageInput = container.querySelector('[data-act="page-input"]');
    const pageCountEl = container.querySelector('[data-role="page-count"]');
    const zoomLabel = container.querySelector('[data-role="zoom-label"]');
    const modeBtn = container.querySelector('[data-act="mode-toggle"]');
    const toolbar = container.querySelector('[data-role="toolbar"]');
    const closeBtn = container.querySelector('[data-act="close-reader"]');
    const fullscreenBtn = container.querySelector('[data-act="fullscreen"]');
    const prevBtn = container.querySelector('[data-act="prev"]');
    const nextBtn = container.querySelector('[data-act="next"]');
    let pageCount = 0;
    let pdfDoc = null;
    let currentPage = 1;
    let scale = 1;
    let fitScale = 1;
    let viewAll = false;
    let renderToken = 0;
    let idleTimer = 0;

    function updatePageControls() {
      pageInput.value = String(currentPage);
      prevBtn.disabled = currentPage <= 1;
      nextBtn.disabled = currentPage >= pageCount;
    }

    function showNativeFallback() {
      const absUrl = source.url ? toAbsoluteUrl(source.url) : "";
      if (!absUrl) {
        stage.innerHTML = `<div class="reader-notice">Không thể mở tệp PDF này.</div>`;
        return;
      }
      stage.innerHTML = `<iframe class="reader-iframe" src="${absUrl}" title="${escapeHtml(source.title)}"></iframe>`;
    }

    async function createCanvas(page, token) {
      const viewport = page.getViewport({ scale });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const canvas = document.createElement("canvas");
      canvas.className = "pdf-page-canvas";
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      await page.render({ canvasContext: ctx, viewport }).promise;
      if (token !== renderToken) return null;
      return canvas;
    }

    async function renderSinglePage(num, token) {
      if (!pdfDoc) return;
      const page = await pdfDoc.getPage(num);
      if (token !== renderToken) return;
      stage.innerHTML = "";
      const canvas = await createCanvas(page, token);
      if (canvas) stage.appendChild(canvas);
      updatePageControls();
      zoomLabel.textContent = `${Math.round((scale / fitScale) * 100)}%`;
    }

    async function renderAllPages(token) {
      if (!pdfDoc) return;
      stage.innerHTML = `<div class="pdf-pages-stack"></div>`;
      const stack = stage.querySelector(".pdf-pages-stack");
      updatePageControls();
      zoomLabel.textContent = `${Math.round((scale / fitScale) * 100)}%`;
      for (let num = 1; num <= pdfDoc.numPages; num++) {
        if (token !== renderToken) return;
        const page = await pdfDoc.getPage(num);
        if (token !== renderToken) return;
        const wrap = document.createElement("div");
        wrap.className = "pdf-page-wrap";
        const badge = document.createElement("div");
        badge.className = "pdf-page-badge";
        badge.textContent = `Trang ${num} / ${pdfDoc.numPages}`;
        wrap.appendChild(badge);
        const canvas = await createCanvas(page, token);
        if (!canvas) return;
        wrap.appendChild(canvas);
        stack.appendChild(wrap);
      }
    }

    async function redraw() {
      renderToken++;
      const token = renderToken;
      if (!pdfDoc) return;
      if (viewAll) await renderAllPages(token);
      else await renderSinglePage(currentPage, token);
    }

    async function fitToWidth() {
      if (!pdfDoc) return;
      const page = await pdfDoc.getPage(currentPage);
      const base = page.getViewport({ scale: 1 });
      const available = Math.max(280, stage.clientWidth - 64);
      fitScale = Math.max(0.5, Math.min(2.6, available / base.width));
      scale = fitScale;
      await redraw();
    }

    function goToPage(num) {
      if (!pdfDoc) return;
      currentPage = Math.max(1, Math.min(pdfDoc.numPages, num));
      viewAll = false;
      modeBtn.textContent = "Cuộn tất cả";
      redraw();
      stage.scrollTop = 0;
    }

    prevBtn.addEventListener("click", () => goToPage(currentPage - 1));
    nextBtn.addEventListener("click", () => goToPage(currentPage + 1));
    pageInput.addEventListener("change", () => goToPage(parseInt(pageInput.value, 10) || 1));
    container.querySelector('[data-act="zoom-in"]').addEventListener("click", () => {
      scale = Math.min(4, +(scale + 0.2).toFixed(2));
      redraw();
    });
    container.querySelector('[data-act="zoom-out"]').addEventListener("click", () => {
      scale = Math.max(0.5, +(scale - 0.2).toFixed(2));
      redraw();
    });
    container.querySelector('[data-act="fit"]').addEventListener("click", fitToWidth);
    modeBtn.addEventListener("click", () => {
      viewAll = !viewAll;
      modeBtn.textContent = viewAll ? "Xem từng trang" : "Cuộn tất cả";
      redraw();
      stage.scrollTop = 0;
    });

    const themeBtn = container.querySelector('[data-act="theme-toggle"]');
    themeBtn.addEventListener("click", () => {
      shell.dataset.readerTheme = shell.dataset.readerTheme === "dark" ? "light" : "dark";
      const isDark = shell.dataset.readerTheme === "dark";
      themeBtn.title = isDark ? "Chuyển nền sáng" : "Chuyển nền tối";
      themeBtn.setAttribute("aria-label", themeBtn.title);
      themeBtn.setAttribute("aria-pressed", String(isDark));
    });
    if (isModalReader) {
      fullscreenBtn.addEventListener("click", () => {
        document.getElementById("previewFullscreenBtn")?.click();
      });
      closeBtn.addEventListener("click", () => {
        document.getElementById("previewCloseBtn")?.click();
      });
    } else {
      shell.classList.add("inline-pdf-reader");
      closeBtn.hidden = true;
      fullscreenBtn.hidden = true;
    }

    function resetToolbarIdle() {
      toolbar.classList.remove("idle");
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        if (container.closest(".modal-backdrop")?.classList.contains("open")) {
          toolbar.classList.add("idle");
        }
      }, 2200);
    }

    shell.addEventListener("pointermove", resetToolbarIdle);
    shell.addEventListener("pointerdown", resetToolbarIdle);
    shell.addEventListener("touchstart", resetToolbarIdle, { passive: true });
    stage.addEventListener("scroll", resetToolbarIdle, { passive: true });
    resetToolbarIdle();

    stage.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") goToPage(currentPage - 1);
      if (event.key === "ArrowRight") goToPage(currentPage + 1);
      if (event.key === "+" || event.key === "=") {
        scale = Math.min(4, +(scale + 0.2).toFixed(2));
        redraw();
      }
      if (event.key === "-") {
        scale = Math.max(0.5, +(scale - 0.2).toFixed(2));
        redraw();
      }
    });

    let resizeTimer = 0;
    if ("ResizeObserver" in window) {
      const resizeObserver = new ResizeObserver(() => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
          if (pdfDoc && !viewAll) fitToWidth();
        }, 120);
      });
      resizeObserver.observe(stage);
      container.addEventListener("DOMNodeRemoved", () => resizeObserver.disconnect());
    }

    try {
      await loadScript(LIBS.pdfjs);
      if (!window.pdfjsLib) throw new Error("Không thể nạp PDF.js");
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = LIBS.pdfWorker;
      let loadingTask;
      if (source.fileObj || source.arrayBuffer) {
        loadingTask = window.pdfjsLib.getDocument({ data: new Uint8Array(await fetchArrayBuffer(source)) });
      } else {
        loadingTask = window.pdfjsLib.getDocument({ url: source.url });
      }
      pdfDoc = await loadingTask.promise;
      pageCount = pdfDoc.numPages;
      pageCountEl.textContent = String(pageCount);
      pageInput.max = String(pdfDoc.numPages);
      await fitToWidth();
    } catch (err) {
      stage.innerHTML = `<div class="reader-notice">Không thể khởi tạo trình đọc PDF (${escapeHtml(err.message)}). Đang mở bằng trình duyệt.</div>`;
      showNativeFallback();
    }
  }

  /* 2. Word (.docx) */
  async function renderDocx(container, source) {
    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group">
          </div>
          <div class="reader-group">
            <button type="button" class="btn-xs btn-xs-primary" data-act="docx-html">Bản trình bày</button>
            <button type="button" class="btn-xs" data-act="docx-text">Văn bản thuần</button>
            <button type="button" class="btn-xs" data-act="copy">Sao chép chữ</button>
          </div>
        </div>
        <div class="reader-stage" data-role="stage">
        </div>
      </div>
    `;

    const stage = container.querySelector('[data-role="stage"]');
    const btnHtml = container.querySelector('[data-act="docx-html"]');
    const btnText = container.querySelector('[data-act="docx-text"]');
    const btnCopy = container.querySelector('[data-act="copy"]');

    try {
      await Promise.all([loadScript(LIBS.mammoth), loadScript(LIBS.purify).catch(() => {})]);
      const arrayBuffer = await fetchArrayBuffer(source);
      const [htmlRes, rawRes] = await Promise.all([
        window.mammoth.convertToHtml({ arrayBuffer }),
        window.mammoth.extractRawText({ arrayBuffer })
      ]);

      const cleanHtml = sanitizeHtml(htmlRes.value || "<p><em>Tệp không có nội dung văn bản.</em></p>");
      const plainText = rawRes.value || "";

      function showHtml() {
        btnHtml.classList.add("btn-xs-primary");
        btnText.classList.remove("btn-xs-primary");
        stage.innerHTML = `<article class="editorial-doc-paper">${cleanHtml}</article>`;
      }

      function showText() {
        btnText.classList.add("btn-xs-primary");
        btnHtml.classList.remove("btn-xs-primary");
        stage.innerHTML = `<pre class="reader-code-view wrap-on"><code>${escapeHtml(plainText)}</code></pre>`;
      }

      btnHtml.addEventListener("click", showHtml);
      btnText.addEventListener("click", showText);
      btnCopy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(plainText);
          btnCopy.textContent = "Đã sao chép ✓";
          setTimeout(() => (btnCopy.textContent = "Sao chép chữ"), 1600);
        } catch (_) {}
      });

      showHtml();
    } catch (err) {
      stage.innerHTML = `
        <div class="reader-notice">
          Không thể phân tích trực tiếp tệp <code>.docx</code> (${escapeHtml(err.message)}).
          Nếu đang mở cục bộ bằng <code>file://</code>, hãy tải trang lên GitHub Pages hoặc mở trực tiếp bằng một máy chủ web.
        </div>
      `;
    }
  }

  /* 3. PowerPoint (.pptx) */
  async function renderPptx(container, source) {
    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group">
            <button type="button" class="btn-xs" data-act="prev">◀ Slide trước</button>
            <span class="reader-page-box">Slide <strong data-role="slide-num">1</strong> / <span data-role="slide-total">…</span></span>
            <button type="button" class="btn-xs" data-act="next">Slide sau ▶</button>
          </div>
          <div class="reader-group">
            <button type="button" class="btn-xs" data-act="toggle-all">Xem tất cả slide</button>
          </div>
        </div>
        <div class="reader-stage" data-role="stage">
        </div>
      </div>
    `;

    const stage = container.querySelector('[data-role="stage"]');
    const numEl = container.querySelector('[data-role="slide-num"]');
    const totalEl = container.querySelector('[data-role="slide-total"]');
    const toggleAllBtn = container.querySelector('[data-act="toggle-all"]');

    try {
      await loadScript(LIBS.jszip);
      const buf = await fetchArrayBuffer(source);
      const zip = await window.JSZip.loadAsync(buf);

      const slideFiles = Object.keys(zip.files)
        .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
        .sort((a, b) => {
          const na = parseInt(a.match(/slide(\d+)\.xml/i)[1], 10);
          const nb = parseInt(b.match(/slide(\d+)\.xml/i)[1], 10);
          return na - nb;
        });

      if (slideFiles.length === 0) {
        stage.innerHTML = `<div class="reader-notice">Không tìm thấy trang trình chiếu nào trong tệp <code>.pptx</code>.</div>`;
        return;
      }

      const parser = new DOMParser();
      const slides = [];

      for (let i = 0; i < slideFiles.length; i++) {
        const slidePath = slideFiles[i];
        const xmlText = await zip.file(slidePath).async("string");
        const doc = parser.parseFromString(xmlText, "application/xml");

        const paragraphs = [];
        const pNodes = doc.getElementsByTagNameNS("*", "p");
        for (let p = 0; p < pNodes.length; p++) {
          const tNodes = pNodes[p].getElementsByTagNameNS("*", "t");
          let line = "";
          for (let t = 0; t < tNodes.length; t++) {
            line += tNodes[t].textContent || "";
          }
          if (line.trim()) paragraphs.push(line.trim());
        }

        const images = [];
        const relPath = slidePath.replace("ppt/slides/", "ppt/slides/_rels/") + ".rels";
        if (zip.file(relPath)) {
          const relXml = await zip.file(relPath).async("string");
          const relDoc = parser.parseFromString(relXml, "application/xml");
          const rels = relDoc.getElementsByTagName("Relationship");
          for (let r = 0; r < rels.length; r++) {
            const target = rels[r].getAttribute("Target") || "";
            if (/\.(png|jpe?g|gif|webp|svg)$/i.test(target)) {
              const normalized = "ppt/" + target.replace(/^(\.\.\/)+/, "");
              if (zip.file(normalized)) {
                const ext = getExt(normalized);
                const mime = ext === "svg" ? "image/svg+xml" : ext === "png" ? "image/png" : "image/jpeg";
                const b64 = await zip.file(normalized).async("base64");
                images.push(`data:${mime};base64,${b64}`);
              }
            }
          }
        }

        let notes = "";
        const slideIndexNum = slidePath.match(/slide(\d+)\.xml/i)[1];
        const notesPath = `ppt/notesSlides/notesSlide${slideIndexNum}.xml`;
        if (zip.file(notesPath)) {
          const nXml = await zip.file(notesPath).async("string");
          const nDoc = parser.parseFromString(nXml, "application/xml");
          notes = Array.from(nDoc.getElementsByTagNameNS("*", "t"))
            .map((el) => el.textContent)
            .join(" ")
            .trim();
        }

        slides.push({ index: i + 1, paragraphs, images, notes });
      }

      totalEl.textContent = String(slides.length);
      let current = 0;
      let showAll = false;

      function slideCardHtml(s) {
        const title = s.paragraphs[0] || `Slide ${s.index}`;
        const body = s.paragraphs.slice(1);
        const bodyHtml = body.length
          ? `<ul class="pptx-points">${body.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`
          : "";
        const imgsHtml = s.images.length
          ? `<div class="pptx-images">${s.images.map((src) => `<img src="${src}" alt="Hình ảnh trong Slide ${s.index}">`).join("")}</div>`
          : "";
        const notesHtml = s.notes
          ? `<div class="pptx-notes"><strong>Ghi chú diễn giả:</strong> ${escapeHtml(s.notes)}</div>`
          : "";

        return `
          <section class="pptx-slide-card">
            <div class="pptx-slide-meta">Slide ${s.index} / ${slides.length}</div>
            <h3 class="pptx-slide-title">${escapeHtml(title)}</h3>
            ${bodyHtml}
            ${imgsHtml}
            ${notesHtml}
          </section>
        `;
      }

      function draw() {
        numEl.textContent = String(current + 1);
        if (showAll) {
          stage.innerHTML = `<div class="pptx-stack">${slides.map(slideCardHtml).join("")}</div>`;
        } else {
          stage.innerHTML = `<div class="pptx-stack">${slideCardHtml(slides[current])}</div>`;
        }
      }

      container.querySelector('[data-act="prev"]').addEventListener("click", () => {
        if (current <= 0) return;
        showAll = false;
        toggleAllBtn.textContent = "Xem tất cả slide";
        current--;
        draw();
      });

      container.querySelector('[data-act="next"]').addEventListener("click", () => {
        if (current >= slides.length - 1) return;
        showAll = false;
        toggleAllBtn.textContent = "Xem tất cả slide";
        current++;
        draw();
      });

      toggleAllBtn.addEventListener("click", () => {
        showAll = !showAll;
        toggleAllBtn.textContent = showAll ? "Xem từng slide" : "Xem tất cả slide";
        draw();
      });

      draw();
    } catch (err) {
      stage.innerHTML = `<div class="reader-notice">Không thể đọc tệp <code>.pptx</code> (${escapeHtml(err.message)}). Bạn vẫn có thể bấm <strong>Tải xuống</strong> để mở bằng LibreOffice Impress.</div>`;
    }
  }

  /* 4. Bảng tính (.xlsx, .xls, .csv, .ods) */
  async function renderSheet(container, source) {
    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group" data-role="sheet-tabs">
          </div>
          <div class="reader-group">
            <input type="search" class="reader-search" data-act="sheet-search" placeholder="Lọc nhanh dòng trong bảng...">
          </div>
        </div>
        <div class="reader-stage" data-role="stage">
        </div>
      </div>
    `;

    const stage = container.querySelector('[data-role="stage"]');
    const tabsEl = container.querySelector('[data-role="sheet-tabs"]');
    const searchInput = container.querySelector('[data-act="sheet-search"]');

    try {
      await loadScript(LIBS.xlsx);
      const buf = await fetchArrayBuffer(source);
      const workbook = window.XLSX.read(new Uint8Array(buf), { type: "array" });

      if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
        stage.innerHTML = `<div class="reader-notice">Tệp bảng tính không có trang dữ liệu nào.</div>`;
        return;
      }

      let activeSheet = workbook.SheetNames[0];

      function renderSheetTable(sheetName) {
        activeSheet = sheetName;
        const sheet = workbook.Sheets[sheetName];
        const rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
        const q = searchInput.value.trim().toLowerCase();

        if (rows.length === 0) {
          stage.innerHTML = `<div class="reader-notice">Trang tính <strong>${escapeHtml(sheetName)}</strong> trống.</div>`;
          return;
        }

        const headerRow = rows[0];
        const bodyRows = rows.slice(1).filter((r) => !q || r.some((cell) => String(cell).toLowerCase().includes(q)));

        const colCount = Math.max(headerRow.length, ...bodyRows.slice(0, 50).map((r) => r.length), 1);
        const ths = Array.from({ length: colCount }, (_, i) => `<th>${escapeHtml(headerRow[i] || `Cột ${i + 1}`)}</th>`).join("");
        const trs = bodyRows
          .slice(0, 500)
          .map(
            (r) =>
              `<tr>${Array.from({ length: colCount }, (_, i) => `<td>${escapeHtml(r[i] ?? "")}</td>`).join("")}</tr>`
          )
          .join("");

        const limitNote =
          bodyRows.length > 500
            ? `<div class="reader-notice">Đang hiển thị 500 / ${bodyRows.length} dòng đầu tiên để giữ tốc độ mượt. Tải xuống tệp để xem đầy đủ.</div>`
            : "";

        stage.innerHTML = `
          ${limitNote}
          <div class="table-wrap" style="margin:0;width:100%;">
            <table>
              <thead><tr>${ths}</tr></thead>
              <tbody>${trs || `<tr><td colspan="${colCount}" class="empty-state">Không có dòng phù hợp với từ khóa.</td></tr>`}</tbody>
            </table>
          </div>
        `;
      }

      tabsEl.innerHTML = workbook.SheetNames.map(
        (name, i) =>
          `<button type="button" class="btn-xs ${i === 0 ? "btn-xs-primary" : ""}" data-sheet="${escapeHtml(name)}">${escapeHtml(name)}</button>`
      ).join("");

      tabsEl.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-sheet]");
        if (!btn) return;
        tabsEl.querySelectorAll("[data-sheet]").forEach((b) => b.classList.remove("btn-xs-primary"));
        btn.classList.add("btn-xs-primary");
        renderSheetTable(btn.getAttribute("data-sheet"));
      });

      searchInput.addEventListener("input", () => renderSheetTable(activeSheet));
      renderSheetTable(activeSheet);
    } catch (err) {
      stage.innerHTML = `<div class="reader-notice">Không thể đọc bảng tính (${escapeHtml(err.message)}). Bạn vẫn có thể tải tệp xuống để mở bằng LibreOffice Calc.</div>`;
    }
  }

  /* 5. Markdown (.md) */
  async function renderMarkdown(container, source) {
    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group">
          </div>
          <div class="reader-group">
            <button type="button" class="btn-xs btn-xs-primary" data-act="md-rendered">Bản trình bày</button>
            <button type="button" class="btn-xs" data-act="md-raw">Mã nguồn</button>
            <button type="button" class="btn-xs" data-act="copy">Sao chép</button>
          </div>
        </div>
        <div class="reader-stage" data-role="stage">
        </div>
      </div>
    `;

    const stage = container.querySelector('[data-role="stage"]');
    const btnRendered = container.querySelector('[data-act="md-rendered"]');
    const btnRaw = container.querySelector('[data-act="md-raw"]');
    const btnCopy = container.querySelector('[data-act="copy"]');

    try {
      loadStyle(LIBS.hljsCss);
      const [rawText] = await Promise.all([
        fetchText(source),
        loadScript(LIBS.marked),
        loadScript(LIBS.purify).catch(() => {}),
        loadScript(LIBS.hljs).catch(() => {})
      ]);

      function showRendered() {
        btnRendered.classList.add("btn-xs-primary");
        btnRaw.classList.remove("btn-xs-primary");
        const html = window.marked ? window.marked.parse(rawText) : `<pre>${escapeHtml(rawText)}</pre>`;
        stage.innerHTML = `<article class="editorial-doc-paper">${sanitizeHtml(html)}</article>`;
        if (window.hljs) {
          stage.querySelectorAll("pre code").forEach((block) => window.hljs.highlightElement(block));
        }
      }

      function showRaw() {
        btnRaw.classList.add("btn-xs-primary");
        btnRendered.classList.remove("btn-xs-primary");
        stage.innerHTML = `<pre class="reader-code-view wrap-on"><code>${escapeHtml(rawText)}</code></pre>`;
      }

      btnRendered.addEventListener("click", showRendered);
      btnRaw.addEventListener("click", showRaw);
      btnCopy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(rawText);
          btnCopy.textContent = "Đã sao chép ✓";
          setTimeout(() => (btnCopy.textContent = "Sao chép"), 1600);
        } catch (_) {}
      });

      showRendered();
    } catch (err) {
      stage.innerHTML = `<div class="reader-notice">Không thể đọc tệp Markdown (${escapeHtml(err.message)}).</div>`;
    }
  }

  /* 6. Mã nguồn & Văn bản */
  async function renderText(container, source) {
    const ext = getExt(source.title).toUpperCase() || "TXT";
    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group">
          </div>
          <div class="reader-group">
            <button type="button" class="btn-xs" data-act="wrap">Ngắt dòng: Bật</button>
            <button type="button" class="btn-xs" data-act="copy">Sao chép</button>
          </div>
        </div>
        <div class="reader-stage" data-role="stage">
        </div>
      </div>
    `;

    const stage = container.querySelector('[data-role="stage"]');
    const wrapBtn = container.querySelector('[data-act="wrap"]');
    const copyBtn = container.querySelector('[data-act="copy"]');
    let wrapOn = true;

    try {
      loadStyle(LIBS.hljsCss);
      const [raw] = await Promise.all([fetchText(source), loadScript(LIBS.hljs).catch(() => {})]);
      let text = raw;
      if (getExt(source.title) === "json") {
        try {
          text = JSON.stringify(JSON.parse(text), null, 2);
        } catch (_) {}
      }

      stage.innerHTML = `<pre class="reader-code-view wrap-on"><code class="language-${escapeHtml(getExt(source.title) || "plaintext")}">${escapeHtml(text)}</code></pre>`;
      const pre = stage.querySelector("pre");
      const codeEl = stage.querySelector("code");

      if (window.hljs && getExt(source.title) !== "txt" && getExt(source.title) !== "log") {
        try {
          window.hljs.highlightElement(codeEl);
        } catch (_) {}
      }

      wrapBtn.addEventListener("click", () => {
        wrapOn = !wrapOn;
        pre.classList.toggle("wrap-on", wrapOn);
        wrapBtn.textContent = wrapOn ? "Ngắt dòng: Bật" : "Ngắt dòng: Tắt";
      });

      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(text);
          copyBtn.textContent = "Đã sao chép ✓";
          setTimeout(() => (copyBtn.textContent = "Sao chép"), 1600);
        } catch (_) {}
      });
    } catch (err) {
      stage.innerHTML = `<div class="reader-notice">Không thể nạp tệp văn bản (${escapeHtml(err.message)}).</div>`;
    }
  }

  /* 7. Tệp nén (.zip) */
  async function renderZip(container, source) {
    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group">
          </div>
          <div class="reader-group">
          </div>
        </div>
        <div class="reader-stage" data-role="stage">
        </div>
      </div>
    `;

    const stage = container.querySelector('[data-role="stage"]');
    const countEl = container.querySelector('[data-role="zip-count"]');

    try {
      await loadScript(LIBS.jszip);
      const buf = await fetchArrayBuffer(source);
      const zip = await window.JSZip.loadAsync(buf);
      const entries = Object.values(zip.files)
        .filter((f) => !f.dir && !f.name.startsWith("__MACOSX/"))
        .sort((a, b) => a.name.localeCompare(b.name));

      countEl.textContent = `${entries.length} tệp bên trong`;

      if (entries.length === 0) {
        stage.innerHTML = `<div class="reader-notice">Tệp nén trống.</div>`;
        return;
      }

      const listHtml = entries
        .map((entry, idx) => {
          const innerType = detectType(entry.name, "auto");
          const previewable = ["pdf", "docx", "pptx", "sheet", "markdown", "text", "image"].includes(innerType);
          return `
            <li class="file-item">
              <div class="file-info">
                <span class="file-count">${escapeHtml(getExt(entry.name).toUpperCase() || "FILE")}</span>
                <span class="file-name">${escapeHtml(entry.name)}</span>
              </div>
              <div class="file-actions">
                ${previewable ? `<button type="button" class="btn-xs btn-xs-primary" data-zip-idx="${idx}">Đọc tệp này</button>` : ""}
              </div>
            </li>
          `;
        })
        .join("");

      stage.innerHTML = `<ul class="file-list" style="width:min(820px,100%);">${listHtml}</ul>`;

      stage.addEventListener("click", async (e) => {
        const btn = e.target.closest("[data-zip-idx]");
        if (!btn) return;
        const entry = entries[parseInt(btn.getAttribute("data-zip-idx"), 10)];
        if (!entry) return;
        const ab = await entry.async("arraybuffer");
        const blob = new Blob([ab]);
        const url = URL.createObjectURL(blob);
        const innerType = detectType(entry.name, "auto");
        if (window.openPreviewModal) {
          window.openPreviewModal(entry.name.split("/").pop(), url, innerType, { arrayBuffer: ab });
        }
      });
    } catch (err) {
      stage.innerHTML = `<div class="reader-notice">Không thể đọc tệp nén ZIP (${escapeHtml(err.message)}).</div>`;
    }
  }

  /* 8. Hình ảnh (Zoom & Xoay 90°) */
  function renderImage(container, source) {
    let zoom = 1;
    let rotate = 0;

    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group">
          </div>
          <div class="reader-group">
            <button type="button" class="btn-xs" data-act="zoom-out">−</button>
            <span class="reader-zoom-label" data-role="zoom-label">100%</span>
            <button type="button" class="btn-xs" data-act="zoom-in">+</button>
            <button type="button" class="btn-xs" data-act="rotate">Xoay 90° ↻</button>
            <button type="button" class="btn-xs" data-act="reset">Đặt lại</button>
          </div>
        </div>
        <div class="reader-stage image-stage">
          <img class="reader-image" src="${source.url}" alt="${escapeHtml(source.title)}">
        </div>
      </div>
    `;

    const img = container.querySelector(".reader-image");
    const zoomLabel = container.querySelector('[data-role="zoom-label"]');

    function applyTransform() {
      img.style.transform = `scale(${zoom}) rotate(${rotate}deg)`;
      zoomLabel.textContent = Math.round(zoom * 100) + "%";
    }

    container.querySelector('[data-act="zoom-in"]').addEventListener("click", () => {
      zoom = Math.min(3, +(zoom + 0.25).toFixed(2));
      applyTransform();
    });
    container.querySelector('[data-act="zoom-out"]').addEventListener("click", () => {
      zoom = Math.max(0.4, +(zoom - 0.25).toFixed(2));
      applyTransform();
    });
    container.querySelector('[data-act="rotate"]').addEventListener("click", () => {
      rotate = (rotate + 90) % 360;
      applyTransform();
    });
    container.querySelector('[data-act="reset"]').addEventListener("click", () => {
      zoom = 1;
      rotate = 0;
      applyTransform();
    });
  }

  /* 9. Video & Âm thanh (HTML5 Chuẩn mở) */
  function renderMedia(container, source, kind) {
    const tag =
      kind === "video"
        ? `<video class="reader-video" src="${source.url}" controls playsinline></video>`
        : `<div class="reader-audio-box"><div class="reader-audio-title">${escapeHtml(source.title)}</div><audio class="reader-audio" src="${source.url}" controls></audio></div>`;

    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group">
          </div>
          <div class="reader-group">
            <label style="font-size:0.8rem;color:var(--text-muted);">Tốc độ:</label>
            <select class="reader-select" data-act="speed" aria-label="Tốc độ phát">
              <option value="0.75">0.75x</option>
              <option value="1" selected>1.0x</option>
              <option value="1.25">1.25x</option>
              <option value="1.5">1.5x</option>
              <option value="2">2.0x</option>
            </select>
          </div>
        </div>
        <div class="reader-stage media-stage">${tag}</div>
      </div>
    `;

    const mediaEl = container.querySelector(kind);
    const speedSel = container.querySelector('[data-act="speed"]');
    if (mediaEl && speedSel) {
      speedSel.addEventListener("change", () => {
        mediaEl.playbackRate = parseFloat(speedSel.value) || 1;
      });
    }
  }

  async function renderInto(container, source) {
    const type = detectType(source.title || source.url, source.type);
    if (type === "pdf") return renderPdf(container, source);
    if (type === "docx") return renderDocx(container, source);
    if (type === "pptx") return renderPptx(container, source);
    if (type === "sheet") return renderSheet(container, source);
    if (type === "markdown") return renderMarkdown(container, source);
    if (type === "text") return renderText(container, source);
    if (type === "zip") return renderZip(container, source);
    if (type === "image") return renderImage(container, source);
    if (type === "video" || type === "audio") return renderMedia(container, source, type);

    if (type === "legacy-office") {
      container.innerHTML = `
        <div class="reader-notice">
          <strong>Định dạng nhị phân cũ (<code>.${escapeHtml(getExt(source.title))}</code>):</strong>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="reader-notice">
        Định dạng tệp <code>${escapeHtml(source.title)}</code> chưa có bộ phân tích trực tiếp. Bạn có thể bấm <strong>Tải xuống</strong> hoặc <strong>Tab mới ↗</strong>.
      </div>
    `;
  }

  function initInlineEmbeds() {
    document.querySelectorAll(".inline-doc-embed[data-embed-src]").forEach((el) => {
      if (el.dataset.initialized === "1") return;
      el.dataset.initialized = "1";
      const url = el.getAttribute("data-embed-src");
      const title = el.getAttribute("data-embed-title") || url.split("/").pop();
      const type = el.getAttribute("data-embed-type") || "auto";
      renderInto(el, { title, url, type });
    });
  }

  function openLocalFile(file) {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    const type = detectType(file.name, "auto");
    if (window.openPreviewModal) {
      window.openPreviewModal(file.name, objectUrl, type, { fileObj: file, isLocal: true });
    }
  }

  document.addEventListener("DOMContentLoaded", initInlineEmbeds);

  window.DocViewer = {
    detectType,
    renderInto,
    openLocalFile,
    initInlineEmbeds
  };
})();
