"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const timeEl = document.getElementById("time");
const bestEl = document.getElementById("best");
const speedEl = document.getElementById("speed");
const messageEl = document.getElementById("message");
const startPanel = document.getElementById("startPanel");
const startButton = document.getElementById("startButton");

const keys = Object.create(null);
let started = false;
let finished = false;
let speed = 0;
let lane = 0;
let distance = 0;
let startTime = 0;
let elapsed = 0;
let steeringLean = 0;

const COURSE_LENGTH = 2600;
const best = Number(localStorage.getItem("velocityTrialBest") || 0);
if (best) bestEl.textContent = formatTime(best);
messageEl.textContent = "PRESS ENTER TO START";

function formatTime(ms) {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const millis = Math.floor(ms % 1000);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

function startRace() {
  if (started) return;
  started = true;
  finished = false;
  speed = 0;
  lane = 0;
  distance = 0;
  elapsed = 0;
  startTime = performance.now();
  startPanel.classList.add("hidden");
  messageEl.textContent = "GO!";
}

function resetRace() {
  started = false;
  finished = false;
  speed = 0;
  lane = 0;
  distance = 0;
  elapsed = 0;
  steeringLean = 0;
  timeEl.textContent = "00:00.000";
  speedEl.textContent = "000 km/h";
  startPanel.classList.remove("hidden");
  messageEl.textContent = "PRESS ENTER TO START";
}

startButton.addEventListener("click", startRace);
window.addEventListener("keydown", event => {
  keys[event.key.toLowerCase()] = true;
  if (event.key === "Enter") startRace();
  if (event.key.toLowerCase() === "r") resetRace();
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) event.preventDefault();
});
window.addEventListener("keyup", event => { keys[event.key.toLowerCase()] = false; });

function roadCurve(z) {
  return Math.sin(z * 0.0017) * 190 + Math.sin(z * 0.0043) * 78;
}

function drawSky() {
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#75a9c7");
  gradient.addColorStop(.55, "#b9d1dc");
  gradient.addColorStop(1, "#6d8f55");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(255,255,255,.7)";
  for (let i = 0; i < 7; i++) {
    const x = (i * 260 - distance * .015 + 100) % (canvas.width + 300) - 150;
    ctx.beginPath(); ctx.arc(x, 95 + (i % 3) * 24, 40, 0, Math.PI * 2); ctx.fill();
  }
}

function drawMountain(offset, base, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, canvas.height);
  for (let x = -100; x <= canvas.width + 100; x += 120) {
    const y = base - Math.abs(Math.sin((x + offset) * .008)) * 110;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(canvas.width, canvas.height);
  ctx.closePath(); ctx.fill();
}

function drawRoad() {
  const horizon = canvas.height * .36;
  const bottom = canvas.height;

  drawMountain(distance * .04, 420, "#71845f");
  drawMountain(distance * .08, 330, "#526e50");

  ctx.fillStyle = "#527a43";
  ctx.fillRect(0, horizon, canvas.width, bottom - horizon);

  const baseCurve = roadCurve(distance);
  const farCurve = roadCurve(distance + 900);

  ctx.beginPath();
  ctx.moveTo(canvas.width * .5 - 58 - farCurve * .12, horizon);
  ctx.lineTo(canvas.width * .5 + 58 - farCurve * .12, horizon);
  ctx.lineTo(canvas.width * .5 + 390 - baseCurve * .6, bottom);
  ctx.lineTo(canvas.width * .5 - 390 - baseCurve * .6, bottom);
  ctx.closePath();
  ctx.fillStyle = "#dfe0d8";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(canvas.width * .5 - 48 - farCurve * .12, horizon);
  ctx.lineTo(canvas.width * .5 + 48 - farCurve * .12, horizon);
  ctx.lineTo(canvas.width * .5 + 370 - baseCurve * .6, bottom);
  ctx.lineTo(canvas.width * .5 - 370 - baseCurve * .6, bottom);
  ctx.closePath();
  ctx.fillStyle = "#34393b";
  ctx.fill();

  // Center line and alternating roadside markers.
  for (let z = 0; z < 1000; z += 75) {
    const y = z + (distance % 75);
    const p = y / 1000;
    if (p > 1) continue;
    const sy = horizon + p * p * (bottom - horizon);
    const roadCenter = canvas.width * .5 - (roadCurve(distance + y) - baseCurve) * .3;
    const roadWidth = 96 + p * 330;

    ctx.globalAlpha = 1 - p * .2;
    ctx.fillStyle = Math.floor((distance + z) / 75) % 2 ? "#f1eee2" : "#ff5533";
    ctx.fillRect(roadCenter - roadWidth * .44, sy, 4 + p * 8, 5 + p * 14);
    ctx.fillRect(roadCenter + roadWidth * .44, sy, 4 + p * 8, 5 + p * 14);

    ctx.fillStyle = "rgba(255,255,255,.72)";
    ctx.fillRect(roadCenter - 2, sy, 3 + p * 5, 5 + p * 16);
    ctx.globalAlpha = 1;
  }

  // Finish banner near the end.
  if (distance > COURSE_LENGTH - 500) {
    const progress = 1 - (COURSE_LENGTH - distance) / 500;
    const y = horizon + progress * (bottom - horizon) * .55;
    const width = 80 + progress * 360;
    ctx.fillStyle = "#fff";
    ctx.fillRect(canvas.width * .5 - width, y, width * 2, 12);
  }
}

function drawMotorcycle() {
  const cx = canvas.width * .5 + lane * 16 - steeringLean * 18;
  const cy = canvas.height * .79;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(steeringLean * .025);

  ctx.fillStyle = "rgba(0,0,0,.28)";
  ctx.beginPath(); ctx.ellipse(0, 96, 130, 24, 0, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = "#111518";
  ctx.beginPath(); ctx.arc(-58, 74, 38, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(58, 74, 38, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#89949a";
  ctx.beginPath(); ctx.arc(-58, 74, 22, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(58, 74, 22, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = "#e83f32";
  ctx.beginPath();
  ctx.moveTo(-72, 52); ctx.lineTo(-38, -18); ctx.lineTo(38, -18); ctx.lineTo(72, 52);
  ctx.lineTo(48, 88); ctx.lineTo(-48, 88); ctx.closePath(); ctx.fill();

  ctx.fillStyle = "#15191d";
  ctx.fillRect(-37, -24, 74, 18);
  ctx.fillRect(-7, -20, 14, 75);

  ctx.fillStyle = "#e83f32";
  ctx.beginPath(); ctx.arc(0, -45, 42, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = "#22272b";
  ctx.beginPath(); ctx.arc(0, -86, 31, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#94b4c4";
  ctx.beginPath(); ctx.ellipse(0, -93, 24, 16, 0, Math.PI, 0); ctx.fill();

  ctx.strokeStyle = "#15191d"; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(-42, -46); ctx.lineTo(-78, -2); ctx.moveTo(42, -46); ctx.lineTo(78, -2); ctx.stroke();

  ctx.restore();
}

function update(dt) {
  if (started && !finished) {
    elapsed = performance.now() - startTime;
    timeEl.textContent = formatTime(elapsed);

    const throttle = keys.w || keys.arrowup;
    const brake = keys.s || keys.arrowdown;
    const steer = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);

    if (throttle) speed += 45 * dt;
    else speed -= 12 * dt;
    if (brake) speed -= 70 * dt;
    speed = Math.max(0, Math.min(95, speed));

    lane += steer * (8 + speed * .12) * dt;
    lane = Math.max(-10, Math.min(10, lane));
    steeringLean += (steer - steeringLean) * Math.min(1, dt * 7);

    distance += speed * dt * 5.2;
    if (distance >= COURSE_LENGTH) {
      distance = COURSE_LENGTH;
      finished = true;
      started = false;
      const finalTime = elapsed;
      const oldBest = Number(localStorage.getItem("velocityTrialBest") || 0);
      if (!oldBest || finalTime < oldBest) {
        localStorage.setItem("velocityTrialBest", String(finalTime));
        bestEl.textContent = formatTime(finalTime);
      }
      messageEl.textContent = `FINISH · ${formatTime(finalTime)} · R TO RESET`;
    }
  } else {
    steeringLean *= .92;
  }

  speedEl.textContent = `${String(Math.round(speed * 2.1)).padStart(3, "0")} km/h`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, .05);
  last = now;

  ctx.setTransform(canvas.width / innerWidth, 0, 0, canvas.height / innerHeight, 0, 0);
  update(dt);
  drawSky();
  drawRoad();
  drawMotorcycle();

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
