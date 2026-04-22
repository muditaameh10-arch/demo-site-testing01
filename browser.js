/* ── Nova Browser — Main Logic ──────────────────────────── */

// ── State ────────────────────────────────────────────────
let tabs = [];
let activeTabId = null;
let history = [];
let bookmarks = [];
let zoom = 100;
let bookmarksBarVisible = false;
let historyPanelOpen = false;
let downloadsPanelOpen = false;

const SEARCH_ENGINE = 'https://www.google.com/search?q=';

const SUGGESTIONS = [
  { icon: '🌐', text: 'google.com', url: 'https://google.com', type: 'Site' },
  { icon: '📺', text: 'youtube.com', url: 'https://youtube.com', type: 'Site' },
  { icon: '🐙', text: 'github.com', url: 'https://github.com', type: 'Site' },
  { icon: '🐦', text: 'twitter.com / X', url: 'https://twitter.com', type: 'Site' },
  { icon: '📖', text: 'wikipedia.org', url: 'https://wikipedia.org', type: 'Site' },
  { icon: '🛒', text: 'amazon.com', url: 'https://amazon.com', type: 'Site' },
  { icon: '📰', text: 'reddit.com', url: 'https://reddit.com', type: 'Site' },
  { icon: '💼', text: 'linkedin.com', url: 'https://linkedin.com', type: 'Site' },
  { icon: '📚', text: 'stackoverflow.com', url: 'https://stackoverflow.com', type: 'Site' },
  { icon: '🎵', text: 'spotify.com', url: 'https://open.spotify.com', type: 'Site' },
];

// ── DOM Refs ─────────────────────────────────────────────
const $ = id => document.getElementById(id);
const tabsWrapper      = $('tabs-wrapper');
const addressBar       = $('address-bar');
const protocolBadge    = $('protocol-badge');
const webFrame         = $('web-frame');
const newTabPage       = $('new-tab-page');
const loadingOverlay   = $('loading-overlay');
const loadingText      = $('loading-text');
const errorPage        = $('error-page');
const errorDesc        = $('error-desc');
const errorUrl         = $('error-url');
const statusText       = $('status-text');
const zoomLevel        = $('zoom-level');
const suggestionsBox   = $('suggestions-dropdown');
const ntpSearch        = $('ntp-search');
const bookmarksBar     = $('bookmarks-bar');
const bookmarksList    = $('bookmarks-list');
const dropdownMenu     = $('dropdown-menu');
const historyPanel     = $('history-panel');
const downloadsPanel   = $('downloads-panel');
const historyList      = $('history-list');

// ── Tab Management ───────────────────────────────────────
function createTab(url = '') {
  const id = 'tab-' + Date.now();
  const tab = { id, url, title: url ? 'Loading…' : 'New Tab', favicon: '🌐', history: [], historyIdx: -1 };
  tabs.push(tab);
  renderTabs();
  switchTab(id);
  if (url) navigate(url);
  updateStats();
  return id;
}

function closeTab(id) {
  if (tabs.length === 1) { createTab(); }
  const idx = tabs.findIndex(t => t.id === id);
  tabs = tabs.filter(t => t.id !== id);
  renderTabs();
  if (activeTabId === id) {
    const newIdx = Math.min(idx, tabs.length - 1);
    switchTab(tabs[newIdx].id);
  }
  updateStats();
}

function switchTab(id) {
  activeTabId = id;
  const tab = getTab();
  renderTabs();
  if (tab.url) {
    addressBar.value = tab.url;
    showFrame();
    webFrame.src = tab.url;
    updateProtocolBadge(tab.url);
  } else {
    addressBar.value = '';
    showNtp();
    updateProtocolBadge('');
  }
  updateNavButtons();
  updateBookmarkBtn();
}

function getTab(id = activeTabId) { return tabs.find(t => t.id === id); }

function renderTabs() {
  tabsWrapper.innerHTML = '';
  tabs.forEach(tab => {
    const el = document.createElement('div');
    el.className = 'tab' + (tab.id === activeTabId ? ' active' : '');
    el.id = 'tab-el-' + tab.id;
    el.innerHTML = `
      <span class="tab-favicon">${tab.favicon}</span>
      <span class="tab-title">${tab.title}</span>
      <button class="tab-close" data-id="${tab.id}" title="Close Tab">✕</button>
    `;
    el.addEventListener('click', e => {
      if (!e.target.classList.contains('tab-close')) switchTab(tab.id);
    });
    el.querySelector('.tab-close').addEventListener('click', e => {
      e.stopPropagation();
      closeTab(tab.id);
    });
    tabsWrapper.appendChild(el);
  });
}

// ── Navigation ───────────────────────────────────────────
function navigate(rawInput) {
  const url = resolveUrl(rawInput.trim());
  const tab = getTab();
  if (!url) return;

  tab.url = url;
  tab.title = 'Loading…';
  tab.favicon = '⏳';
  renderTabs();
  addressBar.value = url;
  updateProtocolBadge(url);
  closeDropdown();
  suggestionsBox.style.display = 'none';

  // push tab history
  tab.history = tab.history.slice(0, tab.historyIdx + 1);
  tab.history.push(url);
  tab.historyIdx = tab.history.length - 1;
  updateNavButtons();

  showLoading('Connecting to ' + getDomain(url) + '…');

  setTimeout(() => {
    webFrame.style.display = 'block';
    webFrame.src = url;
    statusText.textContent = 'Connecting to ' + getDomain(url) + '…';
  }, 200);

  // Push to global history
  const now = new Date();
  history.unshift({ url, title: getDomain(url), time: formatTime(now) });
  updateStats();
  renderHistoryPanel();
}

function resolveUrl(input) {
  if (!input) return '';
  if (/^https?:\/\//i.test(input)) return input;
  if (/^[\w-]+\.[\w.]{2,}(\/.*)?$/.test(input)) return 'https://' + input;
  return SEARCH_ENGINE + encodeURIComponent(input);
}

function getDomain(url) {
  try { return new URL(url).hostname.replace('www.', ''); }
  catch { return url; }
}

function formatTime(d) {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function updateProtocolBadge(url) {
  if (!url) { protocolBadge.textContent = '🌐'; return; }
  if (url.startsWith('https')) { protocolBadge.textContent = '🔒'; protocolBadge.title = 'Secure (HTTPS)'; }
  else { protocolBadge.textContent = '⚠️'; protocolBadge.title = 'Not Secure (HTTP)'; }
}

function updateNavButtons() {
  const tab = getTab();
  $('btn-back').disabled = !tab || tab.historyIdx <= 0;
  $('btn-forward').disabled = !tab || tab.historyIdx >= tab.history.length - 1;
}

// ── Frame Visibility ─────────────────────────────────────
function showNtp() {
  newTabPage.style.display = 'flex';
  webFrame.style.display = 'none';
  loadingOverlay.style.display = 'none';
  errorPage.style.display = 'none';
  statusText.textContent = 'New Tab';
}

function showFrame() {
  newTabPage.style.display = 'none';
  loadingOverlay.style.display = 'none';
  errorPage.style.display = 'none';
}

function showLoading(msg = 'Loading…') {
  newTabPage.style.display = 'none';
  errorPage.style.display = 'none';
  loadingOverlay.style.display = 'flex';
  loadingText.textContent = msg;
  statusText.textContent = msg;
}

function showError(url) {
  newTabPage.style.display = 'none';
  loadingOverlay.style.display = 'none';
  webFrame.style.display = 'none';
  errorPage.style.display = 'flex';
  errorUrl.textContent = url;
  statusText.textContent = 'Error — page could not be loaded';
  const tab = getTab();
  if (tab) { tab.title = 'Error'; tab.favicon = '⚠️'; renderTabs(); }
}

// ── Frame Events ─────────────────────────────────────────
webFrame.addEventListener('load', () => {
  const tab = getTab();
  if (!tab) return;
  const url = webFrame.src;
  if (!url || url === 'about:blank') return;

  loadingOverlay.style.display = 'none';
  webFrame.style.display = 'block';

  let title = getDomain(url);
  try { title = webFrame.contentDocument?.title || title; } catch {}
  tab.title = title || getDomain(url);
  tab.favicon = '🌐';
  tab.url = url;
  addressBar.value = url;
  updateProtocolBadge(url);
  statusText.textContent = 'Done — ' + getDomain(url);
  renderTabs();
  updateBookmarkBtn();
  updateNavButtons();
});

webFrame.addEventListener('error', () => showError(webFrame.src));

// Detect if iframe blocks load (X-Frame-Options / CSP)
let loadTimer;
function startLoadTimeout() {
  clearTimeout(loadTimer);
  loadTimer = setTimeout(() => {
    // If still showing loading after 6s, try to detect blockage
    if (loadingOverlay.style.display !== 'none') {
      webFrame.style.display = 'none';
      loadingOverlay.style.display = 'none';
      showError(getTab()?.url || '');
    }
  }, 6000);
}

const origNavigate = navigate;
// Wrap navigate to start timeout
window.navigate = function(url) {
  startLoadTimeout();
  origNavigate(url);
};

// ── Suggestions ──────────────────────────────────────────
let selectedSuggIdx = -1;
let currentSuggestions = [];

function showSuggestions(query) {
  if (!query) { suggestionsBox.style.display = 'none'; return; }
  const q = query.toLowerCase();
  currentSuggestions = [];

  // History matches
  const histMatches = history.filter(h => h.url.includes(q) || h.title.includes(q)).slice(0, 2);
  histMatches.forEach(h => currentSuggestions.push({ icon: '🕑', text: h.title + ' — ' + h.url, url: h.url, type: 'History' }));

  // Site suggestions
  const siteMatches = SUGGESTIONS.filter(s => s.text.toLowerCase().includes(q) || s.url.includes(q)).slice(0, 4);
  siteMatches.forEach(s => currentSuggestions.push(s));

  // Search suggestion
  currentSuggestions.push({ icon: '🔍', text: `Search "${query}"`, url: SEARCH_ENGINE + encodeURIComponent(query), type: 'Search' });

  suggestionsBox.innerHTML = '';
  currentSuggestions.forEach((s, i) => {
    const item = document.createElement('div');
    item.className = 'suggestion-item';
    item.innerHTML = `<span class="suggestion-icon">${s.icon}</span><span class="suggestion-text">${s.text}</span><span class="suggestion-type">${s.type}</span>`;
    item.addEventListener('mousedown', e => { e.preventDefault(); navigate(s.url); suggestionsBox.style.display = 'none'; });
    suggestionsBox.appendChild(item);
  });

  selectedSuggIdx = -1;
  suggestionsBox.style.display = currentSuggestions.length ? 'block' : 'none';
}

addressBar.addEventListener('input', () => showSuggestions(addressBar.value));
addressBar.addEventListener('focus', () => { addressBar.select(); showSuggestions(addressBar.value); });
addressBar.addEventListener('blur', () => setTimeout(() => { suggestionsBox.style.display = 'none'; }, 150));
addressBar.addEventListener('keydown', e => {
  if (e.key === 'Enter') { navigate(addressBar.value); suggestionsBox.style.display = 'none'; return; }
  if (e.key === 'ArrowDown') {
    selectedSuggIdx = Math.min(selectedSuggIdx + 1, currentSuggestions.length - 1);
    highlightSuggestion();
  }
  if (e.key === 'ArrowUp') {
    selectedSuggIdx = Math.max(selectedSuggIdx - 1, -1);
    highlightSuggestion();
  }
  if (e.key === 'Escape') { suggestionsBox.style.display = 'none'; addressBar.blur(); }
});

function highlightSuggestion() {
  document.querySelectorAll('.suggestion-item').forEach((el, i) => {
    el.classList.toggle('selected', i === selectedSuggIdx);
    if (i === selectedSuggIdx) addressBar.value = currentSuggestions[i].url;
  });
}

// ── NTP Search ───────────────────────────────────────────
ntpSearch.addEventListener('keydown', e => { if (e.key === 'Enter') navigate(ntpSearch.value); });
document.querySelectorAll('.shortcut-card').forEach(card => {
  card.addEventListener('click', () => navigate(card.dataset.url));
});

// ── Nav Buttons ──────────────────────────────────────────
$('btn-back').addEventListener('click', () => {
  const tab = getTab();
  if (!tab || tab.historyIdx <= 0) return;
  tab.historyIdx--;
  const url = tab.history[tab.historyIdx];
  tab.url = url;
  addressBar.value = url;
  updateProtocolBadge(url);
  showLoading('Going back…');
  startLoadTimeout();
  webFrame.src = url;
  updateNavButtons();
});

$('btn-forward').addEventListener('click', () => {
  const tab = getTab();
  if (!tab || tab.historyIdx >= tab.history.length - 1) return;
  tab.historyIdx++;
  const url = tab.history[tab.historyIdx];
  tab.url = url;
  addressBar.value = url;
  updateProtocolBadge(url);
  showLoading('Going forward…');
  startLoadTimeout();
  webFrame.src = url;
  updateNavButtons();
});

$('btn-reload').addEventListener('click', () => {
  const tab = getTab();
  if (!tab?.url) return;
  showLoading('Reloading…');
  startLoadTimeout();
  webFrame.src = tab.url;
});

$('btn-home').addEventListener('click', () => {
  const tab = getTab();
  if (!tab) return;
  tab.url = '';
  tab.title = 'New Tab';
  tab.favicon = '🌐';
  renderTabs();
  showNtp();
  addressBar.value = '';
  updateProtocolBadge('');
  ntpSearch.value = '';
  updateNavButtons();
});

$('btn-go').addEventListener('click', () => navigate(addressBar.value));

// ── Bookmarks ────────────────────────────────────────────
function updateBookmarkBtn() {
  const tab = getTab();
  const btn = $('btn-bookmark');
  const isBkd = tab?.url && bookmarks.some(b => b.url === tab.url);
  btn.textContent = isBkd ? '★' : '☆';
  btn.classList.toggle('bookmarked', !!isBkd);
  btn.title = isBkd ? 'Remove Bookmark' : 'Bookmark this page';
}

$('btn-bookmark').addEventListener('click', () => {
  const tab = getTab();
  if (!tab?.url) return;
  const existIdx = bookmarks.findIndex(b => b.url === tab.url);
  if (existIdx >= 0) {
    bookmarks.splice(existIdx, 1);
    showToast('Bookmark removed');
  } else {
    bookmarks.push({ url: tab.url, title: tab.title });
    showToast('Bookmark added ★');
    if (!bookmarksBarVisible) { bookmarksBarVisible = true; bookmarksBar.style.display = 'flex'; }
  }
  updateBookmarkBtn();
  renderBookmarksBar();
  updateStats();
});

function renderBookmarksBar() {
  bookmarksList.innerHTML = '';
  bookmarks.forEach(b => {
    const el = document.createElement('div');
    el.className = 'bookmark-item';
    el.innerHTML = `<span>🔖</span><span>${b.title}</span>`;
    el.addEventListener('click', () => navigate(b.url));
    bookmarksList.appendChild(el);
  });
}

// ── History Panel ────────────────────────────────────────
$('btn-downloads').addEventListener('click', () => toggleDownloads());
$('close-history').addEventListener('click', () => { historyPanel.style.display = 'none'; historyPanelOpen = false; });
$('close-downloads').addEventListener('click', () => { downloadsPanel.style.display = 'none'; downloadsPanelOpen = false; });

function toggleHistory() {
  historyPanelOpen = !historyPanelOpen;
  historyPanel.style.display = historyPanelOpen ? 'flex' : 'none';
  renderHistoryPanel();
  if (downloadsPanelOpen) { downloadsPanel.style.display = 'none'; downloadsPanelOpen = false; }
}

function toggleDownloads() {
  downloadsPanelOpen = !downloadsPanelOpen;
  downloadsPanel.style.display = downloadsPanelOpen ? 'flex' : 'none';
  if (historyPanelOpen) { historyPanel.style.display = 'none'; historyPanelOpen = false; }
}

function renderHistoryPanel() {
  if (!historyPanelOpen) return;
  historyList.innerHTML = history.length ? '' : '<div class="empty-state">No history yet</div>';
  history.forEach(h => {
    const el = document.createElement('div');
    el.className = 'history-item';
    el.innerHTML = `<span class="history-icon">🌐</span><div class="history-info"><div class="history-title">${h.title}</div><div class="history-url">${h.url}</div></div><span class="history-time">${h.time}</span>`;
    el.addEventListener('click', () => { navigate(h.url); historyPanel.style.display = 'none'; historyPanelOpen = false; });
    historyList.appendChild(el);
  });
}

// ── Zoom ─────────────────────────────────────────────────
function setZoom(delta) {
  zoom = Math.max(50, Math.min(200, zoom + delta));
  zoomLevel.textContent = zoom + '%';
  webFrame.style.transform = `scale(${zoom / 100})`;
  webFrame.style.transformOrigin = 'top left';
  webFrame.style.width = `${10000 / zoom}%`;
  webFrame.style.height = `${10000 / zoom}%`;
}
$('btn-zoom-in').addEventListener('click', () => setZoom(10));
$('btn-zoom-out').addEventListener('click', () => setZoom(-10));

// ── Dropdown Menu ────────────────────────────────────────
$('btn-menu').addEventListener('click', (e) => {
  e.stopPropagation();
  dropdownMenu.style.display = dropdownMenu.style.display === 'none' ? 'block' : 'none';
});

function closeDropdown() { dropdownMenu.style.display = 'none'; }
document.addEventListener('click', () => { closeDropdown(); });

$('menu-new-tab').addEventListener('click', () => { createTab(); closeDropdown(); });
$('menu-bookmarks-bar').addEventListener('click', () => {
  bookmarksBarVisible = !bookmarksBarVisible;
  bookmarksBar.style.display = bookmarksBarVisible ? 'flex' : 'none';
  closeDropdown();
});
$('menu-history').addEventListener('click', () => { toggleHistory(); closeDropdown(); });
$('menu-downloads').addEventListener('click', () => { toggleDownloads(); closeDropdown(); });
$('menu-zoom-in').addEventListener('click', () => { setZoom(10); closeDropdown(); });
$('menu-zoom-out').addEventListener('click', () => { setZoom(-10); closeDropdown(); });
$('menu-fullscreen').addEventListener('click', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
  closeDropdown();
});

// ── New Tab Button ───────────────────────────────────────
$('new-tab-btn').addEventListener('click', () => createTab());
$('btn-new-window').addEventListener('click', () => showToast('New window would open in a real browser'));
$('btn-settings').addEventListener('click', () => showToast('Settings panel coming soon…'));
$('btn-extensions').addEventListener('click', () => showToast('Extensions manager coming soon…'));

// ── Error Page Actions ───────────────────────────────────
$('error-reload').addEventListener('click', () => {
  const tab = getTab();
  if (tab?.url) { showLoading('Retrying…'); startLoadTimeout(); webFrame.src = tab.url; }
});
$('error-home').addEventListener('click', () => {
  const tab = getTab();
  if (tab) { tab.url = ''; tab.title = 'New Tab'; renderTabs(); showNtp(); addressBar.value = ''; }
});

// ── Window Controls ──────────────────────────────────────
$('btn-close').addEventListener('click', () => showToast('Cannot close in demo mode'));
$('btn-minimize').addEventListener('click', () => showToast('Cannot minimize in demo mode'));
$('btn-maximize').addEventListener('click', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
});

// ── Keyboard Shortcuts ───────────────────────────────────
document.addEventListener('keydown', e => {
  if (e.ctrlKey) {
    if (e.key === 't') { e.preventDefault(); createTab(); }
    if (e.key === 'w') { e.preventDefault(); if (activeTabId) closeTab(activeTabId); }
    if (e.key === 'l') { e.preventDefault(); addressBar.focus(); addressBar.select(); }
    if (e.key === 'r') { e.preventDefault(); $('btn-reload').click(); }
    if (e.key === '+' || e.key === '=') { e.preventDefault(); setZoom(10); }
    if (e.key === '-') { e.preventDefault(); setZoom(-10); }
    if (e.key === '0') { e.preventDefault(); zoom = 100; zoomLevel.textContent = '100%'; webFrame.style.transform = ''; webFrame.style.width = ''; webFrame.style.height = ''; }
    if (e.key === 'd') { e.preventDefault(); $('btn-bookmark').click(); }
    if (e.key === 'h') { e.preventDefault(); toggleHistory(); }
  }
  if (e.key === 'F5') { e.preventDefault(); $('btn-reload').click(); }
  if (e.key === 'F11') { e.preventDefault();
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  }
  if (e.key === 'Escape') {
    suggestionsBox.style.display = 'none';
    closeDropdown();
  }
  if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); $('btn-back').click(); }
  if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); $('btn-forward').click(); }
});

// ── Stats ────────────────────────────────────────────────
function updateStats() {
  $('stat-tabs').textContent = tabs.length;
  $('stat-bookmarks').textContent = bookmarks.length;
  $('stat-history').textContent = history.length;
}

// ── Toast ─────────────────────────────────────────────────
let toastTimeout;
function showToast(msg) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 2500);
}

// ── Init ─────────────────────────────────────────────────
createTab();
updateStats();
