(function (global) {
  "use strict";

  const STORAGE_KEY = "substack_print_draft_v1";

  let els = {};
  let imagesHidden = false;
  let initialSnapshot = null;

  function queryElements() {
    return {
      fetchForm: document.getElementById("fetch-form"),
      urlInput: document.getElementById("substack-url"),
      fetchBtn: document.getElementById("fetch-btn"),
      pasteModalBtn: document.getElementById("paste-modal-btn"),
      saveDraftBtn: document.getElementById("save-draft-btn"),
      resetBtn: document.getElementById("reset-btn"),
      downloadPdfBtn: document.getElementById("download-pdf-btn"),
      printBtn: document.getElementById("print-btn"),

      mastheadInput: document.getElementById("masthead-input"),
      columnSelect: document.getElementById("column-select"),
      fontSelect: document.getElementById("font-select"),
      paperSelect: document.getElementById("paper-select"),
      fontSizeRange: document.getElementById("font-size-range"),
      fontSizeValue: document.getElementById("font-size-value"),
      toggleImagesBtn: document.getElementById("toggle-images-btn"),
      undoBtn: document.getElementById("undo-btn"),
      statusBar: document.getElementById("status-bar"),

      newspaper: document.getElementById("newspaper"),
      mastheadTitle: document.getElementById("masthead-title"),
      articleTitle: document.getElementById("article-title"),
      articleAuthor: document.getElementById("article-author"),
      articleDate: document.getElementById("article-date"),
      articleBody: document.getElementById("article-body"),

      pasteModal: document.getElementById("paste-modal"),
      closeModalBtn: document.getElementById("close-modal-btn"),
      cancelPasteBtn: document.getElementById("cancel-paste-btn"),
      applyPasteBtn: document.getElementById("apply-paste-btn"),
      pasteInput: document.getElementById("paste-input"),
    };
  }

  function setStatus(message, isError) {
    if (!els.statusBar) return;
    els.statusBar.textContent = message;
    els.statusBar.dataset.state = isError ? "error" : "info";
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&")
      .replace(/</g, "<")
      .replace(/>/g, ">")
      .replace(/"/g, """);
  }

  function storageSave(data) {
    if (global.StorageModule && typeof global.StorageModule.save === "function") {
      return global.StorageModule.save(data);
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (_) {
      return false;
    }
  }

  function storageLoad() {
    if (global.StorageModule && typeof global.StorageModule.load === "function") {
      return global.StorageModule.load();
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function storageClear() {
    if (global.StorageModule && typeof global.StorageModule.clear === "function") {
      return global.StorageModule.clear();
    }
    try {
      localStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (_) {
      return false;
    }
  }

  function collectState() {
    return {
      masthead:
        (els.mastheadInput && els.mastheadInput.value) ||
        (els.mastheadTitle && els.mastheadTitle.textContent) ||
        "THE DAILY DISPATCH",
      columns: (els.columnSelect && els.columnSelect.value) || "2",
      font: (els.fontSelect && els.fontSelect.value) || "serif",
      paper: (els.paperSelect && els.paperSelect.value) || "letter",
      fontSize: Number((els.fontSizeRange && els.fontSizeRange.value) || 16),
      title: (els.articleTitle && els.articleTitle.textContent) || "",
      author: (els.articleAuthor && els.articleAuthor.textContent) || "",
      date: (els.articleDate && els.articleDate.textContent) || "",
      bodyHtml: (els.articleBody && els.articleBody.innerHTML) || "",
    };
  }

  function applyLayoutControls(state) {
    if (!els.newspaper || !state) return;

    const cols = ["1", "2", "3"].indexOf(String(state.columns)) !== -1
      ? String(state.columns)
      : "2";
    const font = ["serif", "classic", "sans"].indexOf(state.font) !== -1
      ? state.font
      : "serif";
    const paper = ["letter", "a4"].indexOf(state.paper) !== -1
      ? state.paper
      : "letter";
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
    els.newspaper.classList.add("cols-" + cols, "font-" + font, "paper-" + paper);
    els.newspaper.style.fontSize = size + "px";

    if (els.columnSelect) els.columnSelect.value = cols;
    if (els.fontSelect) els.fontSelect.value = font;
    if (els.paperSelect) els.paperSelect.value = paper;
    if (els.fontSizeRange) els.fontSizeRange.value = String(size);
    if (els.fontSizeValue) els.fontSizeValue.textContent = size + "px";

    if (state.masthead) {
      if (els.mastheadInput) els.mastheadInput.value = state.masthead;
      if (els.mastheadTitle) els.mastheadTitle.textContent = state.masthead;
    }
  }

  function applyArticleContent(article) {
    if (!article) return;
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

    const doc = new DOMParser().parseFromString(String(html || ""), "text/html");
    if (sourceUrl) {
      const base = doc.createElement("base");
      base.href = sourceUrl;
      doc.head.prepend(base);
    }

    if (typeof global.Readability === "function") {
      try {
        const parsed = new global.Readability(doc.cloneNode(true)).parse();
        if (parsed && parsed.content) {
          return {
            title: parsed.title || "Untitled Article",
            author: parsed.byline || "By Author Name",
            date: new Date().toLocaleDateString(),
            bodyHtml: parsed.content,
          };
        }
      } catch (_) {}
    }

    const fallback = doc.querySelector("article") || doc.querySelector("main") || doc.body;
    return {
      title: doc.title || "Untitled Article",
      author: "By Author Name",
      date: new Date().toLocaleDateString(),
      bodyHtml: fallback ? fallback.innerHTML : escapeHtml(html),
    };
  }

  async function runFetch() {
    const rawUrl = (els.urlInput && els.urlInput.value) || "";
    try {
      if (!global.Fetcher || typeof global.Fetcher.fetchHtml !== "function") {
        throw new Error("Fetcher did not load. Use Paste HTML/Text.");
      }
      const cleanUrl =
        typeof global.Fetcher.normalizeUrl === "function"
          ? global.Fetcher.normalizeUrl(rawUrl)
          : rawUrl.trim();

      setStatus("Fetching article via proxy...", false);
      if (els.fetchBtn) els.fetchBtn.disabled = true;

      const html = await global.Fetcher.fetchHtml(cleanUrl);
      const parsed = parseHtmlFallback(html, cleanUrl);
      applyArticleContent(parsed);
      storageSave(collectState());
      setStatus("Article loaded.", false);
    } catch (err) {
      setStatus(
        (err && err.message ? err.message : "Failed to fetch article.") +
          " Use Paste HTML/Text.",
        true
      );
    } finally {
      if (els.fetchBtn) els.fetchBtn.disabled = false;
    }
  }

  function openPasteModal() {
    if (!els.pasteModal) return;
    els.pasteModal.hidden = false;
    els.pasteModal.style.display = "flex";
    if (els.pasteInput) els.pasteInput.focus();
  }

  function closePasteModal() {
    if (!els.pasteModal) return;
    els.pasteModal.hidden = true;
    els.pasteModal.style.display = "none";
  }

  function handleApplyPaste() {
    const raw = ((els.pasteInput && els.pasteInput.value) || "").trim();
    if (!raw) {
      setStatus("Paste HTML or article text first.", true);
      return;
    }

    const looksLikeHtml = /<[a-z][\s\S]*>/i.test(raw);
    const parsed = looksLikeHtml
      ? parseHtmlFallback(raw, (els.urlInput && els.urlInput.value) || "https://substack.com")
      : {
          title: "Pasted Newsletter Edition",
          author: "By Author Name",
          date: new Date().toLocaleDateString(),
          bodyHtml: raw
            .split(/\n{2,}/)
            .map(function (p) {
              return "<p>" + escapeHtml(p.trim()) + "</p>";
            })
            .join(""),
        };

    applyArticleContent(parsed);
    storageSave(collectState());
    closePasteModal();
    setStatus("Pasted content formatted into newspaper layout.", false);
  }

  function handleExportPdf() {
    if (global.Exporter && typeof global.Exporter.exportPdf === "function") {
      global.Exporter.exportPdf(els.newspaper, collectState());
      return;
    }
    if (typeof global.html2pdf === "function" && els.newspaper) {
      const paperSize = els.paperSelect && els.paperSelect.value === "a4" ? "a4" : "letter";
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

  function bindEvents() {
    if (els.fetchForm) {
      els.fetchForm.addEventListener("submit", function (e) {
        e.preventDefault();
        e.stopPropagation();
        runFetch();
      });
    }
    if (els.fetchBtn) {
      els.fetchBtn.addEventListener("click", function (e) {
        e.preventDefault();
        runFetch();
      });
    }

    if (els.pasteModalBtn) els.pasteModalBtn.addEventListener("click", openPasteModal);
    if (els.closeModalBtn) els.closeModalBtn.addEventListener("click", closePasteModal);
    if (els.cancelPasteBtn) els.cancelPasteBtn.addEventListener("click", closePasteModal);
    if (els.applyPasteBtn) els.applyPasteBtn.addEventListener("click", handleApplyPaste);

    if (els.pasteModal) {
      els.pasteModal.addEventListener("click", function (e) {
        if (e.target && e.target.hasAttribute("data-close-modal")) {
          closePasteModal();
        }
      });
    }

    if (els.saveDraftBtn) {
      els.saveDraftBtn.addEventListener("click", function () {
        storageSave(collectState());
        setStatus("Draft saved locally.", false);
      });
    }

    if (els.resetBtn) {
      els.resetBtn.addEventListener("click", function () {
        storageClear();
        if (initialSnapshot) {
          applyLayoutControls(initialSnapshot);
          applyArticleContent(initialSnapshot);
        }
        setStatus("Reset to initial newspaper layout.", false);
      });
    }

    if (els.downloadPdfBtn) {
      els.downloadPdfBtn.addEventListener("click", handleExportPdf);
    }

    if (els.printBtn) {
      els.printBtn.addEventListener("click", function () {
        global.print();
      });
    }

    function syncLayout() {
      const state = collectState();
      applyLayoutControls(state);
      storageSave(state);
    }

    if (els.mastheadInput) els.mastheadInput.addEventListener("input", syncLayout);
    if (els.columnSelect) els.columnSelect.addEventListener("change", syncLayout);
    if (els.fontSelect) els.fontSelect.addEventListener("change", syncLayout);
    if (els.paperSelect) els.paperSelect.addEventListener("change", syncLayout);
    if (els.fontSizeRange) els.fontSizeRange.addEventListener("input", syncLayout);

    document.querySelectorAll(".tool-btn[data-cmd]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const cmd = btn.getAttribute("data-cmd");
        if (global.Editor && typeof global.Editor.applyCommand === "function") {
          global.Editor.applyCommand(cmd);
        } else {
          document.execCommand(cmd, false, null);
        }
        storageSave(collectState());
      });
    });

    if (els.toggleImagesBtn) {
      els.toggleImagesBtn.addEventListener("click", function () {
        imagesHidden = !imagesHidden;
        if (global.Editor && typeof global.Editor.setImagesVisible === "function") {
          global.Editor.setImagesVisible(!imagesHidden);
        } else if (els.articleBody) {
          els.articleBody.querySelectorAll("img, figure").forEach(function (node) {
            node.style.display = imagesHidden ? "none" : "";
          });
        }
        setStatus(imagesHidden ? "Images hidden for print." : "Images shown.", false);
      });
    }

    if (els.undoBtn) {
      els.undoBtn.addEventListener("click", function () {
        document.execCommand("undo", false, null);
        storageSave(collectState());
      });
    }

    if (els.newspaper) {
      els.newspaper.addEventListener("input", function () {
        if (els.mastheadInput && els.mastheadTitle) {
          els.mastheadInput.value = els.mastheadTitle.textContent.trim();
        }
        storageSave(collectState());
      });
    }
  }

  function init() {
    els = queryElements();
    closePasteModal();
    initialSnapshot = collectState();

    const saved = storageLoad();
    if (saved) {
      applyLayoutControls(saved);
      applyArticleContent(saved);
    } else {
      applyLayoutControls(initialSnapshot);
    }

    if (global.Editor && typeof global.Editor.init === "function") {
      try {
        global.Editor.init({
          newspaper: els.newspaper,
          onChange: function () {
            storageSave(collectState());
          },
        });
      } catch (_) {}
    }

    bindEvents();
    setStatus("Ready. Click any text on the newspaper to edit before printing.", false);
  }

  if (document.readyState === "loading") {
    global.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
