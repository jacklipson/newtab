// Add one item for each button. Put custom images in the assets folder.
// Leave out image (or set it to an empty string) to use the website's favicon.
// Example:
// { label: "Mail", url: "https://mail.google.com", image: "assets/mail.png" },
// { label: "Calendar", url: "https://calendar.google.com" },
const links = [
  { label: "calendar", url: "https://calendar.google.com", image: "assets/calendar.png", flavor: "calendar" },
  { label: "mail", url: "https://mail.google.com", image: "assets/mail.png", flavor: "ye-olde to-do list" },
  { label: "drive", url: "https://drive.google.com/drive/u/0/my-drive", image: "assets/drive.png", flavor: "drive" },
  { label: "morsle", url: "https://morsle.fun", image: "assets/morsle.png", flavor: "morsle!" },
  { label: "jack's site", url: "https://jacklipson.github.io/", image: "https://jacklipson.github.io/assets/favicon.png", flavor: "my page :)" },
  { label: "letterboxd", url: "https://letterboxd.com/", flavor: "letterboxd" }
];

const nav = document.querySelector("#image-links");

for (const link of links) {
  const destination = new URL(link.url);
  const label = link.label || destination.hostname;
  const favicon = `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(link.url)}&sz=128`;

  const button = document.createElement("a");
  button.className = "image-link";
  button.href = link.url;
  button.setAttribute("aria-label", label);
  button.dataset.flavor = link.flavor || label;

  const image = document.createElement("img");
  image.src = link.image || favicon;
  image.alt = "";
  image.loading = "lazy";

  const fallback = document.createElement("span");
  fallback.className = "image-link-fallback";
  fallback.textContent = label.charAt(0).toUpperCase();
  fallback.setAttribute("aria-hidden", "true");
  fallback.hidden = true;

  image.addEventListener("error", () => {
    if (image.src !== favicon) {
      image.src = favicon;
    } else {
      image.hidden = true;
      fallback.hidden = false;
    }
  });

  button.append(image, fallback);
  const flavor = document.createElement("span");
  flavor.className = "link-flavor";
  flavor.textContent = button.dataset.flavor;
  flavor.setAttribute("aria-hidden", "true");
  button.append(flavor);
  nav.append(button);
}


// Keep the link stack halfway across the gap beside the main image.
const heroImage = document.querySelector(".hero-image");

function positionLinks() {
  if (!heroImage.complete || heroImage.naturalWidth === 0) return;
  nav.classList.remove("image-links--bottom");

  const imageBounds = heroImage.getBoundingClientRect();
  const gapMidpointFromRight = (window.innerWidth - imageBounds.right) / 2;
  const rightOffset = Math.max(0, gapMidpointFromRight - nav.getBoundingClientRect().width / 2);
  nav.style.right = `${rightOffset}px`;

  const linksBounds = nav.getBoundingClientRect();
  const overlapsImage = linksBounds.left < imageBounds.right &&
    linksBounds.right > imageBounds.left &&
    linksBounds.top < imageBounds.bottom &&
    linksBounds.bottom > imageBounds.top;

  if (overlapsImage) {
    nav.style.right = "";
    nav.classList.add("image-links--bottom");
  }
  nav.classList.add("is-positioned");
}

window.addEventListener("resize", positionLinks);
heroImage.addEventListener("load", positionLinks);
window.repositionImageLinks = positionLinks;
positionLinks();
