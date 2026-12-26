(function (global) {
  "use strict";

  function printEdition() {
    global.print();
  }

  function exportPdf(element, state) {
    const target = element || document.querySelector("#newspaper");
    if (!target) {
      global.print();
      return;
    }

    if (typeof global.html2pdf === "function") {
      const paperSize = state?.paper === "a4" ? "a4" : "letter";
      const slug = String(state?.title || "substack-print")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 50) || "substack-print";

      global
        .html2pdf()
        .set({
          margin: 10,
          filename: `${slug}.pdf`,
          image: { type: "jpeg", quality: 0.95 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: "mm", format: paperSize, orientation: "portrait" },
        })
        .from(target)
        .save();
      return;
    }

    global.print();
  }

  global.Exporter = {
    printEdition,
    exportPdf,
  };
})(window);
