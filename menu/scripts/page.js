// The whole page: some things move once you reach them, the top bar shows where you are, and jumps arrive where they should.

// ---------- In view ----------
// The arrow at the 1, the rising heat and the two chopsticks at the end of the page only move while you can see them.

const inView = new IntersectionObserver((entries) => {
  entries.forEach(({ target, isIntersecting }) => target.classList.toggle("in-view", isIntersecting));
}, { rootMargin: "0px 0px -60px 0px" });      // not before they are clear of the lower edge

document.querySelectorAll(".drawing, .cutaway, .laid").forEach((element) => inView.observe(element));

// ---------- Top bar: a line under the section you are in ----------
// That is the one you just tapped, or else the one at the middle of the screen. A large screen held upright needs the tap:
// the page ends before its last section gets to the middle.

const places = [...document.querySelectorAll(".bar nav a")].map((link) => ({ link, part: document.querySelector(link.hash) }));

const whereYouAre = new IntersectionObserver((entries) => {
  entries.forEach(({ target, isIntersecting }) => {
    places.find(({ part }) => part === target).inMiddle = isIntersecting;
  });
  markPlace();
}, { rootMargin: "-50% 0px -49% 0px" });      // only what crosses the middle

places.forEach(({ part }) => whereYouAre.observe(part));

function markPlace() {
  const here = places.find(({ part }) => part.contains(goal)) ?? places.find(({ inMiddle }) => inMiddle);
  places.forEach((place) => place.link.classList.toggle("here", place === here));
}

// ---------- Jumps ----------
// Safari's own buttons come and go as the page moves, and push it off by their height.
// So remember where a jump is going, and go there again if that happens within a second.

let goal = null;
let goalTimer;

function remember(place) {
  goal = place;
  clearTimeout(goalTimer);
  goalTimer = setTimeout(arrive, 1000);
  markPlace();
}

// A jump leaves its name in the address, such as "#visit". Take it out again, or the next refresh would first go there,
// through the whole page. The browser still remembers it (as "history.state"), because after a refresh, cook.js wants to
// know which kind of ramen the link was for.
function arrive() {
  goal = null;
  root.classList.remove("jumping");
  if (location.hash) history.replaceState(location.hash, "", location.href.split("#")[0]);
}

window.addEventListener("touchstart", () => { goal = null; });      // you are scrolling yourself

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", () => {
    root.classList.add("jumping");      // the page glides there
    remember(document.querySelector(link.hash));
  });
});

// The page was opened with a link straight to a section, such as ".../#visit"
remember(document.getElementById(location.hash.slice(1)));

// ---------- A phone turned sideways, or a folding phone opened ----------
// The layout changes, so what you were reading has to come back to its place below the top bar. We note it all the time
// while you scroll. Once we hear of the change it is too late: Safari has already put the page where it was the last time
// the phone was held that way, often at the very top. And it can move the page once more right after we have corrected it,
// so we keep it in place for half a second.

const PARTS = ".hero, .hero p, summary, .cat[open] .panel :is(tr, li, p), .cook :is(h2, h3, li, .machine, .cutaway), .visit :is(h2, p, .map)";
let reading = null;      // of all these, the one that begins nearest to the top bar
let hidden;              // how much of it is behind the top bar, as a share of its height
let pageWidth = root.clientWidth;
let nextNote = null;
let keeping = null;

window.addEventListener("click", noteSoon);
window.addEventListener("scroll", () => {
  if (keeping) bringBack();
  noteSoon();
});

// Ten times a second is enough
function noteSoon() {
  nextNote ??= setTimeout(noteWhatYouRead, 100);
}

function noteWhatYouRead() {
  nextNote = null;
  if (root.clientWidth !== pageWidth) return;                                // Safari has just moved the page, see above
  if (keeping || root.classList.contains("recolor")) return noteSoon();      // or a section is still opening or closing
  const inUse = [...document.querySelectorAll(PARTS)].filter((part) => part.getClientRects().length > 0);
  const away = (part) => Math.abs(topOf(part) - underBar());
  reading = inUse.reduce((nearest, part) => away(part) < away(nearest) ? part : nearest);
  hidden = (underBar() - topOf(reading)) / reading.offsetHeight;
}

window.addEventListener("resize", () => {
  requestAnimationFrame(() => {      // right before the next picture, when menu.js has set up the other layout
    const otherLayout = root.clientWidth !== pageWidth;      // Safari's own buttons only change the height
    pageWidth = root.clientWidth;
    if (goal) goal.scrollIntoView();
    else if (reading && otherLayout) keepPlace();
  });
});

function keepPlace() {
  bringBack();
  clearTimeout(keeping);
  keeping = setTimeout(stopKeeping, 500);
}

function bringBack() {
  const place = underBar() - hidden * reading.offsetHeight;
  const away = topOf(reading) - place;
  if (Math.abs(away) > 1) window.scrollBy({ top: away, behavior: "instant" });
}

function stopKeeping() {
  clearTimeout(keeping);
  keeping = null;
}

["pointerdown", "wheel", "keydown"].forEach((type) => window.addEventListener(type, stopKeeping, { passive: true }));      // you scroll yourself
