(function (global) {
  "use strict";

  const STORAGE_KEY = "substack_print_draft_v1";

  const els = {
    fetchForm: document.querySelector("#fetch-form"),
    urlInput: document.querySelector("#substack-url"),
    fetchBtn: document.querySelector("#fetch-btn"),
    pasteModalBtn: document.querySelector("#paste-modal-btn"),
    saveDraftBtn: document.querySelector("#save-draft-btn"),
    resetBtn: document.querySelector("#reset-btn"),
    downloadPdfBtn: document.querySelector("#download-pdf-btn"),
    printBtn: document.querySelector("#print-btn"),

    mastheadInput: document.querySelector("#masthead-input"),
    columnSelect: document.querySelector("#column-select"),
    fontSelect: document.querySelector("#font-select"),
    paperSelect: document.querySelector("#paper-select"),
    fontSizeRange: document.querySelector("#font-size-range"),
    fontSizeValue: document.querySelector("#font-size-value"),
    toggleImagesBtn: document.querySelector("#toggle-images-btn"),
    undoBtn: document.querySelector("#undo-btn"),
    statusBar: document.querySelector("#status-bar"),

    newspaper: document.querySelector("#newspaper"),
    mastheadTitle: document.querySelector("#masthead-title"),
    articleTitle: document.querySelector("#article-title"),
    articleAuthor: document.querySelector("#article-author"),
    articleDate: document.querySelector("#article-date"),
    articleBody: document.querySelector("#article-body"),

    pasteModal: document.querySelector("#paste-modal"),
    closeModalBtn: document.querySelector("#close-modal-btn"),
    cancelPasteBtn: document.querySelector("#cancel-paste-btn"),
    applyPasteBtn: document.querySelector("#apply-paste-btn"),
    pasteInput: document.querySelector("#paste-input"),
  };

  let imagesHidden = false;
  let initialSnapshot = null;

  function setStatus(message, isError = false) {
    if (!els.statusBar) return;
    els.statusBar.textContent = message;
    els.statusBar.dataset.state = isError ? "error" : "info";
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&")
      .replaceAll("<", "<")
      .replaceAll(">", ">")
      .replaceAll('"', """);
  }

  function getStorageApi() {
    if (global.StorageModule && typeof global.StorageModule === "object") {
      return global.StorageModule;
    }
    return {
      save(data) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch {
          // Ignore quota or private-mode errors
        }
      },
      load() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          return raw ? JSON.parse(raw) : null;
        } catch {
          return null;
        }
      },
      clear() {
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch {
          // Ignore errors
        }
      },
    };
  }

  function collectState() {
    return {
      masthead: els.mastheadInput?.value ?? els.mastheadTitle?.textContent ?? "THE DAILY DISPATCH",
      columns: els.columnSelect?.value ?? "2",
      font: els.fontSelect?.value ?? "serif",
      paper: els.paperSelect?.value ?? "letter",
      fontSize: Number(els.fontSizeRange?.value ?? 16),
      title: els.articleTitle?.textContent ?? "",
      author: els.articleAuthor?.textContent ?? "",
      date: els.articleDate?.textContent ?? "",
      bodyHtml: els.articleBody?.innerHTML ?? "",
    };
  }

  function applyLayoutControls(state) {
    if (!els.newspaper) return;

    const cols = ["1", "2", "3"].includes(String(state.columns)) ? String(state.columns) : "2";
    const font = ["serif", "classic", "sans"].includes(state.font) ? state.font : "serif";
    const paper = ["letter", "a4"].includes(state.paper) ? state.paper : "letter";
    const size = Math.min(20, Math.max(13, Number(state.fontSize) || 16));

    els.newspaper.classList.remove(
      "cols-1",
      "cols-2",
      "cols-3",
      "font-serif",
      "font-classic",
      "font-sans",
      "paper-letter",
      "paper-a4"
    );
    els.newspaper.classList.add(`cols-${cols}`, `font-${font}`, `paper-${paper}`);
    els.newspaper.style.fontSize = `${size}px`;

    if (els.columnSelect) els.columnSelect.value = cols;
    if (els.fontSelect) els.fontSelect.value = font;
    if (els.paperSelect) els.paperSelect.value = paper;
    if (els.fontSizeRange) els.fontSizeRange.value = String(size);
    if (els.fontSizeValue) els.fontSizeValue.textContent = `${size}px`;

    if (state.masthead) {
      if (els.mastheadInput) els.mastheadInput.value = state.masthead;
      if (els.mastheadTitle) els.mastheadTitle.textContent = state.masthead;
    }
  }

  function applyArticleContent(article) {
    if (els.articleTitle && article.title) {
      els.articleTitle.textContent = article.title;
    }
    if (els.articleAuthor && typeof article.author === "string") {
      els.articleAuthor.textContent = article.author || "By Author Name";
    }
    if (els.articleDate && article.date) {
      els.articleDate.textContent = article.date;
    }
    if (els.articleBody && typeof article.bodyHtml === "string") {
      els.articleBody.innerHTML = article.bodyHtml;
    }
  }

  function parseHtmlFallback(html, sourceUrl) {
    if (global.Parser && typeof global.Parser.parseArticle === "function") {
      return global.Parser.parseArticle(html, sourceUrl);
    }

    const doc = new DOMParser().parseFromString(html, "text/html");
    if (sourceUrl) {
      const base = doc.createElement("base");
      base.href = sourceUrl;
      doc.head.prepend(base);
    }

    if (typeof global.Readability === "function") {
      const parsed = new global.Readability(doc).parse();
      if (parsed?.content) {
        return {
          title: parsed.title || "Untitled Article",
          author: parsed.byline || "By Author Name",
          date: new Date().toLocaleDateString(undefined, {
            year: "numeric",
            month: "long",
            day: "numeric",
          }),
          bodyHtml: parsed.content,
        };
      }
    }

    const fallback = doc.querySelector("article") || doc.querySelector("main") || doc.body;
    return {
      title: doc.title || "Untitled Article",
      author: "By Author Name",
      date: new Date().toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
      bodyHtml: fallback ? fallback.innerHTML : escapeHtml(html),
    };
  }

  async function runFetch() {
    const rawUrl = els.urlInput?.value || "";

    try {
      if (!global.Fetcher || typeof global.Fetcher.fetchHtml !== "function") {
        throw new Error(
          "Fetcher did not load. Hard-reload the page or use Paste HTML/Text."
        );
      }

      const cleanUrl =
        typeof global.Fetcher.normalizeUrl === "function"
          ? global.Fetcher.normalizeUrl(rawUrl)
          : rawUrl.trim();

      setStatus("Fetching article via proxy...");
      if (els.fetchBtn) els.fetchBtn.disabled = true;

      const html = await global.Fetcher.fetchHtml(cleanUrl);
      const parsed = parseHtmlFallback(html, cleanUrl);
      applyArticleContent(parsed);
      getStorageApi().save(collectState());
      setStatus("Article loaded. Click any text to edit before printing.");
    } catch (err) {
      setStatus(
        `${err?.message || "Failed to fetch article."} Use Paste HTML/Text to continue.`,
        true
      );
    } finally {
      if (els.fetchBtn) els.fetchBtn.disabled = false;
    }
  }

  function handleFetchSubmit(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    runFetch();
    return false;
  }

  function openPasteModal() {
    if (!els.pasteModal) return;
    els.pasteModal.hidden = false;
    els.pasteInput?.focus();
  }

  function closePasteModal() {
    if (!els.pasteModal) return;
    els.pasteModal.hidden = true;
  }

  function handleApplyPaste() {
    const raw = (els.pasteInput?.value || "").trim();
    if (!raw) {
      setStatus("Paste HTML or article text first.", true);
      return;
    }

    const looksLikeHtml = /<[a-z][\s\S]*>/i.test(raw);
    const parsed = looksLikeHtml
      ? parseHtmlFallback(raw, els.urlInput?.value || "https://substack.com")
      : {
          title: "Pasted Newsletter Edition",
          author: "By Author Name",
          date: new Date().toLocaleDateString(undefined, {
            year: "numeric",
            month: "long",
            day: "numeric",
          }),
          bodyHtml: raw
            .split(/\n{2,}/)
            .map((p) => `<p>${escapeHtml(p.trim())}</p>`)
            .join(""),
        };

    applyArticleContent(parsed);
    getStorageApi().save(collectState());
    closePasteModal();
    setStatus("Pasted content formatted into newspaper layout.");
  }

  function handleSaveDraft() {
    getStorageApi().save(collectState());
    setStatus("Draft saved locally.");
  }

  function handleReset() {
    getStorageApi().clear();
    if (initialSnapshot) {
      applyLayoutControls(initialSnapshot);
      applyArticleContent(initialSnapshot);
    }
    setStatus("Reset to initial newspaper layout.");
  }

  function handleExportPdf() {
    if (global.Exporter && typeof global.Exporter.exportPdf === "function") {
      global.Exporter.exportPdf(els.newspaper, collectState());
      return;
    }

    if (typeof global.html2pdf === "function" && els.newspaper) {
      const paperSize = els.paperSelect?.value === "a4" ? "a4" : "letter";
      global
        .html2pdf()
        .set({
          margin: 10,
          filename: "substack-print.pdf",
          image: { type: "jpeg", quality: 0.95 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: "mm", format: paperSize, orientation: "portrait" },
        })
        .from(els.newspaper)
        .save();
      return;
    }

    global.print();
  }

  function handleFormatCommand(cmd) {
    if (!cmd) return;
    document.execCommand(cmd, false, null);
    getStorageApi().save(collectState());
  }

  function handleToggleImages() {
    if (!els.articleBody) return;
    imagesHidden = !imagesHidden;
    els.articleBody.querySelectorAll("img, figure").forEach((node) => {
      node.style.display = imagesHidden ? "none" : "";
    });
    setStatus(imagesHidden ? "Images hidden for print." : "Images shown.");
  }

  function bindEvents() {
    els.fetchForm?.addEventListener("submit", handleFetchSubmit);
    els.fetchBtn?.addEventListener("click", (event) => {
      event.preventDefault();
      runFetch();
    });

    els.pasteModalBtn?.addEventListener("click", openPasteModal);
    els.closeModalBtn?.addEventListener("click", closePasteModal);
    els.cancelPasteBtn?.addEventListener("click", closePasteModal);
    els.applyPasteBtn?.addEventListener("click", handleApplyPaste);

    els.pasteModal?.addEventListener("click", (e) => {
      if (e.target && e.target.hasAttribute("data-close-modal")) {
        closePasteModal();
      }
    });

    els.saveDraftBtn?.addEventListener("click", handleSaveDraft);
    els.resetBtn?.addEventListener("click", handleReset);
    els.downloadPdfBtn?.addEventListener("click", handleExportPdf);
    els.printBtn?.addEventListener("click", () => global.print());

    const syncLayout = () => {
      const state = collectState();
      applyLayoutControls(state);
      getStorageApi().save(state);
    };

    els.mastheadInput?.addEventListener("input", syncLayout);
    els.columnSelect?.addEventListener("change", syncLayout);
    els.fontSelect?.addEventListener("change", syncLayout);
    els.paperSelect?.addEventListener("change", syncLayout);
    els.fontSizeRange?.addEventListener("input", syncLayout);

    document.querySelectorAll(".tool-btn[data-cmd]").forEach((btn) => {
      btn.addEventListener("click", () => handleFormatCommand(btn.dataset.cmd));
    });

    els.toggleImagesBtn?.addEventListener("click", handleToggleImages);
    els.undoBtn?.addEventListener("click", () => {
      document.execCommand("undo", false, null);
      getStorageApi().save(collectState());
    });

    els.newspaper?.addEventListener("input", () => {
      if (els.mastheadInput && els.mastheadTitle) {
        els.mastheadInput.value = els.mastheadTitle.textContent.trim();
      }
      getStorageApi().save(collectState());
    });
  }

  function init() {
    initialSnapshot = collectState();
    const saved = getStorageApi().load();
    if (saved) {
      applyLayoutControls(saved);
      applyArticleContent(saved);
    } else {
      applyLayoutControls(initialSnapshot);
    }

    if (global.Editor && typeof global.Editor.init === "function") {
      global.Editor.init({
        newspaper: els.newspaper,
        onChange: () => getStorageApi().save(collectState()),
      });
    }

    bindEvents();
  }

  if (document.readyState === "loading") {
    global.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
