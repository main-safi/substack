import { Fetcher, normalizeSubstackUrl } from "./fetcher.js";

const STORAGE_KEY = "substack_newspaper_state_v1";

const els = {
  urlInput: document.querySelector("#substack-url"),
  loadBtn: document.querySelector("#load-article-btn"),
  pasteInput: document.querySelector("#paste-html-input"),
  applyPasteBtn: document.querySelector("#apply-paste-btn"),
  status: document.querySelector("#status-message"),
  paper: document.querySelector("#newspaper-content"),
  columnsSelect: document.querySelector("#column-count"),
  printBtn: document.querySelector("#print-btn"),
  pdfBtn: document.querySelector("#export-pdf-btn"),
};

function setStatus(message, isError = false) {
  if (!els.status) return;
  els.status.textContent = message;
  els.status.dataset.state = isError ? "error" : "info";
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota/private-mode errors
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function extractArticleFromHtml(html, sourceUrl = "https://substack.com") {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  const base = doc.createElement("base");
  base.href = sourceUrl;
  doc.head.prepend(base);

  if (typeof window.Readability === "function") {
    const reader = new window.Readability(doc);
    const article = reader.parse();
    if (article?.content) {
      return {
        title: article.title || "Untitled Edition",
        byline: article.byline || "",
        contentHtml: article.content,
      };
    }
  }

  const fallbackBody =
    doc.querySelector("article") || doc.querySelector("main") || doc.body;
  return {
    title: doc.title || "Untitled Edition",
    byline: "",
    contentHtml: fallbackBody ? fallbackBody.innerHTML : html,
  };
}

function renderEdition({ title, byline, contentHtml, columns = 3 }) {
  if (!els.paper) return;

  els.paper.style.columnCount = String(columns);
  els.paper.innerHTML = `
    <header class="edition-header">
      <h1 contenteditable="true">${escapeHtml(title)}</h1>
      ${byline ? `<p class="byline" contenteditable="true">${escapeHtml(byline)}</p>` : ""}
    </header>
    <section class="edition-body" contenteditable="true">${contentHtml}</section>
  `;

  saveState({ title, byline, contentHtml, columns });
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&")
    .replaceAll("<", "<")
    .replaceAll(">", ">")
    .replaceAll('"', """);
}

async function handleLoadFromUrl() {
  const rawUrl = els.urlInput?.value || "";
  try {
    const cleanUrl = normalizeSubstackUrl(rawUrl);
    setStatus("Fetching article via proxy...");
    const html = await Fetcher.fetchHtml(cleanUrl);
    const columns = Number(els.columnsSelect?.value || 3);
    const parsed = extractArticleFromHtml(html, cleanUrl);
    renderEdition({ ...parsed, columns });
    setStatus("Article loaded into newspaper layout.");
  } catch (err) {
    setStatus(
      `${err?.message || "Failed to load article."} Use Paste HTML/Text below to continue.`,
      true
    );
  }
}

function handleApplyPastedHtml() {
  const rawPaste = (els.pasteInput?.value || "").trim();
  if (!rawPaste) {
    setStatus("Paste HTML or article text first.", true);
    return;
  }

  const looksLikeHtml = /<[a-z][\s\S]*>/i.test(rawPaste);
  const columns = Number(els.columnsSelect?.value || 3);
  const parsed = looksLikeHtml
    ? extractArticleFromHtml(rawPaste)
    : {
        title: "Pasted Edition",
        byline: "",
        contentHtml: rawPaste
          .split(/\n{2,}/)
          .map((p) => `<p>${escapeHtml(p.trim())}</p>`)
          .join(""),
      };

  renderEdition({ ...parsed, columns });
  setStatus("Pasted content applied to newspaper layout.");
}

function handleExportPdf() {
  if (!els.paper) return;
  if (typeof window.html2pdf === "function") {
    window
      .html2pdf()
      .set({
        margin: 10,
        filename: "substack-newspaper.pdf",
        image: { type: "jpeg", quality: 0.95 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      })
      .from(els.paper)
      .save();
  } else {
    window.print();
  }
}

function init() {
  const saved = loadState();
  if (saved?.contentHtml) {
    if (els.columnsSelect && saved.columns) {
      els.columnsSelect.value = String(saved.columns);
    }
    renderEdition(saved);
  }

  els.loadBtn?.addEventListener("click", handleLoadFromUrl);
  els.applyPasteBtn?.addEventListener("click", handleApplyPastedHtml);
  els.columnsSelect?.addEventListener("change", () => {
    const current = loadState();
    if (current) {
      current.columns = Number(els.columnsSelect.value || 3);
      renderEdition(current);
    }
  });
  els.printBtn?.addEventListener("click", () => window.print());
  els.pdfBtn?.addEventListener("click", handleExportPdf);
}

init();
