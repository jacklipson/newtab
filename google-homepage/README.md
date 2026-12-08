# Image New Tab

A minimal Chrome extension that replaces the new tab page with one centered image on a white background.

## Choose your image

The extension chooses one main image at random each time you open a new tab. Drop PNG, JPG, WebP, or SVG files into `assets/main-images/`; the extension finds them automatically, so you do not need to edit a filename list. The image keeps its proportions, is centered, and is scaled down to fit the window.

## Install in Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Select **Load unpacked**.
4. Choose this project folder.
5. Open a new tab to see the image.

After changing files, select the reload icon on the extension card at `chrome://extensions`.

## Add image link buttons

1. Put each custom button image in `assets/` (for example, `assets/mail.png`).
2. Open `links.js` and add an item inside the `links` array for each button:

```js
{ label: "Mail", url: "https://mail.google.com", image: "assets/mail.png" },
{ label: "Calendar", url: "https://calendar.google.com" },
```

Each button is a clickable link. If you leave out `image`, the button uses the linked website's favicon. Buttons appear in the same top-to-bottom order as the list.


## Apple Music player setup (macOS)

The player controls the Music app on your Mac. The local helper uses Chrome Native Messaging to send the app play, shuffle, pause, skip, and mute commands. It does not need an Apple Music developer token.

1. Reload the extension at `chrome://extensions`.
2. Copy the extension ID shown on its card.
3. In Terminal, from this project folder, run `python3 native-host/install_host.py YOUR_EXTENSION_ID` (replace the placeholder with the copied ID).
4. Reload the extension, open a new tab, and select **Shuffle playlist**.
5. If macOS asks, allow the local helper to control Music.

The first time you use it, make sure the Music app is signed in to your Apple Account and can play the playlist. If you move this extension folder, rerun the installer with its current extension ID.
