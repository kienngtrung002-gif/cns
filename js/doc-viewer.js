/**
 * TRÌNH ĐỌC TÀI LIỆU ĐA ĐỊNH DẠNG (EDITORIAL DOCUMENT READER)
 * ---------------------------------------------------------------------------
 * Hỗ trợ tự động nạp thư viện theo nhu cầu (lazy-load, không làm chậm trang):
 * - PDF (.pdf)          : PDF.js (chuyển trang, cuộn liên tục, phóng to/thu nhỏ, dự phòng Native/Google)
 * - Word (.docx)        : Mammoth.js đọc trực tiếp + chuyển đổi Office Online / Google Viewer
 * - Office (.doc, .ppt*): Office Online Viewer + Google Docs Viewer
 * - Bảng tính (.xlsx,.xls,.csv): SheetJS hiển thị bảng Booktabs đa sheet + tìm kiếm dòng
 * - Markdown (.md)      : Marked.js + DOMPurify (chuyển đổi Bản trình bày / Mã nguồn)
 * - Văn bản & Mã nguồn  : .txt, .json, .js, .css, .html, .py, .xml, .yml (định dạng JSON, sao chép)
 * - Hình ảnh            : Lightbox có phóng to, thu nhỏ, xoay 90°
 * - Video & Âm thanh    : Trình phát HTML5 có điều chỉnh tốc độ (0.75x - 2x)
 */
(function () {
  const loadedScripts = {};

  function loadScript(urls) {
    const key = urls[0];
    if (loadedScripts[key]) return loadedScripts[key];

    loadedScripts[key] = new Promise((resolve, reject) => {
      let idx = 0;
      function tryNext() {
        if (idx >= urls.length) {
          reject(new Error("Không thể tải thư viện đọc tài liệu từ CDN."));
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
    ]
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
    if (["xlsx", "xls", "csv"].includes(ext)) return "sheet";
    if (["doc", "ppt", "pptx"].includes(ext)) return "office";
    if (["md", "markdown"].includes(ext)) return "markdown";
    if (["txt", "json", "js", "css", "html", "htm", "py", "xml", "yml", "yaml", "sql", "log"].includes(ext)) return "text";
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

  /* =========================================================================
     1. TRÌNH ĐỌC PDF (PDF.js + Dự phòng trình duyệt / Google Docs)
     ========================================================================= */
  async function renderPdf(container, source) {
    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group">
            <button type="button" class="btn-xs" data-act="prev" title="Trang trước">◀ Trước</button>
            <span class="reader-page-box">
              Trang <input type="number" class="reader-page-input" data-act="page-input" min="1" value="1"> / <span data-role="page-count">…</span>
            </span>
            <button type="button" class="btn-xs" data-act="next" title="Trang sau">Sau ▶</button>
          </div>
          <div class="reader-group">
            <button type="button" class="btn-xs" data-act="zoom-out" title="Thu nhỏ">−</button>
            <span class="reader-zoom-label" data-role="zoom-label">100%</span>
            <button type="button" class="btn-xs" data-act="zoom-in" title="Phóng to">+</button>
            <button type="button" class="btn-xs" data-act="fit" title="Vừa khung">Vừa khung</button>
          </div>
          <div class="reader-group">
            <button type="button" class="btn-xs" data-act="mode-toggle" title="Đổi chế độ xem">Cuộn tất cả</button>
            <select class="reader-select" data-act="engine-select" aria-label="Chọn bộ đọc PDF">
              <option value="pdfjs">Trình đọc PDF.js</option>
              <option value="native">Trình duyệt gốc</option>
              <option value="google">Google Docs Viewer</option>
            </select>
          </div>
        </div>
        <div class="reader-stage pdf-stage" data-role="stage">
          <div class="reader-loading">Đang khởi tạo trình đọc PDF.js và nạp tài liệu...</div>
        </div>
      </div>
    `;

    const stage = container.querySelector('[data-role="stage"]');
    const pageInput = container.querySelector('[data-act="page-input"]');
    const pageCountEl = container.querySelector('[data-role="page-count"]');
    const zoomLabel = container.querySelector('[data-role="zoom-label"]');
    const modeBtn = container.querySelector('[data-act="mode-toggle"]');
    const engineSelect = container.querySelector('[data-act="engine-select"]');

    let pdfDoc = null;
    let currentPage = 1;
    let scale = 1.2;
    let viewAll = false;
    let renderToken = 0;

    function showNativeFallback(notice) {
      const absUrl = source.url ? toAbsoluteUrl(source.url) : "";
      if (!absUrl) {
        stage.innerHTML = `<div class="reader-notice">Không có đường dẫn để mở trình duyệt gốc.</div>`;
        return;
      }
      stage.innerHTML = `
        ${notice ? `<div class="reader-notice">${notice}</div>` : ""}
        <iframe class="reader-iframe" src="${absUrl}" title="${escapeHtml(source.title)}"></iframe>
      `;
    }

    function showGoogleFallback() {
      if (!source.url || !window.location.protocol.startsWith("http")) {
        stage.innerHTML = `<div class="reader-notice">Google Docs Viewer chỉ hoạt động khi trang đã xuất bản trên Internet (GitHub Pages / HTTPS). Vui lòng chuyển lại chế độ <strong>PDF.js</strong> hoặc <strong>Trình duyệt gốc</strong>.</div>`;
        return;
      }
      const absUrl = toAbsoluteUrl(source.url);
      const gUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(absUrl)}`;
      stage.innerHTML = `<iframe class="reader-iframe" src="${gUrl}" title="${escapeHtml(source.title)}"></iframe>`;
    }

    async function renderSinglePage(num, token) {
      if (!pdfDoc || token !== renderToken) return;
      const page = await pdfDoc.getPage(num);
      if (token !== renderToken) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.className = "pdf-page-canvas";
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = Math.floor(viewport.width) + "px";
      canvas.style.height = Math.floor(viewport.height) + "px";

      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      stage.innerHTML = "";
      stage.appendChild(canvas);

      await page.render({ canvasContext: ctx, viewport }).promise;
      pageInput.value = num;
      zoomLabel.textContent = Math.round((scale / 1.2) * 100) + "%";
    }

    async function renderAllPages(token) {
      if (!pdfDoc || token !== renderToken) return;
      stage.innerHTML = `<div class="pdf-pages-stack"></div>`;
      const stack = stage.querySelector(".pdf-pages-stack");
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      zoomLabel.textContent = Math.round((scale / 1.2) * 100) + "%";

      for (let p = 1; p <= pdfDoc.numPages; p++) {
        if (token !== renderToken) return;
        const page = await pdfDoc.getPage(p);
        if (token !== renderToken) return;

        const viewport = page.getViewport({ scale });
        const wrap = document.createElement("div");
        wrap.className = "pdf-page-wrap";
        wrap.innerHTML = `<div class="pdf-page-badge">Trang ${p} / ${pdfDoc.numPages}</div>`;

        const canvas = document.createElement("canvas");
        canvas.className = "pdf-page-canvas";
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = Math.floor(viewport.width) + "px";
        canvas.style.height = Math.floor(viewport.height) + "px";

        const ctx = canvas.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        wrap.appendChild(canvas);
        stack.appendChild(wrap);
        await page.render({ canvasContext: ctx, viewport }).promise;
      }
    }

    async function redraw() {
      renderToken++;
      const token = renderToken;
      if (engineSelect.value === "native") {
        showNativeFallback("");
        return;
      }
      if (engineSelect.value === "google") {
        showGoogleFallback();
        return;
      }
      if (!pdfDoc) return;
      if (viewAll) {
        await renderAllPages(token);
      } else {
        await renderSinglePage(currentPage, token);
      }
    }

    async function fitToWidth() {
      if (!pdfDoc) return;
      const page = await pdfDoc.getPage(currentPage);
      const baseViewport = page.getViewport({ scale: 1 });
      const available = Math.max(300, stage.clientWidth - 40);
      scale = Math.max(0.5, Math.min(2.6, available / baseViewport.width));
      await redraw();
    }

    container.querySelector('[data-act="prev"]').addEventListener("click", () => {
      if (!pdfDoc || currentPage <= 1) return;
      viewAll = false;
      modeBtn.textContent = "Cuộn tất cả";
      currentPage--;
      redraw();
    });

    container.querySelector('[data-act="next"]').addEventListener("click", () => {
      if (!pdfDoc || currentPage >= pdfDoc.numPages) return;
      viewAll = false;
      modeBtn.textContent = "Cuộn tất cả";
      currentPage++;
      redraw();
    });

    pageInput.addEventListener("change", () => {
      if (!pdfDoc) return;
      const val = Math.max(1, Math.min(pdfDoc.numPages, parseInt(pageInput.value, 10) || 1));
      currentPage = val;
      viewAll = false;
      modeBtn.textContent = "Cuộn tất cả";
      redraw();
    });

    container.querySelector('[data-act="zoom-in"]').addEventListener("click", () => {
      scale = Math.min(3.0, +(scale + 0.2).toFixed(2));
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
    });

    engineSelect.addEventListener("change", redraw);

    // Khởi tạo PDF.js
    try {
      await loadScript(LIBS.pdfjs);
      if (!window.pdfjsLib) throw new Error("pdfjsLib không sẵn sàng");
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = LIBS.pdfWorker;

      let loadingTask;
      if (source.fileObj || source.arrayBuffer) {
        const buf = await fetchArrayBuffer(source);
        loadingTask = window.pdfjsLib.getDocument({ data: new Uint8Array(buf) });
      } else if (window.location.protocol === "file:") {
        engineSelect.value = "native";
        showNativeFallback(
          "Đang mở bằng giao thức cục bộ <code>file://</code> — trình duyệt tự chuyển sang khung đọc PDF gốc. Khi triển khai lên <strong>GitHub Pages</strong> (hoặc dùng nút <em>Đọc thử tệp từ máy</em>), trình đọc PDF.js sẽ hoạt động đầy đủ."
        );
        return;
      } else {
        loadingTask = window.pdfjsLib.getDocument({ url: source.url });
      }

      pdfDoc = await loadingTask.promise;
      pageCountEl.textContent = String(pdfDoc.numPages);
      pageInput.max = String(pdfDoc.numPages);
      await fitToWidth();
    } catch (err) {
      engineSelect.value = "native";
      showNativeFallback(
        `Không thể nạp PDF bằng PDF.js (${escapeHtml(err.message)}). Đã tự động chuyển sang trình đọc PDF mặc định của trình duyệt.`
      );
    }
  }

  /* =========================================================================
     2. TRÌNH ĐỌC WORD (.docx) — Mammoth.js + Office Online / Google Viewer
     ========================================================================= */
  async function renderDocx(container, source) {
    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group">
            <span class="reader-badge">Trình đọc Word (DOCX)</span>
          </div>
          <div class="reader-group">
            <select class="reader-select" data-act="docx-engine" aria-label="Chọn chế độ đọc DOCX">
              <option value="mammoth">Đọc trực tiếp (Mammoth)</option>
              <option value="office">Microsoft Office Online</option>
              <option value="google">Google Docs Viewer</option>
            </select>
          </div>
        </div>
        <div class="reader-stage" data-role="stage">
          <div class="reader-loading">Đang chuyển đổi tài liệu Word sang định dạng đọc trực tuyến...</div>
        </div>
      </div>
    `;

    const stage = container.querySelector('[data-role="stage"]');
    const engineSelect = container.querySelector('[data-act="docx-engine"]');

    async function renderMammoth() {
      stage.innerHTML = `<div class="reader-loading">Đang đọc nội dung tệp .docx...</div>`;
      try {
        await Promise.all([loadScript(LIBS.mammoth), loadScript(LIBS.purify).catch(() => {})]);
        const arrayBuffer = await fetchArrayBuffer(source);
        const result = await window.mammoth.convertToHtml({ arrayBuffer });
        const clean = sanitizeHtml(result.value || "<p><em>Tệp không có nội dung văn bản.</em></p>");
        stage.innerHTML = `<article class="editorial-doc-paper">${clean}</article>`;
      } catch (err) {
        stage.innerHTML = `
          <div class="reader-notice">
            Không thể phân tích trực tiếp tệp <code>.docx</code> (${escapeHtml(err.message)}).
            Nếu bạn đang mở từ máy tính (<code>file://</code>), hãy dùng nút <strong>Đọc thử tệp từ máy</strong> hoặc đẩy lên GitHub Pages.
          </div>
        `;
      }
    }

    function renderExternal(mode) {
      if (!source.url || !window.location.protocol.startsWith("http")) {
        stage.innerHTML = `<div class="reader-notice">Trình xem trực tuyến yêu cầu đường dẫn công khai (GitHub Pages / HTTPS). Vui lòng chọn chế độ <strong>Đọc trực tiếp (Mammoth)</strong>.</div>`;
        return;
      }
      const absUrl = toAbsoluteUrl(source.url);
      const viewerUrl =
        mode === "office"
          ? `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(absUrl)}`
          : `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(absUrl)}`;
      stage.innerHTML = `<iframe class="reader-iframe" src="${viewerUrl}" title="${escapeHtml(source.title)}"></iframe>`;
    }

    engineSelect.addEventListener("change", () => {
      if (engineSelect.value === "mammoth") renderMammoth();
      else renderExternal(engineSelect.value);
    });

    await renderMammoth();
  }

  /* =========================================================================
     3. TRÌNH ĐỌC POWERPOINT & DOC CŨ (.pptx, .ppt, .doc)
     ========================================================================= */
  function renderOfficeExternal(container, source) {
    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group">
            <span class="reader-badge">Trình xem Slide / Office</span>
          </div>
          <div class="reader-group">
            <select class="reader-select" data-act="office-engine" aria-label="Chọn bộ xem Office">
              <option value="office">Microsoft Office Online</option>
              <option value="google">Google Docs Viewer</option>
            </select>
          </div>
        </div>
        <div class="reader-stage" data-role="stage"></div>
      </div>
    `;

    const stage = container.querySelector('[data-role="stage"]');
    const select = container.querySelector('[data-act="office-engine"]');

    function draw() {
      if (!source.url || !window.location.protocol.startsWith("http")) {
        stage.innerHTML = `
          <div class="reader-notice">
            Tệp <code>${escapeHtml(source.title)}</code> cần được xuất bản trên <strong>GitHub Pages (HTTPS)</strong> để Microsoft Office Online hoặc Google Docs Viewer hiển thị trực tiếp. Bạn vẫn có thể bấm <strong>Tải xuống</strong> để mở trên máy.
          </div>
        `;
        return;
      }
      const absUrl = toAbsoluteUrl(source.url);
      const url =
        select.value === "office"
          ? `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(absUrl)}`
          : `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(absUrl)}`;
      stage.innerHTML = `<iframe class="reader-iframe" src="${url}" title="${escapeHtml(source.title)}"></iframe>`;
    }

    select.addEventListener("change", draw);
    draw();
  }

  /* =========================================================================
     4. TRÌNH ĐỌC BẢNG TÍNH EXCEL & CSV (.xlsx, .xls, .csv) — SheetJS
     ========================================================================= */
  async function renderSheet(container, source) {
    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group" data-role="sheet-tabs">
            <span class="reader-badge">Bảng tính (Excel / CSV)</span>
          </div>
          <div class="reader-group">
            <input type="search" class="reader-search" data-act="sheet-search" placeholder="Lọc nhanh dòng trong bảng...">
          </div>
        </div>
        <div class="reader-stage" data-role="stage">
          <div class="reader-loading">Đang nạp trình đọc bảng tính SheetJS...</div>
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
      stage.innerHTML = `<div class="reader-notice">Không thể đọc bảng tính (${escapeHtml(err.message)}). Vui lòng tải xuống tệp hoặc mở trên GitHub Pages.</div>`;
    }
  }

  /* =========================================================================
     5. TRÌNH ĐỌC MARKDOWN (.md) — Marked.js + DOMPurify
     ========================================================================= */
  async function renderMarkdown(container, source) {
    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group">
            <span class="reader-badge">Tài liệu Markdown</span>
          </div>
          <div class="reader-group">
            <button type="button" class="btn-xs btn-xs-primary" data-act="md-rendered">Bản trình bày</button>
            <button type="button" class="btn-xs" data-act="md-raw">Mã nguồn</button>
            <button type="button" class="btn-xs" data-act="copy">Sao chép</button>
          </div>
        </div>
        <div class="reader-stage" data-role="stage">
          <div class="reader-loading">Đang định dạng tài liệu Markdown...</div>
        </div>
      </div>
    `;

    const stage = container.querySelector('[data-role="stage"]');
    const btnRendered = container.querySelector('[data-act="md-rendered"]');
    const btnRaw = container.querySelector('[data-act="md-raw"]');
    const btnCopy = container.querySelector('[data-act="copy"]');

    try {
      const [rawText] = await Promise.all([
        fetchText(source),
        loadScript(LIBS.marked),
        loadScript(LIBS.purify).catch(() => {})
      ]);

      function showRendered() {
        btnRendered.classList.add("btn-xs-primary");
        btnRaw.classList.remove("btn-xs-primary");
        const html = window.marked ? window.marked.parse(rawText) : `<pre>${escapeHtml(rawText)}</pre>`;
        stage.innerHTML = `<article class="editorial-doc-paper">${sanitizeHtml(html)}</article>`;
      }

      function showRaw() {
        btnRaw.classList.add("btn-xs-primary");
        btnRendered.classList.remove("btn-xs-primary");
        stage.innerHTML = `<pre class="reader-code-view"><code>${escapeHtml(rawText)}</code></pre>`;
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

  /* =========================================================================
     6. TRÌNH ĐỌC VĂN BẢN & MÃ NGUỒN (.txt, .json, .js, .py, .html...)
     ========================================================================= */
  async function renderText(container, source) {
    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group">
            <span class="reader-badge">Văn bản / Mã nguồn (${escapeHtml(getExt(source.title).toUpperCase() || "TXT")})</span>
          </div>
          <div class="reader-group">
            <button type="button" class="btn-xs" data-act="wrap">Ngắt dòng: Bật</button>
            <button type="button" class="btn-xs" data-act="copy">Sao chép</button>
          </div>
        </div>
        <div class="reader-stage" data-role="stage">
          <div class="reader-loading">Đang nạp nội dung văn bản...</div>
        </div>
      </div>
    `;

    const stage = container.querySelector('[data-role="stage"]');
    const wrapBtn = container.querySelector('[data-act="wrap"]');
    const copyBtn = container.querySelector('[data-act="copy"]');
    let wrapOn = true;

    try {
      let text = await fetchText(source);
      if (getExt(source.title) === "json") {
        try {
          text = JSON.stringify(JSON.parse(text), null, 2);
        } catch (_) {}
      }

      stage.innerHTML = `<pre class="reader-code-view wrap-on"><code>${escapeHtml(text)}</code></pre>`;
      const pre = stage.querySelector("pre");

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

  /* =========================================================================
     7. TRÌNH XEM HÌNH ẢNH (Phóng to / Thu nhỏ / Xoay)
     ========================================================================= */
  function renderImage(container, source) {
    let zoom = 1;
    let rotate = 0;

    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group">
            <span class="reader-badge">Trình xem ảnh minh họa</span>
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

  /* =========================================================================
     8. TRÌNH PHÁT VIDEO & ÂM THANH (Điều chỉnh tốc độ phát)
     ========================================================================= */
  function renderMedia(container, source, kind) {
    const tag = kind === "video"
      ? `<video class="reader-video" src="${source.url}" controls playsinline></video>`
      : `<div class="reader-audio-box"><div class="reader-audio-title">${escapeHtml(source.title)}</div><audio class="reader-audio" src="${source.url}" controls></audio></div>`;

    container.innerHTML = `
      <div class="doc-reader">
        <div class="reader-toolbar">
          <div class="reader-group">
            <span class="reader-badge">${kind === "video" ? "Trình phát Video" : "Trình phát Âm thanh"}</span>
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

  /* =========================================================================
     API CÔNG KHAI: renderInto / openModal / openLocalFile / initInlineEmbeds
     ========================================================================= */
  async function renderInto(container, source) {
    const type = detectType(source.title || source.url, source.type);
    if (type === "pdf") return renderPdf(container, source);
    if (type === "docx") return renderDocx(container, source);
    if (type === "office") return renderOfficeExternal(container, source);
    if (type === "sheet") return renderSheet(container, source);
    if (type === "markdown") return renderMarkdown(container, source);
    if (type === "text") return renderText(container, source);
    if (type === "image") return renderImage(container, source);
    if (type === "video" || type === "audio") return renderMedia(container, source, type);

    container.innerHTML = `
      <div class="reader-notice">
        Định dạng tệp <code>${escapeHtml(source.title)}</code> chưa hỗ trợ đọc trực tiếp trong trình duyệt. Vui lòng bấm <strong>Tải xuống</strong> hoặc <strong>Mở tab mới</strong>.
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
