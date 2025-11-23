/* popup.js - static popup UI logic */
document.addEventListener('DOMContentLoaded', () => {
  const listEl = document.getElementById('list');
  const status = document.getElementById('status');
  const apiKeyInput = document.getElementById('api-key');
  const saveKeyBtn = document.getElementById('save-key');
  const clearKeyBtn = document.getElementById('clear-key');
  const openStorageBtn = document.getElementById('open-storage');

  function escapeHtml(text) {
    if (!text) return '';
    return text.replace(/[&<>"']/g, function(m) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m];
    });
  }

  function renderHighlights(items) {
    listEl.innerHTML = '';
    if (!items || items.length === 0) {
      listEl.innerHTML = '<div style="padding:12px;color:#666;">No highlights saved yet.</div>';
      return;
    }

    items.forEach(h => {
      const el = document.createElement('div');
      el.className = 'item';
      el.innerHTML = `
        <div class="meta"><strong>${escapeHtml(h.title || h.url)}</strong> · ${new Date(h.createdAt).toLocaleString()}</div>
        <div class="text">${escapeHtml(h.text)}</div>
        <div class="snippet" style="font-size:12px;color:#666;margin-bottom:6px;">${escapeHtml(h.snippet || '')}</div>
        <div class="actions">
          <button class="primary" data-id="${h.id}" data-action="open">Open</button>
          <button data-id="${h.id}" data-action="summarize">Summarize</button>
          <button class="danger" data-id="${h.id}" data-action="delete">Delete</button>
        </div>
        <div class="summary" id="summary-${h.id}"></div>
      `;
      listEl.appendChild(el);
    });
  }

  function load() {
    status.textContent = 'Loading…';
    chrome.storage.local.get({ highlights: [], openai_api_key: '' }, (res) => {
      renderHighlights(res.highlights);
      apiKeyInput.value = res.openai_api_key || '';
      status.textContent = `${(res.highlights || []).length} highlights`;
    });
  }

  // click delegation
  listEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const id = btn.getAttribute('data-id');
    const action = btn.getAttribute('data-action');

    if (action === 'delete') {
      chrome.storage.local.get({ highlights: [] }, (res) => {
        const arr = (res.highlights || []).filter(h => h.id !== id);
        chrome.storage.local.set({ highlights: arr }, load);
      });
    } else if (action === 'open') {
      chrome.storage.local.get({ highlights: [] }, (res) => {
        const item = (res.highlights || []).find(h => h.id === id);
        if (item && item.url) {
          chrome.tabs.create({ url: item.url });
        }
      });
    } else if (action === 'summarize') {
      chrome.storage.local.get({ highlights: [] }, (res) => {
        const item = (res.highlights || []).find(h => h.id === id);
        if (!item) return;
        const summaryEl = document.getElementById('summary-' + id);
        summaryEl.textContent = 'Summarizing…';
        chrome.runtime.sendMessage({ type: 'summarize', text: item.text }, (resp) => {
          if (!resp) {
            summaryEl.textContent = 'No response (background error).';
            return;
          }
          if (resp.error) {
            summaryEl.textContent = 'Error: ' + resp.error;
            return;
          }
          summaryEl.textContent = resp.summary;
        });
      });
    }
  });

  saveKeyBtn.addEventListener('click', () => {
    const val = apiKeyInput.value.trim();
    chrome.storage.local.set({ openai_api_key: val }, () => {
      status.textContent = 'API key saved locally.';
    });
  });

  clearKeyBtn.addEventListener('click', () => {
    apiKeyInput.value = '';
    chrome.storage.local.remove('openai_api_key', () => {
      status.textContent = 'API key cleared.';
    });
  });

  openStorageBtn.addEventListener('click', () => {
    chrome.storage.local.get(null, (res) => {
      const blob = new Blob([JSON.stringify(res, null, 2)], {type:'application/json'});
      const url = URL.createObjectURL(blob);
      chrome.tabs.create({ url });
    });
  });

  load();
});
