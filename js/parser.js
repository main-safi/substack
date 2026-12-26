window.ArticleParser = {
  escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  },

  sanitizeFragment(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("script, style, iframe, object, embed, noscript, form, input, button").forEach((el) => {
      el.remove();
    });

    doc.querySelectorAll("*").forEach((el) => {
      [...el.attributes].forEach((attr) => {
        const name = attr.name.toLowerCase();
        const value = attr.value.trim().toLowerCase();
        if (name.startsWith("on") || ((name === "href" || name === "src") && value.startsWith("javascript:"))) {
          el.removeAttribute(attr.name);
        }
      });
    });

    return doc.body.innerHTML;
  },

  parseHtml(html, fallbackUrl = "") {
    const doc = new DOMParser().parseFromString(html, "text/html");

    if (typeof window.Readability === "function") {
      try {
        const reader = new window.Readability(doc.cloneNode(true));
        const article = reader.parse();
        if (article && article.content) {
          return {
            title: article.title || "Untitled Article",
            author: article.byline ? `By ${article.byline.replace(/^by\s+/i, "")}` : "By Author",
            date: new Date().toLocaleDateString(undefined, { dateStyle: "long" }),
            bodyHtml: this.sanitizeFragment(article.content),
            sourceUrl: fallbackUrl
          };
        }
      } catch (err) {
        console.warn("Readability fallback:", err);
      }
    }

    return this.parsePlainText(doc.body ? doc.body.innerText : html, fallbackUrl);
  },

  parsePlainText(rawText, sourceUrl = "") {
    const cleaned = (rawText || "").replace(/\r\n/g, "\n").trim();
    const blocks = cleaned ? cleaned.split(/\n{2,}/) : ["Paste article content to begin."];

    const firstLine = blocks[0].split("\n")[0];
    const hasTitle = blocks.length > 1 && firstLine.length < 140;
    const title = hasTitle ? firstLine : "Imported Newsletter Issue";
    const paragraphs = hasTitle ? blocks.slice(1) : blocks;

    const bodyHtml = paragraphs
      .map((block, idx) => {
        const lines = block.split("\n").map((l) => this.escapeHtml(l.trim())).filter(Boolean);
        const cls = idx === 0 ? ' class="drop-cap"' : "";
        return `<p${cls}>${lines.join("<br />")}</p>`;
      })
      .join("\n");

    return {
      title,
      author: "By Author",
      date: new Date().toLocaleDateString(undefined, { dateStyle: "long" }),
      bodyHtml,
      sourceUrl
    };
  }
};
