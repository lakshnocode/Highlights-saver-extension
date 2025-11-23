/* contentScript.js — FINAL, SES-SAFE, IFRAMES-SAFE VERSION */

(function () {
  /********************************************************
   * FIX 1 — Prevent execution inside Cloudflare iframes
   ********************************************************/
  if (window.top !== window.self) {
    return;
  }

  let bubble = null;

  /********************************************************
   * Utility: Escape HTML
   ********************************************************/
  function escapeHtml(text) {
    if (!text) return "";
    return text.replace(/[&<>"']/g, (m) => {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[m];
    });
  }

  /********************************************************
   * Remove bubble
   ********************************************************/
  function removeBubble() {
    if (bubble && bubble.parentNode) {
      try {
        bubble.parentNode.removeChild(bubble);
      } catch (e) {}
    }
    bubble = null;
  }

  /********************************************************
   * SAFE event binder — bypasses SES & Cloudflare
   ********************************************************/
  function safeBind(elementId, handler) {
    const el = document.getElementById(elementId);
    if (!el) return;

    el.addEventListener(
      "pointerdown",
      (ev) => {
        try {
          ev.preventDefault();
          ev.stopPropagation();
        } catch (e) {}

        try {
          handler();
        } catch (e) {
          console.error("Handler error:", e);
        }
      },
      {
        capture: true, // run BEFORE page scripts
        passive: false,
      }
    );
  }

  /********************************************************
   * Save highlight to storage
   ********************************************************/
  function saveHighlight(text) {
    const sel = window.getSelection();
    const snippet = getContextSnippet(sel);

    const highlight = {
      id:
        Date.now().toString(36) +
        Math.random().toString(36).substring(2, 7),
      text,
      snippet,
      url: location.href,
      title: document.title,
      createdAt: new Date().toISOString(),
    };

    chrome.storage.local.get({ highlights: [] }, (res) => {
      const updated = [highlight, ...(res.highlights || [])];
      chrome.storage.local.set({ highlights: updated }, () => {});
    });
  }

  /********************************************************
   * Extract context snippet
   ********************************************************/
  function getContextSnippet(sel) {
    try {
      if (!sel || sel.rangeCount === 0) return "";
      const range = sel.getRangeAt(0);
      const nodeText = range.startContainer.textContent || "";
      const start = Math.max(0, range.startOffset - 60);
      const end = Math.min(nodeText.length, range.endOffset + 60);
      return nodeText.substring(start, end).trim();
    } catch (e) {
      return "";
    }
  }

  /********************************************************
   * Create bubble near selection
   ********************************************************/
  function createBubble(x, y, selectedText) {
    removeBubble();

    bubble = document.createElement("div");
    bubble.id = "hs-bubble";
    Object.assign(bubble.style, {
      position: "fixed",
      zIndex: 2147483647,
      left: `${x}px`,
      top: `${y}px`,
      minWidth: "200px",
      maxWidth: "360px",
      background: "#111",
      color: "#fff",
      padding: "8px",
      borderRadius: "8px",
      fontFamily: "Arial, sans-serif",
      boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
      fontSize: "13px",
    });

    bubble.innerHTML = `
      <div style="font-weight:600;margin-bottom:6px;">Save highlight?</div>
      <div style="max-height:80px;overflow:hidden;margin-bottom:8px;line-height:1.2;">
        ${escapeHtml(selectedText)}
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button id="hs-save" 
          style="background:#2b8aef;border:none;padding:6px 10px;border-radius:6px;color:white;cursor:pointer;">
          Save
        </button>
        <button id="hs-cancel" 
          style="background:#eee;border:none;padding:6px 10px;border-radius:6px;cursor:pointer;">
          Cancel
        </button>
      </div>
    `;

    document.body.appendChild(bubble);

    /********************************************************
     * SAFE — SES-PROOF EVENT HANDLERS
     ********************************************************/
    safeBind("hs-save", () => {
      saveHighlight(selectedText);
      removeBubble();
    });

    safeBind("hs-cancel", () => {
      removeBubble();
    });

    /********************************************************
     * Auto-remove bubble on scroll / resize / outside click
     ********************************************************/
    setTimeout(() => {
      const onOutside = (e) => {
        if (!bubble || !bubble.contains) return;
        if (!bubble.contains(e.target)) removeBubble();
      };

      document.addEventListener("pointerdown", onOutside, {
        once: true,
        capture: true,
      });

      window.addEventListener(
        "scroll",
        () => bubble && removeBubble(),
        { once: true }
      );

      window.addEventListener(
        "resize",
        () => bubble && removeBubble(),
        { once: true }
      );
    }, 30);
  }

  /********************************************************
   * Mouse up handler — detect text selection
   ********************************************************/
  function onMouseUp() {
    try {
      const sel = window.getSelection();
      const text = sel ? sel.toString().trim() : "";

      if (!text || text.length < 2) {
        removeBubble();
        return;
      }

      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      let x = rect.left + window.scrollX;
      let y = rect.top + window.scrollY - 48;

      x = Math.max(8, Math.min(x, window.innerWidth - 380));
      y = Math.max(8, y);

      createBubble(x, y, text);
    } catch (err) {
      removeBubble();
    }
  }

  /********************************************************
   * Event listeners
   ********************************************************/
  document.addEventListener("mouseup", onMouseUp, true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") removeBubble();
  });
})();
