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

  setTimeout(() => {
    isAnimating = false;
  }, 570);
}

leftArrow.onclick = () => setBackground("left");
rightArrow.onclick = () => setBackground("right");

document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") {
    setBackground("left");
  } else if (e.key === "ArrowRight") {
    setBackground("right");
  }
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
      setTimeout(() => {
        copyNotification.classList.remove("show");
      }, 1500);
    });
  }
};

function parseAlbumArtUrl(rawImageUrl) {
  if (!rawImageUrl) return null;

  let albumArtUrl = "";

  const indicatorHttps = "/https/";
  const idxHttps = rawImageUrl.indexOf(indicatorHttps);
  if (idxHttps !== -1) {
    albumArtUrl = "https://" + rawImageUrl.substring(idxHttps + 7);
    return albumArtUrl;
  }

  if (rawImageUrl.startsWith("https://") || rawImageUrl.startsWith("http://")) {
    return rawImageUrl;
  }

  if (rawImageUrl.startsWith("mp:")) {
    albumArtUrl = "https://media.discordapp.net/" + rawImageUrl;
    return albumArtUrl;
  }

  if (rawImageUrl.startsWith("/")) {
    albumArtUrl = "https://cdn.discordapp.com" + rawImageUrl;
    return albumArtUrl;
  }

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
  const elapsedMin = Math.floor(elapsedSec / 60);
  const elapsedS = elapsedSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const totalS = totalSec % 60;
  
  const percentage = (elapsed / total) * 100;
  
  return {
    current: `${elapsedMin}:${elapsedS.toString().padStart(2, '0')}`,
    total: `${totalMin}:${totalS.toString().padStart(2, '0')}`,
    progress: Math.min(100, Math.max(0, percentage))
  };
}

function getLuminance(r, g, b) {
  const toLinear = (c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function applyTextColors(main, artist, album, time) {
  appleMusicContainer.style.setProperty("--text-main", main);
  appleMusicContainer.style.setProperty("--text-artist", artist);
  appleMusicContainer.style.setProperty("--text-album", album);
  appleMusicContainer.style.setProperty("--text-time", time);
}

function extractDominantColors(imageUrl, callback) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    try {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      canvas.width = 100;
      canvas.height = 100;
      ctx.drawImage(img, 0, 0, 100, 100);
      const data = ctx.getImageData(0, 0, 100, 100).data;

      const buckets = {};
      const bucketSize = 16;
      for (let i = 0; i < data.length; i += 4) {
        const r = Math.floor(data[i] / bucketSize) * bucketSize;
        const g = Math.floor(data[i + 1] / bucketSize) * bucketSize;
        const b = Math.floor(data[i + 2] / bucketSize) * bucketSize;
        const alpha = data[i + 3];
        if (alpha < 128) continue;
        const key = `${r},${g},${b}`;
        buckets[key] = (buckets[key] || 0) + 1;
      }

      function getSaturation(r, g, b) {
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        return max === 0 ? 0 : (max - min) / max;
      }

      function getLuminance(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }

      const sorted = Object.entries(buckets)
        .map(([key, count]) => {
          const [r, g, b] = key.split(',').map(Number);
          const sat = getSaturation(r, g, b);
          const lum = getLuminance(r, g, b);
          const score = count * (1 + sat * 3) * (0.3 + lum * 0.7);
          return { rgb: [r, g, b], count, score };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 8);

      const filtered = sorted.filter(c => getLuminance(...c.rgb) < 0.6 && c.rgb.reduce((a,b)=>a+b,0) < 500);
      const pool = filtered.length >= 2 ? filtered.slice(0,4) : sorted.slice(0,4);

      const color1 = pool[0].rgb;
      let color2 = pool[1]?.rgb || color1;
      for (const c of pool.slice(1)) {
        const dist = Math.hypot(...color1.map((v,i) => v - c.rgb[i]));
        if (dist > 80) { color2 = c.rgb; break; }
      }

      const color1Rgba = `rgba(${color1[0]}, ${color1[1]}, ${color1[2]}, 0.6)`;
      const color2Rgba = `rgba(${color2[0]}, ${color2[1]}, ${color2[2]}, 0.6)`;
      callback(color1Rgba, color2Rgba, color1, color2);
    } catch (e) {
      callback("rgba(44, 47, 51, 0.6)", "rgba(54, 57, 61, 0.6)", [44,47,51], [54,57,61]);
    }
  };
  img.onerror = () => {
    callback("rgba(44, 47, 51, 0.6)", "rgba(54, 57, 61, 0.6)", [44,47,51], [54,57,61]);
  };
  img.src = imageUrl + (imageUrl.includes('?') ? '&' : '?') + 't=' + Date.now();
}

function applyMusicGradient(color1, color2) {
  appleMusicContainer.style.background = `linear-gradient(to bottom right, ${color1}, ${color2})`;
}

function resetMusicGradient() {
  appleMusicContainer.style.background = 'rgba(44, 47, 51, 0.54)';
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
    if (musicActivityData && presenceData) {
      updateMusicDisplay(musicActivityData, presenceData);
    }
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
  console.log("Discord Status:", status);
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
    const start = presence.spotify.start_timestamp || 0;
    const end = presence.spotify.end_timestamp || 0;
    durationInfo = getCurrentDuration(start, end);
  } 
  else {
    title = musicActivity.details || null;
    artist = musicActivity.state || null;
    
    if (musicActivity.assets?.large_text) {
      album = musicActivity.assets.large_text;
    }
    
    if (musicActivity.timestamps?.start && musicActivity.timestamps?.end) {
      durationInfo = getCurrentDuration(musicActivity.timestamps.start, musicActivity.timestamps.end);
    } else if (musicActivity.timestamps?.end) {
      const totalMs = musicActivity.timestamps.end - (musicActivity.timestamps.start || Date.now());
      durationInfo = {
        current: "0:00",
        total: formatDuration(totalMs),
        progress: 0
      };
    }

    if (musicActivity.assets?.large_image) {
      const rawImageUrl = musicActivity.assets.large_image;
      cover = parseAlbumArtUrl(rawImageUrl);
    }
  }

  let html = "";
  
  if (cover) {
    html += `<img src="${cover}" alt="Album Art" style="border-radius: 6px;">`;
    
    if (cover !== lastProcessedCover) {
      lastProcessedCover = cover;
      extractDominantColors(cover, (color1, color2) => {
        applyMusicGradient(color1, color2);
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
