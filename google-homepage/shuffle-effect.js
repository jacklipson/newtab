const shuffleButton = document.querySelector("#shuffle-play");
let noiseCanvas = null;
let noiseContext = null;
let noiseTimer = null;
let removeCanvasTimer = null;
let pointerInside = false;
let buttonHasFocus = false;
let dismissed = false;

function makeNoiseLayer(width, height) {
  const layer = document.createElement("canvas");
  layer.width = width;
  layer.height = height;
  const context = layer.getContext("2d");
  const pixels = context.createImageData(width, height);

  for (let index = 0; index < pixels.data.length; index += 4) {
    const shade = Math.floor(Math.random() * 256);
    pixels.data[index] = shade;
    pixels.data[index + 1] = shade;
    pixels.data[index + 2] = shade;
    pixels.data[index + 3] = 255;
  }

  context.putImageData(pixels, 0, 0);
  return layer;
}

function drawFractalNoise() {
  const pixelRatio = 1;
  const width = Math.max(1, Math.round((shuffleButton.clientWidth - 2) * pixelRatio));
  const height = Math.max(1, Math.round((shuffleButton.clientHeight - 2) * pixelRatio));
  if (noiseCanvas.width !== width || noiseCanvas.height !== height) {
    noiseCanvas.width = width;
    noiseCanvas.height = height;
  }

  noiseContext.clearRect(0, 0, width, height);
  noiseContext.globalCompositeOperation = "lighter";
  noiseContext.imageSmoothingEnabled = false;

  const layers = [
    [3, 2, 0.16, 0.30], [6, 3, 0.14, 0.27], [12, 6, 0.12, 0.24],
    [24, 10, 0.10, 0.22], [48, 18, 0.08, 0.20], [96, 30, 0.07, 0.18],
  ];
  for (const [baseWidth, baseHeight, minWeight, maxWeight] of layers) {
    const scale = 0.65 + Math.random() * 0.8;
    const gridWidth = Math.max(1, Math.round(baseWidth * scale));
    const gridHeight = Math.max(1, Math.round(baseHeight * scale));
    const weight = minWeight + Math.random() * (maxWeight - minWeight);
    noiseContext.globalAlpha = weight;
    noiseContext.drawImage(makeNoiseLayer(gridWidth, gridHeight), 0, 0, width, height);
  }
  noiseCanvas.style.setProperty("--noise-opacity", (0.38 + Math.random() * 0.42).toFixed(2));
  noiseContext.globalAlpha = 1;
  noiseContext.globalCompositeOperation = "source-over";

  noiseTimer = window.setTimeout(drawFractalNoise, 180 + Math.random() * 420);
}

function startShuffleHover() {
  if (dismissed || shuffleButton.classList.contains("is-noisy")) return;
  window.clearTimeout(removeCanvasTimer);
  if (!noiseCanvas) {
    noiseCanvas = document.createElement("canvas");
    noiseCanvas.className = "shuffle-noise";
    noiseCanvas.setAttribute("aria-hidden", "true");
    noiseContext = noiseCanvas.getContext("2d");
    shuffleButton.append(noiseCanvas);
  }
  shuffleButton.classList.add("is-noisy");
  if (noiseContext) drawFractalNoise();
}

function stopShuffleHover() {
  shuffleButton.classList.remove("is-noisy");
  window.clearTimeout(noiseTimer);
  removeCanvasTimer = window.setTimeout(() => {
    noiseCanvas?.remove();
    noiseCanvas = null;
    noiseContext = null;
  }, 1200);
}

shuffleButton.addEventListener("pointerenter", () => {
  pointerInside = true;
  dismissed = false;
  shuffleButton.classList.remove("is-dismissed");
  startShuffleHover();
});
shuffleButton.addEventListener("pointerleave", () => {
  pointerInside = false;
  stopShuffleHover();
  dismissed = false;
  shuffleButton.classList.remove("is-dismissed");
});
shuffleButton.addEventListener("focus", () => {
  buttonHasFocus = true;
  startShuffleHover();
});
shuffleButton.addEventListener("blur", () => {
  buttonHasFocus = false;
  if (!pointerInside) stopShuffleHover();
  dismissed = false;
  if (!pointerInside) shuffleButton.classList.remove("is-dismissed");
});
shuffleButton.addEventListener("click", () => {
  dismissed = true;
  shuffleButton.classList.add("is-dismissed");
  stopShuffleHover();
});
