// Plays every level many times with a simulated player whose aim has some error,
// to check that levels hold up physically and get progressively harder.
// Usage: node tools/balance.mjs [gamesPerLevel] [levelNumber]
import { LEVELS, CAN } from '../game/src/levels.js';
import { Match, TARGET_Z, initPhysics } from '../game/src/physics.js';

const games = Number(process.argv[2] || 40);
const onlyLevel = Number(process.argv[3] || 0);
const SKILLS = { beginner: 0.65, average: 0.4, expert: 0.18 };

const gaussian = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

function chooseTarget(match, error) {
  const standing = match.targets.filter((piece) => !piece.fallen);
  const piece = standing[Math.floor(Math.random() * standing.length)];
  const position = piece.body.translation();
  return {
    x: position.x + piece.shelf.body.linvel().x * 0.55 + gaussian() * error,
    y: Math.max(position.y, piece.shelf.def.y + CAN.radius) + gaussian() * error * 0.7,
    z: TARGET_Z + 0.3,
  };
}

function playGame(level, error) {
  const match = new Match(level);
  while (!match.isWon && !match.isLost) {
    if (match.ballsLeft > 0 && match.time > 0.5 && match.time - match.lastThrowAt > 2) {
      match.throwBall(chooseTarget(match, error), Math.min(1, Math.max(0.2, 0.7 + gaussian() * 0.2)));
    }
    match.step();
  }
  const result = { won: match.isWon, ballsLeft: match.ballsLeft, targetsLeft: match.targetsLeft };
  match.dispose();
  return result;
}

function restDrift(level) {
  const match = new Match(level);
  const before = match.pieces.map((p) => p.body.translation().x - p.shelf.body.translation().x);
  let falls = 0;
  for (let i = 0; i < 60 * 40; i++) falls += match.step().fallen.length;
  const drift = match.pieces.map((p, i) => Math.abs(p.body.translation().x - p.shelf.body.translation().x - before[i]));
  match.dispose();
  return { falls, drift: Math.max(...drift) };
}

await initPhysics();
for (const [index, level] of LEVELS.entries()) {
  if (onlyLevel && onlyLevel !== index + 1) continue;
  const { falls, drift } = restDrift(level);
  const line = Object.entries(SKILLS).map(([name, error]) => {
    const results = Array.from({ length: games }, () => playGame(level, error));
    const wins = results.filter((r) => r.won);
    const spare = wins.reduce((sum, r) => sum + r.ballsLeft, 0) / (wins.length || 1);
    return `${name} ${Math.round((wins.length / games) * 100)}% (spare ${spare.toFixed(1)})`;
  });
  console.log(`${index + 1}. ${level.name}: at rest falls=${falls} drift=${drift.toFixed(3)} | ${line.join(' | ')}`);
}
