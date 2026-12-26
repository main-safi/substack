(() => {
  const $ = (id) => document.getElementById(id);

  const els = {
    fetchForm: $("fetch-form"),
    urlInput: $("substack-url"),
    fetchBtn: $("fetch-btn"),
    pasteModalBtn: $("paste-modal-btn"),
    pasteModal: $("paste-modal"),
    closeModalBtn: $("close-modal-btn"),
    cancelPasteBtn: $("cancel-paste-btn"),
    applyPasteBtn: $("apply-paste-btn"),
    pasteInput: $("paste-input"),
    saveDraftBtn: $("save-draft-btn"),
    resetBtn: $("reset-btn"),
    downloadPdfBtn: $("download-pdf-btn"),
    printBtn: $("print-btn"),
    mastheadInput: $("masthead-input"),
    columnSelect: $("column-select"),
    fontSelect: $("font-select"),
    paperSelect: $("paper-select"),
    fontSizeRange: $("font-size-range"),
    fontSizeValue: $("font-size-value"),
    toggleImagesBtn: $("toggle-images-btn"),
    undoBtn: $("undo-btn"),
    statusBar: $("status-bar"),
    newspaper: $("newspaper"),
    mastheadTitle: $("masthead-title"),
    articleTitle: $("article-title"),
    articleAuthor: $("article-author"),
    articleDate: $("article-date"),
    articleBody: $("article-body")
  };

  const initialBodyHtml = els.articleBody.innerHTML;

  function setStatus(message, isError = false) {
    els.statusBar.textContent = message;
    els.statusBar.classList.toggle("is-error", isError);
  }

  function openModal() {
    els.pasteModal.hidden = false;
    els.pasteInput.focus();
  }

  function closeModal() {
    els.pasteModal.hidden = true;
  }

  function saveCurrentDraft(showMessage = true) {
    const ok = window.StorageManager.saveDraft({
      ...window.NewspaperEditor.snapshot(),
      columns: els.columnSelect.value,
      font: els.fontSelect.value,
      paper: els.paperSelect.value,
      fontSize: els.fontSizeRange.value
    });
    if (showMessage) {
      setStatus(ok ? "Draft saved locally in this browser." : "Could not save draft.", !ok);
    }
  }

  window.NewspaperEditor.init({
    newspaperEl: els.newspaper,
    mastheadTitleEl: els.mastheadTitle,
    articleTitleEl: els.articleTitle,
    articleAuthorEl: els.articleAuthor,
    articleDateEl: els.articleDate,
    articleBodyEl: els.articleBody
  });

  // Restore draft if present
  const saved = window.StorageManager.loadDraft();
  if (saved) {
    if (saved.masthead) {
      els.mastheadInput.value = saved.masthead;
      window.NewspaperEditor.setMasthead(saved.masthead);
    }
    if (saved.columns) {
      els.columnSelect.value = saved.columns;
      window.NewspaperEditor.setColumns(saved.columns);
    }
    if (saved.font) {
      els.fontSelect.value = saved.font;
      window.NewspaperEditor.setFont(saved.font);
    }
    if (saved.paper) {
      els.paperSelect.value = saved.paper;
      window.NewspaperEditor.setPaper(saved.paper);
    }
    if (saved.fontSize) {
      els.fontSizeRange.value = saved.fontSize;
      els.fontSizeValue.textContent = `${saved.fontSize}px`;
      window.NewspaperEditor.setFontSize(saved.fontSize);
    }
    window.NewspaperEditor.applyArticle(saved);
    window.NewspaperEditor.toggleImages(Boolean(saved.hideImages));
    setStatus("Restored saved draft from local storage.");
  }

  // Fetch URL
  els.fetchForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = els.urlInput.value.trim();
    if (!url) return setStatus("Enter a Substack URL first.", true);

    els.fetchBtn.disabled = true;
    setStatus("Fetching article...");
    try {
      const html = await window.ArticleFetcher.fetchHtml(url);
      const parsed = window.ArticleParser.parseHtml(html, url);
      window.NewspaperEditor.applyArticle(parsed);
      saveCurrentDraft(false);
      setStatus(`Loaded "${parsed.title}". Ready to edit.`);
    } catch (err) {
      setStatus(err.message || "Failed to fetch URL.", true);
    } finally {
      els.fetchBtn.disabled = false;
    }
  });

  // Paste modal
  els.pasteModalBtn.addEventListener("click", openModal);
  els.closeModalBtn.addEventListener("click", closeModal);
  els.cancelPasteBtn.addEventListener("click", closeModal);
  els.pasteModal.addEventListener("click", (e) => {
    if (e.target.hasAttribute("data-close-modal")) closeModal();
  });

  els.applyPasteBtn.addEventListener("click", () => {
    const raw = els.pasteInput.value.trim();
    if (!raw) return setStatus("Paste some HTML or text before applying.", true);

    const looksLikeHtml = /<\/?[a-z][\s\S]*>/i.test(raw);
    const parsed = looksLikeHtml
      ? window.ArticleParser.parseHtml(raw)
      : window.ArticleParser.parsePlainText(raw);

    window.NewspaperEditor.applyArticle(parsed);
    saveCurrentDraft(false);
    closeModal();
    setStatus(`Formatted "${parsed.title}". Click any section to edit.`);
  });

  // Layout controls
  els.mastheadInput.addEventListener("input", () => {
    window.NewspaperEditor.setMasthead(els.mastheadInput.value);
  });

  els.columnSelect.addEventListener("change", () => {
    window.NewspaperEditor.setColumns(els.columnSelect.value);
  });

  els.fontSelect.addEventListener("change", () => {
    window.NewspaperEditor.setFont(els.fontSelect.value);
  });

  els.paperSelect.addEventListener("change", () => {
    window.NewspaperEditor.setPaper(els.paperSelect.value);
  });

  els.fontSizeRange.addEventListener("input", () => {
    const val = els.fontSizeRange.value;
    els.fontSizeValue.textContent = `${val}px`;
    window.NewspaperEditor.setFontSize(val);
  });

  // Formatting buttons
  document.querySelectorAll(".tool-btn[data-cmd]").forEach((btn) => {
    btn.addEventListener("click", () => window.NewspaperEditor.exec(btn.dataset.cmd));
  });

  els.toggleImagesBtn.addEventListener("click", () => {
    const hidden = window.NewspaperEditor.toggleImages();
    setStatus(hidden ? "Images hidden for print." : "Images shown.");
  });

  els.undoBtn.addEventListener("click", () => window.NewspaperEditor.undo());

  // Draft & reset
  els.saveDraftBtn.addEventListener("click", () => saveCurrentDraft(true));

  els.resetBtn.addEventListener("click", () => {
    window.StorageManager.clearDraft();
    els.mastheadInput.value = "THE DAILY DISPATCH";
    window.NewspaperEditor.setMasthead("THE DAILY DISPATCH");
    window.NewspaperEditor.applyArticle({
      title: "Your Editable Substack Newspaper Layout",
      author: "By Author Name",
      date: "December 26, 2026",
      bodyHtml: initialBodyHtml
    });
    window.NewspaperEditor.toggleImages(false);
    setStatus("Reset to starter template and cleared saved draft.");
  });

  // Export
  els.printBtn.addEventListener("click", () => window.ArticleExporter.printPaper());

  els.downloadPdfBtn.addEventListener("click", async () => {
    els.downloadPdfBtn.disabled = true;
    setStatus("Generating PDF...");
    try {
      const slug = (els.articleTitle.textContent || "newspaper")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      await window.ArticleExporter.downloadPdf(els.newspaper, els.paperSelect.value, `${slug || "newspaper"}.pdf`);
      setStatus("PDF download started.");
    } catch (err) {
      setStatus("PDF export failed; try Print → Save as PDF.", true);
    } finally {
      els.downloadPdfBtn.disabled = false;
    }
  });

  // Autosave on edits (debounced)
  let saveTimer;
  els.newspaper.addEventListener("input", () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveCurrentDraft(false), 600);
  });
})();
