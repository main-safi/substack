(function (global) {
  "use strict";

  let activeNewspaper = null;
  let onChangeCallback = null;

  function applyCommand(cmd) {
    if (!cmd) return;
    try {
      document.execCommand(cmd, false, null);
      if (typeof onChangeCallback === "function") {
        onChangeCallback();
      }
    } catch {
      // Ignore unsupported execCommand calls
    }
  }

  function setImagesVisible(visible) {
    if (!activeNewspaper) return;
    activeNewspaper.querySelectorAll("img, figure").forEach((node) => {
      node.style.display = visible ? "" : "none";
    });
  }

  function init(options) {
    activeNewspaper = options?.newspaper || document.querySelector("#newspaper");
    onChangeCallback = options?.onChange || null;
  }

  global.Editor = {
    init,
    applyCommand,
    setImagesVisible,
  };
})(window);
