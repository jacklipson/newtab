// Main images go in assets/main-images/. The page chooses one at random per new tab.
const randomMainImage = document.querySelector(".hero-image");
const fallbackMainImages = [
  "assets/main-images/image-1.jpeg",
  "assets/main-images/image-2.jpeg",
  "assets/main-images/image-3.jpeg",
  "assets/main-images/image-4.jpg",
];

// Add custom hover text for any main image by filename.
// Example: "image-1.jpeg": "your custom text here."
const mainImageFlavorText = {
  "image-1.jpeg": "casa malaparte, capri",
  "image-2.jpeg": "new yorker's editors office",
  "image-3.jpeg": "steve jobs at desk",
  "image-4.jpg": "tiny jack",
  "image-5.jpeg": "elliott erwitt • the louvre • 1967",
  "image-6.jpg": "amy and jack",
  "image-7.jpg": "amy and jack in sea ranch",
  "image-8.jpg": "zob <3",
  "image-9.jpg": "mike and jack",
  "image-10.jpg": "amy and mike and jack in desert (co?)",
};

function readDirectory(directory) {
  return new Promise((resolve) => {
    const reader = directory.createReader();
    const entries = [];

    function readBatch() {
      reader.readEntries((batch) => {
        if (batch.length === 0) {
          resolve(entries);
          return;
        }
        entries.push(...batch);
        readBatch();
      }, () => resolve(entries));
    }

    readBatch();
  });
}

async function findMainImages() {
  try {
    const packageDirectory = await chrome.runtime.getPackageDirectoryEntry();
    const imageDirectory = await new Promise((resolve, reject) => {
      packageDirectory.getDirectory("assets/main-images", { create: false }, resolve, reject);
    });
    const entries = await readDirectory(imageDirectory);
    const imagePaths = entries
      .filter((entry) => entry.isFile && /\.(png|jpe?g|webp|svg)$/i.test(entry.name))
      .map((entry) => `assets/main-images/${entry.name}`)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    return imagePaths.length > 0 ? imagePaths : fallbackMainImages;
  } catch {
    return fallbackMainImages;
  }
}

function getReferenceDimensions() {
  return new Promise((resolve) => {
    const referenceImage = new Image();
    referenceImage.onload = () => resolve({
      width: referenceImage.naturalWidth,
      height: referenceImage.naturalHeight,
    });
    referenceImage.onerror = () => resolve(null);
    referenceImage.src = chrome.runtime.getURL("assets/main-images/image-1.jpeg");
  });
}

Promise.all([findMainImages(), getReferenceDimensions()]).then(([images, dimensions]) => {
  if (images.length === 0) return;

  if (dimensions) {
    randomMainImage.style.width = `${dimensions.width}px`;
    randomMainImage.style.height = `${dimensions.height}px`;
  }

  const randomIndex = Math.floor(Math.random() * images.length);
  const selectedImage = images[randomIndex];
  const selectedFilename = selectedImage.split("/").pop();
  const customFlavorText = mainImageFlavorText[selectedFilename]?.trim();
  if (customFlavorText) {
    document.querySelector("#main-flavor").textContent = customFlavorText;
  }
  randomMainImage.addEventListener("load", () => {
    randomMainImage.classList.add("is-loaded");
  }, { once: true });
  randomMainImage.src = selectedImage;
});
