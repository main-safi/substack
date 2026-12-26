window.ArticleExporter = {
  printPaper() {
    window.print();
  },

  async downloadPdf(newspaperEl, paperSize = "letter", filename = "substack-newspaper.pdf") {
    if (typeof window.html2pdf !== "function") {
      window.print();
      return;
    }

    const wasHidden = newspaperEl.classList.contains("hide-images");
    const clone = newspaperEl.cloneNode(true);
    clone.querySelectorAll(".no-print").forEach((n) => n.remove());

    const wrapper = document.createElement("div");
    wrapper.style.position = "fixed";
    wrapper.style.left = "-9999px";
    wrapper.style.top = "0";
    wrapper.style.background = "#ffffff";
    clone.style.boxShadow = "none";
    clone.style.border = "0";
    if (wasHidden) clone.classList.add("hide-images");

    wrapper.appendChild(clone);
    document.body.appendChild(wrapper);

    const opt = {
      margin: [10, 10, 10, 10],
      filename,
      image: { type: "jpeg", quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: "mm", format: paperSize === "a4" ? "a4" : "letter", orientation: "portrait" }
    };

    try {
      await window.html2pdf().set(opt).from(clone).save();
    } finally {
      wrapper.remove();
    }
  }
};
