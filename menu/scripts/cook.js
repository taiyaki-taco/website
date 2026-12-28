// The ramen timer. What moves in the bowl is in styles/cook.css, one labeled block per stage ("Ramen animation").

const START = 5 * 60 + 30;      // where the real timer starts: minutes * 60 + seconds
const DEMO = 5000;              // how long the countdown takes on this page, in milliseconds

// Text under the machine during the countdown. "from" is the share of it that has passed.
const MESSAGES = [
  { from: 0, text: "Water pours in" },
  { from: .4, text: "Keep the bowl on" },
];

// What happens at 0:00, scene by scene, for each kind of ramen. "state" is the scene's name in styles/cook.css, "text" goes
// under the machine, and "lasts" is how long the scene takes, in milliseconds. The last one stays.
const ENDINGS = {
  regular: [
    { state: "done", text: "Eat & enjoy!" },
  ],
  buldak: [
    { state: "handed-over", text: "Hand it to us", lasts: 1800 },
    { state: "drained", text: "We drain the water", lasts: 2300 },
    { state: "sauced", text: "Add the sauce", lasts: 2800 },
    { state: "stirred", text: "Stir & enjoy!" },
  ],
};

const section = document.querySelector(".cook");
const machine = section.querySelector(".machine");
const digits = [...machine.querySelectorAll(".digit")];
const message = machine.querySelector(".status");
const invitation = message.textContent;      // "Try it: press 1", shown while the bowl is dry
let frame;                                   // the next step of a running countdown
let nextScene;                               // the timer for the scene after this one
let lastPress = -Infinity;                   // when 1 was last pressed

function showTime(seconds) {
  const text = Math.floor(seconds / 60) + String(seconds % 60).padStart(2, "0");
  digits.forEach((digit, i) => { digit.dataset.number = text[i]; });
}

function showMessage(text) {
  if (message.textContent !== text) message.textContent = text;      // screen readers read every change aloud
}

function cook() {
  machine.dataset.state = "cooking";
  const started = performance.now();

  function tick(now) {
    const passed = Math.min(1, Math.max(0, (now - started) / DEMO));      // the first frame can start just before the click
    showTime(Math.ceil(START * (1 - passed)));
    if (passed === 1) {
      play(ENDINGS[section.dataset.kind]);
      return;
    }
    showMessage(MESSAGES.filter(({ from }) => passed >= from).pop().text);
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}

// Plays the first scene, then the others
function play([scene, ...others]) {
  machine.dataset.state = scene.state;
  showMessage(scene.text);
  if (others.length === 0) return;
  machine.style.setProperty("--scene", `${scene.lasts}ms`);
  nextScene = setTimeout(play, scene.lasts, others);
}

function reset() {
  cancelAnimationFrame(frame);
  clearTimeout(nextScene);
  machine.dataset.state = "ready";
  showTime(START);
  showMessage(invitation);
}

// Shows the steps and the bowl for one kind, "regular" or "buldak". styles/cook.css goes by data-kind. The choice is there
// twice, above the steps and below the machine, so both have to show it.
function showKind(kind) {
  section.dataset.kind = kind;
  section.querySelectorAll(`.kinds [value="${kind}"]`).forEach((choice) => { choice.checked = true; });
  reset();
}

const showChosenKind = () => showKind(section.querySelector(".kinds :checked").value);

// Press 1 to cook. Press it again, during the countdown or after it, to go back to the dry bowl.
function pressOne(event) {
  const tooQuick = event.timeStamp - lastPress < 500;      // the second half of a double-click or double-tap
  lastPress = event.timeStamp;
  if (tooQuick) return;
  if (machine.dataset.state === "ready") cook();
  else reset();
}

// A link to #regular or #buldak, such as a QR code next to the machine, chooses that kind. After a second, the name is no
// longer in the address, but the browser remembers it (see "Jumps" in page.js).
function chooseFromLink() {
  const name = location.hash || history.state || "";
  const label = document.getElementById(name.slice(1));
  if (label?.closest(".kinds")) showKind(label.control.value);
}

machine.style.setProperty("--demo", `${DEMO}ms`);
showChosenKind();
chooseFromLink();
machine.querySelector(".one").addEventListener("click", pressOne);
section.addEventListener("change", (event) => showKind(event.target.value));
window.addEventListener("hashchange", chooseFromLink);
window.addEventListener("pageshow", showChosenKind);      // after "back", some browsers put the last choice in place again
