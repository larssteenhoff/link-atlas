// Link Atlas — Spatial Canvas & Sortable Link Database
// Zero dependencies, pure ES module. Works on GitHub Pages and local HTTP servers.

const STORAGE_KEY_DATA = "link_atlas_data_v1";
const STORAGE_KEY_SYNC = "link_atlas_sync_v1";
const STORAGE_KEY_VIEW = "link_atlas_view_v2";
const STORAGE_KEY_VIEW_LEGACY = "link_atlas_view_v1";

const DEFAULT_REPO = "larssteenhoff/link-atlas";
const DEFAULT_BRANCH = "main";
const DEFAULT_PATH = "data/links.json";

const CARD_WIDTH = 304;
const CARD_EST_HEIGHT = 205;
const GRID_SNAP = 24;
const MIN_ZOOM = 0.35;
const MAX_ZOOM = 2.5;

const PERMISSIVE_LICENSES = new Set([
  "MIT", "MIT-0", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "BSD-3-Clause-Clear",
  "ISC", "Unlicense", "CC0-1.0", "Zlib", "BSL-1.0", "0BSD", "WTFPL", "CC-BY-4.0", "CC-BY-3.0"
]);
const COPYLEFT_PREFIXES = ["GPL", "LGPL", "AGPL", "MPL", "EPL", "CDDL", "SSPL", "EUPL", "CC-BY-SA"];

const CLUSTER_COLORS = [
  "#34d399", "#38bdf8", "#a78bfa", "#fbbf24", "#f472b6", "#60a5fa", "#fb923c", "#94a3b8"
];

const state = {
  items: [],
  clusters: [],
  updatedAt: new Date().toISOString(),
  viewMode: "canvas",
  zoom: 1,
  panX: 40,
  panY: 30,
  snap: true,
  showMinimap: true,
  theme: "dark",
  listSize: 56,
  appearance: {
    canvasBg: "",
    cardBg: "",
    gridColor: "",
    gridAlpha: null
  },
  callUrl: "",
  selectedIds: new Set(),
  filters: {
    search: "",
    license: "all",
    category: "all",
    source: "all",
    type: "all"
  },
  sort: {
    field: "updatedAt",
    dir: "desc"
  },
  undoStack: [],
  dirty: false,
  repoSha: null,
  lastPointerWorld: { x: 240, y: 180 },
  spaceDown: false,
  sync: {
    repo: DEFAULT_REPO,
    branch: DEFAULT_BRANCH,
    path: DEFAULT_PATH,
    token: "",
    autoPush: true
  }
};

let autoPushTimer = null;
let toastTimer = null;
let activeInteraction = null;

// --- DOM refs ---
const el = {
  statusBadge: document.getElementById("repo-status-badge"),
  quickAddForm: document.getElementById("quick-add-form"),
  quickAddInput: document.getElementById("quick-add-input"),
  searchInput: document.getElementById("search-input"),
  btnViewCanvas: document.getElementById("btn-view-canvas"),
  btnViewList: document.getElementById("btn-view-list"),
  layoutSelect: document.getElementById("layout-select"),
  btnApplyLayout: document.getElementById("btn-apply-layout"),
  btnUndo: document.getElementById("btn-undo"),
  btnFit: document.getElementById("btn-fit"),
  btnSnap: document.getElementById("btn-snap"),
  btnThemeToggle: document.getElementById("btn-theme-toggle"),
  btnStyleModal: document.getElementById("btn-settings-modal"),
  btnCollabModal: document.getElementById("btn-collab-modal"),
  btnSyncModal: document.getElementById("btn-sync-modal"),
  styleModal: document.getElementById("style-modal"),
  btnCloseStyleModal: document.getElementById("btn-close-style-modal"),
  styleCanvasBg: document.getElementById("style-canvas-bg"),
  btnResetCanvasBg: document.getElementById("btn-reset-canvas-bg"),
  styleCardBg: document.getElementById("style-card-bg"),
  btnResetGlobalCardBg: document.getElementById("btn-reset-global-card-bg"),
  styleGridColor: document.getElementById("style-grid-color"),
  styleGridAlpha: document.getElementById("style-grid-alpha"),
  styleGridAlphaVal: document.getElementById("style-grid-alpha-val"),
  btnResetGridStyle: document.getElementById("btn-reset-grid-style"),
  collabModal: document.getElementById("collab-modal"),
  btnCloseCollabModal: document.getElementById("btn-close-collab-modal"),
  collabCallUrl: document.getElementById("collab-call-url"),
  btnCopyRoomLink: document.getElementById("btn-copy-room-link"),
  btnOpenCall: document.getElementById("btn-open-call"),
  btnCollabPull: document.getElementById("btn-collab-pull"),
  collabFeedback: document.getElementById("collab-feedback"),
  selectionBar: document.getElementById("selection-bar"),
  selectionCount: document.getElementById("selection-count"),
  btnGroupSelected: document.getElementById("btn-group-selected"),
  btnSelFront: document.getElementById("btn-sel-front"),
  btnSelBack: document.getElementById("btn-sel-back"),
  btnSelDelete: document.getElementById("btn-sel-delete"),
  listSizeSlider: document.getElementById("list-size-slider"),
  listSizeReadout: document.getElementById("list-size-readout"),
  licensePills: document.getElementById("license-pills"),
  filterCategory: document.getElementById("filter-category"),
  filterSource: document.getElementById("filter-source"),
  filterType: document.getElementById("filter-type"),
  btnClearFilters: document.getElementById("btn-clear-filters"),
  viewport: document.getElementById("canvas-viewport"),
  gridBg: document.getElementById("canvas-grid"),
  panLayer: document.getElementById("canvas-pan"),
  world: document.getElementById("canvas-world"),
  clustersLayer: document.getElementById("canvas-clusters"),
  cardsLayer: document.getElementById("canvas-cards"),
  marqueeBox: document.getElementById("marquee-box"),
  dropOverlay: document.getElementById("drop-overlay"),
  dropCrosshair: document.getElementById("drop-crosshair"),
  canvasEmpty: document.getElementById("canvas-empty"),
  btnZoomOut: document.getElementById("btn-zoom-out"),
  btnZoomReset: document.getElementById("btn-zoom-reset"),
  btnZoomIn: document.getElementById("btn-zoom-in"),
  btnZoomFit: document.getElementById("btn-zoom-fit"),
  btnToggleMinimap: document.getElementById("btn-toggle-minimap"),
  minimap: document.getElementById("minimap"),
  btnHideMinimap: document.getElementById("btn-hide-minimap"),
  minimapCanvas: document.getElementById("minimap-canvas"),
  listView: document.getElementById("list-view"),
  listTbody: document.getElementById("list-tbody"),
  inspector: document.getElementById("inspector"),
  inspectorForm: document.getElementById("inspector-form"),
  btnCloseInspector: document.getElementById("btn-close-inspector"),
  inpTitle: document.getElementById("inp-title"),
  inpUrl: document.getElementById("inp-url"),
  inpSource: document.getElementById("inp-source"),
  inpType: document.getElementById("inp-type"),
  inpCategory: document.getElementById("inp-category"),
  inpColor: document.getElementById("inp-color"),
  inpLicense: document.getElementById("inp-license"),
  inpCommercial: document.getElementById("inp-commercial"),
  inpTags: document.getElementById("inp-tags"),
  inpNotes: document.getElementById("inp-notes"),
  inpCardBg: document.getElementById("inp-card-bg"),
  btnResetCardBg: document.getElementById("btn-reset-card-bg"),
  btnSendBack: document.getElementById("btn-send-back"),
  btnBringFront: document.getElementById("btn-bring-front"),
  catSuggestions: document.getElementById("category-suggestions"),
  inspectorMeta: document.getElementById("inspector-meta"),
  btnRefreshMeta: document.getElementById("btn-refresh-meta"),
  btnOpenLink: document.getElementById("btn-open-link"),
  btnDeleteCard: document.getElementById("btn-delete-card"),
  syncModal: document.getElementById("sync-modal"),
  btnCloseModal: document.getElementById("btn-close-modal"),
  syncRepo: document.getElementById("sync-repo"),
  syncBranch: document.getElementById("sync-branch"),
  syncPath: document.getElementById("sync-path"),
  syncToken: document.getElementById("sync-token"),
  syncAuto: document.getElementById("sync-auto"),
  btnSaveSync: document.getElementById("btn-save-sync"),
  btnPullGit: document.getElementById("btn-pull-git"),
  btnPushGit: document.getElementById("btn-push-git"),
  syncFeedback: document.getElementById("sync-feedback"),
  btnExportJson: document.getElementById("btn-export-json"),
  btnCopyJson: document.getElementById("btn-copy-json"),
  inputImportMerge: document.getElementById("input-import-merge"),
  inputImportReplace: document.getElementById("input-import-replace"),
  btnResetRepo: document.getElementById("btn-reset-repo"),
  toast: document.getElementById("toast")
};

// --- Helpers ---
function uid() {
  return "lnk-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function safeHref(url) {
  try {
    if (String(url || "").startsWith("./data/media/")) return String(url);
    const u = new URL(url);
    return (u.protocol === "http:" || u.protocol === "https:") ? u.href : "#";
  } catch {
    return "#";
  }
}

function safeMediaUrl(url) {
  const s = String(url || "");
  if (!s) return "";
  if (s.startsWith("./data/media/") || s.startsWith("blob:") || s.startsWith("data:image/")) return s;
  try {
    const u = new URL(s);
    return (u.protocol === "http:" || u.protocol === "https:") ? u.href : "";
  } catch {
    return "";
  }
}

function extractSource(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./i, "");
    return host || "web";
  } catch {
    return "web";
  }
}

function faviconFor(source) {
  if (!source || source === "web") return "";
  return `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(source)}`;
}

function isMitLicense(license) {
  const norm = String(license || "").trim().toUpperCase();
  return norm === "MIT" || norm === "MIT-0";
}

function classifyCommercial(license, explicit) {
  if (explicit === "yes" || explicit === "copyleft" || explicit === "no" || explicit === "unknown") {
    return explicit;
  }
  const lic = String(license || "").trim();
  const upper = lic.toUpperCase();
  if (!lic || upper === "UNKNOWN" || upper === "TBD") return "unknown";
  if (upper.includes("NC") || upper.includes("NON-COMMERCIAL") || upper.includes("NONCOMMERCIAL") ||
      upper.includes("NONE") || upper.includes("UNLICENSED") || upper === "NOASSERTION") {
    return "no";
  }
  if (PERMISSIVE_LICENSES.has(lic) || isMitLicense(lic)) return "yes";
  if (COPYLEFT_PREFIXES.some(p => upper.startsWith(p))) return "copyleft";
  return "unknown";
}

function licenseBucket(item) {
  const lic = String(item.license || "").trim();
  const upper = lic.toUpperCase();
  const comm = classifyCommercial(lic, item.commercial);
  if (isMitLicense(lic) && comm === "yes") return "mit";
  if (comm === "yes") return "permissive";
  if (comm === "copyleft") return "copyleft";
  if (comm === "no" || upper.includes("NC") || upper.includes("UNLICENSED") || upper.includes("NONE")) {
    return "restricted";
  }
  return "unknown";
}

function commercialLabel(comm) {
  switch (comm) {
    case "yes": return "Yes (Commercial OK)";
    case "copyleft": return "Check (Copyleft)";
    case "no": return "No / Restricted";
    default: return "Unknown";
  }
}

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toISOString().slice(0, 10);
}

function snapCoord(v) {
  return state.snap ? Math.round(v / GRID_SNAP) * GRID_SNAP : Math.round(v);
}

function ceilToGrid(v) {
  return Math.ceil(v / GRID_SNAP) * GRID_SNAP;
}

function clientToWorld(clientX, clientY) {
  const rect = el.viewport.getBoundingClientRect();
  return {
    x: (clientX - rect.left - state.panX) / state.zoom,
    y: (clientY - rect.top - state.panY) / state.zoom
  };
}

function showToast(msg, ms = 2600) {
  clearTimeout(toastTimer);
  el.toast.textContent = msg;
  el.toast.hidden = false;
  toastTimer = setTimeout(() => { el.toast.hidden = true; }, ms);
}

function pushUndo() {
  state.undoStack.push(JSON.stringify({ items: state.items, clusters: state.clusters }));
  if (state.undoStack.length > 40) state.undoStack.shift();
  el.btnUndo.disabled = state.undoStack.length === 0;
}

function undo() {
  if (state.undoStack.length === 0) return;
  const snap = JSON.parse(state.undoStack.pop());
  state.items = snap.items;
  state.clusters = snap.clusters;
  el.btnUndo.disabled = state.undoStack.length === 0;
  markDirtyAndSave();
  renderAll(true);
  showToast("Undid last change");
}

function updateStatusBadge(mode, text) {
  el.statusBadge.className = "sync-pill " + mode;
  el.statusBadge.textContent = text;
}

function serializeData() {
  return {
    version: 1,
    updatedAt: state.updatedAt,
    clusters: state.clusters,
    items: state.items
  };
}

function saveLocal() {
  try {
    localStorage.setItem(STORAGE_KEY_DATA, JSON.stringify({
      dirty: state.dirty,
      repoSha: state.repoSha,
      data: serializeData()
    }));
    localStorage.setItem(STORAGE_KEY_VIEW, JSON.stringify({
      viewMode: state.viewMode,
      zoom: state.zoom,
      panX: state.panX,
      panY: state.panY,
      snap: state.snap,
      showMinimap: state.showMinimap,
      theme: state.theme,
      listSize: state.listSize,
      appearance: state.appearance,
      callUrl: state.callUrl
    }));
  } catch (err) {
    console.warn("localStorage save failed:", err);
  }
}

function markDirtyAndSave() {
  state.updatedAt = new Date().toISOString();
  state.dirty = true;
  saveLocal();
  if (state.sync.token && state.sync.autoPush) {
    updateStatusBadge("busy", "Pending sync...");
    clearTimeout(autoPushTimer);
    autoPushTimer = setTimeout(() => { pushToGitHub({ silent: true }); }, 2000);
  } else {
    updateStatusBadge("local", state.sync.token ? "Unsaved changes" : "Saved locally");
  }
}

function loadSyncSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SYNC);
    if (raw) {
      const parsed = JSON.parse(raw);
      state.sync = { ...state.sync, ...parsed };
    }
  } catch { /* ignore */ }
  el.syncRepo.value = state.sync.repo;
  el.syncBranch.value = state.sync.branch;
  el.syncPath.value = state.sync.path;
  el.syncToken.value = state.sync.token;
  el.syncAuto.checked = !!state.sync.autoPush;
}

function normalizeItem(raw) {
  const url = String(raw.url || "").trim();
  const source = raw.source || extractSource(url);
  const license = raw.license || "Unknown";
  const commercial = classifyCommercial(license, raw.commercial);
  return {
    id: raw.id || uid(),
    url,
    title: raw.title || url,
    source,
    category: raw.category || inferCategory(url, raw.title || "", raw.notes || ""),
    type: raw.type || inferType(url),
    license,
    commercial,
    tags: Array.isArray(raw.tags)
      ? raw.tags.map(t => String(t).trim()).filter(Boolean)
      : String(raw.tags || "").split(",").map(t => t.trim()).filter(Boolean),
    notes: String(raw.notes || ""),
    stars: typeof raw.stars === "number" ? raw.stars : null,
    language: raw.language || "",
    thumbnail: raw.thumbnail || defaultGithubThumb(url),
    media: Array.isArray(raw.media)
      ? raw.media.filter(m => m && m.url && (m.type === "photo" || m.type === "video" || m.type === "audio"))
          .map(m => ({ type: m.type, url: String(m.url), poster: m.poster ? String(m.poster) : "" }))
      : [],
    xFetched: !!raw.xFetched,
    readmeChecked: !!raw.readmeChecked,
    favicon: raw.favicon || faviconFor(source),
    color: raw.color || defaultColorFor(commercial),
    cardBg: typeof raw.cardBg === "string" ? raw.cardBg : "",
    z: typeof raw.z === "number" && Number.isFinite(raw.z) ? Math.round(raw.z) : 0,
    x: typeof raw.x === "number" ? raw.x : 60,
    y: typeof raw.y === "number" ? raw.y : 60,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
    repoUpdatedAt: raw.repoUpdatedAt || "",
    repoWhatsNew: raw.repoWhatsNew || ""
  };
}

function defaultColorFor(comm) {
  if (comm === "yes") return "#34d399";
  if (comm === "copyleft") return "#fbbf24";
  if (comm === "no") return "#f472b6";
  return "#38bdf8";
}

function inferType(url) {
  const u = url.toLowerCase();
  if (parseXStatus(url)) return "Post";
  if (u.includes("youtube.com") || u.includes("youtu.be") || u.includes("vimeo.com")) return "Video";
  if (u.includes("shadertoy.com")) return "Shader";
  if (u.includes("github.com") || u.includes("gitlab.com")) return "Repository";
  if (u.includes("docs.") || u.includes("developer.mozilla.org") || u.includes("/docs")) return "Documentation";
  if (u.includes("polyhaven.com") || u.includes("sketchfab.com")) return "Asset";
  return "Website";
}

function inferCategory(url, title, notes) {
  const blob = `${url} ${title} ${notes}`.toLowerCase();
  if (/rain|drop|puddle|splash|weather|snow|fog/.test(blob)) return "Rain & Weather";
  if (/water|ocean|wave|caustic|river/.test(blob)) return "Water & Surfaces";
  if (/shader|glsl|hlsl|wgsl|vulkan|webgpu|shadertoy/.test(blob)) return "Shaders & GPU";
  if (/tree|grass|foliage|terrain|forest|rock|nature/.test(blob)) return "Nature & Terrain";
  if (/youtube|youtu\.be|vimeo/.test(blob)) return "Videos & Talks";
  if (/github\.com|gitlab\.com/.test(blob)) return "Open Source";
  return "General";
}

function parseGitHubRepo(url) {
  try {
    const u = new URL(url);
    if (u.hostname.replace(/^www\./i, "") !== "github.com") return null;
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return null;
    return { owner: parts[0], repo: parts[1].replace(/\.git$/i, "") };
  } catch {
    return null;
  }
}

function githubPreviewUrl(gh) {
  return `https://opengraph.githubassets.com/1/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}`;
}

function defaultGithubThumb(url) {
  const gh = parseGitHubRepo(url);
  return gh ? githubPreviewUrl(gh) : "";
}

const X_RESERVED_PATHS = new Set([
  "home", "explore", "notifications", "messages", "i", "search",
  "settings", "compose", "intent", "hashtag", "login", "signup", "tos", "privacy"
]);

function parseXStatus(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^(?:www|mobile)\./i, "").toLowerCase();
    if (host !== "x.com" && host !== "twitter.com") return null;
    const m = u.pathname.match(/^\/(?:i\/web|([^/]+))\/status\/(\d+)/i);
    if (!m) return null;
    return { user: m[1] || "i", id: m[2] };
  } catch {
    return null;
  }
}

function parseXProfile(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^(?:www|mobile)\./i, "").toLowerCase();
    if (host !== "x.com" && host !== "twitter.com") return null;
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length !== 1) return null;
    const handle = parts[0].replace(/^@/, "");
    if (!/^[A-Za-z0-9_]{1,15}$/.test(handle)) return null;
    if (X_RESERVED_PATHS.has(handle.toLowerCase())) return null;
    return { handle };
  } catch {
    return null;
  }
}

function pickBestMp4Url(v) {
  if (v && Array.isArray(v.formats)) {
    const mp4s = v.formats.filter(f => f && f.url && (f.container === "mp4" || /\.mp4(\?|$)/i.test(f.url)));
    if (mp4s.length) {
      mp4s.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
      return mp4s[0].url;
    }
  }
  return (v && v.url) || "";
}

function parseYouTubeId(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./i, "");
    if (host === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
    if (host.includes("youtube.com")) {
      if (u.searchParams.get("v")) return u.searchParams.get("v");
      const m = u.pathname.match(/\/(?:shorts|embed)\/([^/?#]+)/);
      if (m) return m[1];
    }
    return null;
  } catch {
    return null;
  }
}

function extractReadmeHeroImage(markdown, owner, repo, branch) {
  if (!markdown) return "";
  const candidates = [];
  // Markdown images: ![alt](url)
  for (const m of markdown.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
    candidates.push(m[1]);
  }
  // HTML <img src="...">
  for (const m of markdown.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi)) {
    candidates.push(m[1]);
  }
  const badgePattern = /shields\.io|badgen\.net|badge|workflow|actions\/workflows|travis-ci|circleci|codecov|coveralls|star-history|sponsor|opencollective|buymeacoffee|ko-fi|patreon|discord\.com\/api|github\.com\/[^/]+\/[^/]+\/actions|license/i;
  for (const raw of candidates) {
    let url = String(raw || "").trim();
    if (!url || url.startsWith("data:") || badgePattern.test(url)) continue;
    if (/\.svg(?:[?#]|$)/i.test(url)) continue;
    if (!/^https?:\/\//i.test(url)) {
      const cleaned = url.replace(/^\.?\//, "");
      url = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch || "HEAD")}/${cleaned}`;
    } else if (/^https?:\/\/github\.com\/[^/]+\/[^/]+\/blob\//i.test(url)) {
      url = url.replace(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\//i, "https://raw.githubusercontent.com/$1/$2/");
    }
    return url;
  }
  return "";
}

async function fetchGithubReadmeImage(owner, repo, branch) {
  const branches = [...new Set([branch, "main", "master"].filter(Boolean))];
  const names = ["README.md", "readme.md", "Readme.md", "README.MD"];
  for (const br of branches) {
    for (const file of names) {
      try {
        const resp = await fetch(`https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(br)}/${file}`);
        if (resp.ok) {
          const text = await resp.text();
          return extractReadmeHeroImage(text, owner, repo, br);
        }
      } catch { /* try next */ }
    }
  }
  return "";
}

async function fetchGithubWhatsNew(owner, repo) {
  try {
    const rel = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/latest`);
    if (rel.ok) {
      const r = await rel.json();
      const label = [r.tag_name, r.name].filter(Boolean).join(" — ");
      if (label) return label.slice(0, 120);
    }
  } catch { /* fallback to latest commit */ }
  try {
    const com = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=1`);
    if (com.ok) {
      const list = await com.json();
      const msg = list?.[0]?.commit?.message || "";
      const firstLine = msg.split(/\r?\n/)[0].trim();
      if (firstLine) return firstLine.slice(0, 120);
    }
  } catch { /* ignore */ }
  return "";
}

async function enrichMetadata(item) {
  const gh = parseGitHubRepo(item.url);
  if (gh) {
    try {
      const resp = await fetch(`https://api.github.com/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}`);
      if (resp.ok) {
        const d = await resp.json();
        const spdx = d.license && d.license.spdx_id ? d.license.spdx_id : "None / Unlicensed";
        item.title = d.full_name || item.title;
        item.notes = d.description || item.notes;
        item.stars = typeof d.stargazers_count === "number" ? d.stargazers_count : item.stars;
        item.language = d.language || item.language;
        item.repoUpdatedAt = d.pushed_at || d.updated_at || item.repoUpdatedAt || "";
        const whatsNew = await fetchGithubWhatsNew(gh.owner, gh.repo);
        if (whatsNew) item.repoWhatsNew = whatsNew;
        item.license = spdx === "NOASSERTION" ? "Unknown" : spdx;
        item.commercial = classifyCommercial(item.license, null);
        item.color = defaultColorFor(item.commercial);
        if (Array.isArray(d.topics) && d.topics.length) {
          const merged = new Set([...item.tags, ...d.topics.slice(0, 6)]);
          item.tags = [...merged];
        }
        item.category = inferCategory(item.url, item.title, item.notes);
        // Prefer the first real (non-badge) image from the repo README over the generic GitHub OG card.
        const readmeImg = await fetchGithubReadmeImage(gh.owner, gh.repo, d.default_branch || "HEAD");
        if (readmeImg) {
          item.thumbnail = readmeImg;
        } else if (!item.thumbnail) {
          item.thumbnail = githubPreviewUrl(gh);
        }
        item.readmeChecked = true;
        if (/shader|glsl|hlsl|wgsl/i.test(`${item.title} ${item.notes} ${item.language}`)) {
          item.type = "Shader";
        } else {
          item.type = "Repository";
        }
        item.updatedAt = new Date().toISOString();
        return true;
      }
    } catch { /* ignore network failure */ }
  }

  const xPost = parseXStatus(item.url);
  if (xPost) {
    item.type = "Post";
    item.source = "x.com";
    item._fetchingMeta = true;
    const collected = [];
    const seenMedia = new Set();
    let apiOk = false;

    const pushVideo = (rawUrl, poster) => {
      if (!rawUrl || seenMedia.has(rawUrl)) return;
      seenMedia.add(rawUrl);
      collected.push({ type: "video", url: rawUrl, poster: poster || "" });
    };
    const pushPhoto = (rawUrl) => {
      if (!rawUrl || seenMedia.has(rawUrl)) return;
      seenMedia.add(rawUrl);
      collected.push({ type: "photo", url: rawUrl, poster: "" });
    };
    const collectFrom = (mediaObj) => {
      if (!mediaObj) return;
      const videos = Array.isArray(mediaObj.videos) ? mediaObj.videos : [];
      const photos = Array.isArray(mediaObj.photos) ? mediaObj.photos : [];
      for (const v of videos) {
        if (v) pushVideo(pickBestMp4Url(v), v.thumbnail_url || "");
      }
      for (const p of photos) {
        if (p && p.url) pushPhoto(p.url);
      }
      if (!collected.length && Array.isArray(mediaObj.all)) {
        for (const m of mediaObj.all) {
          if (!m) continue;
          if (m.type === "video" || m.type === "gif") {
            pushVideo(pickBestMp4Url(m), m.thumbnail_url || "");
          } else if (m.type === "photo" && m.url) {
            pushPhoto(m.url);
          }
        }
      }
      if (!collected.length && mediaObj.external && mediaObj.external.url) {
        const ext = mediaObj.external;
        if (ext.type === "video" || /\.mp4(\?|$)/i.test(ext.url)) {
          pushVideo(ext.url, ext.thumbnail_url || "");
        } else if (ext.thumbnail_url) {
          pushPhoto(ext.thumbnail_url);
        }
      }
    };

    try {
      const resp = await fetch(`https://api.fxtwitter.com/${encodeURIComponent(xPost.user)}/status/${encodeURIComponent(xPost.id)}`);
      if (resp.ok) {
        const d = await resp.json();
        const tw = d && d.tweet;
        if (tw) {
          apiOk = true;
          const handle = tw.author?.screen_name || xPost.user;
          const authorName = tw.author?.name || handle;
          item.title = `${authorName} (@${handle})`;
          if (tw.text) item.notes = tw.text;
          collectFrom(tw.media);
          if (!collected.length && tw.quote) collectFrom(tw.quote.media);
          if (tw.author?.avatar_url) item.favicon = tw.author.avatar_url;
        }
      }
    } catch { /* fallback to vxtwitter */ }

    if (!apiOk || !collected.length) {
      try {
        const resp = await fetch(`https://api.vxtwitter.com/${encodeURIComponent(xPost.user)}/status/${encodeURIComponent(xPost.id)}`);
        if (resp.ok) {
          const tw = await resp.json();
          if (tw && (tw.user_screen_name || tw.text || tw.media_extended || tw.mediaURLs)) {
            apiOk = true;
            if (!item.title || item.title.startsWith("x.com/")) {
              const handle = tw.user_screen_name || xPost.user;
              const authorName = tw.user_name || handle;
              item.title = `${authorName} (@${handle})`;
            }
            if (!item.notes && tw.text) item.notes = tw.text;
            if (!item.favicon && tw.user_profile_image_url) item.favicon = tw.user_profile_image_url;
            const extList = Array.isArray(tw.media_extended) ? tw.media_extended : [];
            for (const m of extList) {
              if (!m || !m.url) continue;
              if (m.type === "video" || m.type === "gif") {
                pushVideo(m.url, m.thumbnail_url || "");
              } else {
                pushPhoto(m.url);
              }
            }
            if (!collected.length && Array.isArray(tw.mediaURLs)) {
              for (const u of tw.mediaURLs) {
                if (/\.mp4(\?|$)/i.test(u)) pushVideo(u, "");
                else pushPhoto(u);
              }
            }
          }
        }
      } catch { /* ignore network failure */ }
    }

    if (collected.length) {
      item.media = collected;
      item.thumbnail = collected[0].poster || (collected[0].type === "photo" ? collected[0].url : "");
    }
    if (apiOk) {
      item.xFetched = true;
      item.category = inferCategory(item.url, item.title, item.notes);
    }
    item._fetchingMeta = false;
    item.updatedAt = new Date().toISOString();
    return apiOk;
  }

  const xProfile = parseXProfile(item.url);
  if (xProfile) {
    item.type = "Profile";
    item.source = "x.com";
    item._fetchingMeta = true;
    try {
      const resp = await fetch(`https://api.fxtwitter.com/${encodeURIComponent(xProfile.handle)}`);
      if (resp.ok) {
        const d = await resp.json();
        const u = d && d.user;
        if (u) {
          const handle = u.screen_name || xProfile.handle;
          item.title = `${u.name || handle} (@${handle})`;
          const stats = [];
          if (typeof u.followers === "number") stats.push(`${u.followers.toLocaleString()} followers`);
          if (typeof u.tweets === "number") stats.push(`${u.tweets.toLocaleString()} posts`);
          const bio = String(u.description || "").trim();
          item.notes = [bio, stats.join(" · ")].filter(Boolean).join("\n");
          const avatarHi = u.avatar_url ? String(u.avatar_url).replace("_normal.", "_400x400.") : "";
          item.thumbnail = u.banner_url || avatarHi || "";
          if (u.avatar_url) item.favicon = u.avatar_url;
          item.xFetched = true;
          item.category = inferCategory(item.url, item.title, item.notes);
          item._fetchingMeta = false;
          item.updatedAt = new Date().toISOString();
          return true;
        }
      }
    } catch { /* ignore network failure */ }
    item._fetchingMeta = false;
    item.updatedAt = new Date().toISOString();
    return false;
  }

  const ytId = parseYouTubeId(item.url);
  if (ytId) {
    item.type = "Video";
    item.thumbnail = `https://i.ytimg.com/vi/${encodeURIComponent(ytId)}/hqdefault.jpg`;
    try {
      const resp = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(item.url)}&format=json`);
      if (resp.ok) {
        const d = await resp.json();
        if (d.title) item.title = d.title;
        if (d.author_name && !item.notes) item.notes = `Video by ${d.author_name}`;
        item.category = inferCategory(item.url, item.title, item.notes);
        item.updatedAt = new Date().toISOString();
        return true;
      }
    } catch { /* ignore */ }
    return true;
  }
  return false;
}

// --- Extract links from drag/paste ---
function extractLinksFromText(text) {
  const results = [];
  const seen = new Set();
  const push = (url, label) => {
    try {
      const u = new URL(url.trim());
      if (u.protocol !== "http:" && u.protocol !== "https:") return;
      const clean = u.href;
      if (seen.has(clean)) return;
      seen.add(clean);
      results.push({ url: clean, title: (label || "").trim() });
    } catch { /* ignore invalid */ }
  };

  // Markdown [Label](url)
  for (const m of text.matchAll(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g)) {
    push(m[2], m[1]);
  }
  // Bare URLs
  for (const m of text.matchAll(/https?:\/\/[^\s<>"')]+/g)) {
    const cleaned = m[0].replace(/[.,;:!?]+$/, "");
    push(cleaned, "");
  }
  // Bare domain/path (e.g. "x.com/user/status/123" or "github.com/owner/repo")
  if (!results.length) {
    const trimmed = String(text || "").trim().replace(/[.,;:!?]+$/, "");
    if (/^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?$/i.test(trimmed)) {
      push("https://" + trimmed, "");
    }
  }
  return results;
}

function extractLinksFromDataTransfer(dt) {
  const results = [];
  const seen = new Set();
  const push = (url, title) => {
    try {
      const u = new URL(url.trim());
      if (u.protocol !== "http:" && u.protocol !== "https:") return;
      if (seen.has(u.href)) return;
      seen.add(u.href);
      results.push({ url: u.href, title: (title || "").trim() });
    } catch { /* ignore */ }
  };

  const html = dt.getData("text/html");
  if (html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    for (const a of doc.querySelectorAll("a[href]")) {
      push(a.getAttribute("href"), a.textContent || "");
    }
  }
  const uriList = dt.getData("text/uri-list");
  if (uriList) {
    for (const line of uriList.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith("#")) push(trimmed, "");
    }
  }
  const plain = dt.getData("text/plain");
  if (plain) {
    for (const item of extractLinksFromText(plain)) {
      push(item.url, item.title);
    }
  }
  return results;
}

function findFreeCardPos(startX, startY, w, h) {
  const pad = GRID_SNAP;
  const collides = (cx, cy) => state.items.some(it => {
    const sz = measureCardSize(it);
    return cx < it.x + sz.w + pad && cx + w + pad > it.x &&
           cy < it.y + sz.h + pad && cy + h + pad > it.y;
  });
  const baseX = Math.max(GRID_SNAP, snapCoord(startX));
  const baseY = Math.max(GRID_SNAP, snapCoord(startY));
  if (!collides(baseX, baseY)) return { x: baseX, y: baseY };
  const stepX = state.snap ? ceilToGrid(w + pad) : (w + pad);
  const stepY = Math.max(GRID_SNAP * 10, state.snap ? ceilToGrid(h + pad) : (h + pad));
  for (let ring = 1; ring <= 8; ring++) {
    for (let dy = -ring; dy <= ring; dy++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (Math.abs(dx) !== ring && Math.abs(dy) !== ring) continue;
        const tx = snapCoord(baseX + dx * stepX);
        const ty = snapCoord(baseY + dy * stepY);
        if (tx >= GRID_SNAP && ty >= GRID_SNAP && !collides(tx, ty)) return { x: tx, y: ty };
      }
    }
  }
  return { x: baseX, y: baseY };
}

async function addLinksAt(links, worldX, worldY) {
  if (!links.length) return;
  pushUndo();
  const created = [];
  links.forEach((entry, idx) => {
    const existing = state.items.find(it => it.url === entry.url);
    if (existing) {
      state.selectedIds = new Set([existing.id]);
      showToast(`Already on canvas: ${existing.title}`);
      return;
    }
    const source = extractSource(entry.url);
    const gh = parseGitHubRepo(entry.url);
    const est = estimateCardSize({ url: entry.url, media: [], xFetched: false });
    const pos = findFreeCardPos(worldX - est.w / 2 + idx * GRID_SNAP, worldY - GRID_SNAP * 2 + idx * GRID_SNAP, est.w, est.h);
    const item = normalizeItem({
      url: entry.url,
      title: entry.title || (gh ? `${gh.owner}/${gh.repo}` : source + new URL(entry.url).pathname.replace(/\/$/, "")),
      source,
      license: gh ? "Checking..." : "Unknown",
      commercial: "unknown",
      x: pos.x,
      y: pos.y
    });
    if (parseXStatus(entry.url) || parseXProfile(entry.url)) item._fetchingMeta = true;
    state.items.push(item);
    created.push(item);
  });

  if (!created.length) {
    renderAll(false);
    return;
  }
  state.selectedIds = new Set(created.map(i => i.id));
  const filteredIds = new Set(getFilteredItems().map(i => i.id));
  let clearedFilters = false;
  if (created.some(c => !filteredIds.has(c.id))) {
    state.filters = { search: "", license: "all", category: "all", source: "all", type: "all" };
    if (el.searchInput) el.searchInput.value = "";
    el.licensePills?.querySelectorAll(".pill").forEach(p => p.classList.toggle("active", p.dataset.license === "all"));
    clearedFilters = true;
  }
  markDirtyAndSave();
  renderAll(false);
  openInspectorForSelection();
  showToast(`Added ${created.length} link${created.length > 1 ? "s" : ""}${clearedFilters ? " (cleared active filters)" : ""} — fetching metadata...`);

  let updated = false;
  await Promise.all(created.map(async (item) => {
    const ok = await enrichMetadata(item);
    if (ok) updated = true;
    else if (item.license === "Checking...") item.license = "Unknown";
  }));
  if (updated || created.some(c => c.license === "Unknown")) {
    saveLocal();
    renderAll(false);
    openInspectorForSelection();
  }
}

// --- Filtering ---
function getFilteredItems() {
  const q = state.filters.search.trim().toLowerCase();
  return state.items.filter(item => {
    if (state.filters.license !== "all" && licenseBucket(item) !== state.filters.license) return false;
    if (state.filters.category !== "all" && item.category !== state.filters.category) return false;
    if (state.filters.source !== "all" && item.source !== state.filters.source) return false;
    if (state.filters.type !== "all" && item.type !== state.filters.type) return false;
    if (q) {
      const hay = `${item.title} ${item.url} ${item.source} ${item.category} ${item.type} ${item.license} ${item.commercial} ${item.notes} ${item.tags.join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function updateFilterOptions() {
  const counts = { all: state.items.length, mit: 0, permissive: 0, copyleft: 0, restricted: 0, unknown: 0 };
  const cats = new Set();
  const sources = new Set();
  const types = new Set();
  for (const it of state.items) {
    counts[licenseBucket(it)]++;
    if (it.category) cats.add(it.category);
    if (it.source) sources.add(it.source);
    if (it.type) types.add(it.type);
  }
  for (const key of Object.keys(counts)) {
    const node = document.getElementById(`count-${key}`);
    if (node) node.textContent = String(counts[key]);
  }

  const refill = (selectEl, label, values, current) => {
    const sorted = [...values].sort((a, b) => a.localeCompare(b));
    selectEl.innerHTML = `<option value="all">${label}: All</option>` +
      sorted.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
    selectEl.value = sorted.includes(current) ? current : "all";
  };
  refill(el.filterCategory, "Category", cats, state.filters.category);
  refill(el.filterSource, "Source", sources, state.filters.source);
  refill(el.filterType, "Type", types, state.filters.type);
  el.catSuggestions.innerHTML = [...cats].sort().map(c => `<option value="${escapeHtml(c)}"></option>`).join("");

  const hasFilter = state.filters.search || state.filters.license !== "all" ||
    state.filters.category !== "all" || state.filters.source !== "all" || state.filters.type !== "all";
  el.btnClearFilters.hidden = !hasFilter;
}

// --- Auto Layout ---
function groupKeyFor(item, mode) {
  switch (mode) {
    case "license": {
      const b = licenseBucket(item);
      if (b === "mit") return { key: "MIT / Commercial OK", order: 0, color: "#34d399" };
      if (b === "permissive") return { key: `Other Permissive (${item.license})`, order: 1, color: "#60a5fa" };
      if (b === "copyleft") return { key: `Copyleft / Check (${item.license})`, order: 2, color: "#fbbf24" };
      if (b === "restricted") return { key: `Non-Commercial / Unlicensed`, order: 3, color: "#f87171" };
      return { key: "Unknown License", order: 4, color: "#94a3b8" };
    }
    case "source":
      return { key: item.source || "web", order: 0, color: "#38bdf8" };
    case "category":
      return { key: item.category || "General", order: 0, color: "#a78bfa" };
    case "type":
      return { key: item.type || "Website", order: 0, color: "#fbbf24" };
    default:
      return { key: "All Links", order: 0, color: "#38bdf8" };
  }
}

function estimateCardSize(item) {
  if (parseXStatus(item.url)) return { w: 396, h: item.media?.length ? 430 : (item.xFetched ? 280 : 510) };
  if (parseYouTubeId(item.url)) return { w: 340, h: 360 };
  if (Array.isArray(item.media) && item.media.length) {
    const hasVideo = item.media.some(m => m.type === "video");
    const hasAudio = item.media.some(m => m.type === "audio");
    if (hasVideo) return { w: CARD_WIDTH, h: 420 };
    if (hasAudio && item.media.length === 1) return { w: CARD_WIDTH, h: 260 };
    return { w: CARD_WIDTH, h: 360 };
  }
  if (item.thumbnail) return { w: CARD_WIDTH, h: 320 };
  return { w: CARD_WIDTH, h: Math.max(CARD_EST_HEIGHT, 240) };
}

function measureCardSize(item) {
  const est = estimateCardSize(item);
  const node = el.cardsLayer?.querySelector(`.link-card[data-id="${CSS.escape(item.id)}"]`);
  if (node && node.offsetWidth > 0 && node.offsetHeight > 0) {
    const rect = node.getBoundingClientRect();
    const z = Math.max(state.zoom, 0.01);
    const rw = rect.width > 0 ? Math.ceil(rect.width / z) : node.offsetWidth;
    const rh = rect.height > 0 ? Math.ceil(rect.height / z) : node.offsetHeight;
    return { w: Math.max(est.w, node.offsetWidth, rw), h: Math.max(est.h, node.offsetHeight, rh) };
  }
  return est;
}

function applyAutoLayout(mode) {
  const items = state.items;
  if (!items.length) return;
  pushUndo();

  const sizes = new Map(items.map(it => [it.id, measureCardSize(it)]));

  if (mode === "grid") {
    const cols = Math.max(1, Math.min(5, Math.ceil(Math.sqrt(items.length))));
    const gapX = GRID_SNAP;
    const gapY = GRID_SNAP;
    const sorted = [...items].sort((a, b) => a.title.localeCompare(b.title));
    const colWidths = new Array(cols).fill(ceilToGrid(CARD_WIDTH));
    const rows = Math.ceil(sorted.length / cols);
    const rowHeights = new Array(rows).fill(ceilToGrid(CARD_EST_HEIGHT));
    sorted.forEach((item, idx) => {
      const sz = sizes.get(item.id);
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      colWidths[col] = Math.max(colWidths[col], ceilToGrid(sz.w));
      rowHeights[row] = Math.max(rowHeights[row], ceilToGrid(sz.h));
    });
    const colX = [];
    let accX = GRID_SNAP * 2;
    for (let c = 0; c < cols; ++c) { colX.push(accX); accX += colWidths[c] + gapX; }
    const rowY = [];
    let accY = GRID_SNAP * 2;
    for (let r = 0; r < rows; ++r) { rowY.push(accY); accY += rowHeights[r] + gapY; }
    sorted.forEach((item, idx) => {
      item.x = colX[idx % cols];
      item.y = rowY[Math.floor(idx / cols)];
    });
    state.clusters = [];
  } else {
    const groups = new Map();
    for (const item of items) {
      const meta = groupKeyFor(item, mode);
      if (!groups.has(meta.key)) groups.set(meta.key, { ...meta, items: [] });
      groups.get(meta.key).items.push(item);
    }
    const ordered = [...groups.values()].sort((a, b) =>
      a.order !== b.order ? a.order - b.order : a.key.localeCompare(b.key)
    );

    const newClusters = [];
    const maxRowWidth = Math.max(1248, el.viewport.clientWidth / Math.max(state.zoom, 0.7));
    const padX = GRID_SNAP;
    const padTop = GRID_SNAP * 2;
    const padBottom = GRID_SNAP;
    const gapX = GRID_SNAP;
    const gapY = GRID_SNAP;
    const startX = GRID_SNAP * 2;
    const startY = GRID_SNAP * 2;
    const clusterGapX = GRID_SNAP * 2;
    const clusterGapY = GRID_SNAP * 2;
    let cursorX = startX;
    let cursorY = startY;
    let rowHeight = 0;

    ordered.forEach((g, gi) => {
      g.items.sort((a, b) => (b.stars || 0) - (a.stars || 0) || a.title.localeCompare(b.title));
      const cols = g.items.length <= 1 ? 1 : (g.items.length <= 4 ? 2 : 3);
      const rows = Math.ceil(g.items.length / cols);
      const colWidths = new Array(cols).fill(ceilToGrid(CARD_WIDTH));
      const rowHeights = new Array(rows).fill(ceilToGrid(CARD_EST_HEIGHT));
      g.items.forEach((item, idx) => {
        const sz = sizes.get(item.id);
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        colWidths[c] = Math.max(colWidths[c], ceilToGrid(sz.w));
        rowHeights[r] = Math.max(rowHeights[r], ceilToGrid(sz.h));
      });
      const innerW = colWidths.reduce((s, w) => s + w, 0) + (cols - 1) * gapX;
      const innerH = rowHeights.reduce((s, h) => s + h, 0) + (rows - 1) * gapY;
      const cw = padX * 2 + innerW;
      const ch = padTop + padBottom + innerH;

      if (cursorX > startX && cursorX + cw > maxRowWidth) {
        cursorX = startX;
        cursorY += rowHeight + clusterGapY;
        rowHeight = 0;
      }

      const colOffsets = [];
      let ox = 0;
      for (let c = 0; c < cols; ++c) { colOffsets.push(ox); ox += colWidths[c] + gapX; }
      const rowOffsets = [];
      let oy = 0;
      for (let r = 0; r < rows; ++r) { rowOffsets.push(oy); oy += rowHeights[r] + gapY; }

      g.items.forEach((item, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        item.x = cursorX + padX + colOffsets[c];
        item.y = cursorY + padTop + rowOffsets[r];
      });

      const color = mode === "license" ? g.color : CLUSTER_COLORS[gi % CLUSTER_COLORS.length];
      newClusters.push({
        id: "cluster-" + gi,
        title: `${g.key} (${g.items.length})`,
        color,
        x: cursorX,
        y: cursorY,
        w: cw,
        h: ch
      });
      cursorX += cw + clusterGapX;
      rowHeight = Math.max(rowHeight, ch);
    });
    state.clusters = newClusters;
  }

  markDirtyAndSave();
  renderAll(true);
  fitView();
  showToast(`Organized by ${mode} without overlap`);
}

// --- Rendering ---
function hexToRgba(hex, alpha) {
  const clean = String(hex || "").replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(clean)) return "";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function applyAppearance() {
  const root = document.documentElement;
  const ap = state.appearance || {};
  const isLight = state.theme === "light";
  const defaultCanvasBg = isLight ? "#f1f5f9" : "#0f1217";
  const defaultCardBg = isLight ? "#ffffff" : "#171b23";
  const defaultGridHex = isLight ? "#0f172a" : "#94a3b8";
  const defaultGridAlpha = isLight ? 0.09 : 0.10;

  if (ap.canvasBg) root.style.setProperty("--canvas-bg", ap.canvasBg);
  else root.style.removeProperty("--canvas-bg");

  if (ap.cardBg) root.style.setProperty("--card-bg", ap.cardBg);
  else root.style.removeProperty("--card-bg");

  const gridHex = ap.gridColor || defaultGridHex;
  const gridAlpha = (typeof ap.gridAlpha === "number" && Number.isFinite(ap.gridAlpha))
    ? Math.max(0, Math.min(1, ap.gridAlpha))
    : defaultGridAlpha;

  if (el.gridBg) {
    if (gridAlpha <= 0) {
      el.gridBg.hidden = true;
    } else {
      el.gridBg.hidden = false;
      const rgba = hexToRgba(gridHex, gridAlpha);
      if (rgba) root.style.setProperty("--grid-dot", rgba);
    }
  }

  if (el.styleCanvasBg) el.styleCanvasBg.value = ap.canvasBg || defaultCanvasBg;
  if (el.styleCardBg) el.styleCardBg.value = ap.cardBg || defaultCardBg;
  if (el.styleGridColor) el.styleGridColor.value = gridHex;
  if (el.styleGridAlpha) el.styleGridAlpha.value = String(gridAlpha);
  if (el.styleGridAlphaVal) el.styleGridAlphaVal.textContent = `${Math.round(gridAlpha * 100)}%`;
}

function updateSelectionBar() {
  if (!el.selectionBar) return;
  const count = state.selectedIds.size;
  el.selectionBar.hidden = !(state.viewMode === "canvas" && count >= 2);
  if (el.selectionCount) el.selectionCount.textContent = `${count} selected`;
}

function shiftSelectedLayer(dir) {
  if (!state.selectedIds.size) return;
  pushUndo();
  const zVals = state.items.map(i => i.z || 0);
  const minZ = zVals.length ? Math.min(...zVals) : 0;
  const maxZ = zVals.length ? Math.max(...zVals) : 0;
  for (const id of state.selectedIds) {
    const it = state.items.find(x => x.id === id);
    if (!it) continue;
    it.z = dir === "front" ? maxZ + 1 : minZ - 1;
  }
  markDirtyAndSave();
  renderCanvas(false);
  openInspectorForSelection();
  showToast(dir === "front" ? "Brought to front" : "Sent to back");
}

function createGroupFromSelection() {
  const chosen = state.items.filter(it => state.selectedIds.has(it.id));
  if (!chosen.length) return;
  const name = window.prompt("Group name:", `Group ${state.clusters.length + 1}`);
  if (name === null) return;
  pushUndo();
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const it of chosen) {
    const sz = measureCardSize(it);
    minX = Math.min(minX, it.x);
    minY = Math.min(minY, it.y);
    maxX = Math.max(maxX, it.x + sz.w);
    maxY = Math.max(maxY, it.y + sz.h);
  }
  const padX = GRID_SNAP;
  const padTop = GRID_SNAP * 2;
  const padBottom = GRID_SNAP;
  const gx = Math.floor((minX - padX) / GRID_SNAP) * GRID_SNAP;
  const gy = Math.floor((minY - padTop) / GRID_SNAP) * GRID_SNAP;
  const color = CLUSTER_COLORS[state.clusters.length % CLUSTER_COLORS.length];
  state.clusters.push({
    id: "cluster-" + Date.now().toString(36),
    title: name.trim() || `Group ${state.clusters.length + 1}`,
    color,
    x: gx,
    y: gy,
    w: Math.max(216, ceilToGrid((maxX + padX) - gx)),
    h: Math.max(168, ceilToGrid((maxY + padBottom) - gy))
  });
  markDirtyAndSave();
  renderCanvas(false);
  showToast("Created group frame");
}

function applyTheme(theme) {
  state.theme = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = state.theme;
  if (el.btnThemeToggle) {
    const isLight = state.theme === "light";
    el.btnThemeToggle.setAttribute("aria-pressed", String(isLight));
    el.btnThemeToggle.title = isLight ? "Switch to Dark Mode" : "Switch to Light Mode";
    const sun = el.btnThemeToggle.querySelector(".icon-sun");
    const moon = el.btnThemeToggle.querySelector(".icon-moon");
    if (sun) sun.hidden = isLight;
    if (moon) moon.hidden = !isLight;
  }
  applyAppearance();
  drawMinimap();
}

function applyTransform() {
  const px = Math.round(state.panX);
  const py = Math.round(state.panY);
  // Use CSS zoom when zooming in (>= 1x) for vector-sharp text/SVGs, and CSS transform scale when
  // zooming out (< 1x) so browsers never clamp minimum font sizes and inflate/overlap cards.
  el.panLayer.style.transform = `translate(${px}px, ${py}px)`;
  if (state.zoom < 1) {
    el.world.style.zoom = "1";
    el.world.style.transform = `scale(${state.zoom})`;
  } else {
    el.world.style.transform = "";
    el.world.style.zoom = String(state.zoom);
  }
  let gridPx = GRID_SNAP * state.zoom;
  while (gridPx < 12) gridPx *= 2;
  el.gridBg.style.backgroundSize = `${gridPx}px ${gridPx}px`;
  el.gridBg.style.backgroundPosition = `${px}px ${py}px`;
  el.viewport.classList.toggle("zoom-compact", state.zoom < 0.5);
  el.viewport.classList.toggle("zoom-out", state.zoom < 0.7);
  el.btnZoomReset.textContent = `${Math.round(state.zoom * 100)}%`;
  drawMinimap();
}

function renderClusters() {
  el.clustersLayer.innerHTML = state.clusters.map(c => `
    <div class="cluster-frame" data-cluster-id="${escapeHtml(c.id)}" style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;border-color:${escapeHtml(c.color)}66;background:${escapeHtml(c.color)}12;">
      <div class="cluster-header" data-cluster-drag="${escapeHtml(c.id)}" style="border-color:${escapeHtml(c.color)}88;">
        <span class="cluster-dot" style="background:${escapeHtml(c.color)};"></span>
        <button type="button" class="cluster-title-btn" data-cluster-rename="${escapeHtml(c.id)}" title="Drag to move group &amp; its cards · Double-click to rename">${escapeHtml(c.title)}</button>
        <button type="button" class="cluster-ungroup-btn" data-cluster-ungroup="${escapeHtml(c.id)}" title="Remove group frame (keeps cards)">&times;</button>
      </div>
      <div class="cluster-resize-handle" data-cluster-resize="${escapeHtml(c.id)}" title="Drag to resize group"></div>
    </div>
  `).join("");
}

function badgeClassFor(item) {
  return licenseBucket(item);
}

function renderCanvas(animate = false) {
  renderClusters();
  const visible = getFilteredItems();
  const visibleIds = new Set(visible.map(i => i.id));
  el.canvasEmpty.hidden = visible.length > 0;

  el.cardsLayer.innerHTML = state.items.map(item => {
    const selected = state.selectedIds.has(item.id);
    const dimmed = !visibleIds.has(item.id);
    const bCls = badgeClassFor(item);
    const commText = item.commercial === "yes" ? "Commercial OK" : (item.commercial === "copyleft" ? "Copyleft" : (item.commercial === "no" ? "Restricted" : "Check"));
    const shortLicName = item.license === "None / Unlicensed" ? "Unlicensed" : item.license;
    const shortLicText = item.commercial === "yes"
      ? `${shortLicName} OK`
      : (item.commercial === "copyleft"
        ? `${shortLicName} Check`
        : (item.commercial === "no" ? `${shortLicName} NC` : shortLicName));
    let mediaHtml = "";
    const ytId = parseYouTubeId(item.url);
    if (ytId) {
      const thumb = item.thumbnail || `https://i.ytimg.com/vi/${encodeURIComponent(ytId)}/hqdefault.jpg`;
      mediaHtml = `<button type="button" class="yt-facade" data-action="play-yt" data-yt-id="${escapeHtml(ytId)}" title="Play YouTube video inline" aria-label="Play YouTube video"><img src="${escapeHtml(thumb)}" referrerpolicy="no-referrer" alt="" loading="lazy" /><span class="yt-play-btn" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8 5v14l11-7z"></path></svg></span></button>`;
    } else if (Array.isArray(item.media) && item.media.length) {
      const itemsHtml = item.media.slice(0, 4).map(m => {
        const src = escapeHtml(safeMediaUrl(m.url));
        if (!src) return "";
        if (m.type === "video") {
          const poster = safeMediaUrl(m.poster);
          if (poster) {
            return `<button type="button" class="video-facade" data-action="play-video" data-video-src="${src}" data-video-poster="${escapeHtml(poster)}" data-open-url="${escapeHtml(safeHref(item.url))}" title="Play video inline" aria-label="Play video preview"><img src="${escapeHtml(poster)}" referrerpolicy="no-referrer" alt="" loading="lazy" /><span class="video-play-btn" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8 5v14l11-7z"></path></svg></span></button>`;
          }
          return `<video class="card-media-video" src="${src}" referrerpolicy="no-referrer" controls playsinline preload="metadata"></video>`;
        }
        if (m.type === "audio") {
          return `<audio class="card-media-audio" src="${src}" controls preload="metadata"></audio>`;
        }
        return `<img class="card-media-img" src="${src}" referrerpolicy="no-referrer" alt="" loading="lazy" />`;
      }).join("");
      const multiCls = item.media.length > 1 && item.media.every(m => m.type === "photo") ? " multi" : "";
      mediaHtml = `<div class="card-media${multiCls}">${itemsHtml}</div>`;
    } else if (item.thumbnail) {
      mediaHtml = `<img class="card-thumb" src="${escapeHtml(item.thumbnail)}" referrerpolicy="no-referrer" alt="" loading="lazy" />`;
    } else {
      const xFallback = parseXStatus(item.url);
      if (xFallback && !item._fetchingMeta && !item.xFetched) {
        const themeParam = state.theme === "light" ? "light" : "dark";
        mediaHtml = `<iframe class="card-embed-frame" scrolling="no" allowtransparency="true" src="https://platform.twitter.com/embed/Tweet.html?id=${encodeURIComponent(xFallback.id)}&theme=${themeParam}&dnt=true" loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups"></iframe>`;
      }
    }
    const isXCard = !!parseXStatus(item.url);
    const isYtCard = !!ytId;
    const starsHtml = item.stars !== null ? `<span class="badge stars">&#9733; ${item.stars.toLocaleString()}</span>` : "";
    const tagsHtml = item.tags.length
      ? `<div class="card-tags">${item.tags.slice(0, 5).map(t => `<span class="tag-chip">#${escapeHtml(t)}</span>`).join("")}</div>`
      : "";
    const cardBgStyle = item.cardBg ? `background:${escapeHtml(item.cardBg)};` : "";
    const zStyle = `z-index:${(item.z || 0) + 1};`;
    return `
      <article class="link-card${isXCard ? " x-card" : ""}${isYtCard ? " yt-card" : ""}${selected ? " selected" : ""}${dimmed ? " dimmed" : ""}${animate ? " animating" : ""}"
        data-id="${escapeHtml(item.id)}"
        style="left:${item.x}px;top:${item.y}px;--card-accent:${escapeHtml(item.color)};${cardBgStyle}${zStyle}">
        <div class="card-drag-handle" title="Drag to move card"></div>
        ${mediaHtml}
        <div class="card-head">
          ${item.favicon ? `<img class="card-favicon" src="${escapeHtml(item.favicon)}" referrerpolicy="no-referrer" alt="" loading="lazy" />` : ""}
          <div class="card-title-wrap">
            <div class="card-title" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</div>
            <div class="card-source">${escapeHtml(item.source)}${item.language ? " &middot; " + escapeHtml(item.language) : ""}</div>
          </div>
          <div class="card-actions">
            <a class="card-action-btn" href="${escapeHtml(safeHref(item.url))}" target="_blank" rel="noopener noreferrer" title="Open URL">&#8599;</a>
            <button class="card-action-btn del" data-action="delete" data-id="${escapeHtml(item.id)}" title="Delete">&times;</button>
          </div>
        </div>
        <div class="card-badges">
          <span class="badge badge-license ${bCls}" title="${escapeHtml(item.license)} · ${escapeHtml(commercialLabel(item.commercial))}"><span class="badge-full">${escapeHtml(item.license)} &middot; ${commText}</span><span class="badge-short">${escapeHtml(shortLicText)}</span></span>
          <span class="badge cat">${escapeHtml(item.category)}</span>
          <span class="badge type">${escapeHtml(item.type)}</span>
          ${starsHtml}
        </div>
        ${item.notes ? `<div class="card-notes">${escapeHtml(item.notes)}</div>` : ""}
        ${tagsHtml}
      </article>
    `;
  }).join("");

  if (animate) {
    setTimeout(() => {
      el.cardsLayer.querySelectorAll(".link-card.animating").forEach(n => n.classList.remove("animating"));
    }, 320);
  }
  updateSelectionBar();
  applyTransform();
}

function buildItemMediaHtml(item, forList = false) {
  const ytId = parseYouTubeId(item.url);
  if (ytId) {
    const thumb = item.thumbnail || `https://i.ytimg.com/vi/${encodeURIComponent(ytId)}/hqdefault.jpg`;
    return `<button type="button" class="yt-facade" data-action="play-yt" data-yt-id="${escapeHtml(ytId)}" title="Play YouTube video inline" aria-label="Play YouTube video"><img src="${escapeHtml(thumb)}" referrerpolicy="no-referrer" alt="" loading="lazy" /><span class="yt-play-btn" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8 5v14l11-7z"></path></svg></span></button>`;
  }
  if (Array.isArray(item.media) && item.media.length) {
    const itemsHtml = item.media.slice(0, forList ? 1 : 4).map(m => {
      const src = escapeHtml(safeMediaUrl(m.url));
      if (!src) return "";
      if (m.type === "video") {
        const poster = safeMediaUrl(m.poster);
        if (poster) {
          return `<button type="button" class="video-facade" data-action="play-video" data-video-src="${src}" data-video-poster="${escapeHtml(poster)}" data-open-url="${escapeHtml(safeHref(item.url))}" title="Play video inline" aria-label="Play video preview"><img src="${escapeHtml(poster)}" referrerpolicy="no-referrer" alt="" loading="lazy" /><span class="video-play-btn" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8 5v14l11-7z"></path></svg></span></button>`;
        }
        return `<video class="card-media-video" src="${src}" referrerpolicy="no-referrer" controls playsinline preload="metadata"></video>`;
      }
      if (m.type === "audio") {
        return `<audio class="card-media-audio" src="${src}" controls preload="metadata"></audio>`;
      }
      return `<img class="card-media-img" src="${src}" referrerpolicy="no-referrer" alt="" loading="lazy" />`;
    }).join("");
    const multiCls = !forList && item.media.length > 1 && item.media.every(m => m.type === "photo") ? " multi" : "";
    return `<div class="card-media${multiCls}">${itemsHtml}</div>`;
  }
  if (item.thumbnail) {
    return `<img class="card-thumb" src="${escapeHtml(item.thumbnail)}" referrerpolicy="no-referrer" alt="" loading="lazy" />`;
  }
  const xFallback = parseXStatus(item.url);
  if (xFallback && !item._fetchingMeta && !item.xFetched) {
    const themeParam = state.theme === "light" ? "light" : "dark";
    return `<iframe class="card-embed-frame" scrolling="no" allowtransparency="true" src="https://platform.twitter.com/embed/Tweet.html?id=${encodeURIComponent(xFallback.id)}&theme=${themeParam}&dnt=true" loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups"></iframe>`;
  }
  return "";
}

function renderList() {
  const items = getFilteredItems();
  const dir = state.sort.dir === "asc" ? 1 : -1;
  const f = state.sort.field;
  items.sort((a, b) => {
    if (f === "stars") return ((a.stars || -1) - (b.stars || -1)) * dir;
    if (f === "tags") return a.tags.join(",").localeCompare(b.tags.join(",")) * dir;
    return String(a[f] || "").localeCompare(String(b[f] || "")) * dir;
  });

  const size = Math.max(44, Math.min(320, Number(state.listSize) || 56));
  const showEmbed = size >= 140;
  const thumbH = showEmbed ? Math.round(size * 0.78) : Math.max(28, size - 14);
  const previewW = showEmbed ? Math.round(size * 1.45) : Math.round(thumbH * 1.55);
  if (el.listView) {
    el.listView.style.setProperty("--list-thumb-h", `${thumbH}px`);
    el.listView.style.setProperty("--list-preview-w", `${previewW}px`);
  }
  if (el.listSizeSlider) el.listSizeSlider.value = String(size);
  if (el.listSizeReadout) el.listSizeReadout.textContent = `${size}px`;

  document.querySelectorAll(".data-table th[data-sort]").forEach(th => {
    const ind = th.querySelector(".sort-ind");
    ind.textContent = th.dataset.sort === f ? (dir > 0 ? "▲" : "▼") : "";
  });

  el.listTbody.innerHTML = items.map(item => {
    const bCls = badgeClassFor(item);
    const sel = state.selectedIds.has(item.id) ? "selected" : "";
    let previewHtml = "";
    if (showEmbed) {
      const embed = buildItemMediaHtml(item, true);
      if (embed) previewHtml = `<div class="list-embed-wrap">${embed}</div>`;
    }
    if (!previewHtml) {
      const thumbSrc = safeMediaUrl(item.thumbnail || item.media?.find(m => m.type === "photo")?.url || item.media?.find(m => m.poster)?.poster || "");
      if (thumbSrc) {
        previewHtml = `<img class="list-thumb" src="${escapeHtml(thumbSrc)}" referrerpolicy="no-referrer" alt="" loading="lazy" />`;
      } else if (item.favicon) {
        previewHtml = `<div class="list-thumb-fallback"><img class="card-favicon" src="${escapeHtml(item.favicon)}" referrerpolicy="no-referrer" alt="" /></div>`;
      } else {
        previewHtml = `<div class="list-thumb-fallback"></div>`;
      }
    }
    return `
      <tr class="${sel}" data-id="${escapeHtml(item.id)}">
        <td class="preview-cell">${previewHtml}</td>
        <td>
          <div class="table-title-cell">
            ${item.favicon ? `<img class="card-favicon" src="${escapeHtml(item.favicon)}" referrerpolicy="no-referrer" alt="" />` : ""}
            <a href="${escapeHtml(safeHref(item.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>
          </div>
        </td>
        <td>${escapeHtml(item.source)}</td>
        <td><span class="badge cat">${escapeHtml(item.category)}</span></td>
        <td><span class="badge type">${escapeHtml(item.type)}</span></td>
        <td><span class="badge ${bCls}">${escapeHtml(item.license)}</span></td>
        <td>${escapeHtml(commercialLabel(item.commercial))}</td>
        <td>${item.stars !== null ? item.stars.toLocaleString() : "—"}</td>
        <td>${item.tags.map(t => `<span class="tag-chip">#${escapeHtml(t)}</span>`).join(" ")}</td>
        <td>${item.repoUpdatedAt ? formatDate(item.repoUpdatedAt) : "—"}</td>
        <td class="whats-new-cell" title="${escapeHtml(item.repoWhatsNew || "")}">${item.repoWhatsNew ? escapeHtml(item.repoWhatsNew) : "—"}</td>
        <td>${formatDate(item.updatedAt)}</td>
        <td>
          <div class="row-actions">
            <button class="btn compact" data-row-action="locate" data-id="${escapeHtml(item.id)}">Locate</button>
            <button class="btn compact" data-row-action="edit" data-id="${escapeHtml(item.id)}">Edit</button>
            <button class="btn compact btn-danger" data-row-action="delete" data-id="${escapeHtml(item.id)}">&times;</button>
          </div>
        </td>
      </tr>
    `;
  }).join("") || `<tr><td colspan="13" style="text-align:center;color:var(--muted);padding:28px;">No links match your filters.</td></tr>`;
}

function renderAll(animate = false) {
  updateFilterOptions();
  renderCanvas(animate);
  renderList();
}

function applyMinimapVisibility() {
  if (el.minimap) el.minimap.hidden = !state.showMinimap;
  if (el.btnToggleMinimap) el.btnToggleMinimap.setAttribute("aria-pressed", String(state.showMinimap));
  if (state.showMinimap) drawMinimap();
}

function drawMinimap() {
  if (!state.showMinimap || !el.minimap || el.minimap.hidden) return;
  const canvas = el.minimapCanvas;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  if (!state.items.length) return;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const it of state.items) {
    minX = Math.min(minX, it.x);
    minY = Math.min(minY, it.y);
    maxX = Math.max(maxX, it.x + CARD_WIDTH);
    maxY = Math.max(maxY, it.y + CARD_EST_HEIGHT);
  }
  const vw = el.viewport.clientWidth / state.zoom;
  const vh = el.viewport.clientHeight / state.zoom;
  const vx = -state.panX / state.zoom;
  const vy = -state.panY / state.zoom;
  minX = Math.min(minX, vx) - 100;
  minY = Math.min(minY, vy) - 100;
  maxX = Math.max(maxX, vx + vw) + 100;
  maxY = Math.max(maxY, vy + vh) + 100;
  const scale = Math.min(W / (maxX - minX), H / (maxY - minY));
  const mapX = x => (x - minX) * scale;
  const mapY = y => (y - minY) * scale;

  for (const c of state.clusters) {
    ctx.strokeStyle = c.color + "88";
    ctx.lineWidth = 1;
    ctx.strokeRect(mapX(c.x), mapY(c.y), c.w * scale, c.h * scale);
  }
  const isLight = state.theme === "light";
  for (const it of state.items) {
    ctx.fillStyle = state.selectedIds.has(it.id)
      ? (isLight ? "#0f172a" : "#ffffff")
      : (it.color || (isLight ? "#0284c7" : "#38bdf8"));
    ctx.fillRect(mapX(it.x), mapY(it.y), Math.max(4, CARD_WIDTH * scale), Math.max(3, CARD_EST_HEIGHT * scale * 0.7));
  }
  ctx.strokeStyle = isLight ? "#0284c7" : "#38bdf8";
  ctx.fillStyle = isLight ? "rgba(2,132,199,0.14)" : "rgba(56,189,248,0.12)";
  ctx.lineWidth = 1.5;
  ctx.fillRect(mapX(vx), mapY(vy), vw * scale, vh * scale);
  ctx.strokeRect(mapX(vx), mapY(vy), vw * scale, vh * scale);

  el.minimap._bounds = { minX, minY, scale };
}

function fitView(targetItems = null) {
  const list = targetItems || getFilteredItems();
  const useItems = list.length ? list : state.items;
  if (!useItems.length) {
    state.zoom = 1;
    state.panX = 40;
    state.panY = 40;
    applyTransform();
    return;
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const it of useItems) {
    minX = Math.min(minX, it.x);
    minY = Math.min(minY, it.y);
    maxX = Math.max(maxX, it.x + CARD_WIDTH);
    maxY = Math.max(maxY, it.y + CARD_EST_HEIGHT);
  }
  for (const c of state.clusters) {
    if (targetItems) break;
    minX = Math.min(minX, c.x);
    minY = Math.min(minY, c.y);
    maxX = Math.max(maxX, c.x + c.w);
    maxY = Math.max(maxY, c.y + c.h);
  }
  const pad = 48;
  const vw = Math.max(200, el.viewport.clientWidth - pad * 2);
  const vh = Math.max(200, el.viewport.clientHeight - pad * 2);
  const cw = Math.max(100, maxX - minX);
  const ch = Math.max(100, maxY - minY);
  state.zoom = Math.max(MIN_ZOOM, Math.min(1.15, Math.min(vw / cw, vh / ch)));
  state.panX = (el.viewport.clientWidth - cw * state.zoom) / 2 - minX * state.zoom;
  state.panY = (el.viewport.clientHeight - ch * state.zoom) / 2 - minY * state.zoom;
  applyTransform();
  saveLocal();
}

function zoomAt(factor, clientX, clientY) {
  const rect = el.viewport.getBoundingClientRect();
  const px = clientX - rect.left;
  const py = clientY - rect.top;
  const beforeX = (px - state.panX) / state.zoom;
  const beforeY = (py - state.panY) / state.zoom;
  state.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, state.zoom * factor));
  state.panX = px - beforeX * state.zoom;
  state.panY = py - beforeY * state.zoom;
  applyTransform();
  saveLocal();
}

function setViewMode(mode) {
  state.viewMode = mode;
  const isCanvas = mode === "canvas";
  el.viewport.hidden = !isCanvas;
  el.listView.hidden = isCanvas;
  el.btnViewCanvas.classList.toggle("active", isCanvas);
  el.btnViewCanvas.setAttribute("aria-selected", String(isCanvas));
  el.btnViewList.classList.toggle("active", !isCanvas);
  el.btnViewList.setAttribute("aria-selected", String(!isCanvas));
  if (isCanvas) applyTransform();
  saveLocal();
}

// --- Inspector ---
function getSingleSelected() {
  if (state.selectedIds.size !== 1) return null;
  const id = [...state.selectedIds][0];
  return state.items.find(i => i.id === id) || null;
}

function openInspectorForSelection() {
  const item = getSingleSelected();
  if (!item) {
    el.inspector.hidden = true;
    return;
  }
  el.inspector.hidden = false;
  el.inpTitle.value = item.title;
  el.inpUrl.value = item.url;
  el.inpSource.value = item.source;
  el.inpType.value = item.type;
  el.inpCategory.value = item.category;
  el.inpColor.value = item.color || "#38bdf8";
  el.inpLicense.value = item.license;
  el.inpCommercial.value = item.commercial;
  el.inpTags.value = item.tags.join(", ");
  el.inpNotes.value = item.notes;
  if (el.inpCardBg) {
    const fallback = state.appearance.cardBg || (state.theme === "light" ? "#ffffff" : "#171b23");
    el.inpCardBg.value = item.cardBg || fallback;
  }
  el.btnOpenLink.href = safeHref(item.url);
  el.inspectorMeta.textContent =
    `Position: (${Math.round(item.x)}, ${Math.round(item.y)}) · Layer: ${item.z || 0} · Stars: ${item.stars ?? "—"} · Updated: ${formatDate(item.updatedAt)}`;
}

function deleteSelected() {
  if (!state.selectedIds.size) return;
  pushUndo();
  const count = state.selectedIds.size;
  state.items = state.items.filter(i => !state.selectedIds.has(i.id));
  state.selectedIds.clear();
  el.inspector.hidden = true;
  markDirtyAndSave();
  renderAll(false);
  showToast(`Deleted ${count} link${count > 1 ? "s" : ""}`);
}

// --- GitHub Sync ---
function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin);
}

function base64ToUtf8(b64) {
  const bin = atob(b64.replace(/\s+/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function setSyncFeedback(msg, kind = "") {
  el.syncFeedback.textContent = msg;
  el.syncFeedback.className = "sync-feedback " + kind;
}

async function pullFromGitHub() {
  const { repo, branch, path, token } = state.sync;
  updateStatusBadge("busy", "Pulling...");
  setSyncFeedback("Pulling from GitHub...");
  const headers = { Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const resp = await fetch(`https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`, { headers });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const payload = await resp.json();
    const parsed = JSON.parse(base64ToUtf8(payload.content));
    state.repoSha = payload.sha;
    state.items = (parsed.items || []).map(normalizeItem);
    state.clusters = parsed.clusters || [];
    state.updatedAt = parsed.updatedAt || new Date().toISOString();
    state.dirty = false;
    saveLocal();
    renderAll(true);
    updateStatusBadge("synced", "Synced with Git");
    setSyncFeedback(`Pulled ${state.items.length} links from ${repo}@${branch}.`, "ok");
  } catch (err) {
    updateStatusBadge("error", "Pull failed");
    setSyncFeedback(`Pull failed: ${err.message}`, "err");
  }
}

async function pushToGitHub({ silent = false } = {}) {
  const { repo, branch, path, token } = state.sync;
  if (!token) {
    if (!silent) setSyncFeedback("Add a GitHub fine-grained token (Contents: Read & Write) to push.", "err");
    return;
  }
  updateStatusBadge("busy", "Pushing...");
  if (!silent) setSyncFeedback("Pushing data/links.json to GitHub...");
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };
  try {
    // Refresh SHA first so concurrent updates do not fail with 409
    const metaResp = await fetch(`https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`, { headers });
    let sha = state.repoSha;
    if (metaResp.ok) {
      const meta = await metaResp.json();
      sha = meta.sha;
    }
    const content = JSON.stringify(serializeData(), null, 2) + "\n";
    const putResp = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message: `Update links (${state.items.length} items)`,
        content: utf8ToBase64(content),
        branch,
        ...(sha ? { sha } : {})
      })
    });
    if (!putResp.ok) {
      const txt = await putResp.text();
      throw new Error(`HTTP ${putResp.status}: ${txt.slice(0, 120)}`);
    }
    const res = await putResp.json();
    state.repoSha = res.content?.sha || sha;
    state.dirty = false;
    saveLocal();
    updateStatusBadge("synced", "Synced with Git");
    setSyncFeedback(`Pushed ${state.items.length} links to ${repo}@${branch}.`, "ok");
    if (!silent) showToast("Committed links.json to GitHub");
  } catch (err) {
    updateStatusBadge("error", "Sync error");
    setSyncFeedback(`Push failed: ${err.message}`, "err");
  }
}

// --- Load initial data ---
async function initData() {
  loadSyncSettings();
  try {
    const viewRaw = localStorage.getItem(STORAGE_KEY_VIEW) || localStorage.getItem(STORAGE_KEY_VIEW_LEGACY);
    if (viewRaw) {
      const v = JSON.parse(viewRaw);
      state.viewMode = v.viewMode || "canvas";
      state.zoom = typeof v.zoom === "number" ? v.zoom : 1;
      state.panX = typeof v.panX === "number" ? v.panX : 40;
      state.panY = typeof v.panY === "number" ? v.panY : 30;
      if (localStorage.getItem(STORAGE_KEY_VIEW)) {
        state.snap = v.snap !== undefined ? !!v.snap : true;
        state.showMinimap = v.showMinimap !== undefined ? !!v.showMinimap : true;
        state.theme = v.theme === "light" ? "light" : "dark";
        state.listSize = typeof v.listSize === "number" ? Math.max(44, Math.min(320, v.listSize)) : 56;
        if (v.appearance && typeof v.appearance === "object") {
          state.appearance = {
            canvasBg: String(v.appearance.canvasBg || ""),
            cardBg: String(v.appearance.cardBg || ""),
            gridColor: String(v.appearance.gridColor || ""),
            gridAlpha: typeof v.appearance.gridAlpha === "number" ? v.appearance.gridAlpha : null
          };
        }
        state.callUrl = typeof v.callUrl === "string" ? v.callUrl : "";
      } else {
        state.snap = true;
        state.showMinimap = true;
        state.theme = "dark";
      }
    }
    el.btnSnap.setAttribute("aria-pressed", String(state.snap));
    applyMinimapVisibility();
    applyTheme(state.theme);
    if (el.collabCallUrl) el.collabCallUrl.value = state.callUrl;
    if (el.btnOpenCall) el.btnOpenCall.href = state.callUrl ? safeHref(state.callUrl) : "#";
  } catch { /* ignore */ }

  let usedLocal = false;
  try {
    const localRaw = localStorage.getItem(STORAGE_KEY_DATA);
    if (localRaw) {
      const parsed = JSON.parse(localRaw);
      if (parsed.dirty && parsed.data && Array.isArray(parsed.data.items)) {
        state.items = parsed.data.items.map(normalizeItem);
        state.clusters = parsed.data.clusters || [];
        state.updatedAt = parsed.data.updatedAt || new Date().toISOString();
        state.dirty = true;
        state.repoSha = parsed.repoSha || null;
        usedLocal = true;
        updateStatusBadge("local", "Unsaved changes");
      }
    }
  } catch { /* ignore */ }

  if (!usedLocal) {
    try {
      const resp = await fetch("./data/links.json", { cache: "no-store" });
      if (resp.ok) {
        const repoData = await resp.json();
        state.items = (repoData.items || []).map(normalizeItem);
        state.clusters = repoData.clusters || [];
        state.updatedAt = repoData.updatedAt || new Date().toISOString();
        state.dirty = false;
        updateStatusBadge("synced", "Synced");
      }
    } catch (err) {
      console.warn("Could not load ./data/links.json:", err);
      updateStatusBadge("local", "Offline / local");
    }
  }

  setViewMode(state.viewMode);
  renderAll(false);
  if (!localStorage.getItem(STORAGE_KEY_VIEW)) fitView();

  // Upgrade previously saved X status/profile links (missing media or HLS .m3u8 videos), and check GitHub repos for README hero images.
  const stale = state.items.filter(it => {
    const hasHlsVideo = Array.isArray(it.media) && it.media.some(m => m.type === "video" && /\.m3u8(\?|$)/i.test(String(m.url || "")));
    const isStaleXStatus = parseXStatus(it.url) && ((!it.media || !it.media.length) || hasHlsVideo);
    const isStaleXProfile = parseXProfile(it.url) && (!it.thumbnail || !it.xFetched);
    const isStaleGh = parseGitHubRepo(it.url) && (!it.repoUpdatedAt || !it.repoWhatsNew || (!it.readmeChecked && (!it.thumbnail || it.thumbnail.includes("opengraph.githubassets.com"))));
    return isStaleXStatus || isStaleXProfile || isStaleGh;
  });
  if (stale.length) {
    let upgraded = false;
    await Promise.all(stale.map(async (it) => {
      if (parseGitHubRepo(it.url)) {
        const gh = parseGitHubRepo(it.url);
        if (!it.repoUpdatedAt) {
          try {
            const resp = await fetch(`https://api.github.com/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}`);
            if (resp.ok) {
              const d = await resp.json();
              it.repoUpdatedAt = d.pushed_at || d.updated_at || "";
              if (it.repoUpdatedAt) upgraded = true;
            }
          } catch { /* ignore */ }
        }
        if (!it.repoWhatsNew) {
          const wn = await fetchGithubWhatsNew(gh.owner, gh.repo);
          if (wn) { it.repoWhatsNew = wn; upgraded = true; }
        }
        if (!it.readmeChecked && (!it.thumbnail || it.thumbnail.includes("opengraph.githubassets.com"))) {
          const img = await fetchGithubReadmeImage(gh.owner, gh.repo, "HEAD");
          if (img) { it.thumbnail = img; upgraded = true; }
          it.readmeChecked = true;
        }
      } else if (await enrichMetadata(it)) {
        upgraded = true;
      }
    }));
    if (upgraded) {
      saveLocal();
      renderAll(false);
      openInspectorForSelection();
    }
  }
}

function replaceVideoFacade(btn) {
  const src = safeMediaUrl(btn.dataset.videoSrc || "");
  if (!src) return;
  const poster = safeMediaUrl(btn.dataset.videoPoster || "");
  const openUrl = safeHref(btn.dataset.openUrl || "#");
  const video = document.createElement("video");
  video.className = "card-media-video";
  video.src = src;
  if (poster) video.poster = poster;
  video.controls = true;
  video.autoplay = true;
  video.playsInline = true;
  video.referrerPolicy = "no-referrer";
  video.addEventListener("error", () => {
    const wrap = document.createElement("div");
    wrap.className = "video-fallback-wrap";
    if (poster) {
      const img = document.createElement("img");
      img.src = poster;
      img.referrerPolicy = "no-referrer";
      img.alt = "";
      wrap.appendChild(img);
    }
    const link = document.createElement("a");
    link.className = "video-fallback-link";
    link.href = openUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Open video on X ↗";
    wrap.appendChild(link);
    video.replaceWith(wrap);
  });
  btn.replaceWith(video);
}
function bindEvents() {
  // Quick add URL
  el.quickAddForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = el.quickAddInput.value.trim();
    if (!raw) return;
    const links = extractLinksFromText(raw);
    if (!links.length) {
      showToast("Enter a valid http(s) URL");
      return;
    }
    el.quickAddInput.value = "";
    const cx = (el.viewport.clientWidth / 2 - state.panX) / state.zoom;
    const cy = (el.viewport.clientHeight / 2 - state.panY) / state.zoom;
    addLinksAt(links, cx, cy);
  });

  // Search & filters
  el.searchInput.addEventListener("input", () => {
    state.filters.search = el.searchInput.value;
    renderAll(false);
  });
  el.licensePills.addEventListener("click", (e) => {
    const btn = e.target.closest(".pill");
    if (!btn) return;
    state.filters.license = btn.dataset.license;
    el.licensePills.querySelectorAll(".pill").forEach(p => p.classList.toggle("active", p === btn));
    renderAll(false);
  });
  el.filterCategory.addEventListener("change", () => { state.filters.category = el.filterCategory.value; renderAll(false); });
  el.filterSource.addEventListener("change", () => { state.filters.source = el.filterSource.value; renderAll(false); });
  el.filterType.addEventListener("change", () => { state.filters.type = el.filterType.value; renderAll(false); });
  el.btnClearFilters.addEventListener("click", () => {
    state.filters = { search: "", license: "all", category: "all", source: "all", type: "all" };
    el.searchInput.value = "";
    el.licensePills.querySelectorAll(".pill").forEach(p => p.classList.toggle("active", p.dataset.license === "all"));
    renderAll(false);
  });

  // View toggle
  el.btnViewCanvas.addEventListener("click", () => setViewMode("canvas"));
  el.btnViewList.addEventListener("click", () => setViewMode("list"));

  // Layout / undo / fit / snap
  el.btnApplyLayout.addEventListener("click", () => applyAutoLayout(el.layoutSelect.value));
  el.btnUndo.addEventListener("click", undo);
  el.btnFit.addEventListener("click", () => fitView());
  el.btnZoomFit.addEventListener("click", () => fitView());
  el.btnSnap.addEventListener("click", () => {
    state.snap = !state.snap;
    el.btnSnap.setAttribute("aria-pressed", String(state.snap));
    if (state.snap && state.items.length) {
      pushUndo();
      for (const it of state.items) {
        it.x = snapCoord(it.x);
        it.y = snapCoord(it.y);
      }
      markDirtyAndSave();
      renderCanvas(true);
      showToast("Grid auto-snap ON (24px) — cards aligned");
    } else {
      saveLocal();
      showToast(state.snap ? "Grid auto-snap ON (24px)" : "Grid auto-snap OFF");
    }
  });
  el.btnThemeToggle.addEventListener("click", () => {
    applyTheme(state.theme === "light" ? "dark" : "light");
    saveLocal();
    showToast(state.theme === "light" ? "Light mode enabled" : "Dark mode enabled");
  });

  // Zoom controls
  el.btnZoomIn.addEventListener("click", () => {
    const r = el.viewport.getBoundingClientRect();
    zoomAt(1.2, r.left + r.width / 2, r.top + r.height / 2);
  });
  el.btnZoomOut.addEventListener("click", () => {
    const r = el.viewport.getBoundingClientRect();
    zoomAt(1 / 1.2, r.left + r.width / 2, r.top + r.height / 2);
  });
  el.btnZoomReset.addEventListener("click", () => {
    const r = el.viewport.getBoundingClientRect();
    zoomAt(1 / state.zoom, r.left + r.width / 2, r.top + r.height / 2);
  });

  // Wheel pan/zoom on canvas
  el.viewport.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const factor = Math.exp(-e.deltaY * 0.008);
      zoomAt(factor, e.clientX, e.clientY);
    } else if (Math.abs(e.deltaX) > 0 || Math.abs(e.deltaY) > 0) {
      if (e.shiftKey) {
        state.panX -= e.deltaY;
        state.panY -= e.deltaX;
        applyTransform();
        saveLocal();
      } else {
        const clampedDelta = Math.max(-180, Math.min(180, e.deltaY));
        const factor = Math.exp(-clampedDelta * 0.0025);
        zoomAt(factor, e.clientX, e.clientY);
      }
    }
  }, { passive: false });

  // Track pointer for paste target + canvas drag / marquee / card drag / cluster move & resize
  let interaction = null;
  el.viewport.addEventListener("pointermove", (e) => {
    state.lastPointerWorld = clientToWorld(e.clientX, e.clientY);
    if (!interaction) return;
    if (interaction.kind === "pan") {
      state.panX = interaction.origPanX + (e.clientX - interaction.startX);
      state.panY = interaction.origPanY + (e.clientY - interaction.startY);
      applyTransform();
    } else if (interaction.kind === "cards") {
      const dx = (e.clientX - interaction.startX) / state.zoom;
      const dy = (e.clientY - interaction.startY) / state.zoom;
      if (!interaction.moved && Math.hypot(e.clientX - interaction.startX, e.clientY - interaction.startY) > 3) {
        pushUndo();
        interaction.moved = true;
      }
      for (const entry of interaction.items) {
        entry.item.x = snapCoord(entry.origX + dx);
        entry.item.y = snapCoord(entry.origY + dy);
        if (entry.node) {
          entry.node.style.left = entry.item.x + "px";
          entry.node.style.top = entry.item.y + "px";
        }
      }
      drawMinimap();
    } else if (interaction.kind === "cluster-move") {
      const dx = (e.clientX - interaction.startX) / state.zoom;
      const dy = (e.clientY - interaction.startY) / state.zoom;
      if (!interaction.moved && Math.hypot(e.clientX - interaction.startX, e.clientY - interaction.startY) > 3) {
        pushUndo();
        interaction.moved = true;
      }
      interaction.cluster.x = snapCoord(interaction.origX + dx);
      interaction.cluster.y = snapCoord(interaction.origY + dy);
      if (interaction.node) {
        interaction.node.style.left = interaction.cluster.x + "px";
        interaction.node.style.top = interaction.cluster.y + "px";
      }
      const ddx = interaction.cluster.x - interaction.origX;
      const ddy = interaction.cluster.y - interaction.origY;
      for (const entry of interaction.members) {
        entry.item.x = entry.origX + ddx;
        entry.item.y = entry.origY + ddy;
        if (entry.node) {
          entry.node.style.left = entry.item.x + "px";
          entry.node.style.top = entry.item.y + "px";
        }
      }
      drawMinimap();
    } else if (interaction.kind === "cluster-resize") {
      const dx = (e.clientX - interaction.startX) / state.zoom;
      const dy = (e.clientY - interaction.startY) / state.zoom;
      if (!interaction.moved && Math.hypot(e.clientX - interaction.startX, e.clientY - interaction.startY) > 3) {
        pushUndo();
        interaction.moved = true;
      }
      interaction.cluster.w = Math.max(GRID_SNAP * 9, snapCoord(interaction.origW + dx));
      interaction.cluster.h = Math.max(GRID_SNAP * 7, snapCoord(interaction.origH + dy));
      if (interaction.node) {
        interaction.node.style.width = interaction.cluster.w + "px";
        interaction.node.style.height = interaction.cluster.h + "px";
      }
      drawMinimap();
    } else if (interaction.kind === "marquee") {
      const r = el.viewport.getBoundingClientRect();
      const x1 = Math.min(interaction.startX, e.clientX) - r.left;
      const y1 = Math.min(interaction.startY, e.clientY) - r.top;
      const x2 = Math.max(interaction.startX, e.clientX) - r.left;
      const y2 = Math.max(interaction.startY, e.clientY) - r.top;
      el.marqueeBox.hidden = false;
      el.marqueeBox.style.left = x1 + "px";
      el.marqueeBox.style.top = y1 + "px";
      el.marqueeBox.style.width = (x2 - x1) + "px";
      el.marqueeBox.style.height = (y2 - y1) + "px";
    }
  });

  el.viewport.addEventListener("contextmenu", (e) => {
    if (!e.target.closest("input, textarea, a")) {
      e.preventDefault();
    }
  });

  el.viewport.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".zoom-controls, .minimap, .card-actions, .selection-bar, .cluster-ungroup-btn")) return;
    const clearTextSel = () => {
      try { window.getSelection()?.removeAllRanges(); } catch { /* ignore */ }
    };

    // Group resize handle
    const resizeHandle = e.target.closest("[data-cluster-resize]");
    if (resizeHandle && e.button === 0) {
      const cid = resizeHandle.dataset.clusterResize;
      const cluster = state.clusters.find(c => c.id === cid);
      if (cluster) {
        clearTextSel();
        const node = resizeHandle.closest(".cluster-frame");
        node?.classList.add("interacting");
        el.viewport.classList.add("is-dragging");
        interaction = { kind: "cluster-resize", cluster, node, startX: e.clientX, startY: e.clientY, origW: cluster.w, origH: cluster.h, moved: false };
        activeInteraction = interaction;
        el.viewport.setPointerCapture(e.pointerId);
        return;
      }
    }

    // Group header drag (moves group + enclosed cards together)
    const clusterDrag = e.target.closest("[data-cluster-drag]");
    if (clusterDrag && e.button === 0) {
      const cid = clusterDrag.dataset.clusterDrag;
      const cluster = state.clusters.find(c => c.id === cid);
      if (cluster) {
        clearTextSel();
        const node = clusterDrag.closest(".cluster-frame");
        node?.classList.add("interacting");
        el.viewport.classList.add("is-dragging");
        const members = state.items
          .filter(it => it.x >= cluster.x - 16 && it.x <= cluster.x + cluster.w &&
                        it.y >= cluster.y - 16 && it.y <= cluster.y + cluster.h)
          .map(it => ({
            item: it,
            node: el.cardsLayer.querySelector(`.link-card[data-id="${CSS.escape(it.id)}"]`),
            origX: it.x,
            origY: it.y
          }));
        interaction = { kind: "cluster-move", cluster, node, members, startX: e.clientX, startY: e.clientY, origX: cluster.x, origY: cluster.y, moved: false };
        activeInteraction = interaction;
        el.viewport.setPointerCapture(e.pointerId);
        return;
      }
    }

    if (e.button === 0 && state.zoom >= 0.5 && e.target.closest("video, audio, iframe, .yt-facade")) return;
    const cardNode = e.target.closest(".link-card");
    if (cardNode && e.button === 0 && !state.spaceDown) {
      clearTextSel();
      const id = cardNode.dataset.id;
      if (e.shiftKey) {
        if (state.selectedIds.has(id)) state.selectedIds.delete(id);
        else state.selectedIds.add(id);
      } else if (!state.selectedIds.has(id)) {
        state.selectedIds = new Set([id]);
      }
      cardNode.classList.add("dragging");
      el.viewport.classList.add("is-dragging");
      el.cardsLayer.querySelectorAll(".link-card").forEach(n => {
        n.classList.toggle("selected", state.selectedIds.has(n.dataset.id));
      });
      const dragItems = [...state.selectedIds].map(selId => {
        const it = state.items.find(x => x.id === selId);
        const node = el.cardsLayer.querySelector(`.link-card[data-id="${CSS.escape(selId)}"]`);
        return it ? { item: it, node, origX: it.x, origY: it.y } : null;
      }).filter(Boolean);
      interaction = { kind: "cards", startX: e.clientX, startY: e.clientY, items: dragItems, moved: false };
      activeInteraction = interaction;
      el.viewport.setPointerCapture(e.pointerId);
      updateSelectionBar();
      openInspectorForSelection();
      return;
    }

    const marqueeModifier = e.shiftKey || e.altKey;
    if (e.button === 0 && marqueeModifier && !state.spaceDown) {
      clearTextSel();
      el.viewport.classList.add("is-dragging");
      interaction = { kind: "marquee", startX: e.clientX, startY: e.clientY };
      activeInteraction = interaction;
      el.viewport.setPointerCapture(e.pointerId);
      return;
    }

    if (e.button === 1 || e.button === 2 || state.spaceDown || (e.button === 0 && !marqueeModifier)) {
      clearTextSel();
      if (e.button === 0 && !state.spaceDown && (e.target === el.viewport || e.target === el.gridBg)) {
        state.selectedIds.clear();
        openInspectorForSelection();
        updateSelectionBar();
        el.cardsLayer.querySelectorAll(".link-card.selected").forEach(n => n.classList.remove("selected"));
      }
      interaction = { kind: "pan", startX: e.clientX, startY: e.clientY, origPanX: state.panX, origPanY: state.panY };
      activeInteraction = interaction;
      el.viewport.classList.add("panning", "is-dragging");
      el.viewport.setPointerCapture(e.pointerId);
    }
  });

  const endInteraction = (e) => {
    if (!interaction) return;
    el.viewport.classList.remove("is-dragging");
    if (interaction.kind === "pan") {
      el.viewport.classList.remove("panning");
      saveLocal();
    } else if (interaction.kind === "cards") {
      el.cardsLayer.querySelectorAll(".link-card.dragging").forEach(n => n.classList.remove("dragging"));
      if (interaction.moved) {
        markDirtyAndSave();
        openInspectorForSelection();
      }
    } else if (interaction.kind === "cluster-move" || interaction.kind === "cluster-resize") {
      interaction.node?.classList.remove("interacting");
      if (interaction.moved) markDirtyAndSave();
    } else if (interaction.kind === "marquee") {
      el.marqueeBox.hidden = true;
      const w1 = clientToWorld(Math.min(interaction.startX, e.clientX), Math.min(interaction.startY, e.clientY));
      const w2 = clientToWorld(Math.max(interaction.startX, e.clientX), Math.max(interaction.startY, e.clientY));
      state.selectedIds = new Set();
      for (const it of state.items) {
        const sz = measureCardSize(it);
        if (it.x + sz.w >= w1.x && it.x <= w2.x && it.y + sz.h >= w1.y && it.y <= w2.y) {
          state.selectedIds.add(it.id);
        }
      }
      renderCanvas(false);
      openInspectorForSelection();
      if (state.selectedIds.size >= 2) {
        showToast(`${state.selectedIds.size} selected — click Group below to wrap them`);
      }
    }
    interaction = null;
    activeInteraction = null;
  };
  el.viewport.addEventListener("pointerup", endInteraction);
  el.viewport.addEventListener("pointercancel", endInteraction);

  // Group header ungroup / rename
  el.clustersLayer.addEventListener("click", (e) => {
    const ungroup = e.target.closest("[data-cluster-ungroup]");
    if (ungroup) {
      e.stopPropagation();
      pushUndo();
      const cid = ungroup.dataset.clusterUngroup;
      state.clusters = state.clusters.filter(c => c.id !== cid);
      markDirtyAndSave();
      renderCanvas(false);
      showToast("Removed group frame");
    }
  });
  el.clustersLayer.addEventListener("dblclick", (e) => {
    const rename = e.target.closest("[data-cluster-rename]");
    if (!rename) return;
    e.stopPropagation();
    const cid = rename.dataset.clusterRename;
    const cluster = state.clusters.find(c => c.id === cid);
    if (!cluster) return;
    const next = window.prompt("Rename group:", cluster.title);
    if (next && next.trim()) {
      pushUndo();
      cluster.title = next.trim();
      markDirtyAndSave();
      renderCanvas(false);
    }
  });

  // Selection bar actions
  el.btnGroupSelected?.addEventListener("click", createGroupFromSelection);
  el.btnSelFront?.addEventListener("click", () => shiftSelectedLayer("front"));
  el.btnSelBack?.addEventListener("click", () => shiftSelectedLayer("back"));
  el.btnSelDelete?.addEventListener("click", deleteSelected);

  // List display size slider + inline YouTube play in list view
  el.listSizeSlider?.addEventListener("input", () => {
    state.listSize = Math.max(44, Math.min(320, Number(el.listSizeSlider.value) || 56));
    saveLocal();
    renderList();
  });
  el.listTbody.addEventListener("click", (e) => {
    const vidBtn = e.target.closest("[data-action='play-video']");
    if (vidBtn) {
      e.stopPropagation();
      replaceVideoFacade(vidBtn);
      return;
    }
    const ytBtn = e.target.closest("[data-action='play-yt']");
    if (ytBtn) {
      e.stopPropagation();
      const id = ytBtn.dataset.ytId;
      if (id) {
        const iframe = document.createElement("iframe");
        iframe.className = "card-yt-embed";
        iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
        iframe.allowFullscreen = true;
        ytBtn.replaceWith(iframe);
      }
    }
  });

  // Style modal
  el.btnStyleModal?.addEventListener("click", () => { applyAppearance(); el.styleModal.hidden = false; });
  el.btnCloseStyleModal?.addEventListener("click", () => { el.styleModal.hidden = true; });
  el.styleModal?.addEventListener("click", (e) => { if (e.target === el.styleModal) el.styleModal.hidden = true; });
  el.styleCanvasBg?.addEventListener("input", () => { state.appearance.canvasBg = el.styleCanvasBg.value; applyAppearance(); saveLocal(); });
  el.btnResetCanvasBg?.addEventListener("click", () => { state.appearance.canvasBg = ""; applyAppearance(); saveLocal(); });
  el.styleCardBg?.addEventListener("input", () => { state.appearance.cardBg = el.styleCardBg.value; applyAppearance(); saveLocal(); });
  el.btnResetGlobalCardBg?.addEventListener("click", () => { state.appearance.cardBg = ""; applyAppearance(); saveLocal(); });
  el.styleGridColor?.addEventListener("input", () => { state.appearance.gridColor = el.styleGridColor.value; applyAppearance(); saveLocal(); });
  el.styleGridAlpha?.addEventListener("input", () => { state.appearance.gridAlpha = Number(el.styleGridAlpha.value); applyAppearance(); saveLocal(); });
  el.btnResetGridStyle?.addEventListener("click", () => { state.appearance.gridColor = ""; state.appearance.gridAlpha = null; applyAppearance(); saveLocal(); });

  // Collab modal
  el.btnCollabModal?.addEventListener("click", () => { el.collabModal.hidden = false; });
  el.btnCloseCollabModal?.addEventListener("click", () => { el.collabModal.hidden = true; });
  el.collabModal?.addEventListener("click", (e) => { if (e.target === el.collabModal) el.collabModal.hidden = true; });
  el.collabCallUrl?.addEventListener("input", () => {
    state.callUrl = el.collabCallUrl.value.trim();
    if (el.btnOpenCall) el.btnOpenCall.href = state.callUrl ? safeHref(state.callUrl) : "#";
    saveLocal();
  });
  el.btnCopyRoomLink?.addEventListener("click", async () => {
    const shareUrl = new URL(window.location.href);
    try {
      await navigator.clipboard.writeText(shareUrl.href);
      el.collabFeedback.textContent = "Copied Link Atlas URL to clipboard.";
      el.collabFeedback.className = "sync-feedback ok";
    } catch {
      el.collabFeedback.textContent = shareUrl.href;
      el.collabFeedback.className = "sync-feedback";
    }
  });
  el.btnCollabPull?.addEventListener("click", async () => {
    await pullFromGitHub();
    el.collabFeedback.textContent = el.syncFeedback.textContent;
    el.collabFeedback.className = el.syncFeedback.className;
  });

  // Card delete & inline YouTube play buttons
  el.cardsLayer.addEventListener("click", (e) => {
    const vidBtn = e.target.closest("[data-action='play-video']");
    if (vidBtn) {
      e.stopPropagation();
      replaceVideoFacade(vidBtn);
      return;
    }
    const ytBtn = e.target.closest("[data-action='play-yt']");
    if (ytBtn) {
      e.stopPropagation();
      const id = ytBtn.dataset.ytId;
      if (id) {
        const iframe = document.createElement("iframe");
        iframe.className = "card-yt-embed";
        // Use youtube.com (not youtube-nocookie) so signed-in YouTube Premium subscribers stay ad-free.
        iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
        iframe.allowFullscreen = true;
        ytBtn.replaceWith(iframe);
      }
      return;
    }
    const delBtn = e.target.closest("[data-action='delete']");
    if (!delBtn) return;
    e.stopPropagation();
    state.selectedIds = new Set([delBtn.dataset.id]);
    deleteSelected();
  });

  // Minimap toggle & click-to-pan
  if (el.btnToggleMinimap) {
    el.btnToggleMinimap.addEventListener("click", () => {
      state.showMinimap = !state.showMinimap;
      applyMinimapVisibility();
      saveLocal();
      showToast(state.showMinimap ? "Minimap shown" : "Minimap hidden");
    });
  }
  if (el.btnHideMinimap) {
    el.btnHideMinimap.addEventListener("pointerdown", (e) => e.stopPropagation());
    el.btnHideMinimap.addEventListener("click", (e) => {
      e.stopPropagation();
      state.showMinimap = false;
      applyMinimapVisibility();
      saveLocal();
      showToast("Minimap hidden");
    });
  }
  el.minimap.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".minimap-close")) return;
    const b = el.minimap._bounds;
    if (!b) return;
    const rect = el.minimapCanvas.getBoundingClientRect();
    const wx = b.minX + (e.clientX - rect.left) * (el.minimapCanvas.width / rect.width) / b.scale;
    const wy = b.minY + (e.clientY - rect.top) * (el.minimapCanvas.height / rect.height) / b.scale;
    state.panX = el.viewport.clientWidth / 2 - wx * state.zoom;
    state.panY = el.viewport.clientHeight / 2 - wy * state.zoom;
    applyTransform();
    saveLocal();
  });

  // External link drag-and-drop onto canvas (places card at EXACT drop spot!)
  let dragDepth = 0;
  const onDragEnter = (e) => {
    if (!el.syncModal.hidden) return;
    dragDepth++;
    el.dropOverlay.hidden = false;
  };
  const onDragOver = (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    const rect = el.viewport.getBoundingClientRect();
    el.dropCrosshair.style.left = (e.clientX - rect.left) + "px";
    el.dropCrosshair.style.top = (e.clientY - rect.top) + "px";
    el.dropOverlay.hidden = false;
  };
  const onDragLeave = () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) el.dropOverlay.hidden = true;
  };
  const classifyLocalFile = (file) => {
    const t = String(file.type || "").toLowerCase();
    const name = String(file.name || "").toLowerCase();
    if (t.startsWith("image/") || /\.(png|jpe?g|webp|gif|avif|bmp)$/.test(name)) return "photo";
    if (t.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|flac|aac|opus)$/.test(name)) return "audio";
    if (t.startsWith("video/") || /\.(mp4|webm|mov|m4v|ogv)$/.test(name)) return "video";
    return null;
  };

  const compressImageDataUrl = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/webp", 0.82));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const arrayBufferToBase64 = (buf) => {
    const bytes = new Uint8Array(buf);
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  };

  const uploadMediaToGit = async (file) => {
    const { repo, branch, token } = state.sync;
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-80);
    const repoPath = `data/media/${Date.now()}-${safeName}`;
    const b64 = arrayBufferToBase64(await file.arrayBuffer());
    const resp = await fetch(`https://api.github.com/repos/${repo}/contents/${repoPath}`, {
      method: "PUT",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: `Add media ${safeName}`,
        content: b64,
        branch
      })
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return `./${repoPath}`;
  };

  const addLocalFilesAt = async (files, worldX, worldY) => {
    const accepted = [...files].map(f => ({ file: f, kind: classifyLocalFile(f) })).filter(x => x.kind);
    if (!accepted.length) return false;
    pushUndo();
    const maxGitBytes = 25 * 1024 * 1024;
    let usedSessionBlob = false;
    let uploadedCount = 0;
    for (let i = 0; i < accepted.length; ++i) {
      const { file, kind } = accepted[i];
      let url = "";
      let source = "local";
      if (state.sync.token && file.size <= maxGitBytes) {
        try {
          showToast(`Uploading ${file.name} to Git...`);
          url = await uploadMediaToGit(file);
          source = "data/media";
          uploadedCount++;
        } catch (err) {
          showToast(`Git upload failed (${err.message}); keeping locally`);
        }
      }
      if (!url) {
        if (kind === "photo") {
          try { url = await compressImageDataUrl(file); } catch { url = URL.createObjectURL(file); usedSessionBlob = true; }
        } else {
          url = URL.createObjectURL(file);
          usedSessionBlob = true;
        }
      }
      const typeLabel = kind === "photo" ? "Image" : (kind === "audio" ? "Audio" : "Video");
      const category = kind === "photo" ? "Images" : (kind === "audio" ? "Music & Audio" : "Videos & Movies");
      const est = estimateCardSize({ url, media: [{ type: kind, url, poster: "" }], thumbnail: kind === "photo" ? url : "" });
      const pos = findFreeCardPos(worldX - est.w / 2 + i * GRID_SNAP, worldY - GRID_SNAP * 2 + i * GRID_SNAP, est.w, est.h);
      const item = normalizeItem({
        url: url.startsWith("./") ? url : `https://local.file/${encodeURIComponent(file.name)}`,
        title: file.name,
        source,
        category,
        type: typeLabel,
        license: "Local File",
        commercial: "unknown",
        notes: `${(file.size / (1024 * 1024)).toFixed(2)} MB · ${file.type || typeLabel}`,
        thumbnail: kind === "photo" ? url : "",
        media: [{ type: kind, url, poster: "" }],
        x: pos.x,
        y: pos.y
      });
      state.items.push(item);
      state.selectedIds = new Set([item.id]);
    }
    markDirtyAndSave();
    renderAll(false);
    openInspectorForSelection();
    if (uploadedCount) {
      showToast(`Uploaded ${uploadedCount} file${uploadedCount > 1 ? "s" : ""} to data/media/ in Git`);
    } else if (usedSessionBlob) {
      showToast("Added for this session — set a GitHub token in Git / Data to upload to repo (<=25 MB)");
    } else {
      showToast("Image saved locally in browser");
    }
    return true;
  };

  const onDrop = (e) => {
    e.preventDefault();
    dragDepth = 0;
    el.dropOverlay.hidden = true;
    const pos = clientToWorld(e.clientX, e.clientY);
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
      if (state.viewMode !== "canvas") setViewMode("canvas");
      addLocalFilesAt(e.dataTransfer.files, pos.x, pos.y).then(handled => {
        if (!handled) {
          const links = extractLinksFromDataTransfer(e.dataTransfer);
          if (links.length) addLinksAt(links, pos.x, pos.y);
          else showToast("Unsupported file — drop images, audio, movies, or web links");
        }
      });
      return;
    }
    const links = extractLinksFromDataTransfer(e.dataTransfer);
    if (!links.length) {
      showToast("No valid web link found in dropped item");
      return;
    }
    if (state.viewMode !== "canvas") setViewMode("canvas");
    addLinksAt(links, pos.x, pos.y);
  };
  el.viewport.addEventListener("dragenter", onDragEnter);
  el.viewport.addEventListener("dragover", onDragOver);
  el.viewport.addEventListener("dragleave", onDragLeave);
  el.viewport.addEventListener("drop", onDrop);
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", (e) => {
    if (e.target.closest("#canvas-viewport")) return;
    e.preventDefault();
    el.dropOverlay.hidden = true;
    const cx = (el.viewport.clientWidth / 2 - state.panX) / state.zoom;
    const cy = (el.viewport.clientHeight / 2 - state.panY) / state.zoom;
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
      addLocalFilesAt(e.dataTransfer.files, cx, cy).then(handled => {
        if (!handled) {
          const links = extractLinksFromDataTransfer(e.dataTransfer);
          if (links.length) addLinksAt(links, cx, cy);
        }
      });
      return;
    }
    const links = extractLinksFromDataTransfer(e.dataTransfer);
    if (links.length) {
      addLinksAt(links, cx, cy);
    }
  });

  // Global paste anywhere outside form inputs
  document.addEventListener("paste", (e) => {
    const active = document.activeElement;
    if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT")) {
      return;
    }
    const text = (e.clipboardData || window.clipboardData)?.getData("text/plain") || "";
    const links = extractLinksFromText(text);
    if (!links.length) return;
    e.preventDefault();
    const target = state.lastPointerWorld || {
      x: (el.viewport.clientWidth / 2 - state.panX) / state.zoom,
      y: (el.viewport.clientHeight / 2 - state.panY) / state.zoom
    };
    addLinksAt(links, target.x, target.y);
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    const typing = document.activeElement &&
      ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName);
    if (e.code === "Space" && !typing) {
      state.spaceDown = true;
      el.viewport.classList.add("space-ready");
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !typing) {
      e.preventDefault();
      undo();
    } else if (e.key === "Escape") {
      if (el.styleModal && !el.styleModal.hidden) el.styleModal.hidden = true;
      else if (el.collabModal && !el.collabModal.hidden) el.collabModal.hidden = true;
      else if (!el.syncModal.hidden) el.syncModal.hidden = true;
      else if (!el.inspector.hidden) {
        state.selectedIds.clear();
        el.inspector.hidden = true;
        renderCanvas(false);
      }
    } else if (!typing && (e.key === "Delete" || e.key === "Backspace")) {
      deleteSelected();
    } else if (!typing && e.key.toLowerCase() === "f") {
      fitView();
    } else if (!typing && e.key.toLowerCase() === "g") {
      el.btnSnap.click();
    } else if (!typing && e.key.toLowerCase() === "m") {
      el.btnToggleMinimap?.click();
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "Space") {
      state.spaceDown = false;
      el.viewport.classList.remove("space-ready");
    }
  });

  // List sorting & actions
  document.querySelectorAll(".data-table th[data-sort]").forEach(th => {
    th.addEventListener("click", () => {
      const f = th.dataset.sort;
      if (state.sort.field === f) state.sort.dir = state.sort.dir === "asc" ? "desc" : "asc";
      else { state.sort.field = f; state.sort.dir = f === "stars" ? "desc" : "asc"; }
      renderList();
    });
  });
  el.listTbody.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-row-action]");
    if (!btn) return;
    const id = btn.dataset.id;
    const item = state.items.find(i => i.id === id);
    if (!item) return;
    if (btn.dataset.rowAction === "locate") {
      state.selectedIds = new Set([id]);
      setViewMode("canvas");
      fitView([item]);
      renderCanvas(false);
      openInspectorForSelection();
    } else if (btn.dataset.rowAction === "edit") {
      state.selectedIds = new Set([id]);
      openInspectorForSelection();
      renderList();
    } else if (btn.dataset.rowAction === "delete") {
      state.selectedIds = new Set([id]);
      deleteSelected();
    }
  });

  // Inspector edits
  el.btnCloseInspector.addEventListener("click", () => {
    el.inspector.hidden = true;
    state.selectedIds.clear();
    renderCanvas(false);
  });
  const syncFromInspector = () => {
    const item = getSingleSelected();
    if (!item) return;
    item.title = el.inpTitle.value.trim() || item.url;
    item.url = el.inpUrl.value.trim() || item.url;
    item.source = el.inpSource.value.trim() || extractSource(item.url);
    item.favicon = faviconFor(item.source);
    item.type = el.inpType.value;
    item.category = el.inpCategory.value.trim() || "General";
    item.color = el.inpColor.value;
    item.license = el.inpLicense.value.trim() || "Unknown";
    item.commercial = el.inpCommercial.value;
    item.tags = el.inpTags.value.split(",").map(t => t.trim()).filter(Boolean);
    item.notes = el.inpNotes.value;
    item.updatedAt = new Date().toISOString();
    el.btnOpenLink.href = safeHref(item.url);
    markDirtyAndSave();
    renderAll(false);
  };
  el.inspectorForm.addEventListener("input", syncFromInspector);
  el.inspectorForm.addEventListener("change", syncFromInspector);
  el.inpCardBg?.addEventListener("input", () => {
    const item = getSingleSelected();
    if (!item) return;
    item.cardBg = el.inpCardBg.value;
    item.updatedAt = new Date().toISOString();
    markDirtyAndSave();
    renderCanvas(false);
  });
  el.btnResetCardBg?.addEventListener("click", () => {
    const item = getSingleSelected();
    if (!item) return;
    item.cardBg = "";
    item.updatedAt = new Date().toISOString();
    markDirtyAndSave();
    renderCanvas(false);
    openInspectorForSelection();
  });
  el.btnSendBack?.addEventListener("click", () => shiftSelectedLayer("back"));
  el.btnBringFront?.addEventListener("click", () => shiftSelectedLayer("front"));
  el.btnRefreshMeta.addEventListener("click", async () => {
    const item = getSingleSelected();
    if (!item) return;
    showToast("Refreshing metadata...");
    const ok = await enrichMetadata(item);
    markDirtyAndSave();
    renderAll(false);
    openInspectorForSelection();
    showToast(ok ? "Metadata updated" : "No additional metadata found");
  });
  el.btnDeleteCard.addEventListener("click", deleteSelected);

  // Sync modal
  el.statusBadge.style.cursor = "pointer";
  el.statusBadge.title = "Click to configure Git auto-push & backups";
  el.statusBadge.addEventListener("click", () => { el.syncModal.hidden = false; });
  el.btnSyncModal.addEventListener("click", () => { el.syncModal.hidden = false; });
  el.btnCloseModal.addEventListener("click", () => { el.syncModal.hidden = true; });
  el.syncModal.addEventListener("click", (e) => {
    if (e.target === el.syncModal) el.syncModal.hidden = true;
  });
  el.btnSaveSync.addEventListener("click", () => {
    state.sync = {
      repo: el.syncRepo.value.trim() || DEFAULT_REPO,
      branch: el.syncBranch.value.trim() || DEFAULT_BRANCH,
      path: el.syncPath.value.trim() || DEFAULT_PATH,
      token: el.syncToken.value.trim(),
      autoPush: el.syncAuto.checked
    };
    localStorage.setItem(STORAGE_KEY_SYNC, JSON.stringify(state.sync));
    setSyncFeedback("Sync settings saved in browser localStorage.", "ok");
  });
  el.btnPullGit.addEventListener("click", () => { el.btnSaveSync.click(); pullFromGitHub(); });
  el.btnPushGit.addEventListener("click", () => { el.btnSaveSync.click(); pushToGitHub(); });

  el.btnExportJson.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(serializeData(), null, 2) + "\n"], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "links.json";
    a.click();
    URL.revokeObjectURL(a.href);
    showToast("Exported links.json");
  });
  el.btnCopyJson.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(serializeData(), null, 2));
      showToast("Copied JSON to clipboard");
    } catch {
      setSyncFeedback("Clipboard copy denied by browser.", "err");
    }
  });
  const handleImport = (file, replace) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming = (parsed.items || []).map(normalizeItem);
        pushUndo();
        if (replace) {
          state.items = incoming;
          state.clusters = parsed.clusters || [];
        } else {
          const urls = new Set(state.items.map(i => i.url));
          for (const it of incoming) {
            if (!urls.has(it.url)) {
              state.items.push(it);
              urls.add(it.url);
            }
          }
        }
        markDirtyAndSave();
        renderAll(true);
        fitView();
        setSyncFeedback(`Imported ${incoming.length} links (${replace ? "replace" : "merge"}).`, "ok");
      } catch (err) {
        setSyncFeedback(`Invalid JSON: ${err.message}`, "err");
      }
    };
    reader.readAsText(file);
  };
  el.inputImportMerge.addEventListener("change", (e) => { handleImport(e.target.files[0], false); e.target.value = ""; });
  el.inputImportReplace.addEventListener("change", (e) => { handleImport(e.target.files[0], true); e.target.value = ""; });
  el.btnResetRepo.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY_DATA);
    state.dirty = false;
    pullFromGitHub();
  });

  // Cross-tab live sync (instant update without refresh)
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY_DATA && e.newValue && !activeInteraction) {
      try {
        const parsed = JSON.parse(e.newValue);
        if (parsed.data && Array.isArray(parsed.data.items) && parsed.data.updatedAt !== state.updatedAt) {
          state.items = parsed.data.items.map(normalizeItem);
          state.clusters = parsed.data.clusters || [];
          state.updatedAt = parsed.data.updatedAt;
          state.dirty = !!parsed.dirty;
          state.repoSha = parsed.repoSha || state.repoSha;
          renderAll(false);
          openInspectorForSelection();
        }
      } catch { /* ignore malformed storage payload */ }
    } else if (e.key === STORAGE_KEY_VIEW && e.newValue) {
      try {
        const v = JSON.parse(e.newValue);
        if (v.theme && v.theme !== state.theme) applyTheme(v.theme);
      } catch { /* ignore */ }
    }
  });

  // Periodic background poll for remote repo changes (no manual refresh needed)
  let pollInFlight = false;
  setInterval(async () => {
    if (pollInFlight || activeInteraction || state.dirty || document.visibilityState !== "visible") return;
    pollInFlight = true;
    try {
      const resp = await fetch(`./data/links.json?t=${Date.now()}`, { cache: "no-store" });
      if (resp.ok) {
        const repoData = await resp.json();
        if (Array.isArray(repoData.items) && repoData.updatedAt && repoData.updatedAt !== state.updatedAt) {
          state.items = repoData.items.map(normalizeItem);
          state.clusters = repoData.clusters || [];
          state.updatedAt = repoData.updatedAt;
          saveLocal();
          renderAll(true);
          openInspectorForSelection();
          updateStatusBadge("synced", "Synced");
          showToast("Updated live from repository");
        }
      }
    } catch { /* offline or transient error */ }
    finally { pollInFlight = false; }
  }, 15000);

  window.addEventListener("resize", () => applyTransform());
}

// --- Boot ---
bindEvents();
initData();
