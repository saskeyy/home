const DISCORD_ID = "446226718844256266";

/* Größe des Profilbilds in Pixeln (Originalgröße in der Lightbox).
   Erlaubt sind Zweierpotenzen: 128, 256, 512, 1024, 2048, 4096 */
const AVATAR_SIZE = 256;

const avatarEl = document.getElementById("avatar");
const avatarBtn = document.getElementById("avatarBtn");
const catImg = document.getElementById("catImg");
const catBtn = document.getElementById("catBtn");
const usernameEl = document.getElementById("username");
const statusEl = document.getElementById("status-icon");
const activityEl = document.getElementById("activity");
const appleMusicContainer = document.getElementById("appleMusicContainer");
const appleMusicInfo = document.getElementById("appleMusicInfo");
const copyBtn = document.getElementById("copyBtn");
const faviconEl = document.getElementById("favicon");
const copyNotification = document.getElementById("copyNotification");
const leftArrow = document.getElementById("leftArrow");
const rightArrow = document.getElementById("rightArrow");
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

const trackLinkCache = new Map();
const pendingLookups = new Set();

avatarEl.src = placeholderAvatar;
bgLayers[0].style.backgroundImage = `url("${backgrounds[0]}")`;

function setBackground(direction) {
  if (isAnimating) return;
  isAnimating = true;

  if (direction === "left") {
    currentBackgroundIndex = (currentBackgroundIndex - 1 + backgrounds.length) % backgrounds.length;
  } else if (direction === "right") {
    currentBackgroundIndex = (currentBackgroundIndex + 1) % backgrounds.length;
  }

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

function showIdleMusic(text) {
  appleMusicInfo.textContent = text;
  appleMusicInfo.className = "music-idle";
  renderedTrackKey = null;
  lastProcessedCover = null;
  currentLinkKey = null;
  musicActivityData = null;
  resetMusicGradient();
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

    const linkKey = [title, artist, album].join("|");
    const directLink = getDirectTrackLink(musicActivity, presence);
    const searchLink = buildSearchLink(title, artist);
    const trackLink = directLink || trackLinkCache.get(linkKey) || searchLink;
    currentLinkKey = linkKey;

    let html = "";

    if (cover) {
      const coverHtml = `<img src="${escapeHtml(cover)}" alt="Album Art" draggable="false">`;
      if (trackLink) {
        const label = escapeHtml(getLinkLabel(trackLink));
        html += `<a class="cover-link" href="${escapeHtml(trackLink)}" target="_blank" rel="noopener noreferrer" title="${label}" aria-label="${label}">${coverHtml}</a>`;
      } else {
        html += coverHtml;
      }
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
      html += `<div class="track-info">`;
      if (title) html += `<p class="track-name">${escapeHtml(title)}</p>`;
      if (artist) html += `<p class="track-artist">${escapeHtml(artist)}</p>`;
      if (album) html += `<p class="track-album">${escapeHtml(album)}</p>`;
      if (durationInfo) {
        html += `<div class="track-duration-bar">`;
        html += `<span class="track-time">${durationInfo.current}</span>`;
        html += `<div class="progress-bar"><div class="progress-fill" style="width: ${durationInfo.progress}%"></div></div>`;
        html += `<span class="track-time-right">${durationInfo.total}</span>`;
        html += `</div>`;
      }
      html += `</div>`;
    }

    if (html) {
      appleMusicInfo.innerHTML = html;
      appleMusicInfo.className = "appleMusic-track-container";
    } else {
      appleMusicInfo.textContent = "Listening to music";
      appleMusicInfo.className = "music-idle";
    }

    if (!directLink && searchLink && title && !trackLinkCache.has(linkKey) && !pendingLookups.has(linkKey)) {
      startLinkLookup(linkKey, title, artist, album, searchLink);
    }
  }

  updateProgress(durationInfo);
}

function handlePresence(event) {
  const data = JSON.parse(event.data);
  if (!data.t || !data.d) return;

  let presence;
  if (data.t === "INIT_STATE") presence = data.d[DISCORD_ID];
  else if (data.t === "PRESENCE_UPDATE") presence = data.d;
  else return;

  presenceData = presence;

  if (!presence?.discord_user) {
    usernameEl.textContent = "N/A";
    avatarEl.src = placeholderAvatar;
    showStatusIcon("offline");
    activityEl.textContent = "No activity";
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

  const firstActivity = (presence.activities || []).find((a) => a.name && a.name !== "Custom Status");
  activityEl.textContent = firstActivity ? `Activity: ${firstActivity.name}` : "No activity";

  const musicActivity = (presence.activities || []).find((act) =>
    act && ["Spotify", "Apple Music", "Windows Media Player", "Cider", "iTunes"].includes(act.name)
  );

  if (musicActivity) {
    musicActivityData = musicActivity;
    updateMusicDisplay(musicActivity, presence);
  } else {
    showIdleMusic("Not listening to music right now");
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
}, 500);

applyDefaultTextColors();
showStatusIcon("offline");
syncFlow();

if ("ResizeObserver" in window) {
  const resizeObserver = new ResizeObserver(syncFlow);
  resizeObserver.observe(mainEl);
  flowBoxes.forEach((el) => resizeObserver.observe(el));
}

window.addEventListener("resize", syncFlow);
window.addEventListener("load", syncFlow);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncFlow);

connect();

const nameAnim = usernameEl.getAnimations().find((a) => a.animationName === "nameFlow");
if (nameAnim) {
  const baseRate = 1;
  const hoverRate = 1.6;
  let targetRate = baseRate;

  function easeRate() {
    const diff = targetRate - nameAnim.playbackRate;
    if (Math.abs(diff) < 0.005) {
      nameAnim.playbackRate = targetRate;
      return;
    }
    nameAnim.playbackRate += diff * 0.08;
    requestAnimationFrame(easeRate);
  }

  function setRate(rate) {
    targetRate = rate;
    requestAnimationFrame(easeRate);
  }

  copyBtn.addEventListener("mouseenter", () => setRate(hoverRate));
  copyBtn.addEventListener("mouseleave", () => setRate(baseRate));
  copyBtn.addEventListener("focus", () => setRate(hoverRate));
  copyBtn.addEventListener("blur", () => setRate(baseRate));
}

/* ---------- Pfeil-Buttons bei Inaktivität ausblenden ---------- */
const ARROW_IDLE_MS = 2500; /* Wartezeit ohne Bewegung, bis die Pfeile verblassen */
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

/* ---------- Bild-Lightbox (Profilbild + Katze) ---------- */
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
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
      duration: reduced ? 1 : duration,
      easing: LIGHTBOX_EASING,
      fill: keepEnd ? "forwards" : "none"
    }
  );
  lightboxAnim = anim;
  return anim.finished.catch(() => {});
}

/* img    = das Bild, dessen Originalgröße gezeigt wird
   origin = das Element, aus dem es aufgeht und in das es wieder zurückfliegt */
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
