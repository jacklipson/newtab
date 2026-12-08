const musicHostName = "com.jacklipson.applemusicbridge";
const musicActions = new Set([
  "status",
  "select_playlist",
  "shuffle_playlist",
  "play",
  "pause",
  "next",
  "previous",
  "seek",
  "toggle_mute",
  "set_volume",
]);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "get-playlist-artwork") {
    const expectedPage = chrome.runtime.getURL("newtab.html");
    let playlistUrl;
    try {
      playlistUrl = new URL(message.url);
    } catch {
      sendResponse({ ok: false, error: "Invalid playlist URL." });
      return;
    }
    if (!sender.url?.startsWith(expectedPage) || playlistUrl.origin !== "https://music.apple.com" || !/\/[a-z]{2}\/playlist\//i.test(playlistUrl.pathname)) {
      sendResponse({ ok: false, error: "Artwork can only be loaded for Apple Music playlists." });
      return;
    }

    fetch(playlistUrl.href, { credentials: "omit" })
      .then((response) => {
        if (!response.ok) throw new Error(`Apple Music returned ${response.status}.`);
        return response.text();
      })
      .then((html) => {
        const tags = [...html.matchAll(/<meta\b[^>]*>/gi)].map(([tag]) => tag);
        const imageTag = tags.find((tag) => /property=["']og:image["']/i.test(tag)) ||
          tags.find((tag) => /name=["']twitter:image["']/i.test(tag));
        const content = imageTag?.match(/content=["']([^"']+)["']/i)?.[1]?.replaceAll("&amp;", "&");
        if (!content) throw new Error("No playlist cover found on the public Apple Music page.");
        const imageUrl = new URL(content, playlistUrl);
        if (imageUrl.protocol !== "https:" || !imageUrl.hostname.endsWith(".mzstatic.com")) {
          throw new Error("Apple Music returned an unsupported artwork URL.");
        }
        // Apple’s page metadata often points to a wide social-preview crop.
        // Request a large square rendition of the same original artwork instead.
        imageUrl.pathname = imageUrl.pathname.replace(
          /\/\d+x\d+[a-z]{2}(?:-\d+)?\.(jpe?g|png|webp)$/i,
          "/1000x1000bb.$1",
        );
        sendResponse({ ok: true, imageUrl: imageUrl.href });
      })
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message?.type !== "music-player-action") return;

  const expectedPage = chrome.runtime.getURL("newtab.html");
  if (!sender.url?.startsWith(expectedPage)) {
    sendResponse({ ok: false, error: "Music controls can only be used from the new tab page." });
    return;
  }

  if (!musicActions.has(message.action)) {
    sendResponse({ ok: false, error: "Unknown Music control action." });
    return;
  }

  const nativeMessage = { action: message.action };
  if (message.action === "set_volume") nativeMessage.volume = message.volume;
  if (message.action === "seek") nativeMessage.position = message.position;
  if (message.action === "select_playlist" || message.action === "shuffle_playlist") {
    nativeMessage.playlist = message.playlist;
  }

  chrome.runtime.sendNativeMessage(musicHostName, nativeMessage, (response) => {
    const error = chrome.runtime.lastError;
    if (error) {
      sendResponse({ ok: false, error: error.message });
      return;
    }
    sendResponse(response || { ok: false, error: "The Music helper returned no response." });
  });

  return true;
});
