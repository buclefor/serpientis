import { LEVELS } from './levels.js';
import { GRAVITY, HAND, Match, STEP, initPhysics, throwVelocity } from './physics.js';
import { Stage } from './stage.js';
import { play, setSoundEnabled, unlockAudio } from './audio.js';
import { vibrate } from './haptics.js';

const STORAGE_KEY = 'lanzabolas-progress-v1';
const RELOAD_TIME = 0.55;
const MIN_SWIPE = 40;
const POINTS = { can: 100, goldCan: 300 };
const BALL_BONUS = 250;

const $ = (id) => document.getElementById(id);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const progress = loadProgress();
let stage;
let match;
let levelIndex = 0;
let score = 0;
let phase = 'menu'; // menu | playing | finished
let swipe = null;
let currentBall = null;
let accumulator = 0;
let lastFrame = 0;
let finishTimer = 0;

function loadProgress() {
  const empty = { stars: LEVELS.map(() => 0), best: LEVELS.map(() => 0), sound: true };
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return empty;
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch { /* Private browsing: the game still works, it just forgets. */ }
}

const isUnlocked = (index) => index === 0 || progress.stars[index - 1] > 0;

const starIcons = (count) => [0, 1, 2]
  .map((i) => `<svg viewBox="0 0 24 24" class="${i < count ? 'on' : ''}"><use href="#star"/></svg>`).join('');

// ---------- Screens ----------

/** First level still to be beaten; once all are beaten, the last one. */
function nextLevel() {
  const pending = progress.stars.findIndex((stars) => stars === 0);
  return pending === -1 ? LEVELS.length - 1 : pending;
}

/** Start screen: shows the given level's number over a preview of its stall. */
function showMenu(index) {
  startLevel(index);
  phase = 'menu';
  const champion = progress.stars.every((stars) => stars > 0);
  $('hud').hidden = true;
  $('menu').hidden = false;
  $('menu-number').textContent = index + 1;
  $('menu-name').textContent = LEVELS[index].name;
  $('menu-stars').innerHTML = starIcons(progress.stars[index]);
  $('menu-note').textContent = champion
    ? `¡Campeón de la feria! ${progress.best.reduce((sum, best) => sum + best, 0)} puntos en total.`
    : 'Tira todas las latas de la repisa.';
  $('levels').innerHTML = LEVELS.map((level, i) => `
    <li><button data-level="${i}" ${isUnlocked(i) ? '' : 'disabled'} ${i === index ? 'aria-current="true"' : ''}
      class="${progress.stars[i] ? 'done' : ''}" aria-label="Nivel ${i + 1}: ${level.name}${isUnlocked(i) ? '' : ', bloqueado'}">${
  isUnlocked(i) ? i + 1 : '<svg viewBox="0 0 24 24"><use href="#lock"/></svg>'}</button></li>`).join('');
}

function startLevel(index) {
  window.clearTimeout(finishTimer);
  levelIndex = index;
  score = 0;
  swipe = null;
  currentBall = null;
  phase = 'playing';
  match?.dispose();
  match = new Match(LEVELS[index]);
  stage.loadMatch(match);
  stage.hideGuide();
  $('menu').hidden = true;
  $('result').hidden = true;
  $('hud').hidden = false;
  $('level-name').textContent = `${index + 1}. ${LEVELS[index].name}`;
  $('hint').textContent = LEVELS[index].hint;
  $('hint').classList.remove('gone');
  updateHud();
}

function updateHud() {
  $('score').textContent = score;
  $('targets').textContent = match.targetsLeft;
  $('balls').innerHTML = Array.from({ length: match.level.balls },
    (_, i) => `<i class="${i < match.ballsLeft ? '' : 'used'}"></i>`).join('');
  $('balls').setAttribute('aria-label', `Quedan ${match.ballsLeft} bolas`);
}

function finishLevel(won) {
  phase = 'finished';
  swipe = null;
  stage.hideGuide();
  const bonus = won ? match.ballsLeft * BALL_BONUS : 0;
  const stars = won ? clamp(match.ballsLeft + 1, 1, 3) : 0;
  score += bonus;
  if (won) {
    progress.stars[levelIndex] = Math.max(progress.stars[levelIndex], stars);
    progress.best[levelIndex] = Math.max(progress.best[levelIndex], score);
    saveProgress();
    stage.celebrate();
  }
  play(won ? 'win' : 'lose');
  vibrate(won ? 'success' : 'failure');
  updateHud();
  finishTimer = window.setTimeout(() => showResult(won, stars, bonus), won ? 700 : 500);
}

function showResult(won, stars, bonus) {
  const isLast = levelIndex === LEVELS.length - 1;
  const remaining = match.targetsLeft;
  $('result-title').textContent = won ? (isLast ? '¡Campeón de la feria!' : '¡Todas al suelo!') : '¡Casi!';
  $('result-stars').innerHTML = starIcons(stars);
  $('result-text').textContent = won
    ? `${score} puntos${bonus ? `, ${bonus} por las bolas que te sobraron` : ''}.`
    : `Te ${remaining === 1 ? 'ha quedado 1 lata' : `han quedado ${remaining} latas`} en la repisa.`;
  $('retry').hidden = won;
  $('result-menu').hidden = won;
  // After a win the game goes back to the start screen by itself, showing the next level.
  if (won) finishTimer = window.setTimeout(() => showMenu(isLast ? levelIndex : levelIndex + 1), 2600);
  $('result').hidden = false;
}

function popup(position, text) {
  const { x, y } = stage.worldToScreen(position);
  const label = document.createElement('span');
  label.className = 'popup';
  label.textContent = text;
  label.style.left = `${clamp(x, 40, stage.width - 40)}px`;
  label.style.top = `${y}px`;
  $('popups').append(label);
  window.setTimeout(() => label.remove(), 900);
}

// ---------- Throwing ----------

const canThrow = () => phase === 'playing' && match.ballsLeft > 0 && match.time - match.lastThrowAt > RELOAD_TIME;

/** Aim follows the finger, projected slightly ahead by the flick; its speed sets the power. */
function readSwipe() {
  const last = swipe.points[swipe.points.length - 1];
  const first = swipe.points.find((point) => last.time - point.time <= 90) || last;
  const elapsed = Math.max(last.time - first.time, 8) / 1000;
  const vx = (last.x - first.x) / elapsed;
  const vy = (last.y - first.y) / elapsed;
  const power = clamp((Math.hypot(vx, vy) / stage.height - 0.3) / 2.2, 0.2, 1);
  const target = stage.screenToTarget(last.x + vx * 0.05, last.y + vy * 0.05);
  target.x = clamp(target.x, -6, 6);
  target.y = clamp(target.y, 0.5, 9);
  return { target, power, distance: swipe.startY - last.y };
}

function onPointerDown(event) {
  unlockAudio();
  if (!canThrow() || swipe) return;
  swipe = { id: event.pointerId, startX: event.clientX, startY: event.clientY, points: [] };
  try { event.target.setPointerCapture(event.pointerId); } catch { /* The pointer may already be gone. */ }
  recordPoint(event);
}

function recordPoint(event) {
  swipe.points.push({ x: event.clientX, y: event.clientY, time: event.timeStamp });
  if (swipe.points.length > 40) swipe.points.shift();
}

function onPointerMove(event) {
  if (swipe?.id !== event.pointerId) return;
  recordPoint(event);
  const { target, power, distance } = readSwipe();
  if (match.level.showGuide && distance > MIN_SWIPE) {
    const velocity = throwVelocity(target, power);
    stage.showGuide(velocity, GRAVITY, (target.z - HAND.z) / velocity.z);
  } else {
    stage.hideGuide();
  }
}

function onPointerUp(event) {
  if (swipe?.id !== event.pointerId) return;
  recordPoint(event);
  const { target, power, distance } = readSwipe();
  swipe = null;
  stage.hideGuide();
  if (distance > MIN_SWIPE && canThrow()) throwAt(target, power);
}

function onPointerCancel(event) {
  if (swipe?.id !== event.pointerId) return;
  swipe = null;
  stage.hideGuide();
}

function throwAt(target, power) {
  currentBall = match.throwBall(target, power);
  if (!currentBall) return;
  stage.addBall(currentBall.body);
  $('hint').classList.add('gone');
  play('throw', power);
  vibrate('light');
  updateHud();
}

// ---------- Loop ----------

function handleImpacts(impacts) {
  for (const { force, materials } of impacts) {
    const strength = clamp(force / 500, 0, 1);
    if (strength < 0.06) continue;
    play(materials.includes('metal') ? 'metal' : 'wood', strength);
    if (materials.includes('ball')) {
      stage.shake = Math.max(stage.shake, strength * 0.12);
      vibrate(strength > 0.5 ? 'heavy' : 'medium');
    }
  }
}

function handleFallen(fallen) {
  for (const piece of fallen) {
    if (currentBall) currentBall.knocked++;
    const combo = currentBall?.knocked || 1;
    const points = POINTS[piece.def.kind] + (combo - 1) * 20;
    score += points;
    popup(piece.body.translation(), `+${points}`);
    play('point', combo, 0);
  }
  if (fallen.length) updateHud();
}

function advance() {
  const { impacts, fallen } = match.step();
  stage.capture();
  if (phase !== 'playing') return;
  handleImpacts(impacts);
  handleFallen(fallen);
  if (match.isWon) finishLevel(true);
  else if (match.isLost) finishLevel(false);
}

function updateHandBall(time) {
  const { handBall } = stage;
  handBall.visible = phase === 'menu' || canThrow();
  let offsetX = 0;
  let offsetY = 0;
  if (swipe) {
    const last = swipe.points[swipe.points.length - 1];
    offsetX = clamp((last.x - swipe.startX) / stage.width, -0.5, 0.5) * 0.9;
    offsetY = clamp((swipe.startY - last.y) / stage.height, 0, 0.5) * 1.1;
  } else {
    offsetY = Math.abs(Math.sin(time * 0.0025)) * 0.07;
  }
  handBall.position.set(HAND.x + offsetX, HAND.y + offsetY, HAND.z);
}

function frame(time) {
  const delta = Math.min((time - lastFrame) / 1000, 0.1);
  lastFrame = time;
  accumulator += delta;
  while (accumulator >= STEP) {
    accumulator -= STEP;
    advance();
  }
  updateHandBall(time);
  stage.render(accumulator / STEP, delta);
  requestAnimationFrame(frame);
}

function applySound() {
  setSoundEnabled(progress.sound);
  $('sound').setAttribute('aria-pressed', progress.sound);
  $('sound-icon').setAttribute('href', progress.sound ? '#sound-on' : '#sound-off');
}

function bindEvents() {
  const canvas = $('scene');
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
  // iOS only accepts the end of a touch as the gesture that unlocks audio.
  document.addEventListener('pointerup', unlockAudio);
  window.addEventListener('resize', () => stage.resize());
  $('levels').addEventListener('click', (event) => {
    const button = event.target.closest('[data-level]');
    if (button) showMenu(Number(button.dataset.level));
  });
  $('play').addEventListener('click', () => startLevel(levelIndex));
  $('home').addEventListener('click', () => showMenu(levelIndex));
  $('result-menu').addEventListener('click', () => showMenu(levelIndex));
  $('restart').addEventListener('click', () => startLevel(levelIndex));
  $('retry').addEventListener('click', () => startLevel(levelIndex));
  $('sound').addEventListener('click', () => {
    progress.sound = !progress.sound;
    applySound();
    saveProgress();
  });
}

async function start() {
  try {
    await initPhysics();
    stage = new Stage($('scene'));
  } catch (error) {
    console.error(error);
    $('loading').textContent = 'No se ha podido abrir el juego. Comprueba que el navegador permite gráficos 3D y vuelve a cargar.';
    return;
  }
  bindEvents();
  applySound();
  showMenu(nextLevel());
  $('loading').hidden = true;
  requestAnimationFrame((time) => {
    lastFrame = time;
    frame(time);
  });
}

start();
