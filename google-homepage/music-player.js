const musicStatus = document.querySelector("#music-status");
const playToggle = document.querySelector("#music-play-toggle");
const muteToggle = document.querySelector("#music-mute-toggle");
const volumeSlider = document.querySelector("#music-volume");
const volumeValue = document.querySelector("#music-volume-value");
const playlistTitleViewport = document.querySelector(".playlist-title-viewport");
const playlistTitle = document.querySelector("#playlist-title-text");
const playlistCounter = document.querySelector("#playlist-counter");
const playlistArtwork = document.querySelector(".playlist-artwork");
const playlistArtworkFrame = document.querySelector(".playlist-artwork-frame");
const artworkPlaceholder = document.querySelector(".artwork-placeholder");
const shuffleButton = document.querySelector("#shuffle-play");
const trackTitle = document.querySelector("#music-track-title");
const trackArtist = document.querySelector("#music-track-artist");
const trackPosition = document.querySelector("#music-track-position");
const trackDuration = document.querySelector("#music-track-duration");
const trackSeek = document.querySelector("#music-track-seek");
let lastMusicStatus = null;
let musicRequestFailed = false;
let pendingMusicActions = 0;
let volumeUpdateTimer = null;
let activePlaylist = null;
let lastTrackPosition = 0;
let lastTrackDuration = 0;
let lastStatusTime = Date.now();
let previousNonzeroVolume = Number(localStorage.getItem("musicLastNonzeroVolume")) || 50;
let artworkRequestId = 0;
let isSeeking = false;

function rememberNonzeroVolume(volume) {
  if (volume > 0) {
    previousNonzeroVolume = volume;
    localStorage.setItem("musicLastNonzeroVolume", String(volume));
  }
}

function setSelectedPlaylist(playlist) {
  activePlaylist = playlist;
  playlistTitle.textContent = playlist?.title || "";
  playlistTitleViewport.classList.remove("is-marquee");
  playlistCounter.textContent = "";
  playlistArtwork.alt = playlist ? `${playlist.title} artwork` : "";
  shuffleButton.setAttribute("aria-disabled", String(!playlist));
  const titleOverflow = playlistTitle.scrollWidth - playlistTitleViewport.clientWidth;
  if (titleOverflow > 4) {
    const travelDistance = titleOverflow + playlistTitleViewport.clientWidth;
    playlistTitleViewport.style.setProperty("--marquee-duration", `${Math.max(12, travelDistance / 24)}s`);
    playlistTitleViewport.classList.add("is-marquee");
  }

  const imageUrl = playlist?.artworkUrl;
  const requestId = ++artworkRequestId;
  playlistArtworkFrame.classList.toggle("is-no-artwork", Boolean(playlist && !imageUrl));
  playlistArtwork.classList.remove("is-loaded");
  artworkPlaceholder.hidden = false;
  if (!imageUrl) {
    playlistArtwork.removeAttribute("src");
    return;
  }

  const imagePreload = new Image();
  imagePreload.onload = () => {
    if (requestId !== artworkRequestId) return;
    playlistArtwork.src = imageUrl;
    playlistArtwork.classList.add("is-loaded");
    artworkPlaceholder.hidden = true;
  };
  imagePreload.src = imageUrl;
}

function formatTrackTime(seconds) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safeSeconds / 60)}:${String(safeSeconds % 60).padStart(2, "0")}`;
}

function refreshTrackProgress() {
  if (isSeeking) return;
  const elapsedWhilePlaying = lastMusicStatus?.playing ? (Date.now() - lastStatusTime) / 1000 : 0;
  const position = Math.min(lastTrackDuration, lastTrackPosition + elapsedWhilePlaying);
  trackSeek.max = Math.max(1, lastTrackDuration);
  trackSeek.value = position;
  const percent = lastTrackDuration > 0 ? (position / lastTrackDuration) * 100 : 0;
  trackSeek.style.setProperty("--track-progress", `${percent}%`);
  trackPosition.textContent = formatTrackTime(position);
  trackDuration.textContent = formatTrackTime(lastTrackDuration);
}

window.selectMusicPlaylist = (playlist) => {
  setSelectedPlaylist(playlist);
  lastMusicStatus = { playing: false };
  lastTrackPosition = 0;
  lastTrackDuration = 0;
  lastStatusTime = Date.now();
  refreshTrackProgress();
  trackTitle.textContent = "starting playlist…";
  sendMusicAction("select_playlist", {
    playlist: playlist.libraryName || playlist.title,
    playlistUrl: playlist.url,
  });
};

window.updateSelectedPlaylistArtwork = (playlist, artworkUrl) => {
  playlist.artworkUrl = artworkUrl;
  if (activePlaylist === playlist) setSelectedPlaylist(playlist);
};

function showMusicStatus(status) {
  lastMusicStatus = status;
  if (status.playlist) {
    const matchingPlaylist = playlists.find((playlist) =>
      (playlist.libraryName || playlist.title).toLocaleLowerCase() === status.playlist.toLocaleLowerCase()
    );
    if (matchingPlaylist) {
      if (matchingPlaylist !== activePlaylist) setSelectedPlaylist(matchingPlaylist);
    } else if (!activePlaylist) {
      setSelectedPlaylist(null);
    }
  } else if (!status.playing && !status.track) {
    setSelectedPlaylist(null);
  }
  trackTitle.textContent = status.track || "no track playing";
  trackArtist.textContent = status.artist || "";
  const trackNumber = Number(status.trackNumber) || 0;
  const playlistTrackCount = Number(status.playlistTrackCount) || 0;
  playlistCounter.textContent = trackNumber > 0 && playlistTrackCount > 0
    ? `${trackNumber} of ${playlistTrackCount}`
    : "";
  lastTrackDuration = Number(status.duration) || 0;
  lastTrackPosition = Number(status.position) || 0;
  lastStatusTime = Date.now();
  refreshTrackProgress();
  if (status.running === false) {
    musicStatus.textContent = "ready — choose a playlist";
  } else if (status.playing) {
    musicStatus.textContent = status.shuffle ? "shuffle on" : "playing in order";
  } else {
    musicStatus.textContent = status.track ? "paused" : "ready — choose a playlist";
  }
  playToggle.classList.toggle("is-playing", Boolean(status.playing));
  playToggle.setAttribute("aria-label", status.playing ? "pause" : "play");
  const isMuted = Boolean(status.muted) || Number(status.volume) === 0;
  muteToggle.classList.toggle("is-muted", isMuted);
  muteToggle.setAttribute("aria-label", isMuted ? "unmute" : "mute");
  volumeSlider.value = String(status.volume);
  rememberNonzeroVolume(Number(status.volume));
  volumeValue.value = String(status.volume);
  volumeValue.textContent = String(status.volume);
}

function sendMusicAction(action, details = {}) {
  if (action === "status" && (musicRequestFailed || pendingMusicActions > 0)) return;
  if (action !== "status") {
    musicRequestFailed = false;
    pendingMusicActions += 1;
    musicStatus.textContent = action === "shuffle_playlist"
      ? "starting playlist…"
      : action === "select_playlist"
        ? "starting playlist…"
        : "sending command to music…";
  }

  chrome.runtime.sendMessage({ type: "music-player-action", action, ...details }, (response) => {
    const connectionError = chrome.runtime.lastError;
    if (action === "status" && pendingMusicActions > 0) return;
    if (action !== "status") pendingMusicActions = Math.max(0, pendingMusicActions - 1);
    if (connectionError) {
      musicRequestFailed = true;
      musicStatus.textContent = `music helper connection failed: ${connectionError.message.toLowerCase()}`;
      return;
    }
    if (!response?.ok) {
      musicRequestFailed = true;
      musicStatus.textContent = (response?.error || "music control failed").toLowerCase();
      return;
    }
    musicRequestFailed = false;
    if (response.status) showMusicStatus(response.status);
  });
}

sendMusicAction("status");

document.querySelectorAll("[data-music-action]").forEach((button) => {
  button.addEventListener("click", () => {
    const action = button.dataset.musicAction;
    if (action === "toggle") {
      sendMusicAction(lastMusicStatus?.playing ? "pause" : "play");
    } else if (action === "shuffle_playlist") {
      if (!activePlaylist) {
        musicStatus.textContent = "choose a playlist first";
        return;
      }
      sendMusicAction(action, {
        playlist: activePlaylist.libraryName || activePlaylist.title,
        playlistUrl: activePlaylist.url,
      });
    } else if (action === "toggle_mute") {
      const currentVolume = Number(volumeSlider.value);
      const isMuted = Boolean(lastMusicStatus?.muted) || currentVolume === 0;
      if (isMuted && currentVolume === 0) {
        sendMusicAction("set_volume", { volume: previousNonzeroVolume });
      } else {
        sendMusicAction(action);
      }
    } else {
      sendMusicAction(action);
    }
  });
});

trackSeek.addEventListener("pointerdown", () => { isSeeking = true; });
trackSeek.addEventListener("input", () => {
  isSeeking = true;
  lastTrackPosition = Number(trackSeek.value);
  lastStatusTime = Date.now();
  trackPosition.textContent = formatTrackTime(lastTrackPosition);
  const percent = lastTrackDuration > 0 ? (lastTrackPosition / lastTrackDuration) * 100 : 0;
  trackSeek.style.setProperty("--track-progress", `${percent}%`);
});
trackSeek.addEventListener("change", () => {
  const position = Number(trackSeek.value);
  isSeeking = false;
  sendMusicAction("seek", { position });
});

volumeSlider.addEventListener("input", () => {
  const value = Number(volumeSlider.value);
  rememberNonzeroVolume(value);
  volumeValue.value = String(value);
  volumeValue.textContent = String(value);
  window.clearTimeout(volumeUpdateTimer);
  volumeUpdateTimer = window.setTimeout(() => {
    sendMusicAction("set_volume", { volume: value });
  }, 120);
});

window.setInterval(() => sendMusicAction("status"), 5000);
window.setInterval(refreshTrackProgress, 1000);

setSelectedPlaylist(null);

