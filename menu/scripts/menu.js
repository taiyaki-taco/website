// The menu: its sections open and close softly, the chopsticks hold whatever you point at, and on phones the title of a
// section comes along while you go through its list. Several sections can be open at the same time.
// Without this file, the sections still open and close.

const menu = document.querySelector(".menu");
const sections = [...menu.querySelectorAll(".cat")];
const serve = document.querySelector(".serve");                   // the large chopsticks
const wide = matchMedia("(min-width: 760px)");                    // same width as in the styles

const titleOf = (section) => section.querySelector("summary");
const nameOf = (section) => section.querySelector("h3");
const wordsOf = (section) => section.querySelector(".hint");      // the few words under the name
const pairOf = (section) => section.querySelector(".pair");       // the chopsticks at the title, with their picture
const listOf = (section) => section.querySelector(".panel");

// Where things are on the screen
const topOf = (element) => element.getBoundingClientRect().top;
const bottomOf = (element) => element.getBoundingClientRect().bottom;
const underBar = () => bottomOf(document.querySelector(".bar"));

// ---------- Motion ----------
// The browser puts things in their new place at once. Then we let them glide there from where they were. Only
// "transform" and "opacity" change on the way: the graphics chip does that by itself, so it is smooth on slow phones too.
// How fast and how soft is set at the top of styles/page.css: --pace, --swap and --glide.

const root = document.documentElement;
const settings = getComputedStyle(root);
const lessMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const milliseconds = (name) => lessMotion ? 0 : parseFloat(settings.getPropertyValue(name)) * 1000;
const PACE = milliseconds("--pace");
const SWAP = milliseconds("--swap");
const GLIDE = settings.getPropertyValue("--glide");

const moving = new Map();      // everything on its way, and its movement
const lowerBy = (distance) => ({ transform: `translateY(${distance}px)` });

// Without "to", a movement ends where the styles put the element
function glide(element, from, to = {}, duration = PACE) {
  halt(element);
  const movement = element.animate([from, to], { duration, easing: GLIDE });
  movement.pause();
  moving.set(element, movement);
  startTogether();
}

// The first picture after a tap can take a slow phone a while. Everything waits in its old place until that picture is on
// the screen, and then it all starts together. Otherwise the beginning would be skipped.
let waiting;

function startTogether() {
  cancelAnimationFrame(waiting);
  waiting = requestAnimationFrame(() => {      // right before the first picture
    waiting = requestAnimationFrame(() => {      // right before the second one
      moving.forEach((movement) => { if (movement.playState === "paused") movement.play(); });
      root.classList.toggle("fade", root.classList.contains("recolor"));      // the page's color too, if it is changing
    });
  });
}

function halt(element) {
  moving.get(element)?.cancel();
  moving.delete(element);
}

// ---------- The section you used last ----------
// The page has its color ("current" in styles/flavors.css). While the color changes, the old one lies on top of the new one
// and fades away: see "Page color" in styles/page.css.

let opened = [];      // the open sections, the one you used last at the end
const current = () => opened[opened.length - 1];

function use(section, open = true) {
  const color = colorInSight();
  opened = opened.filter((each) => each !== section);
  if (open) opened.push(section);
  sections.forEach((each) => each.classList.toggle("current", each === current()));
  root.style.setProperty("--old", `rgb(${color})`);
  root.classList.add("recolor");
  root.classList.remove("fade");
  glide(root, {});      // moves nothing: it is the clock that says when everything has arrived
  moving.get(root).onfinish = tidyUp;
}

const newColor = getComputedStyle(document.body, "::before");
const oldColor = getComputedStyle(document.body, "::after");

// The color you see right now: halfway through a change, that is a mix of the two
function colorInSight() {
  const numbers = (color) => color.match(/[\d.]+/g).map(Number);
  const color = numbers(newColor.backgroundColor);
  if (!root.classList.contains("recolor")) return color;
  const old = numbers(oldColor.backgroundColor);
  return color.map((value, i) => value + (old[i] - value) * oldColor.opacity);
}

// ---------- Chopsticks ----------
// They hold whatever you point at in the menu: a section, a row, or a price (its row and its cup size).
// Every section, row and column heading in index.html can say what it wants in data-art (which drawing),
// data-flavor (its color, see styles/flavors.css) and data-size.

// On wide screens, the large pair holds everything. On phones, every open section has a pair of its own, and the large one
// keeps its taiyaki, because a tall cup would cover the introduction.
const pairFor = (section) => wide.matches ? serve : pairOf(section);

const TAIYAKI = { art: "taiyaki" };      // held while the menu is closed
const swaps = new Map();                 // pairs that are letting go of one thing to pick up the next, and their timers

function pickUp(pair, item, hidden = false) {
  const sameDrawing = pair.querySelector(".food use").getAttribute("href") === `#art-${item.art}`;
  if (sameDrawing || hidden) {
    hold(pair, item);                    // only its color and size change, or nobody can see it: just swap it
  } else {
    clearTimeout(swaps.get(pair));
    pair.classList.add("open");          // let go
    swaps.set(pair, setTimeout(hold, SWAP, pair, item));      // and pick up the next thing
  }
}

function hold(pair, item) {
  clearTimeout(swaps.get(pair));
  const food = pair.querySelector(".food");
  const drawing = food.firstElementChild;
  drawing.setAttribute("href", `#art-${item.art}`);
  pair.dataset.flavor = item.flavor ?? "";
  pair.dataset.size = item.size ?? "";
  pair.style.setProperty("--low", lowestPoint(food, drawing));
  pair.classList.remove("open");
}

// How far down a drawing goes, for a picture that is 150 wide. The chopsticks at a title reach down until it ends right
// above the list ("--down" in styles/menu.css).
function lowestPoint(food, drawing) {
  const picture = food.viewBox.baseVal;
  const { y, height } = drawing.getBBox();
  return (y + height - picture.y) / picture.width * 150;
}

// What the menu asks for at one spot. The section goes first, then the row and the column, which can change it.
function itemAt(target) {
  const row = target.closest("tbody tr, li, p [data-flavor]");
  if (!row) return null;
  const cell = target.closest("td:not(.none)");
  const column = cell && cell.closest("table").tHead.rows[0].cells[cell.cellIndex];
  const section = row.closest(".cat");
  return { section, row, item: { ...section.dataset, ...row.dataset, ...column?.dataset } };
}

// The row that a pair holds is marked with "on", so that the pair can come back to it. After a tap, it also has a highlight
// ("The item you point at" in styles/menu.css). The large pair takes care of the whole menu, a small one of its section.
const markIn = (area) => area.querySelector(".on");

function mark(row) {
  markIn(wide.matches ? menu : row.closest(".cat"))?.classList.remove("on");
  row.classList.add("on");
}

// What a pair holds while you don't point at anything: the marked row, or else a section's own drawing
const itemOf = (section) => markIn(section) ? itemAt(markIn(section)).item : section.dataset;
const largeItem = () => markIn(menu) ? itemAt(markIn(menu)).item : current()?.dataset ?? TAIYAKI;

function point(event) {
  const spot = itemAt(event.target);
  if (!spot) return;
  const { section, row, item } = spot;
  mark(row);
  pickUp(pairFor(section), item, !wide.matches && !inSight(section));
  if (event.type !== "click") return;
  if (section !== current()) use(section);
  if (!wide.matches) comeAlong(section, row);
}

// A section has just opened or closed: nothing in it is picked, and the chopsticks hold its own drawing
function startAfresh(section) {
  markIn(wide.matches && section.open ? menu : section)?.classList.remove("on");
  if (wide.matches) pickUp(serve, largeItem());
  else if (section.open) hold(pairOf(section), section.dataset);      // they are still a V, so there is nothing to let go of
}

sections.forEach((section) => {
  const title = titleOf(section);
  const list = listOf(section);

  title.addEventListener("click", (event) => {
    event.preventDefault();      // open it here, instead of leaving it to the browser
    toggle(section);
    startAfresh(section);
  });

  // The browser can open a section by itself, because its search found something in there
  section.addEventListener("toggle", () => {
    if (section.open === opened.includes(section)) return;
    use(section, section.open);
    if (section.open && !wide.matches) makeRoom(section);
    startAfresh(section);
  });

  // Wide screens: the large pair shows what is in a section before you open it
  const preview = () => { if (wide.matches) pickUp(serve, section.dataset); };
  const back = () => { if (wide.matches) pickUp(serve, largeItem()); };
  title.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") preview(); });
  title.addEventListener("focus", preview);
  title.addEventListener("pointerleave", back);
  title.addEventListener("blur", back);

  list.addEventListener("pointerover", (event) => { if (event.pointerType === "mouse") point(event); });
  list.addEventListener("click", point);      // a tap
});

// ---------- Opening and closing ----------
// A section opens at once, and the sheets below it glide from where they were to their new place, which uncovers the
// list. Closing is the same in reverse: the list stays (".closing" in styles/menu.css) until the sheets lie over it.
// A tap halfway through starts from wherever everything is at that moment.

const sheets = [...document.querySelectorAll(".serve, .cat, .menu-end, main > section, footer")];

function toggle(section) {
  const opening = !section.open;

  // 1. Note where everything is. Every note is a function that lets its part glide on from there.
  const place = isAlong(section) ? Math.max(topOfTitle(section), underBar()) : topOfTitle(section);
  const titleHeight = bottomOfTitle(section) - topOfTitle(section);
  const height = section.offsetHeight;
  const others = sections.filter((each) => each !== section && isAlong(each));      // their titles are under the top bar too
  const notes = [
    ...sheets.map((sheet) => noteSheet(sheet, sheet === section ? topOfTitle : topOf)),
    ...others.map((each) => noteTitle(each, topOf)),
    noteTitle(section, topOfTitle),
    noteList(section),
  ];

  // 2. The change
  use(section, opening);
  [...sheets, wordsOf(section), listOf(section), ...[section, ...others].flatMap(titleParts)].forEach(halt);
  stayBehind(section);
  section.open = opening;
  section.classList.toggle("closing", !opening);
  if (opening) {
    if (!wide.matches) makeRoom(section);
  } else {
    section.style.removeProperty("--tall");
    section.style.setProperty("--was", `${titleHeight}px`);
    section.style.setProperty("--more", "0px");
    section.style.setProperty("--more", `${height - section.offsetHeight}px`);
  }
  window.scrollBy({ top: topOfTitle(section) - place, behavior: "instant" });      // the title you tapped stays where it was

  // 3. Everything glides on
  notes.forEach((glideOn) => glideOn());
}

// Everything is in its new place
function tidyUp() {
  root.classList.remove("recolor", "fade");
  sections.forEach((section) => {
    section.classList.remove("closing");
    section.style.removeProperty("--was");
    section.style.removeProperty("--more");
  });
}

// Where a title begins and ends on the screen. Once it has come along, its own place is behind the top bar, but its name
// and its picture are still there.
const hasLeft = (section) => isAlong(section) && topOf(titleOf(section)) < underBar() - 2;      // only half of its upper line (4px) is left
const topOfTitle = (section) => topOf(hasLeft(section) ? nameOf(section) : titleOf(section));
const bottomOfTitle = (section) => bottomOf(hasLeft(section) ? pairOf(section) : titleOf(section));

// How much of the page can be in sight. On an iPhone that is more than the window, because the page goes on under
// Safari's own buttons. On a computer the window counts, which can show more when the browser is zoomed out.
const viewHeight = () => Math.max(screen.height, window.innerHeight);

// "start" is topOf, or topOfTitle for the section you tap
function noteSheet(sheet, start) {
  const look = () => ({ top: start(sheet), onScreen: start(sheet) < viewHeight() && bottomOf(sheet) > 0 });
  const before = look();

  return () => {
    const after = look();
    let distance = before.top - after.top;
    if (Math.abs(distance) < 1 || !(before.onScreen || after.onScreen)) return;
    if (!before.onScreen) distance = Math.max(-viewHeight(), Math.min(viewHeight(), distance));      // from far away: start nearby
    glide(sheet, lowerBy(distance));
  };
}

// A name and its chopsticks, seen from their sheet. Under the top bar they stay in place while the sheet moves on.
const titleParts = (section) => [nameOf(section), pairOf(section)];

function noteTitle(section, start) {
  const look = () => titleParts(section).map((part) => topOf(part) - start(section));
  const before = look();

  return () => {
    const after = look();
    titleParts(section).forEach((part, i) => {
      if (Math.abs(before[i] - after[i]) > .5) glide(part, lowerBy(before[i] - after[i]));
    });
  };
}

// The few words and the list of the section you tap, seen from where its title begins
function noteList(section) {
  const [name, words, list] = [nameOf(section), wordsOf(section), listOf(section)];
  const look = () => [words, list.firstElementChild].map((part) => topOf(part) - topOfTitle(section));
  const before = look();
  const behindName = isAlong(section) && topOf(words) + words.scrollHeight < bottomOf(name);
  const wordsBefore = behindName ? 0 : getComputedStyle(words).opacity;
  const inPage = section.open || section.classList.contains("closing");
  const listBefore = inPage ? getComputedStyle(list).opacity : 0;           // how much of it you can see now, from 0 to 1
  const lineLeft = hasLeft(section);      // its upper line is behind the top bar, and has to come back

  return () => {
    const [wordsAway, listAway] = look().map((after, i) => lowerBy(before[i] - after));
    // The words and the list had moved up under a title that came along. Closing, they fade right there. Opening, they come down.
    glide(words, { opacity: wordsBefore, visibility: "visible", ...wordsAway }, section.open ? {} : wordsAway, SWAP);
    glide(list, { opacity: listBefore, ...(listBefore > 0 && listAway) }, section.open ? {} : listAway);
    if (lineLeft) section.animate([{ opacity: 0 }, {}], { duration: PACE, easing: GLIDE, pseudoElement: "::before" });
  };
}

// Phones: an open title is as tall as its picture ("--tall" in styles/menu.css), or taller if its name and words need it
function makeRoom(section) {
  const words = wordsOf(section);
  const unit = pairOf(section).offsetWidth / 150;
  section.style.removeProperty("--tall");
  const tall = parseFloat(getComputedStyle(section).getPropertyValue("--tall"));
  const needed = (words.offsetTop + words.scrollHeight + 18) / unit;
  if (needed > tall) section.style.setProperty("--tall", needed);
}

// ---------- Coming along ----------
// Phones: once you pick something, the title of its section stays under the top bar with the picture, until what you
// picked reaches it and pushes it away. The browser does this by itself ("sticky"), so it keeps up with your finger.
// We only say how far the title can go. The rest is in styles/menu.css.

const BAND = parseFloat(getComputedStyle(menu).getPropertyValue("--band"));      // how much of it stays in sight
const isAlong = (section) => section.classList.contains("along");

// Behind every name and every picture lies a sheet of paper. It covers what goes up under them.
sections.flatMap(titleParts).forEach((part) => {
  const paper = document.createElement("span");
  paper.className = "paper";
  part.prepend(paper);
});

// Is the picture at a section's title in sight, or has it gone up behind the top bar?
const inSight = (section) => bottomOf(pairOf(section)) > underBar() + 10;

function comeAlong(section, row) {
  const title = titleOf(section);
  const name = nameOf(section);
  const parts = [name, pairOf(section)];
  const seen = inSight(section);
  const before = parts.map(topOf);

  // It can go as far as the row. Of a name on two lines, only the last one stays in sight: the top bar ends right between
  // the two (1px less, because the letters sit a little high in their line).
  const { paddingTop, lineHeight } = getComputedStyle(name);
  const aboveLastLine = name.offsetHeight - parseFloat(lineHeight);
  const over = aboveLastLine > parseFloat(paddingTop) + 1 ? aboveLastLine - 1 : 0;
  title.style.setProperty("--way", `${topOf(row) - topOf(title)}px`);
  title.style.setProperty("--over", `${over}px`);
  title.style.setProperty("--rest", `${BAND - (name.offsetHeight - over)}px`);      // the room under the name
  section.classList.add("along");

  // It glides there from where it was. If that is far up, it starts right behind the top bar.
  const lower = new DOMMatrix(getComputedStyle(section).transform).m42;      // the whole sheet may still be on its way
  parts.forEach(halt);
  parts.forEach((part, i) => glide(part, lowerBy(seen ? before[i] - topOf(part) : -BAND - lower)));

  // It must not cover what you picked: move the page down by as much as it would
  const covered = underBar() + BAND - (topOf(row) - lower);
  if (covered > 0) window.scrollBy({ top: -covered, behavior: lessMotion ? "instant" : "smooth" });
}

function stayBehind(section) {
  titleOf(section).removeAttribute("style");
  section.classList.remove("along");
}

// A phone turned sideways, or a folding phone opened: the other chopsticks take over
wide.addEventListener("change", () => {
  sections.forEach(stayBehind);
  if (wide.matches) {
    opened.slice(0, -1).forEach((section) => markIn(section)?.classList.remove("on"));      // one pair, one marked row
    hold(serve, largeItem());
  } else {
    opened.forEach(makeRoom);
    opened.forEach((section) => hold(pairOf(section), itemOf(section)));
    hold(serve, TAIYAKI);
  }
});

// Someone was faster than this file and has opened a section already
sections.forEach((section) => section.dispatchEvent(new Event("toggle")));
