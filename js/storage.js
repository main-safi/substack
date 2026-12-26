const STORAGE_KEY = "substack_print_draft_v1";

window.StorageManager = {
  saveDraft(payload) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        ...payload,
        savedAt: new Date().toISOString()
      }));
      return true;
    } catch (err) {
      console.error("Failed to save draft:", err);
      return false;
    }
  },

  loadDraft() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      console.error("Failed to load draft:", err);
      return null;
    }
  },

  clearDraft() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      console.error("Failed to clear draft:", err);
    }
  }
};
