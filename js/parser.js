(function (global) {
  "use strict";

  function formatDate() {
    return new Date().toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&")
      .replaceAll("<", "<")
      .replaceAll(">", ">")
      .replaceAll('"', """);
  }

  function sanitizeFragment(container) {
    container
      .querySelectorAll("script, style, iframe, noscript, form, button, input")
      .forEach((el) => el.remove());

    container.querySelectorAll("[style]").forEach((el) => {
      if (el.tagName !== "IMG") {
        el.removeAttribute("style");
      }
    });

    container.querySelectorAll("img").forEach((img) => {
      img.removeAttribute("loading");
      img.removeAttribute("srcset");
      img.setAttribute("referrerpolicy", "no-referrer");
    });

    return container.innerHTML.trim();
  }

  function parseArticle(html, sourceUrl) {
    const raw = String(html || "").trim();
    if (!raw) {
      return {
        title: "Untitled Article",
        author: "By Author Name",
        date: formatDate(),
        bodyHtml: "<p>No article content was found.</p>",
      };
    }

    const looksLikeHtml = /<[a-z][\s\S]*>/i.test(raw);
    if (!looksLikeHtml) {
      const paragraphs = raw
        .split(/\n{2,}/)
        .map((block) => block.trim())
        .filter(Boolean)
        .map((block) => `<p>${escapeHtml(block).replaceAll("\n", "<br />")}</p>`)
        .join("");

      return {
        title: "Pasted Newsletter Edition",
        author: "By Author Name",
        date: formatDate(),
        bodyHtml: paragraphs || `<p>${escapeHtml(raw)}</p>`,
      };
    }

    const doc = new DOMParser().parseFromString(raw, "text/html");
    if (sourceUrl) {
      const base = doc.createElement("base");
      base.href = sourceUrl;
      doc.head.prepend(base);
    }

    if (typeof global.Readability === "function") {
      try {
        const clone = doc.cloneNode(true);
        const article = new global.Readability(clone).parse();
        if (article && article.content) {
          const holder = document.createElement("div");
          holder.innerHTML = article.content;
          return {
            title: (article.title || doc.title || "Untitled Article").trim(),
            author: (article.byline || "By Author Name").trim(),
            date: formatDate(),
            bodyHtml: sanitizeFragment(holder),
          };
        }
      } catch {
        // Fall through to DOM extraction
      }
    }

    const sourceNode =
      doc.querySelector("article .body, article, main, .post-content") || doc.body;
    const holder = document.createElement("div");
    holder.innerHTML = sourceNode ? sourceNode.innerHTML : raw;

    const heading =
      doc.querySelector("h1.post-title, article h1, h1")?.textContent?.trim() ||
      doc.title?.trim() ||
      "Untitled Article";

    return {
      title: heading,
      author: "By Author Name",
      date: formatDate(),
      bodyHtml: sanitizeFragment(holder),
    };
  }

  global.Parser = {
    parseArticle,
  };
})(window);
