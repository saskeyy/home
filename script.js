const DISCORD_ID = "446226718844256266";

/* Größe des Profilbilds in Pixeln (Originalgröße in der Lightbox).
   Erlaubt sind Zweierpotenzen: 128, 256, 512, 1024, 2048, 4096 */
const AVATAR_SIZE = 256;

/* true  = in der Spiel-Karte das App-Icon von Discord zeigen
   false = das Bild aus der Aktivität verwenden (wie vorher) */
const PREFER_APP_ICON = true;

const LAST_TRACK_KEY = "lastTrack_v1";

const avatarEl = document.getElementById("avatar");
const avatarBtn = document.getElementById("avatarBtn");
const catImg = document.getElementById("catImg");
const catBtn = document.getElementById("catBtn");
const usernameEl = document.getElementById("username");
const statusEl = document.getElementById("status-icon");
const activityEl = document.getElementById("activity");
const customStatusEl = document.getElementById("customStatus");
const gameEl = document.getElementById("gameActivity");
const gameIconEl = document.getElementById("gameIcon");
const gameNameEl = document.getElementById("gameName");
const gameTimeEl = document.getElementById("gameTime");
const appleMusicContainer = document.getElementById("appleMusicContainer");
const appleMusicInfo = document.getElementById("appleMusicInfo");
const copyBtn = document.getElementById("copyBtn");
const faviconEl = document.getElementById("favicon");
const copyNotification = document.getElementById("copyNotification");
const leftArrow = document.getElementById("leftArrow");
const rightArrow = document.getElementById("rightArrow");
const bgDots = document.getElementById("bgDots");
const mainEl = document.getElementById("mainContainer");
const flowBoxes = document.querySelectorAll(".flow");
const bgLayers = [document.getElementById("bgA"), document.getElementById("bgB")];
const rootEl = document.documentElement;
const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightboxImg");
const lightboxClose = document.getElementById("lightboxClose");

const placeholderAvatar = "data:image/svg+xml;utf8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#2b2d33"/><text x="50" y="63" font-size="42" text-anchor="middle" fill="#8a8f98" font-family="sans-serif">?</text></svg>'
);
const defaultAvatar = "https://cdn.discordapp.com/embed/avatars/0.png";

const gamepadSvg =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M6 11h4M8 9v4"/><circle cx="15.5" cy="10.5" r=".6"/><circle cx="17.5" cy="12.5" r=".6"/>' +
  '<path d="M17.3 6H6.7a4 4 0 0 0-3.9 3.2l-1 5.2A2.6 2.6 0 0 0 6.5 16l1.4-1.9h8.2l1.4 1.9a2.6 2.6 0 0 0 4.7-1.6l-1-5.2A4 4 0 0 0 17.3 6z"/></svg>';

const backgrounds = [
  "https://wallpapercave.com/wp/wp12265613.jpg",
  "https://wallpapercave.com/wp/wp12265678.jpg",
  "https://wallpapercave.com/wp/wp12265576.png",
  "https://wallpapercave.com/wp/wp12155382.jpg"
];

const statusColors = {
  online: "#43b581",
  idle: "#faa61a",
  dnd: "#f04747",
  offline: "#747f8d"
};

const statusLabels = {
  online: "Online",
  idle: "Idle",
  dnd: "Do not disturb",
  offline: "Offline"
};

const neutralColors = [[58, 62, 72], [28, 30, 38]];

const trustedMusicHosts = ["music.apple.com", "itunes.apple.com", "open.spotify.com"];
const musicAppNames = ["Spotify", "Apple Music", "Windows Media Player", "Cider", "iTunes"];

function readNumberVar(name, fallback) {
  const value = parseFloat(getComputedStyle(rootEl).getPropertyValue(name));
  return Number.isFinite(value) ? value : fallback;
}

const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const TILT_MAX = finePointer && !reducedMotion ? readNumberVar("--tilt-max", 2) : 0;
const PARALLAX_PX = finePointer && !reducedMotion ? readNumberVar("--parallax-px", 14) : 0;

let currentBackgroundIndex = 0;
let activeBgLayer = 0;
let isAnimating = false;
let lastProcessedCover = null;
let renderedTrackKey = null;
let musicActivityData = null;
let presenceData = null;
let copyTimeout = null;
let ws = null;
let heartbeat = null;
let reconnectTimer = null;
let currentLinkKey = null;
let currentTrack = null;
let currentTrackLink = null;
let lastSaveTs = 0;
let lastShownTs = null;
let gameStart = null;
let gameImageKey;

const trackLinkCache = new Map();
const pendingLookups = new Set();

avatarEl.src = placeholderAvatar;
bgLayers[0].style.backgroundImage = `url("${backgrounds[0]}")`;

function endLoading() {
  document.body.classList.remove("is-loading");
}

function updateDots() {
  bgDots.querySelectorAll(".bg-dot").forEach((dot, index) => {
    dot.classList.toggle("is-active", index === currentBackgroundIndex);
  });
}

function buildDots() {
  bgDots.textContent = "";
  backgrounds.forEach(() => {
    const dot = document.createElement("span");
    dot.className = "bg-dot";
    bgDots.appendChild(dot);
  });
  updateDots();
}

buildDots();

function setBackground(direction) {
  if (isAnimating) return;
  isAnimating = true;

  if (direction === "left") {
    currentBackgroundIndex = (currentBackgroundIndex - 1 + backgrounds.length) % backgrounds.length;
  } else if (direction === "right") {
    currentBackgroundIndex = (currentBackgroundIndex + 1) % backgrounds.length;
  }
  updateDots();

  const nextLayer = 1 - activeBgLayer;
  const incoming = bgLayers[nextLayer];
  const outgoing = bgLayers[activeBgLayer];

  incoming.style.backgroundImage = `url("${backgrounds[currentBackgroundIndex]}")`;
  incoming.style.zIndex = "-3";
  outgoing.style.zIndex = "-4";
  incoming.classList.add("visible");
  activeBgLayer = nextLayer;

  setTimeout(() => {
    outgoing.classList.remove("visible");
    isAnimating = false;
  }, 700);
}

leftArrow.onclick = () => setBackground("left");
rightArrow.onclick = () => setBackground("right");

document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") setBackground("left");
  else if (e.key === "ArrowRight") setBackground("right");
});

function showStatusIcon(status) {
  const key = statusColors[status] ? status : "offline";
  statusEl.style.setProperty("--status-color", statusColors[key]);
  statusEl.dataset.status = key;
  statusEl.title = statusLabels[key];
}

function showNotification(text) {
  copyNotification.textContent = text;
  copyNotification.classList.add("show");
  clearTimeout(copyTimeout);
  copyTimeout = setTimeout(() => {
    copyNotification.classList.remove("show");
  }, 1600);
}

function fallbackCopy(text) {
  const area = document.createElement("textarea");
  area.value = text;
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (e) {
    ok = false;
  }
  document.body.removeChild(area);
  return ok;
}

copyBtn.title = "Copy username";
copyBtn.onclick = async () => {
  const name = usernameEl.textContent;
  if (!name || name === "Loading..." || name === "N/A") return;
  let ok = false;
  try {
    await navigator.clipboard.writeText(name);
    ok = true;
  } catch (e) {
    ok = fallbackCopy(name);
  }
  if (ok) {
    showNotification("Username copied");
    copyBtn.classList.add("copied");
    setTimeout(() => copyBtn.classList.remove("copied"), 1400);
  }
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

function parseAlbumArtUrl(rawImageUrl) {
  if (!rawImageUrl) return null;
  const indicatorHttps = "/https/";
  const idxHttps = rawImageUrl.indexOf(indicatorHttps);
  if (idxHttps !== -1) return "https://" + rawImageUrl.substring(idxHttps + 7);
  if (rawImageUrl.startsWith("https://") || rawImageUrl.startsWith("http://")) return rawImageUrl;
  if (rawImageUrl.startsWith("mp:")) return "https://media.discordapp.net/" + rawImageUrl;
  if (rawImageUrl.startsWith("/")) return "https://cdn.discordapp.com" + rawImageUrl;
  return null;
}

function formatDuration(ms) {
  if (!ms) return "";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function getCurrentDuration(startTime, endTime) {
  if (!startTime || !endTime) return "";
  const total = endTime - startTime;
  if (total <= 0) return "";
  const now = Date.now();
  const elapsed = Math.min(Math.max(0, now - startTime), total);
  const elapsedSec = Math.floor(elapsed / 1000);
  const totalSec = Math.floor(total / 1000);
  const percentage = (elapsed / total) * 100;
  return {
    current: `${Math.floor(elapsedSec / 60)}:${(elapsedSec % 60).toString().padStart(2, "0")}`,
    total: `${Math.floor(totalSec / 60)}:${(totalSec % 60).toString().padStart(2, "0")}`,
    progress: Math.min(100, Math.max(0, percentage))
  };
}

function formatElapsed(ms) {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  if (minutes < 1) return "<1m";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

function formatAgo(ts) {
  const minutes = Math.floor((Date.now() - ts) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

function isMusicLink(url) {
  if (!url || typeof url !== "string") return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    return trustedMusicHosts.includes(parsed.hostname);
  } catch (e) {
    return false;
  }
}

function getDirectTrackLink(musicActivity, presence) {
  if (presence.listening_to_spotify && presence.spotify && presence.spotify.track_id) {
    return `https://open.spotify.com/track/${encodeURIComponent(presence.spotify.track_id)}`;
  }
  const candidates = [
    musicActivity.details_url,
    musicActivity.assets?.large_url,
    musicActivity.state_url
  ];
  for (const candidate of candidates) {
    if (isMusicLink(candidate)) return candidate;
  }
  return null;
}

function buildSearchLink(title, artist) {
  const term = [title, artist].filter(Boolean).join(" ");
  if (!term) return null;
  return "https://music.apple.com/search?term=" + encodeURIComponent(term);
}

function getLinkLabel(url) {
  try {
    if (new URL(url).hostname === "open.spotify.com") return "Open in Spotify";
  } catch (e) {
    return "Open in Apple Music";
  }
  return "Open in Apple Music";
}

function saveLastTrack(link) {
  if (!currentTrack) return;
  try {
    localStorage.setItem(LAST_TRACK_KEY, JSON.stringify({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album,
      cover: currentTrack.cover,
      link: link || null,
      ts: Date.now()
    }));
    lastSaveTs = Date.now();
  } catch (e) {
  }
}

function loadLastTrack() {
  try {
    const raw = localStorage.getItem(LAST_TRACK_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data.title !== "string" || !data.title) return null;
    const text = (value) => (typeof value === "string" ? value.slice(0, 300) : null);
    return {
      title: text(data.title),
      artist: text(data.artist),
      album: text(data.album),
      cover: text(data.cover),
      link: text(data.link),
      ts: Number.isFinite(data.ts) ? data.ts : Date.now()
    };
  } catch (e) {
    return null;
  }
}

function refreshLastLabel() {
  if (!lastShownTs) return;
  const labelEl = appleMusicInfo.querySelector(".track-last-time");
  if (!labelEl) return;
  const text = formatAgo(lastShownTs);
  if (labelEl.textContent !== text) labelEl.textContent = text;
}

function buildCoverHtml(cover, link, withGlow) {
  const glow = withGlow
    ? `<img class="cover-glow" src="${escapeHtml(cover)}" alt="" aria-hidden="true" draggable="false">`
    : "";
  const img = `<img class="cover-img" src="${escapeHtml(cover)}" alt="Album Art" draggable="false">`;
  if (link) {
    const label = escapeHtml(getLinkLabel(link));
    return `<a class="cover-link" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer" title="${label}" aria-label="${label}">${glow}${img}</a>`;
  }
  return `<span class="cover-plain">${glow}${img}</span>`;
}

function buildTrackInfoHtml({ title, artist, album, durationInfo, lastTs }) {
  let html = `<div class="track-info">`;
  if (title) html += `<p class="track-name"><span class="marquee-inner">${escapeHtml(title)}</span></p>`;
  if (artist) html += `<p class="track-artist"><span class="marquee-inner">${escapeHtml(artist)}</span></p>`;
  if (album) html += `<p class="track-album"><span class="marquee-inner">${escapeHtml(album)}</span></p>`;
  if (durationInfo) {
    html += `<div class="track-duration-bar">`;
    html += `<span class="track-time">${durationInfo.current}</span>`;
    html += `<div class="progress-bar"><div class="progress-fill" style="width: ${durationInfo.progress}%"></div></div>`;
    html += `<span class="track-time-right">${durationInfo.total}</span>`;
    html += `</div>`;
  } else if (lastTs) {
    html += `<div class="track-last"><span>Last played</span><span>·</span><span class="track-last-time">${formatAgo(lastTs)}</span></div>`;
  }
  html += `</div>`;
  return html;
}

function setupMarquee() {
  appleMusicInfo.querySelectorAll(".track-name, .track-artist, .track-album").forEach((el) => {
    const inner = el.querySelector(".marquee-inner");
    const wasScrolling = el.classList.contains("is-scrolling");

    if (!inner || reducedMotion) {
      if (wasScrolling) el.classList.remove("is-scrolling");
      return;
    }

    const overflow = inner.offsetWidth - el.clientWidth;
    if (overflow > 2) {
      const shift = Math.round(overflow + 14);
      const shiftValue = `-${shift}px`;
      if (!wasScrolling || el.style.getPropertyValue("--marquee-shift") !== shiftValue) {
        el.style.setProperty("--marquee-shift", shiftValue);
        el.style.setProperty("--marquee-dur", `${Math.max(7, shift / 10).toFixed(1)}s`);
        el.classList.add("is-scrolling");
      }
    } else if (wasScrolling) {
      el.classList.remove("is-scrolling");
      el.style.removeProperty("--marquee-shift");
      el.style.removeProperty("--marquee-dur");
    }
  });
}

async function lookupAppleMusicLink(title, artist, album) {
  const term = [artist, title].filter(Boolean).join(" ");
  if (!term) return null;

  const response = await fetch(
    "https://itunes.apple.com/search?media=music&entity=song&limit=10&term=" + encodeURIComponent(term)
  );
  if (!response.ok) return null;

  const data = await response.json();
  const results = Array.isArray(data.results) ? data.results : [];

  const normTitle = normalizeText(title);
  const normAlbum = normalizeText(album);
  const normArtist = normalizeText(artist);

  let best = null;
  let bestScore = 0;

  for (const result of results) {
    if (!result.trackViewUrl || !isMusicLink(result.trackViewUrl)) continue;
    if (normalizeText(result.trackName) !== normTitle) continue;

    let score = 1;
    if (normAlbum && normalizeText(result.collectionName) === normAlbum) score += 2;

    const resultArtist = normalizeText(result.artistName);
    if (normArtist && resultArtist && (normArtist.includes(resultArtist) || resultArtist.includes(normArtist))) {
      score += 1;
    }

    if (score > bestScore) {
      best = result;
      bestScore = score;
    }
  }

  return best ? best.trackViewUrl : null;
}

function startLinkLookup(linkKey, title, artist, album, searchLink) {
  pendingLookups.add(linkKey);

  lookupAppleMusicLink(title, artist, album)
    .then((link) => link || searchLink)
    .catch(() => searchLink)
    .then((link) => {
      trackLinkCache.set(linkKey, link);
      pendingLookups.delete(linkKey);
      if (currentLinkKey !== linkKey) return;
      currentTrackLink = link;
      saveLastTrack(link);
      const linkEl = appleMusicInfo.querySelector(".cover-link");
      if (linkEl) linkEl.href = link;
    });
}

function applyTextColors(main, artist, album, time) {
  appleMusicContainer.style.setProperty("--text-main", main);
  appleMusicContainer.style.setProperty("--text-artist", artist);
  appleMusicContainer.style.setProperty("--text-album", album);
  appleMusicContainer.style.setProperty("--text-time", time);
}

function applyDefaultTextColors() {
  applyTextColors(
    "#ffffff",
    "rgba(255, 255, 255, 0.78)",
    "rgba(255, 255, 255, 0.56)",
    "rgba(255, 255, 255, 0.62)"
  );
}

function rgbToHsl(rgb) {
  const r = rgb[0] / 255;
  const g = rgb[1] / 255;
  const b = rgb[2] / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      default: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return [h, s, l];
}

function hueToChannel(p, q, t) {
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
  return p;
}

function hslToRgb(h, s, l) {
  if (s === 0) {
    const v = Math.min(255, Math.max(0, Math.round(l * 255)));
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const toByte = (value) => Math.min(255, Math.max(0, Math.round(value * 255)));
  return [
    toByte(hueToChannel(p, q, h + 1 / 3)),
    toByte(hueToChannel(p, q, h)),
    toByte(hueToChannel(p, q, h - 1 / 3))
  ];
}

function boostSaturation(rgb, amount) {
  const [h, s, l] = rgbToHsl(rgb);
  if (s === 0) return rgb;
  return hslToRgb(h, Math.min(1, s + amount), l);
}

function darkenIfBright(rgb) {
  const [h, s, l] = rgbToHsl(rgb);
  if (l <= 0.45) return rgb;
  return hslToRgb(h, s, Math.max(0, l - 0.28));
}

function getSaturationFromRgb(rgb) {
  return rgbToHsl(rgb)[1];
}

function getBucketSaturation(rgb) {
  const max = Math.max(rgb[0], rgb[1], rgb[2]);
  const min = Math.min(rgb[0], rgb[1], rgb[2]);
  if (max === 0) return 0;
  return (max - min) / max;
}

function extractDominantColors(imageUrl, callback) {
  const proxyUrl = "https://images.weserv.nl/?url=" + encodeURIComponent(imageUrl);
  const img = new Image();
  img.crossOrigin = "anonymous";

  img.onload = () => {
    try {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      canvas.width = 50;
      canvas.height = 50;
      ctx.drawImage(img, 0, 0, 50, 50);
      const data = ctx.getImageData(0, 0, 50, 50).data;

      const buckets = {};
      for (let i = 0; i < data.length; i += 4) {
        const r = Math.min(255, Math.round(data[i] / 32) * 32);
        const g = Math.min(255, Math.round(data[i + 1] / 32) * 32);
        const b = Math.min(255, Math.round(data[i + 2] / 32) * 32);
        const key = `${r},${g},${b}`;
        buckets[key] = (buckets[key] || 0) + 1;
      }

      const sorted = Object.entries(buckets)
        .map(([key, count]) => {
          const rgb = key.split(",").map(Number);
          const sat = getBucketSaturation(rgb);
          const score = count * (1 + sat * 4);
          return { rgb, count, score };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 10)
        .map((entry) => entry.rgb);

      const filtered = sorted.filter(([r, g, b]) => r + g + b <= 600);
      const pool = filtered.length >= 2 ? filtered : sorted;

      const color1 = pool[0];
      let color2 = pool[1] || pool[0];
      for (const c of pool) {
        const dist = Math.abs(c[0] - color1[0]) + Math.abs(c[1] - color1[1]) + Math.abs(c[2] - color1[2]);
        if (dist > 60) {
          color2 = c;
          break;
        }
      }

      const final1 = darkenIfBright(boostSaturation(color1, 0.05));
      const final2 = darkenIfBright(boostSaturation(color2, 0.05));

      callback(final1, final2);
    } catch (e) {
      console.warn("Color extraction failed:", e);
      callback(neutralColors[0], neutralColors[1]);
    }
  };

  img.onerror = () => callback(neutralColors[0], neutralColors[1]);
  img.src = proxyUrl;
}

function applyMusicGradient(rgb1, rgb2) {
  const lightness1 = rgbToHsl(rgb1)[2];
  const lightness2 = rgbToHsl(rgb2)[2];

  let dark;
  let light;
  if (lightness1 <= lightness2) {
    dark = rgb1;
    light = rgb2;
  } else {
    dark = rgb2;
    light = rgb1;
  }

  const averageSaturation = (getSaturationFromRgb(rgb1) + getSaturationFromRgb(rgb2)) / 2;

  rootEl.style.setProperty("--c1", `rgb(${dark[0]}, ${dark[1]}, ${dark[2]})`);
  rootEl.style.setProperty("--c2", `rgb(${light[0]}, ${light[1]}, ${light[2]})`);
  rootEl.style.setProperty("--flow-opacity", averageSaturation > 0.25 ? "0.72" : "0.5");
  document.body.classList.add("has-music");
}

function resetMusicGradient() {
  document.body.classList.remove("has-music");
  rootEl.style.removeProperty("--c1");
  rootEl.style.removeProperty("--c2");
  rootEl.style.removeProperty("--flow-opacity");
  applyDefaultTextColors();
}

function syncFlow() {
  const width = mainEl.offsetWidth;
  const height = mainEl.offsetHeight;
  flowBoxes.forEach((el) => {
    el.style.setProperty("--bw", width + "px");
    el.style.setProperty("--bh", height + "px");
    el.style.setProperty("--bx", -el.offsetLeft + "px");
    el.style.setProperty("--by", -el.offsetTop + "px");
  });
}

function renderLastTrack(saved) {
  const cover = saved.cover && saved.cover.startsWith("https://") ? saved.cover : null;
  const link = isMusicLink(saved.link) ? saved.link : buildSearchLink(saved.title, saved.artist);

  let html = "";
  if (cover) html += buildCoverHtml(cover, link, false);
  html += buildTrackInfoHtml({
    title: saved.title,
    artist: saved.artist,
    album: saved.album,
    durationInfo: null,
    lastTs: saved.ts
  });

  appleMusicInfo.innerHTML = html;
  appleMusicInfo.className = "appleMusic-track-container is-last";
  appleMusicInfo.removeAttribute("aria-busy");
  lastShownTs = saved.ts;
  setupMarquee();
}

function showIdleMusic(text, allowLast) {
  renderedTrackKey = null;
  lastProcessedCover = null;
  currentLinkKey = null;
  musicActivityData = null;
  currentTrack = null;
  currentTrackLink = null;
  lastShownTs = null;
  resetMusicGradient();

  const saved = allowLast ? loadLastTrack() : null;
  if (saved) {
    renderLastTrack(saved);
    return;
  }

  appleMusicInfo.textContent = text;
  appleMusicInfo.className = "music-idle";
  appleMusicInfo.removeAttribute("aria-busy");
}

function updateProgress(durationInfo) {
  if (!durationInfo) return;
  const timeEl = appleMusicInfo.querySelector(".track-time");
  const totalEl = appleMusicInfo.querySelector(".track-time-right");
  const fillEl = appleMusicInfo.querySelector(".progress-fill");
  if (timeEl) timeEl.textContent = durationInfo.current;
  if (totalEl) totalEl.textContent = durationInfo.total;
  if (fillEl) fillEl.style.width = durationInfo.progress + "%";
}

function updateMusicDisplay(musicActivity, presence) {
  let cover = null;
  let title = null;
  let artist = null;
  let album = null;
  let durationInfo = null;

  if (presence.listening_to_spotify && presence.spotify) {
    cover = presence.spotify.album_art_url;
    title = presence.spotify.song;
    artist = presence.spotify.artist;
    album = presence.spotify.album;
    durationInfo = getCurrentDuration(presence.spotify.start_timestamp || 0, presence.spotify.end_timestamp || 0);
  } else {
    title = musicActivity.details || null;
    artist = musicActivity.state || null;
    if (musicActivity.assets?.large_text) album = musicActivity.assets.large_text;
    if (musicActivity.timestamps?.start && musicActivity.timestamps?.end) {
      durationInfo = getCurrentDuration(musicActivity.timestamps.start, musicActivity.timestamps.end);
    } else if (musicActivity.timestamps?.end) {
      durationInfo = {
        current: "0:00",
        total: formatDuration(musicActivity.timestamps.end - (musicActivity.timestamps.start || Date.now())),
        progress: 0
      };
    }
    if (musicActivity.assets?.large_image) cover = parseAlbumArtUrl(musicActivity.assets.large_image);
  }

  const trackKey = [cover, title, artist, album, durationInfo ? "d" : "n"].join("|");

  if (trackKey !== renderedTrackKey) {
    renderedTrackKey = trackKey;
    lastShownTs = null;

    const linkKey = [title, artist, album].join("|");
    const directLink = getDirectTrackLink(musicActivity, presence);
    const searchLink = buildSearchLink(title, artist);
    const trackLink = directLink || trackLinkCache.get(linkKey) || searchLink;
    currentLinkKey = linkKey;
    currentTrack = title ? { title, artist, album, cover } : null;
    currentTrackLink = trackLink;
    if (currentTrack) saveLastTrack(trackLink);

    let html = "";

    if (cover) {
      html += buildCoverHtml(cover, trackLink, true);
      if (cover !== lastProcessedCover) {
        lastProcessedCover = cover;
        extractDominantColors(cover, (rgb1, rgb2) => {
          if (cover !== lastProcessedCover) return;
          applyMusicGradient(rgb1, rgb2);
          applyDefaultTextColors();
        });
      }
    } else {
      resetMusicGradient();
      lastProcessedCover = null;
    }

    if (title || artist || album || durationInfo) {
      html += buildTrackInfoHtml({ title, artist, album, durationInfo });
    }

    if (html) {
      appleMusicInfo.innerHTML = html;
      appleMusicInfo.className = "appleMusic-track-container";
    } else {
      appleMusicInfo.textContent = "Listening to music";
      appleMusicInfo.className = "music-idle";
    }
    appleMusicInfo.removeAttribute("aria-busy");
    setupMarquee();

    if (!directLink && searchLink && title && !trackLinkCache.has(linkKey) && !pendingLookups.has(linkKey)) {
      startLinkLookup(linkKey, title, artist, album, searchLink);
    }
  }

  if (currentTrack && Date.now() - lastSaveTs > 30000) saveLastTrack(currentTrackLink);

  updateProgress(durationInfo);
}

function renderCustomStatus(activity) {
  customStatusEl.textContent = "";

  const text = activity && typeof activity.state === "string" ? activity.state.trim() : "";
  const emoji = activity && activity.emoji ? activity.emoji : null;

  if (!text && !emoji) {
    customStatusEl.classList.add("is-hidden");
    return;
  }

  if (emoji && emoji.id) {
    const img = document.createElement("img");
    img.className = "status-emoji";
    img.alt = emoji.name || "";
    img.draggable = false;
    img.src = `https://cdn.discordapp.com/emojis/${encodeURIComponent(emoji.id)}.${emoji.animated ? "gif" : "png"}?size=32`;
    customStatusEl.appendChild(img);
  } else if (emoji && emoji.name) {
    const span = document.createElement("span");
    span.className = "status-emoji";
    span.textContent = emoji.name;
    customStatusEl.appendChild(span);
  }

  if (text) {
    const span = document.createElement("span");
    span.className = "status-text";
    span.textContent = text;
    customStatusEl.appendChild(span);
  }

  customStatusEl.classList.remove("is-hidden");
}

function getGameImage(game) {
  const asset = game.assets?.large_image || game.assets?.small_image;
  if (!asset) return null;
  const parsed = parseAlbumArtUrl(asset);
  if (parsed) return parsed;
  if (/^\d+$/.test(asset) && game.application_id) {
    return `https://cdn.discordapp.com/app-assets/${encodeURIComponent(game.application_id)}/${asset}.png`;
  }
  return null;
}

const appIconCache = new Map();

async function fetchAppIcon(appId) {
  const id = String(appId);
  if (appIconCache.has(id)) return appIconCache.get(id);

  let url = null;
  try {
    const response = await fetch(`https://discord.com/api/v10/applications/${encodeURIComponent(id)}/rpc`);
    if (response.ok) {
      const data = await response.json();
      if (data && typeof data.icon === "string" && /^\w+$/.test(data.icon)) {
        url = `https://cdn.discordapp.com/app-icons/${encodeURIComponent(id)}/${data.icon}.png?size=128`;
      }
    }
  } catch (e) {
    url = null;
  }

  appIconCache.set(id, url);
  return url;
}

function renderGameIcon(url, fallbackUrl) {
  gameIconEl.textContent = "";
  if (!url) {
    gameIconEl.innerHTML = gamepadSvg;
    return;
  }
  const img = new Image();
  img.alt = "";
  img.draggable = false;
  img.decoding = "async";
  img.onerror = () => {
    if (fallbackUrl && fallbackUrl !== url) {
      renderGameIcon(fallbackUrl, null);
    } else {
      gameIconEl.textContent = "";
      gameIconEl.innerHTML = gamepadSvg;
    }
  };
  img.src = url;
  gameIconEl.appendChild(img);
}

function updateGameTime() {
  if (gameEl.classList.contains("is-hidden")) return;
  const text = gameStart ? `Playing for ${formatElapsed(Date.now() - gameStart)}` : "Playing now";
  if (gameTimeEl.textContent !== text) gameTimeEl.textContent = text;
}

function showGame(game) {
  gameEl.classList.remove("is-hidden");
  gameNameEl.textContent = game.name || "Game";
  gameStart = game.timestamps?.start || null;

  const assetImage = getGameImage(game);
  const iconKey = `${game.application_id || ""}|${assetImage || ""}`;

  if (iconKey !== gameImageKey) {
    gameImageKey = iconKey;

    if (PREFER_APP_ICON && game.application_id) {
      const cached = appIconCache.get(String(game.application_id));
      if (cached) {
        renderGameIcon(cached, assetImage);
      } else {
        renderGameIcon(assetImage, null);
        fetchAppIcon(game.application_id).then((appIcon) => {
          if (appIcon && gameImageKey === iconKey) renderGameIcon(appIcon, assetImage);
        });
      }
    } else {
      renderGameIcon(assetImage, null);
    }
  }
  updateGameTime();
}

function hideGame() {
  gameEl.classList.add("is-hidden");
  gameStart = null;
  gameImageKey = undefined;
}

function handlePresence(event) {
  const data = JSON.parse(event.data);
  if (!data.t || !data.d) return;

  let presence;
  if (data.t === "INIT_STATE") presence = data.d[DISCORD_ID];
  else if (data.t === "PRESENCE_UPDATE") presence = data.d;
  else return;

  presenceData = presence;
  endLoading();

  if (!presence?.discord_user) {
    usernameEl.textContent = "N/A";
    avatarEl.src = placeholderAvatar;
    showStatusIcon("offline");
    renderCustomStatus(null);
    hideGame();
    activityEl.textContent = "No activity";
    activityEl.classList.remove("is-hidden");
    showIdleMusic("Not listening to music right now");
    return;
  }

  const user = presence.discord_user;
  usernameEl.textContent = user.username;

  const avatarUrl = user.avatar
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=${AVATAR_SIZE}`
    : defaultAvatar;
  if (avatarEl.getAttribute("src") !== avatarUrl) avatarEl.src = avatarUrl;
  faviconEl.href = avatarUrl;

  showStatusIcon(presence.discord_status || "offline");

  const activities = Array.isArray(presence.activities) ? presence.activities : [];

  renderCustomStatus(activities.find((a) => a && a.type === 4) || null);

  const game = activities.find((a) => a && a.type === 0 && a.name && !musicAppNames.includes(a.name));
  if (game) {
    showGame(game);
    activityEl.classList.add("is-hidden");
  } else {
    hideGame();
    const firstActivity = activities.find((a) => a && a.name && a.type !== 4 && a.name !== "Custom Status");
    activityEl.textContent = firstActivity ? `Activity: ${firstActivity.name}` : "No activity";
    activityEl.classList.remove("is-hidden");
  }

  const musicActivity = activities.find((act) => act && musicAppNames.includes(act.name));

  if (musicActivity) {
    musicActivityData = musicActivity;
    updateMusicDisplay(musicActivity, presence);
  } else {
    showIdleMusic("Not listening to music right now", true);
  }
}

function connect() {
  const socket = new WebSocket("wss://api.lanyard.rest/socket");
  ws = socket;

  socket.onopen = () => {
    socket.send(JSON.stringify({ op: 2, d: { subscribe_to_ids: [DISCORD_ID] } }));
    clearInterval(heartbeat);
    heartbeat = setInterval(() => {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ op: 3 }));
    }, 30000);
  };

  socket.onmessage = handlePresence;

  socket.onerror = (error) => {
    console.error("WebSocket Error:", error);
    if (document.body.classList.contains("is-loading")) {
      usernameEl.textContent = "N/A";
      activityEl.textContent = "No activity";
      endLoading();
    }
    showIdleMusic("Connection error");
  };

  socket.onclose = () => {
    console.log("WebSocket connection closed");
    clearInterval(heartbeat);
    heartbeat = null;
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connect, 5000);
  };
}

setInterval(() => {
  if (musicActivityData && presenceData) updateMusicDisplay(musicActivityData, presenceData);
  updateGameTime();
  refreshLastLabel();
}, 500);

applyDefaultTextColors();
showStatusIcon("offline");
syncFlow();

if ("ResizeObserver" in window) {
  const resizeObserver = new ResizeObserver(syncFlow);
  resizeObserver.observe(mainEl);
  flowBoxes.forEach((el) => resizeObserver.observe(el));
}

let marqueeFrame = 0;
window.addEventListener("resize", syncFlow);
window.addEventListener("resize", () => {
  cancelAnimationFrame(marqueeFrame);
  marqueeFrame = requestAnimationFrame(setupMarquee);
});
window.addEventListener("load", syncFlow);
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(syncFlow);
  document.fonts.ready.then(setupMarquee);
}

connect();

const nameBaseRate = 1;
const nameHoverRate = 1.6;
let nameTargetRate = nameBaseRate;

function getNameAnim() {
  return usernameEl.getAnimations().find((a) => a.animationName === "nameFlow") || null;
}

function easeRate() {
  const anim = getNameAnim();
  if (!anim) return;
  const diff = nameTargetRate - anim.playbackRate;
  if (Math.abs(diff) < 0.005) {
    anim.playbackRate = nameTargetRate;
    return;
  }
  anim.playbackRate += diff * 0.08;
  requestAnimationFrame(easeRate);
}

function setRate(rate) {
  nameTargetRate = rate;
  requestAnimationFrame(easeRate);
}

copyBtn.addEventListener("mouseenter", () => setRate(nameHoverRate));
copyBtn.addEventListener("mouseleave", () => setRate(nameBaseRate));
copyBtn.addEventListener("focus", () => setRate(nameHoverRate));
copyBtn.addEventListener("blur", () => setRate(nameBaseRate));

const ARROW_IDLE_MS = 2500; /* Wartezeit ohne Bewegung, bis Pfeile und Punkte verblassen */
let arrowIdleTimer = null;

function wakeArrows() {
  document.body.classList.remove("arrows-idle");
  clearTimeout(arrowIdleTimer);
  arrowIdleTimer = setTimeout(() => {
    document.body.classList.add("arrows-idle");
  }, ARROW_IDLE_MS);
}

["mousemove", "pointerdown", "keydown", "touchstart", "wheel"].forEach((eventName) => {
  window.addEventListener(eventName, wakeArrows, { passive: true });
});

wakeArrows();

const tiltCards = Array.from(document.querySelectorAll(".card, .appleMusic, .cat-container"));

let pointerX = 0;
let pointerY = 0;
let pointerFrame = 0;
let glowOn = false;

let parX = 0;
let parY = 0;
let parTargetX = 0;
let parTargetY = 0;
let parRunning = false;

function applyParallaxTransform() {
  const scale = 1 + (PARALLAX_PX * 2.4) / Math.max(1, Math.min(window.innerWidth, window.innerHeight));
  const transform = `translate3d(${parX.toFixed(2)}px, ${parY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
  bgLayers.forEach((layer) => {
    layer.style.transform = transform;
  });
}

function parallaxStep() {
  parX += (parTargetX - parX) * 0.08;
  parY += (parTargetY - parY) * 0.08;
  applyParallaxTransform();
  if (Math.abs(parTargetX - parX) < 0.05 && Math.abs(parTargetY - parY) < 0.05) {
    parRunning = false;
    return;
  }
  requestAnimationFrame(parallaxStep);
}

function startParallax() {
  if (parRunning) return;
  parRunning = true;
  requestAnimationFrame(parallaxStep);
}

function applyPointerEffects() {
  pointerFrame = 0;

  const flowRects = Array.from(flowBoxes, (el) => el.getBoundingClientRect());
  const tiltRects = TILT_MAX > 0 ? tiltCards.map((el) => el.getBoundingClientRect()) : [];

  flowBoxes.forEach((el, index) => {
    const rect = flowRects[index];
    if (!rect.width || !rect.height) return;
    el.style.setProperty("--mx", (((pointerX - rect.left) / rect.width) * 100).toFixed(1) + "%");
    el.style.setProperty("--my", (((pointerY - rect.top) / rect.height) * 100).toFixed(1) + "%");
  });

  if (!glowOn) {
    glowOn = true;
    rootEl.style.setProperty("--glow-o", "1");
  }

  if (TILT_MAX > 0) {
    tiltCards.forEach((el, index) => {
      const rect = tiltRects[index];
      const inside =
        pointerX >= rect.left && pointerX <= rect.right && pointerY >= rect.top && pointerY <= rect.bottom;
      if (inside && rect.width && rect.height) {
        const nx = ((pointerX - rect.left) / rect.width - 0.5) * 2;
        const ny = ((pointerY - rect.top) / rect.height - 0.5) * 2;
        el.style.setProperty("--tilt-x", (-ny * TILT_MAX).toFixed(2) + "deg");
        el.style.setProperty("--tilt-y", (nx * TILT_MAX).toFixed(2) + "deg");
      } else {
        el.style.removeProperty("--tilt-x");
        el.style.removeProperty("--tilt-y");
      }
    });
  }

  if (PARALLAX_PX > 0) {
    parTargetX = -(pointerX / window.innerWidth - 0.5) * 2 * PARALLAX_PX;
    parTargetY = -(pointerY / window.innerHeight - 0.5) * 2 * PARALLAX_PX;
    startParallax();
  }
}

function onPointerMove(e) {
  if (e.pointerType === "touch") return;
  pointerX = e.clientX;
  pointerY = e.clientY;
  if (!pointerFrame) pointerFrame = requestAnimationFrame(applyPointerEffects);
}

function onPointerLeave() {
  glowOn = false;
  rootEl.style.setProperty("--glow-o", "0");
  tiltCards.forEach((el) => {
    el.style.removeProperty("--tilt-x");
    el.style.removeProperty("--tilt-y");
  });
  if (PARALLAX_PX > 0) {
    parTargetX = 0;
    parTargetY = 0;
    startParallax();
  }
}

if (PARALLAX_PX > 0) {
  applyParallaxTransform();
  window.addEventListener("resize", applyParallaxTransform);
}

if (finePointer) {
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  rootEl.addEventListener("mouseleave", onPointerLeave);
}

const LIGHTBOX_OPEN_MS = 650;
const LIGHTBOX_CLOSE_MS = 550;
const LIGHTBOX_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

let lightboxState = "closed";
let lightboxAnim = null;
let lightboxSource = null;

function getPageScale() {
  return parseFloat(getComputedStyle(rootEl).getPropertyValue("--scale")) || 1;
}

function getRect(el) {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

function applyRect(el, rect) {
  el.style.left = rect.left + "px";
  el.style.top = rect.top + "px";
  el.style.width = rect.width + "px";
  el.style.height = rect.height + "px";
}

function getOriginRadius(el) {
  const radius = getComputedStyle(el).borderTopLeftRadius;
  if (radius.endsWith("px")) return parseFloat(radius) * getPageScale() + "px";
  return radius;
}

function getLightboxTarget(img) {
  const nw = img.naturalWidth || AVATAR_SIZE;
  const nh = img.naturalHeight || AVATAR_SIZE;
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const fit = Math.min(1, (vw * 0.9) / nw, (vh * 0.9) / nh);
  const width = Math.round(nw * fit);
  const height = Math.round(nh * fit);
  return {
    left: Math.round((vw - width) / 2),
    top: Math.round((vh - height) / 2),
    width,
    height
  };
}

function animateLightboxImg(from, radiusFrom, to, radiusTo, duration, keepEnd) {
  if (lightboxAnim) lightboxAnim.cancel();
  const toFrame = (rect, radius) => ({
    left: rect.left + "px",
    top: rect.top + "px",
    width: rect.width + "px",
    height: rect.height + "px",
    borderRadius: radius
  });
  const anim = lightboxImg.animate(
    [toFrame(from, radiusFrom), toFrame(to, radiusTo)],
    {
      duration: reducedMotion ? 1 : duration,
      easing: LIGHTBOX_EASING,
      fill: keepEnd ? "forwards" : "none"
    }
  );
  lightboxAnim = anim;
  return anim.finished.catch(() => {});
}

function openLightbox(img, origin) {
  if (lightboxState !== "closed") return;
  lightboxState = "opening";
  lightboxSource = { img, origin };

  const from = getRect(origin);
  const radiusFrom = getOriginRadius(origin);
  const to = getLightboxTarget(img);
  const finalRadius = getComputedStyle(rootEl).getPropertyValue("--lightbox-radius").trim() || "28px";

  lightboxImg.src = img.currentSrc || img.src;
  lightboxImg.alt = img.alt || "";
  applyRect(lightboxImg, to);

  lightbox.classList.add("is-active");
  lightbox.setAttribute("aria-hidden", "false");
  origin.style.visibility = "hidden";

  void lightbox.offsetWidth;
  lightbox.classList.add("is-open");

  animateLightboxImg(from, radiusFrom, to, finalRadius, LIGHTBOX_OPEN_MS, false).then(() => {
    if (lightboxState === "opening") lightboxState = "open";
  });

  lightboxClose.focus({ preventScroll: true });
}

function closeLightbox() {
  if (lightboxState === "closed" || lightboxState === "closing" || !lightboxSource) return;
  lightboxState = "closing";

  const { origin } = lightboxSource;
  const from = getRect(lightboxImg);
  const radiusFrom = getComputedStyle(lightboxImg).borderTopLeftRadius;
  const to = getRect(origin);
  const radiusTo = getOriginRadius(origin);

  if (lightboxAnim) lightboxAnim.cancel();
  applyRect(lightboxImg, from);

  lightbox.classList.remove("is-open");

  animateLightboxImg(from, radiusFrom, to, radiusTo, LIGHTBOX_CLOSE_MS, true).then(() => {
    lightbox.classList.remove("is-active");
    lightbox.setAttribute("aria-hidden", "true");
    origin.style.visibility = "";
    if (lightboxAnim) {
      lightboxAnim.cancel();
      lightboxAnim = null;
    }
    if (document.activeElement === lightboxClose) origin.closest("button")?.focus({ preventScroll: true });
    lightboxSource = null;
    lightboxState = "closed";
  });
}

avatarBtn.addEventListener("click", () => openLightbox(avatarEl, avatarEl));
catBtn.addEventListener("click", () => openLightbox(catImg, catBtn));

lightbox.addEventListener("click", (e) => {
  if (e.target === lightboxImg) return;
  closeLightbox();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeLightbox();
});

window.addEventListener("resize", () => {
  if (lightboxState === "open" && lightboxSource) {
    applyRect(lightboxImg, getLightboxTarget(lightboxSource.img));
  }
});

let swipeStartX = 0;
let swipeStartY = 0;
let swipeTracking = false;

document.addEventListener("touchstart", (e) => {
  if (e.touches.length !== 1 || lightboxState !== "closed") {
    swipeTracking = false;
    return;
  }
  swipeTracking = true;
  swipeStartX = e.touches[0].clientX;
  swipeStartY = e.touches[0].clientY;
}, { passive: true });

document.addEventListener("touchend", (e) => {
  if (!swipeTracking) return;
  swipeTracking = false;
  const touch = e.changedTouches[0];
  const dx = touch.clientX - swipeStartX;
  const dy = touch.clientY - swipeStartY;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    setBackground(dx < 0 ? "right" : "left");
  }
}, { passive: true });
