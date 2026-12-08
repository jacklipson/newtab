# Image New Tab

A minimal Chrome extension that replaces the new tab page with one centered image on a white background.

## Choose your image

Replace `assets/image.svg` with your own image. You can use PNG, JPG, WebP, or SVG. If you use a different filename or extension, update the `src` in `newtab.html` to match.

The image keeps its proportions and is scaled down to fit the window. It is centered and will not be enlarged beyond its original size.

## Install in Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Select **Load unpacked**.
4. Choose this project folder.
5. Open a new tab to see the image.

After changing files, select the reload icon on the extension card at `chrome://extensions`.
