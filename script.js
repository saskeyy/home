const DISCORD_ID = "446226718844256266";

const avatarEl = document.getElementById("avatar");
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
const cardEl = document.querySelector(".card");
const catContainer = document.querySelector(".cat-container");

const backgrounds = [
  "https://wallpapercave.com/wp/wp12265613.jpg",
  "https://wallpapercave.com/wp/wp12265678.jpg",
  "https://wallpapercave.com/wp/wp12265576.png",
  "https://wallpapercave.com/wp/wp12155382.jpg"
];

let currentBackgroundIndex = 0;
let isAnimating = false;
let lastProcessedCover = null;

cardEl.style.background = "rgba(44, 47, 51, 0.54)";
catContainer.style.background = "rgba(44, 47, 51, 0.54)";

function setBackground(direction) {
  if (isAnimating) return;
  isAnimating = true;
  if (direction === "left") {
    currentBackgroundIndex = (currentBackgroundIndex - 1 + backgrounds.length) % backgrounds.length;
  } else if (direction === "right") {
    currentBackgroundIndex = (currentBackgroundIndex + 1) % backgrounds.length;
  }
  document.body.style.backgroundImage = `url("${backgrounds[currentBackgroundIndex]}")`;
  setTimeout(() => { isAnimating = false; }, 570);
}

leftArrow.onclick = () => setBackground("left");
rightArrow.onclick = () => setBackground("right");

document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") setBackground("left");
  else if (e.key === "ArrowRight") setBackground("right");
});

const statusColors = {
  online: "#43b581",
  idle: "#faa61a",
  dnd: "#f04747",
  offline: "#747f8d"
};

function showStatusIcon(status) {
  const color = statusColors[status] || statusColors.offline;
  statusEl.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="${color}">ircle cx="12" cy="12" r="10"/></svg>`;
  statusEl.style.backgroundColor = color;
}

copyBtn.title = "Copy username";
copyBtn.onclick = () => {
  if (usernameEl.textContent && usernameEl.textContent !== "Loading..." && usernameEl.textContent !== "N/A") {
    navigator.clipboard.writeText(usernameEl.textContent).then(() => {
      copyNotification.textContent = "✅ Copied!";
      copyNotification.classList.add("show");
      setTimeout(() => { copyNotification.classList.remove("show"); }, 1500);
    });
  }
};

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
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function getCurrentDuration(startTime, endTime) {
  if (!startTime || !endTime) return "";
  const now = Date.now();
  const total = endTime - startTime;
  const elapsed = Math.min(Math.max(0, now - startTime), total);
  const elapsedSec = Math.floor(elapsed / 1000);
  const totalSec = Math.floor(total / 1000);
  const percentage = (elapsed / total) * 100;
  return {
    current: `${Math.floor(elapsedSec/60)}:${(elapsedSec%60).toString().padStart(2,'0')}`,
    total: `${Math.floor(totalSec/60)}:${(totalSec%60).toString().padStart(2,'0')}`,
    progress: Math.min(100, Math.max(0, percentage))
  };
}

function applyTextColors(main, artist, album, time) {
  appleMusicContainer.style.setProperty("--text-main", main);
  appleMusicContainer.style.setProperty("--text-artist", artist);
  appleMusicContainer.style.setProperty("--text-album", album);
  appleMusicContainer.style.setProperty("--text-time", time);
}

function boostSaturation(rgb, amount) {
  let [r, g, b] = rgb.map(v => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s, l = (max + min) / 2;
  if (max === min) { h = s = 0; }
  else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  s = Math.min(1, s + amount);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1/6) return p + (q - p) * 6 * t;
    if (t < 1/2) return q;
    if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(p, q, h + 1/3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1/3) * 255)
  ];
}

function darkenIfBright(rgb) {
  let [r, g, b] = rgb.map(v => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s, l = (max + min) / 2;
  if (max === min) { h = s = 0; }
  else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  if (l <= 0.45) return rgb;
  l = Math.max(0, l - 0.28);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1/6) return p + (q - p) * 6 * t;
    if (t < 1/2) return q;
    if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(p, q, h + 1/3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1/3) * 255)
  ];
}

function getSaturationFromRgb(rgb) {
  const [r, g, b] = rgb.map(v => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max === 0) return 0;
  const l = (max + min) / 2;
  const d = max - min;
  return l > 0.5 ? d / (2 - max - min) : d / (max + min);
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
        const r = Math.round(data[i] / 32) * 32;
        const g = Math.round(data[i + 1] / 32) * 32;
        const b = Math.round(data[i + 2] / 32) * 32;
        const key = `${r},${g},${b}`;
        buckets[key] = (buckets[key] || 0) + 1;
      }

      function getSaturation(r, g, b) {
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        if (max === 0) return 0;
        return (max - min) / max;
      }

      const sorted = Object.entries(buckets)
        .map(([key, count]) => {
          const rgb = key.split(",").map(Number);
          const sat = getSaturation(rgb[0], rgb[1], rgb[2]);
          const score = count * (1 + sat * 4);
          return { rgb, count, score };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 10)
        .map(e => e.rgb);

      const filtered = sorted.filter(([r, g, b]) => r + g + b <= 600);
      const pool = filtered.length >= 2 ? filtered : sorted;

      const color1 = pool[0];
      let color2 = pool[1] || pool[0];
      for (const c of pool) {
        const dist = Math.abs(c[0]-color1[0]) + Math.abs(c[1]-color1[1]) + Math.abs(c[2]-color1[2]);
        if (dist > 60) { color2 = c; break; }
      }

      const boosted1 = boostSaturation(color1, 0.05);
      const boosted2 = boostSaturation(color2, 0.05);
      const final1 = darkenIfBright(boosted1);
      const final2 = darkenIfBright(boosted2);

      callback(
        `rgba(${final1[0]}, ${final1[1]}, ${final1[2]}, 0.54)`,
        `rgba(${final2[0]}, ${final2[1]}, ${final2[2]}, 0.54)`,
        final1, final2
      );
    } catch (e) {
      console.warn("Color extraction failed:", e);
      callback("rgba(44,47,51,0.54)", "rgba(44,47,51,0.54)", [44,47,51], [44,47,51]);
    }
  };
  img.onerror = () => callback("rgba(44,47,51,0.54)", "rgba(44,47,51,0.54)", [44,47,51], [44,47,51]);
  img.src = proxyUrl;
}

function applyMusicGradient(color1, color2, rgb1, rgb2) {
  function getLightness(rgb) {
    const [r, g, b] = rgb.map(v => v / 255);
    return (Math.max(r, g, b) + Math.min(r, g, b)) / 2;
  }

  let dark, light;
  if (getLightness(rgb1) <= getLightness(rgb2)) {
    dark = color1; light = color2;
  } else {
    dark = color2; light = color1;
  }

  let gradient;
  if (rgb1 && rgb2 && getSaturationFromRgb(rgb1) > 0.25 && getSaturationFromRgb(rgb2) > 0.25) {
    gradient = `linear-gradient(to bottom right, ${dark} 0%, ${dark} 25%, ${light} 75%, ${light} 100%)`;
  } else {
    gradient = `linear-gradient(to bottom right, ${dark}, ${light})`;
  }

  [appleMusicContainer, cardEl, catContainer].forEach(el => {
    el.style.background = gradient;
    el.style.borderColor = "transparent";
  });
}

function resetMusicGradient() {
  [appleMusicContainer, cardEl, catContainer].forEach(el => {
    el.style.background = "rgba(44, 47, 51, 0.54)";
    el.style.borderColor = "rgba(160, 160, 180, 0.20)";
  });
  applyTextColors("#ffffff", "#ffffff", "#ffffff", "#ffffff");
}

let musicActivityData = null;
let presenceData = null;

const ws = new WebSocket("wss://api.lanyard.rest/socket");

ws.onopen = () => {
  ws.send(JSON.stringify({ op: 2, d: { subscribe_to_ids: [DISCORD_ID] } }));
  setInterval(() => {
    if (ws.readyState === 1) ws.send(JSON.stringify({ op: 3 }));
  }, 30000);
  setInterval(() => {
    if (musicActivityData && presenceData) updateMusicDisplay(musicActivityData, presenceData);
  }, 500);
};

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  if (!data.t || !data.d) return;

  let presence;
  if (data.t === "INIT_STATE") presence = data.d[DISCORD_ID];
  else if (data.t === "PRESENCE_UPDATE") presence = data.d;
  else return;

  presenceData = presence;

  if (!presence?.discord_user) {
    usernameEl.textContent = "N/A";
    avatarEl.src = "https://via.placeholder.com/100?text=?";
    statusEl.innerHTML = "";
    activityEl.textContent = "No activity";
    appleMusicInfo.innerHTML = "Not listening to music right now";
    resetMusicGradient();
    lastProcessedCover = null;
    musicActivityData = null;
    return;
  }

  const user = presence.discord_user;
  usernameEl.textContent = user.username;
  const avatarUrl = `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`;
  avatarEl.src = avatarUrl;
  faviconEl.href = avatarUrl;

  const status = presence.discord_status || "offline";
  showStatusIcon(status);

  const firstActivity = (presence.activities || []).find(a => a.name && a.name !== "Custom Status");
  activityEl.textContent = firstActivity ? `Activity: ${firstActivity.name}` : "No activity";

  const musicActivity = (presence.activities || []).find(act =>
    act && ["Spotify", "Apple Music", "Windows Media Player", "Cider", "iTunes"].includes(act.name)
  );

  if (musicActivity) {
    musicActivityData = musicActivity;
    updateMusicDisplay(musicActivity, presence);
  } else {
    appleMusicInfo.innerHTML = "Not listening to music right now";
    appleMusicInfo.className = "";
    resetMusicGradient();
    lastProcessedCover = null;
    musicActivityData = null;
  }
};

function updateMusicDisplay(musicActivity, presence) {
  let cover = null, title = null, artist = null, album = null, durationInfo = null;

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
      durationInfo = { current: "0:00", total: formatDuration(musicActivity.timestamps.end - (musicActivity.timestamps.start || Date.now())), progress: 0 };
    }
    if (musicActivity.assets?.large_image) cover = parseAlbumArtUrl(musicActivity.assets.large_image);
  }

  let html = "";

  if (cover) {
    html += `<img src="${cover}" alt="Album Art" style="border-radius: 6px;">`;
    if (cover !== lastProcessedCover) {
      lastProcessedCover = cover;
      extractDominantColors(cover, (color1, color2, rgb1, rgb2) => {
        applyMusicGradient(color1, color2, rgb1, rgb2);
        applyTextColors("#ffffff", "#ffffff", "#ffffff", "#ffffff");
      });
    }
  } else {
    resetMusicGradient();
    lastProcessedCover = null;
  }

  if (title || artist || album || durationInfo) {
    html += `<div class="track-info">`;
    if (title) html += `<p class="track-name">${title}</p>`;
    if (artist) html += `<p class="track-artist">${artist}</p>`;
    if (album) html += `<p class="track-album">${album}</p>`;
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
    appleMusicInfo.innerHTML = "Listening to music";
    appleMusicInfo.className = "";
  }
}

ws.onerror = (error) => {
  console.error("WebSocket Error:", error);
  appleMusicInfo.innerHTML = "Connection error";
};

ws.onclose = () => {
  console.log("WebSocket connection closed");
};
