window.NewspaperEditor = {
  init({ newspaperEl, mastheadTitleEl, articleTitleEl, articleAuthorEl, articleDateEl, articleBodyEl }) {
    this.els = {
      newspaperEl,
      mastheadTitleEl,
      articleTitleEl,
      articleAuthorEl,
      articleDateEl,
      articleBodyEl
    };
  },

  setColumns(cols) {
    this.els.newspaperEl.classList.remove("cols-1", "cols-2", "cols-3");
    this.els.newspaperEl.classList.add(`cols-${cols}`);
  },

  setFont(fontKey) {
    this.els.newspaperEl.classList.remove("font-serif", "font-classic", "font-sans");
    this.els.newspaperEl.classList.add(`font-${fontKey}`);
  },

  setPaper(paperKey) {
    this.els.newspaperEl.classList.remove("paper-letter", "paper-a4");
    this.els.newspaperEl.classList.add(`paper-${paperKey}`);
  },

  setFontSize(px) {
    this.els.newspaperEl.style.setProperty("--body-size", `${Number(px)}px`);
  },

  setMasthead(text) {
    this.els.mastheadTitleEl.textContent = (text || "THE DAILY DISPATCH").trim() || "THE DAILY DISPATCH";
  },

  toggleImages(forceHidden) {
    const next = typeof forceHidden === "boolean"
      ? forceHidden
      : !this.els.newspaperEl.classList.contains("hide-images");
    this.els.newspaperEl.classList.toggle("hide-images", next);
    return next;
  },

  exec(cmd) {
    this.els.newspaperEl.focus();
    document.execCommand(cmd, false, null);
  },

  undo() {
    this.els.newspaperEl.focus();
    document.execCommand("undo", false, null);
  },

  applyArticle({ title, author, date, bodyHtml }) {
    this.els.articleTitleEl.textContent = title || "Untitled Article";
    this.els.articleAuthorEl.textContent = author || "By Author";
    this.els.articleDateEl.textContent = date || new Date().toLocaleDateString(undefined, { dateStyle: "long" });
    this.els.articleBodyEl.innerHTML = bodyHtml || "<p>No content found.</p>";

    const firstP = this.els.articleBodyEl.querySelector("p");
    if (firstP) firstP.classList.add("drop-cap");
  },

  snapshot() {
    return {
      masthead: this.els.mastheadTitleEl.textContent,
      title: this.els.articleTitleEl.textContent,
      author: this.els.articleAuthorEl.textContent,
      date: this.els.articleDateEl.textContent,
      bodyHtml: this.els.articleBodyEl.innerHTML,
      hideImages: this.els.newspaperEl.classList.contains("hide-images")
    };
  }
};
