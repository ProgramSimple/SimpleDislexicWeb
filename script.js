"use strict";

/* ---------- Downloads ---------- */

const LATEST_RELEASE_API = "https://api.github.com/repos/ProgramSimple/SimpleDislexic/releases/latest";

// How to recognise each installer in a release, whatever its version number is.
const ASSET_PATTERNS = {
  exe: /setup\.exe$/i,
  deb: /amd64\.deb$/i,
  rpm: /x86_64\.rpm$/i,
};

const dialog = document.getElementById("downloads");
const downloadStatus = document.getElementById("download-status");
const downloadOptions = [...dialog.querySelectorAll("[data-asset]")];
let releaseRequest = null;
let checking = false;

// Every option in the page already links straight to a file, so if anything here
// fails, the buttons still download that version.
async function loadLatestRelease() {
  downloadStatus.textContent = "Checking for the latest version…";
  try {
    const response = await fetch(LATEST_RELEASE_API, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    const release = await response.json();
    const version = release.tag_name.replace(/^v/, "");

    for (const option of downloadOptions) {
      const pattern = ASSET_PATTERNS[option.dataset.asset];
      const asset = release.assets.find((file) => pattern.test(file.name));
      if (!asset) continue; // not in this release: keep the version we have
      option.href = asset.browser_download_url;
      option.querySelector("[data-info]").textContent = `version ${version}, ${Math.round(asset.size / 1e6)} MB`;
    }
    downloadStatus.textContent = `Latest version: ${version}`;
  } catch {
    releaseRequest = null; // try again the next time the window opens
    downloadStatus.textContent = "Could not check for a newer version. You can still download the version shown below.";
  } finally {
    checking = false;
  }
}

// GitHub limits how often one network can ask, so only ask when someone is
// about to download, and only once.
function prepareDownloads() {
  if (releaseRequest) return;
  checking = true;
  releaseRequest = loadLatestRelease();
}

function openDownloads(event) {
  event.preventDefault();
  prepareDownloads();
  dialog.showModal();
}

for (const button of document.querySelectorAll("[data-download]")) {
  button.addEventListener("pointerenter", prepareDownloads);
  button.addEventListener("click", openDownloads);
}

// A click before GitHub has answered waits for the answer, so it gets the newest file.
for (const option of downloadOptions) {
  option.addEventListener("click", async (event) => {
    if (!checking) return;
    event.preventDefault();
    await releaseRequest;
    location.assign(option.href);
  });
}

dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close(); // a click outside the window
});

/* ---------- Feature slideshow ---------- */

const track = document.getElementById("slides");
const slides = [...track.children];
const controls = document.querySelector(".controls");
const dotsBox = controls.querySelector(".dots");
const stepButtons = [...controls.querySelectorAll("[data-step]")];
const slideStatus = document.getElementById("slide-status");
let current = 0;

const dots = slides.map((slide, index) => {
  const dot = document.createElement("button");
  dot.type = "button";
  dot.setAttribute("aria-label", `${index + 1}. ${slide.querySelector("h3").textContent}`);
  dot.addEventListener("click", () => goTo(index));
  dotsBox.append(dot);
  return dot;
});

function showCurrent() {
  dots.forEach((dot, index) => dot.setAttribute("aria-current", String(index === current)));
  for (const button of stepButtons) {
    const target = current + Number(button.dataset.step);
    button.disabled = target < 0 || target >= slides.length;
  }
  // Links on slides that are out of view should not catch the Tab key.
  slides.forEach((slide, index) => {
    for (const link of slide.querySelectorAll("a")) link.tabIndex = index === current ? 0 : -1;
  });
}

function setCurrent(index) {
  if (index === current) return;
  const hadFocus = document.activeElement;
  current = index;
  showCurrent();
  slideStatus.textContent = `${index + 1} of ${slides.length}: ${slides[index].querySelector("h3").textContent}`;
  // Reaching the first or last slide disables an arrow; keep keyboard focus nearby.
  if (hadFocus instanceof HTMLButtonElement && hadFocus.disabled) {
    stepButtons.find((button) => !button.disabled).focus();
  }
}

function goTo(index) {
  const target = Math.max(0, Math.min(slides.length - 1, index));
  setCurrent(target);
  track.scrollTo({ left: target * track.clientWidth });
}

for (const button of stepButtons) {
  button.addEventListener("click", () => goTo(current + Number(button.dataset.step)));
}

// After a swipe, work out which slide it stopped on.
let settleTimer;
track.addEventListener("scroll", () => {
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => setCurrent(Math.round(track.scrollLeft / track.clientWidth)), 120);
}, { passive: true });

// The arrow keys work whenever most of the slideshow is on screen.
let slideshowVisible = false;
new IntersectionObserver(([entry]) => {
  slideshowVisible = entry.isIntersecting;
}, { threshold: 0.5 }).observe(track);

document.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (dialog.open || !(slideshowVisible || track.contains(document.activeElement))) return;
  event.preventDefault();
  goTo(current + (event.key === "ArrowRight" ? 1 : -1));
});

showCurrent();
controls.hidden = false;
