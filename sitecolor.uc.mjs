/*
 * Another Zen Load Bar - website color
 *
 * CSS can't see what a page looks like, so this script takes the strongest
 * color from the site's icon and hands it to chrome.css:
 *   :root[loadbar-site-color] { --loadbar-site-color: rgb(...) }
 * Black, white and grey icons have no such color. The attribute is then left
 * off and the bar keeps its normal color.
 *
 * Icons come from the tab or the browser's local icon store. Nothing is
 * requested from the network, and colors are only remembered in memory.
 */

const PREF = "mod.anotherloadbar.matchsite";
const ATTRIBUTE = "loadbar-site-color";
const READY_TOPIC = "browser-delayed-startup-finished";

const ICON_SIZE = 32;
const HUE_BINS = 12;
const MIN_SATURATION = 0.3;
const MIN_BRIGHTNESS = 60;
// Share of the icon's visible pixels that a color must cover to count
const MIN_COVERAGE = 0.04;

const root = document.documentElement;
const colors = new Map(); // host -> "rgb(...)", or null for a colorless icon
let shownHost = null;
let running = false;

const hostOf = (uri) => (uri?.schemeIs("http") || uri?.schemeIs("https") ? uri.host : null);

function strongestColor(pixels) {
  const bins = Array.from({ length: HUE_BINS }, () => ({ r: 0, g: 0, b: 0, weight: 0, count: 0 }));
  let visible = 0;

  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b, a] = pixels.subarray(i, i + 4);
    if (a < 128) continue;
    visible++;

    const max = Math.max(r, g, b);
    const range = max - Math.min(r, g, b);
    const saturation = max ? range / max : 0;
    if (saturation < MIN_SATURATION || max < MIN_BRIGHTNESS) continue;

    let hue; // 0-6
    if (max === r) hue = ((g - b) / range + 6) % 6;
    else if (max === g) hue = (b - r) / range + 2;
    else hue = (r - g) / range + 4;

    // Round so that pure red, green, etc. sit mid-bin instead of on an edge
    const bin = bins[Math.round((hue / 6) * HUE_BINS) % HUE_BINS];
    bin.r += r * saturation;
    bin.g += g * saturation;
    bin.b += b * saturation;
    bin.weight += saturation;
    bin.count++;
  }

  const best = bins.reduce((a, b) => (b.weight > a.weight ? b : a));
  if (!best.count || best.count < visible * MIN_COVERAGE) return null;
  const channel = (sum) => Math.round(sum / best.weight);
  return `rgb(${channel(best.r)}, ${channel(best.g)}, ${channel(best.b)})`;
}

/* Resolves to a color, null (colorless icon) or undefined (unreadable icon) */
async function readIcon(url) {
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
    canvas.width = canvas.height = ICON_SIZE;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0, ICON_SIZE, ICON_SIZE);
    return strongestColor(context.getImageData(0, 0, ICON_SIZE, ICON_SIZE).data);
  } catch {
    return undefined;
  }
}

/* The icon saved from an earlier visit, so the color is there from the start */
async function savedIcon(uri) {
  for (const page of [uri, Services.io.newURI(`${uri.prePath}/`)]) {
    try {
      const icon = await PlacesUtils.favicons.getFaviconForPage(page);
      if (icon) return icon.dataURI.spec;
    } catch {}
  }
  return null;
}

function paint(color) {
  if (color) {
    root.style.setProperty("--loadbar-site-color", color);
    root.setAttribute(ATTRIBUTE, "true");
  } else {
    root.removeAttribute(ATTRIBUTE);
    root.style.removeProperty("--loadbar-site-color");
  }
}

/* Show the color for a page in the selected tab. `icon` is the tab's own icon
   when it is known to belong to that page. */
async function show(uri, icon = null) {
  const host = hostOf(uri);
  if (host && host === shownHost && colors.has(host)) return;
  shownHost = host;
  paint(colors.get(host));
  if (!host || colors.has(host)) return;

  const url = icon || (await savedIcon(uri));
  const color = url ? await readIcon(url) : undefined;
  if (color !== undefined && !colors.has(host)) colors.set(host, color);
  if (running && shownHost === host) paint(colors.get(host));
}

const showSelectedTab = () =>
  show(gBrowser.selectedBrowser.currentURI, gBrowser.getIcon(gBrowser.selectedTab));

/* A page delivered its icon: this is the most current source, so it wins */
async function onTabAttrModified(event) {
  if (!event.detail?.changed?.includes("image")) return;
  const tab = event.target;
  const host = hostOf(tab.linkedBrowser?.currentURI);
  const icon = gBrowser.getIcon(tab);
  if (!host || !icon) return;

  const color = await readIcon(icon);
  if (color === undefined || !running) return;
  colors.set(host, color);
  if (shownHost === host) paint(color);
}

const progressListener = {
  // Load started: the address is known before the page has answered
  onStateChange(browser, webProgress, request, flags) {
    const { STATE_START, STATE_IS_NETWORK } = Ci.nsIWebProgressListener;
    if (!(flags & STATE_START) || !(flags & STATE_IS_NETWORK)) return;
    if (!webProgress.isTopLevel || browser !== gBrowser.selectedBrowser) return;
    if (request instanceof Ci.nsIChannel) show(request.URI);
  },
  // Page answered, possibly from another address after a redirect
  onLocationChange(browser, webProgress, request, location) {
    if (webProgress.isTopLevel && browser === gBrowser.selectedBrowser) show(location);
  },
};

function start() {
  if (running) return;
  running = true;
  gBrowser.addTabsProgressListener(progressListener);
  gBrowser.tabContainer.addEventListener("TabSelect", showSelectedTab);
  gBrowser.tabContainer.addEventListener("TabAttrModified", onTabAttrModified);
  showSelectedTab();
}

function stop() {
  if (!running) return;
  running = false;
  gBrowser.removeTabsProgressListener(progressListener);
  gBrowser.tabContainer.removeEventListener("TabSelect", showSelectedTab);
  gBrowser.tabContainer.removeEventListener("TabAttrModified", onTabAttrModified);
  shownHost = null;
  colors.clear();
  paint(null);
}

const applyPref = () => (Services.prefs.getBoolPref(PREF, false) ? start() : stop());

function init() {
  Services.prefs.addObserver(PREF, applyPref);
  applyPref();
}

function onWindowReady(subject) {
  if (subject !== window) return;
  Services.obs.removeObserver(onWindowReady, READY_TOPIC);
  init();
}

let waiting = false;
if (window.gBrowserInit?.delayedStartupFinished) {
  init();
} else {
  waiting = true;
  Services.obs.addObserver(onWindowReady, READY_TOPIC);
}

function destroy() {
  if (waiting) {
    try {
      Services.obs.removeObserver(onWindowReady, READY_TOPIC);
    } catch {} // already removed once the window was ready
  }
  Services.prefs.removeObserver(PREF, applyPref);
  stop();
}

// Sine calls this when the mod is updated, disabled or removed
if (window.addUnloadListener) {
  window.addUnloadListener(destroy);
} else {
  window.addEventListener("unload", destroy, { once: true });
}
