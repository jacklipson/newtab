const playlistPanel = document.querySelector("#playlist-panel");
const playlistNav = document.querySelector("#playlist-links");

for (const playlist of playlists) {
  let appleMusicUrl;
  try {
    appleMusicUrl = new URL(playlist.url);
  } catch {
    continue;
  }
  if (appleMusicUrl.protocol !== "https:" || appleMusicUrl.hostname !== "music.apple.com") continue;

  const link = document.createElement("a");
  link.className = "image-link playlist-link";
  link.href = appleMusicUrl.href;
  link.setAttribute("aria-label", playlist.title);
  link.addEventListener("click", (event) => {
    event.preventDefault();
    window.selectMusicPlaylist(playlist);
  });

  const image = document.createElement("img");
  image.alt = "";
  image.loading = "lazy";

  const fallback = document.createElement("span");
  fallback.className = "image-link-fallback";
  fallback.textContent = playlist.title.charAt(0);
  fallback.setAttribute("aria-hidden", "true");
  fallback.hidden = true;

  image.addEventListener("error", () => {
    image.hidden = true;
    fallback.hidden = false;
  });

  link.append(image, fallback);
  playlistNav.append(link);

  chrome.runtime.sendMessage(
    { type: "get-playlist-artwork", url: appleMusicUrl.href },
    (response) => {
      if (chrome.runtime.lastError || !response?.ok || !response.imageUrl) {
        image.hidden = true;
        fallback.hidden = false;
        playlist.artworkUrl = "";
        window.updateSelectedPlaylistArtwork?.(playlist, playlist.artworkUrl);
        return;
      }
      image.hidden = false;
      fallback.hidden = true;
      image.src = response.imageUrl;
      image.classList.toggle("is-generated-artwork", new URL(response.imageUrl).pathname.includes("/gen/"));
      playlist.artworkUrl = response.imageUrl;
      window.updateSelectedPlaylistArtwork?.(playlist, response.imageUrl);
    },
  );
}

function positionPlaylistPanel() {
  const heroImage = document.querySelector(".hero-image");
  if (!heroImage.complete || heroImage.naturalWidth === 0) return;
  const imageBounds = heroImage.getBoundingClientRect();
  const panelWidth = playlistPanel.getBoundingClientRect().width;
  const leftOffset = Math.max(8, (imageBounds.left - panelWidth) / 2);
  const panelHeight = playlistPanel.getBoundingClientRect().height;
  playlistPanel.style.left = `${leftOffset}px`;
  playlistPanel.style.top = `${Math.max(12, (window.innerHeight - panelHeight) / 2)}px`;
  playlistPanel.classList.add("is-positioned");
}

window.addEventListener("resize", positionPlaylistPanel);
document.querySelector(".hero-image").addEventListener("load", positionPlaylistPanel);
positionPlaylistPanel();
