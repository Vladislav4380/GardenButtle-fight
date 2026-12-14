// Battle 6×6 with the rules of Teamfight Tactics: the camera stands behind the player's half and looks down at about 50°,
// the board is a hex grid (7 columns × 4 rows per side), the player's squad is at the bottom.
// TFT rules: every unit always stands in one hex and steps hex to hex (two units never share a hex), ranges are counted
// in hexes, a unit attacks the closest enemy and keeps it until it dies or gets out of range, each unit has its own mana
// (from its attacks and from the damage it takes) and casts its ability when the mana is full, assassins run for the
// enemy back line at the start, armor reduces damage as 100 / (100 + armor). Skirmishes continue until a side
// falls, while tournament rounds can also end at the time limit.

const TEAM_SIZE = 6,
  HEX = 1 / Math.sqrt(3), // corner radius of a pointy-top hex whose width is 1
  ROW_STEP = 1.5 * HEX,
  BATTLE_TIME = 60,
  FINAL_TIME = 15, // tournament overtime: the last 15 s, damage ×2
  SKIRMISH_OVERTIME = 20,
  SKIRMISH_TARGET = 30,
  SKIRMISH_OVERTIME_STEP = 5,
  BODY = 0.36, // body radius in hexes, used for drawing only
  TEAM_COLORS = ["#a6ce61", "#ed7556"];

// TFT-style units. range: hexes; attackSpeed: attacks per second; step: seconds per hex; mana: start / max.
// Board size: 7 columns × 4 rows per side as in TFT on a wide screen; a tall phone screen gets 6 columns and as many
// rows as fit its height (see initPage), so the board fills the screen instead of a strip in the middle.
let COLS, ROWS_PER_SIDE, ROWS, BOARD_W, BOARD_D;
function setBoard(cols, rowsPerSide) {
  COLS = cols;
  ROWS_PER_SIDE = rowsPerSide;
  ROWS = rowsPerSide * 2;
  BOARD_W = COLS + 0.5;
  BOARD_D = 2 * HEX + (ROWS - 1) * ROW_STEP;
}
setBoard(7, 4);

// ---------- Board geometry (ground units: one hex is 1 wide; odd rows are shifted right) ----------
function hexCenter(col, row) {
  return { x: 0.5 + col + (row % 2) * 0.5, y: HEX + row * ROW_STEP };
}
function onBoard(col, row) {
  return col >= 0 && col < COLS && row >= 0 && row < ROWS;
}
function cube(col, row) {
  const q = col - (row - (row & 1)) / 2;
  return { q, r: row };
}
function hexDist(a, b) {
  const A = cube(a.col, a.row),
    B = cube(b.col, b.row),
    dq = A.q - B.q,
    dr = A.r - B.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}
function neighbors(col, row) {
  const odd = row & 1,
    d = odd
      ? [[1, 0], [-1, 0], [0, -1], [1, -1], [0, 1], [1, 1]]
      : [[1, 0], [-1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]];
  return d.map(([dc, dr]) => ({ col: col + dc, row: row + dr })).filter((h) => onBoard(h.col, h.row));
}
// Rows 0..3 belong to the enemy (far side), rows 4..7 to the player (near side).
function ownRows(team) {
  return Array.from({ length: ROWS_PER_SIDE }, (_, i) => (team === 0 ? ROWS_PER_SIDE + i : i));
}
function hexAt(x, y) {
  let best = null,
    bestD = Infinity;
  for (let row = 0; row < ROWS; row++)
    for (let col = 0; col < COLS; col++) {
      const c = hexCenter(col, row),
        d = Math.hypot(c.x - x, c.y - y);
      if (d < bestD) {
        bestD = d;
        best = { col, row };
      }
    }
  return best;
}
// Nearest free hex of the team's half; `skip` is the fighter being placed.
function freeHexNear(team, x, y, skip) {
  let best = null,
    bestD = Infinity;
  for (const row of ownRows(team))
    for (let col = 0; col < COLS; col++) {
      if (F.some((q) => q !== skip && q.team === team && q.col === col && q.row === row)) continue;
      const c = hexCenter(col, row),
        d = Math.hypot(c.x - x, c.y - y);
      if (d < bestD) {
        bestD = d;
        best = { col, row };
      }
    }
  return best;
}
function placeOnHex(f, col, row) {
  const c = hexCenter(col, row);
  f.col = col;
  f.row = row;
  f.x = c.x;
  f.y = c.y;
}

// ---------- State ----------
// Fallen fighters: the body fades out while smoke or sparks fly up (as in the 3×3 battle).
let deaths = [];
let F = [],
  shots = [],
  floaters = [],
  blasts = [],
  impacts = [],
  trails = [],
  time = BATTLE_TIME,
  elapsed = 0,
  battleMode = "tournament",
  battleStarted = false,
  running = false,
  result = null,
  rate = 1.5; // the game runs one and a half times faster than real time
// The starting squad has all six heroes, so a new player sees every synergy switched on.
let lineup = ["tomato", "zucchini", "carrot", "beet", "pepper", "corn"];
// The game routes use only the fighters grown in the garden. Catalog previews use the full hero roster.
const GARDEN_BARN = (() => {
  if (typeof location === "undefined" || !/[?&]from=(garden|arena)(&|$)/.test(location.search)) return null;
  try {
    return JSON.parse(localStorage.getItem("garden-barn")) || {};
  } catch {
    return {};
  }
})();
const inBarn = (c) => (GARDEN_BARN ? GARDEN_BARN[c] || 0 : Infinity);
// Battles launched from the garden update its reward and task progress.
const GARDEN_SAVE = "garden-test-v13";
const PAID_SKIRMISHES_PER_DAY = 10;
function gardenSettle(gold, glory, won, mode) {
  if (!GARDEN_BARN) return gold;
  try {
    const save = JSON.parse(localStorage.getItem(GARDEN_SAVE));
    if (!save?.barn) return 0;
    if (mode === "skirmish") {
      const day = new Date().toDateString();
      if (save.skirmishes?.day !== day || !Number.isInteger(save.skirmishes.paid)) save.skirmishes = { day, paid: 0 };
      if (save.skirmishes.paid >= PAID_SKIRMISHES_PER_DAY) gold = 0;
      else save.skirmishes.paid++;
    }
    save.gold = (save.gold || 0) + gold;
    save.lastBattle = { gold, glory };
    // the garden level's tasks count battles and wins (27.11.2026)
    save.lvlDone = save.lvlDone || {};
    save.lvlDone.battles = (save.lvlDone.battles || 0) + 1;
    if (won) save.lvlDone.wins = (save.lvlDone.wins || 0) + 1;
    localStorage.setItem(GARDEN_SAVE, JSON.stringify(save));
    return gold;
  } catch {
    return 0;
  }
}
// A squad cut to the barn: each hero kept only while the barn has that many, the freed places empty.
function fitToBarn(list) {
  if (!GARDEN_BARN) return [...list];
  const used = {};
  return list.map((c) => (c && (used[c] = (used[c] || 0) + 1) <= inBarn(c) ? c : null));
}
// From the garden the first squad is made of what grew: different heroes first, then second copies, up to six.
if (GARDEN_BARN) {
  const grown = CHARACTERS.filter((c) => inBarn(c) > 0),
    picks = [];
  for (let round = 0; picks.length < 6 && grown.some((c) => inBarn(c) > round); round++)
    for (const c of grown) if (picks.length < 6 && inBarn(c) > round) picks.push(c);
  if (picks.length === 6) lineup = picks;
}
// Tournament rounds and the voluntary replacement limit used for the first test.
const MATCH_ROUNDS = 3,
  MATCH_WINS = 2,
  MATCH_SWAPS = 2,
  TOURNAMENT_MIN_FIGHTERS = 12,
  PLACEMENT_SECONDS = 30;

// A roster slot represents one fighter, including when multiple fighters share a culture.
function rosterOf(heroes) {
  return heroes.map((hero) => ({ hero, eliminated: false }));
}
function tournamentRoster(heroes) {
  if (!GARDEN_BARN) return rosterOf([...heroes, ...CHARACTERS]);
  const bench = CHARACTERS.flatMap((hero) => {
    const count = Math.max(0, Math.floor(inBarn(hero)) - heroes.filter((selected) => selected === hero).length);
    return Array(count).fill(hero);
  });
  return rosterOf([...heroes, ...bench]);
}
function selectRosterUnits(roster, preferred, heroes) {
  const available = [...preferred, ...roster.filter((unit) => !preferred.includes(unit))]
    .filter((unit) => !unit.eliminated);
  return heroes.map((hero) => {
    const i = available.findIndex((unit) => unit.hero === hero);
    if (i < 0) throw new Error("Fighter is unavailable in this roster");
    return available.splice(i, 1)[0];
  });
}
function eliminateFallen(fighters, squads) {
  for (const fighter of fighters) {
    if (fighter.hp <= 0) squads[fighter.team][fighter.index].eliminated = true;
  }
}
function tournamentOver({ wins, round, rosters }) {
  return wins.some((count) => count >= MATCH_WINS) ||
    round >= MATCH_ROUNDS ||
    rosters.some((roster) => roster.every((unit) => unit.eliminated));
}
function nextRosterRound(roster, active) {
  const survivors = active.filter((unit) => !unit.eliminated);
  const reserve = roster.filter((unit) => !unit.eliminated && !survivors.includes(unit));
  return [...survivors, ...reserve].slice(0, TEAM_SIZE);
}
// Sound cues of the battle (battle-sfx.js on the page); silent where there is no page, as in the tests.
const sfx = (name, opts) => globalThis.BattleSfx?.play(name, opts);

function makeFighter(team, character, index) {
  const stats = { ...TFT_SPECS[character] };
  return { team, character, index, stats, hp: stats.max, max: stats.max, mana: stats.manaStart, x: 0, y: 0, col: 0, row: 0, target: null, cool: 0, cast: 0, hit: 0, walk: 0, moving: false, move: null, hunt: null, pending: null, shield: 0, rage: 0, dealt: 0 };
}
function radiusOf() {
  return BODY;
}
function alive(team) {
  return F.filter((f) => f.team === team && f.hp > 0);
}
function occupied(col, row, skip) {
  return F.some((q) => q !== skip && q.hp > 0 && q.col === col && q.row === row);
}
function inRange(f, t) {
  return !!t && t.hp > 0 && hexDist(f, t) <= f.stats.range;
}
// Default placement: guards and carrots in front, peppers behind; the enemy lineup and spots are random.
function defaultSpots(team, chars) {
  const n = ROWS_PER_SIDE,
    front = team === 0 ? [n, n + 1] : [n - 1, n - 2],
    back = team === 0 ? [2 * n - 2, 2 * n - 1] : [1, 0],
    used = new Set(),
    spots = [];
  for (const c of chars) {
    // Shooters stand at the back, everyone else in front.
    const rows = HERO_TAGS[c]?.includes("shooter") ? back : front;
    let spot = null;
    for (let tries = 0; tries < 60 && !spot; tries++) {
      const row = rows[Math.floor(Math.random() * rows.length)],
        col = Math.floor(Math.random() * COLS);
      if (!used.has(col + ":" + row)) spot = { col, row };
    }
    if (!spot)
      for (const row of ownRows(team)) for (let col = 0; col < COLS && !spot; col++) if (!used.has(col + ":" + row)) spot = { col, row };
    used.add(spot.col + ":" + spot.row);
    spots.push(spot);
  }
  return spots;
}
// A random enemy squad that has at least 3 synergies switched on, so it plays like a thought-out squad.
function enemyLineup() {
  let best = null;
  for (let tries = 0; tries < 200; tries++) {
    const pick = Array.from({ length: TEAM_SIZE }, () => CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)]),
      on = Object.values(teamTraits(pick)).filter((t) => t.tier).length;
    if (on >= 3) return pick;
    if (!best || on > best.on) best = { pick, on };
  }
  return best.pick;
}
// Between two rounds both sides keep the spots their heroes stood on (keepSpots); a new enemy hero takes the old one's.
function newBattle(keepSpots, enemy = enemyLineup(), mode = "tournament") {
  const spotsOf = (team) => F.filter((f) => f.team === team).map((f) => ({ col: f.homeCol ?? f.col, row: f.homeRow ?? f.row })),
    old = keepSpots ? spotsOf(0) : null,
    oldTheirs = keepSpots ? spotsOf(1) : null;
  F = [];
  let mine = old;
  if (!mine || mine.length < lineup.length) mine = defaultSpots(0, lineup);
  let theirs = oldTheirs;
  if (!theirs || theirs.length < enemy.length) theirs = defaultSpots(1, enemy);
  lineup.forEach((c, i) => {
    const f = makeFighter(0, c, i);
    placeOnHex(f, mine[i].col, mine[i].row);
    F.push(f);
  });
  enemy.forEach((c, i) => {
    const f = makeFighter(1, c, i);
    placeOnHex(f, theirs[i].col, theirs[i].row);
    F.push(f);
  });
  shots = [];
  floaters = [];
  blasts = [];
  impacts = [];
  trails = [];
  deaths = [];
  time = BATTLE_TIME;
  elapsed = 0;
  battleMode = mode;
  battleStarted = false;
  running = false;
  result = null;
}
function setLineupSlot(i, character) {
  if (battleStarted) return;
  lineup[i] = character;
  const f = F.find((q) => q.team === 0 && q.index === i);
  if (!f) return;
  const fresh = makeFighter(0, character, i);
  placeOnHex(fresh, f.col, f.row);
  F[F.indexOf(f)] = fresh;
}
function startBattle() {
  if (battleStarted) return;
  battleStarted = running = true;
  applyTraits(0);
  applyTraits(1);
  for (const f of F) {
    f.homeCol = f.col;
    f.homeRow = f.row;
    f.cool = 0.2 + Math.random() * 0.3;
  }
  // Assassins set off for the enemy back line at once.
  for (const f of F) if (f.character === "carrot") startHunt(f);
}

// ---------- Synergies (TFT traits) ----------
// Every hero has two tags: its class (role in battle) and the part of the plant that is eaten. Like in TFT a tag counts
// DIFFERENT heroes: two tomatoes are one Guard. With enough different heroes of a tag its bonus switches on for the
// battle, so a lineup of varied heroes beats six copies of the strongest one.
// Drawn group badges instead of emoji: a round coloured token with a simple sign, the same on every phone.
// Their size comes from the page CSS (.ti), so buttons, cards and lists can show them at different sizes.
const badge = (bg, rim, sign) =>
  `<svg class="ti" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="${bg}" stroke="${rim}" stroke-width="2"/>${sign}</svg>`;
const TRAIT_ICONS = {
  guard: badge("#2f6fb3", "#bfe0ff", '<path d="M16 6l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V9z" fill="#e8f3ff" stroke="#16406b" stroke-width="1.5"/>'),
  shooter: badge(
    "#7a4a1d",
    "#f3c98b",
    '<path d="M10 7c9 3 12 9 9 18" fill="none" stroke="#f3e2c0" stroke-width="2.2"/><path d="M10 7l9 18" stroke="#c9b08a" stroke-width="1"/><path d="M8 24L23 9" stroke="#fff" stroke-width="2"/><path d="M23 9l-5 1 4 4z" fill="#fff"/>',
  ),
  fighter: badge(
    "#7b2b2b",
    "#ffb0a0",
    '<path d="M9 9l14 14M23 9L9 23" stroke="#eef2f6" stroke-width="3" stroke-linecap="round"/><path d="M8 20l4 4M24 20l-4 4" stroke="#d9a441" stroke-width="3" stroke-linecap="round"/>',
  ),
  fruit: badge("#3d6b25", "#c8f0a0", '<circle cx="16" cy="18" r="8" fill="#e8322a"/><path d="M16 10c0-3 2-4 4-4-1 2-2 3-4 4z" fill="#7bd14a"/><circle cx="13" cy="15" r="2" fill="#ff9a8a"/>'),
  root: badge("#5a3a1e", "#ffc27a", '<path d="M11 12l10 0-5 15z" fill="#f08a1c"/><path d="M16 12c-2-4-5-5-6-5 2 2 3 3 5 5M16 12c2-4 5-5 6-5-2 2-3 3-5 5M16 12v-6" stroke="#6fc23a" stroke-width="2" fill="none"/>'),
  greens: badge("#2c6b3a", "#b8f0b0", '<path d="M9 24c0-9 6-15 15-16-1 9-7 15-15 16z" fill="#7bd14a" stroke="#2f6b1e" stroke-width="1.4"/><path d="M10 23l10-11" stroke="#2f6b1e" stroke-width="1.4"/>'),
  grain: badge("#6b5a16", "#ffe27a", '<path d="M16 27V9" stroke="#e6c04a" stroke-width="1.6"/><g fill="#ffd34a"><ellipse cx="13" cy="12" rx="2.4" ry="3.6"/><ellipse cx="19" cy="12" rx="2.4" ry="3.6"/><ellipse cx="13" cy="18" rx="2.4" ry="3.6"/><ellipse cx="19" cy="18" rx="2.4" ry="3.6"/><ellipse cx="16" cy="7" rx="2.2" ry="3.2"/></g>'),
};
const TRAITS = {
  guard: { icon: TRAIT_ICONS.guard, name: "Стражи", tiers: [2, 4], text: "все союзники +12 брони, при 4 — +24" },
  shooter: { icon: TRAIT_ICONS.shooter, name: "Стрелки", tiers: [2, 4], text: "стрелки бьют на 10% сильнее, при 4 — на 30%" },
  // Fighters are the most numerous role, so their bonus needs more of them.
  fighter: { icon: TRAIT_ICONS.fighter, name: "Бойцы", tiers: [3, 5], text: "при 3 бойцы атакуют на 25% чаще, при 5 — на 45%" },
  fruit: { icon: TRAIT_ICONS.fruit, name: "Плоды", tiers: [2, 4], text: "плоды лечатся на 15% нанесённого урона, при 4 — на 30%" },
  root: { icon: TRAIT_ICONS.root, name: "Корнеплоды", tiers: [2, 4], text: "корнеплоды +15% здоровья, при 4 — +30%" },
  grain: { icon: TRAIT_ICONS.grain, name: "Зёрна", tiers: [2], text: "зёрна пробивают половину брони" },
  greens: { icon: TRAIT_ICONS.greens, name: "Зелень", tiers: [2, 3], text: "зелень восстанавливает 1,5% здоровья в секунду, при 3 — 3%" },
};
// The icon is read at drawing time: the painted badges replace the vector ones once their picture is loaded.
for (const id of Object.keys(TRAITS)) Object.defineProperty(TRAITS[id], "icon", { get: () => TRAIT_ICONS[id] });
// Painted badges: one row of 112 px cells in the order below, cleaned by tools/cut-sheets.cjs.
const BADGE_CANVAS = {};
async function loadBadges() {
  const image = await loadImage("/assets/shared/badges/badges.png");
  ["guard", "shooter", "fighter", "fruit", "root", "grain"].forEach((id, i) => {
    const cell = document.createElement("canvas");
    cell.width = cell.height = 112;
    cell.getContext("2d").drawImage(image, i * 112, 0, 112, 112, 0, 0, 112, 112);
    TRAIT_ICONS[id] = `<img class="ti" src="${cell.toDataURL()}" alt="">`;
    BADGE_CANVAS[id] = cell;
  });
}
// Tag → { count of different heroes, reached tier (0 = off) } for a team's lineup.
function teamTraits(chars) {
  const out = {};
  for (const id of Object.keys(TRAITS)) {
    const count = new Set(chars.filter((c) => HERO_TAGS[c]?.includes(id))).size,
      tier = TRAITS[id].tiers.filter((n) => count >= n).length;
    out[id] = { count, tier };
  }
  return out;
}
// The bonuses are applied once, at the start of the battle.
// Synergy multipliers by tier (index = tier).
const SHOOTER_DAMAGE = [1, 1.1, 1.3],
  FIGHTER_SPEED = [1, 1.25, 1.45];
function applyTraits(team) {
  const own = F.filter((f) => f.team === team && f.hp > 0),
    t = teamTraits(own.map((f) => f.character)),
    has = (f, id) => HERO_TAGS[f.character]?.includes(id);
  for (const f of own) {
    if (t.guard.tier) f.stats.armor += 12 * t.guard.tier;
    if (t.shooter.tier && has(f, "shooter")) f.stats.ad *= SHOOTER_DAMAGE[t.shooter.tier];
    if (t.fighter.tier && has(f, "fighter")) f.stats.attackSpeed *= FIGHTER_SPEED[t.fighter.tier];
    if (t.fruit.tier && has(f, "fruit")) f.lifesteal = t.fruit.tier >= 2 ? 0.3 : 0.15;
    if (t.grain.tier && has(f, "grain")) f.pierce = 0.5;
    if (t.greens.tier && has(f, "greens")) f.regen = t.greens.tier >= 2 ? 0.03 : 0.015;
    if (t.root.tier && has(f, "root")) {
      f.max = f.hp = Math.round(f.max * (t.root.tier >= 2 ? 1.3 : 1.15));
    }
  }
  return t;
}

// ---------- Targets ----------
// The closest enemy in hexes; ties go to the one nearer in plain distance.
function closestFoe(f) {
  return alive(1 - f.team).reduce((b, q) => {
    if (!b) return q;
    const d = hexDist(f, q) - hexDist(f, b);
    return d < 0 || (d === 0 && Math.hypot(q.x - f.x, q.y - f.y) < Math.hypot(b.x - f.x, b.y - f.y)) ? q : b;
  }, null);
}
// A unit keeps its target until it dies or gets out of range; then it takes the closest enemy.
function chooseTarget(f) {
  if (f.hunt) {
    const h = f.hunt;
    // The run ends when the quarry is reached (a normal fight from then on), dies, or no free way leads to it.
    if (h.hp > 0 && !inRange(f, h) && routeTo(f, h)) return (f.target = h);
    f.hunt = null;
    if (h.hp > 0 && inRange(f, h)) return (f.target = h);
  }
  if (!(f.target && f.target.hp > 0 && inRange(f, f.target))) f.target = closestFoe(f);
  return f.target;
}

// ---------- Assassin run ----------
// At the start the assassin runs for the enemy farthest from it (the back line), faster than its normal step and
// around the enemy squad, through free hexes only. When no way is left, it fights the first enemy it reached.
const HUNT_STEP = 0.6;
function findHunt(origin, foes, isOccupied) {
  // The leap reaches JUMP_RANGE hexes: the assassin lands next to the farthest enemy it can reach, on that enemy's far
  // side if there is room. So where it stands matters: from the back it may reach only the front line.
  let quarry = null,
    spot = null;
  for (const q of [...foes].sort((a, b) => hexDist(origin, b) - hexDist(origin, a))) {
    spot = neighbors(q.col, q.row)
      .filter((n) => !isOccupied(n) && hexDist(n, origin) <= JUMP_RANGE)
      .reduce((best, n) => {
        if (!best || hexDist(n, origin) > hexDist(best, origin)) return n;
        return best;
      }, null);
    if (spot) {
      quarry = q;
      break;
    }
  }
  if (!quarry) quarry = foes.reduce((best, q) => {
    if (!best || hexDist(origin, q) > hexDist(origin, best)) return q;
    return best;
  }, null);
  return { quarry, spot };
}
function startHunt(f) {
  const { quarry, spot } = findHunt(f, alive(1 - f.team), (n) => occupied(n.col, n.row, f));
  if (!quarry) return;
  f.target = quarry;
  if (spot) {
    const c = hexCenter(spot.col, spot.row);
    dust(f.x, f.y, 6);
    f.move = { fromX: f.x, fromY: f.y, toX: c.x, toY: c.y, t: 0, dur: JUMP_TIME, jump: true };
    f.col = spot.col;
    f.row = spot.row;
    say(f, "Прыжок в тыл");
    return;
  }
  // Nowhere to land: run round the enemy squad instead.
  f.hunt = quarry;
  say(f, "Рывок в тыл");
}
const JUMP_RANGE = 4,
  JUMP_TIME = 0.8,
  JUMP_HEIGHT = 2.2;
// Fighters' quick runs: the peach sprints to a far target, the beet charges on its first approach, the cucumber in
// its fury runs as well as it hits. Each leaves a trail of dust or fire.
function sprintOf(f, t) {
  if (f.character === "cucumber" && f.rage > 0) return { k: 0.5, trail: "fire" };
  if (f.character === "peach" && hexDist(f, t) >= 3) return { k: 0.5, trail: "dust" };
  if (f.character === "beet" && !f.charged) return { k: 0.6, trail: "dust" };
  if (f.hunt) return { k: 1, trail: "dust" };
  return null;
}
// ---------- Movement: one hex at a time ----------
// Breadth-first search over free hexes to the nearest hex from which the target is in range.
function attackPath(f, t, isOccupied) {
  const start = { col: f.col, row: f.row },
    key = (h) => h.col + ":" + h.row,
    seen = new Map([[key(start), null]]),
    queue = [start];
  while (queue.length) {
    const h = queue.shift();
    if (h !== start && hexDist(h, t) <= f.stats.range) {
      const path = [];
      for (let cur = h; cur !== start; cur = seen.get(key(cur))) path.push(cur);
      return path.reverse();
    }
    for (const n of neighbors(h.col, h.row)) {
      if (seen.has(key(n)) || isOccupied(n)) continue;
      seen.set(key(n), h);
      queue.push(n);
    }
  }
  return null;
}
function routeTo(f, t) {
  return attackPath(f, t, (cell) => occupied(cell.col, cell.row, f))?.[0] ?? null;
}
function nextStep(f, t) {
  const way = routeTo(f, t);
  if (way) return way;
  // No free way in reach: step to the free neighbour closest to the target, if it is closer than where we stand.
  const near = neighbors(f.col, f.row).filter((n) => !occupied(n.col, n.row, f));
  const best = near.reduce((b, n) => (!b || hexDist(n, t) < hexDist(b, t) ? n : b), null);
  return best && hexDist(best, t) < hexDist(f, t) ? best : null;
}
// Every hero leaves a light mark of its own when it walks: the shooters a few motes (pepper embers, eggplant magic,
// onion leaves, corn pollen), the guards a puff of dust at each heavy step. Fewer and smaller than the sprint trails.
const WALK_MARK = { pepper: "ember", eggplant: "magic", onion: "leaf", corn: "pollen", tomato: "stomp", zucchini: "stomp", potato: "stomp", walnut: "stomp" };
function startMove(f, h, sprint) {
  const c = hexCenter(h.col, h.row);
  // The hex is taken at once, so nobody else steps into it.
  f.move = { fromX: f.x, fromY: f.y, toX: c.x, toY: c.y, t: 0, dur: f.stats.step * (f.hunt ? HUNT_STEP : 1) * (sprint ? sprint.k : 1), trail: sprint?.trail };
  f.col = h.col;
  f.row = h.row;
}
function stepMove(f, dt) {
  const m = f.move;
  m.t = Math.min(m.dur, m.t + dt);
  const k = m.t / m.dur,
    x = m.fromX + (m.toX - m.fromX) * k,
    y = m.fromY + (m.toY - m.fromY) * k;
  // One walk cycle every 0.6 hex: the sheet frames move the legs little, a slower cycle looked sluggish.
  f.walk += Math.hypot(x - f.x, y - f.y) / 0.6;
  f.x = x;
  f.y = y;
  f.moving = true;
  // The leap: up and down in a low arc, a puff of dust on landing.
  f.lift = m.jump && k < 1 ? Math.sin(Math.PI * k) : 0;
  if (m.trail && (m.puff = (m.puff || 0) - dt) <= 0) {
    m.puff = 0.035;
    trails.push({ x, y, kind: m.trail, t: m.trail === "fire" ? 0.45 : 0.6, life: m.trail === "fire" ? 0.45 : 0.6, seed: Math.random() });
  }
  const mark = !m.trail && !m.jump && WALK_MARK[f.character];
  if (mark && mark !== "stomp" && (m.puff = (m.puff || 0) - dt) <= 0) {
    m.puff = 0.09;
    trails.push({ x: x + (Math.random() - 0.5) * 0.25, y, kind: "mote", mote: mark, t: 0.6, life: 0.6, seed: Math.random() });
  }
  if (mark === "stomp" && k >= 1) dust(x, y, 3);
  // The leap leaves a streak of light along its arc, at the height of the body.
  if (m.jump && k < 1 && (m.puff = (m.puff || 0) - dt) <= 0) {
    m.puff = 0.02;
    trails.push({ x, y, lift: f.lift, kind: "air", t: 0.35, life: 0.35, seed: Math.random() });
  }
  if (k >= 1) {
    if (m.jump) dust(x, y, 8);
    f.move = null;
  }
}

// ---------- Damage and mana ----------
function gainMana(f, n) {
  if (f.hp > 0 && f.cast <= 0) f.mana = Math.min(f.stats.mana, f.mana + n);
}
function applyDamage(f, d, src) {
  if (f.hp <= 0 || d <= 0) return;
  const dealt = Math.min(f.hp, d);
  f.hp = Math.max(0, f.hp - d);
  if (src) src.dealt += dealt;
  f.hit = 0.14;
  floaters.push({ x: f.x + (Math.random() - 0.5) * 0.3, y: f.y, text: "-" + d, t: 0.8, color: f.team ? "#ffe36b" : "#ff472c" });
  if (f.hp === 0) startDeath(f);
}
// Particles are kept in fighter heights, so they scale with the board on any screen.
function startDeath(f) {
  const kind = Math.random() < 0.5 ? "smoke" : "sparks",
    parts = Array.from({ length: 40 }, (_, i) => {
      const a = Math.random() * Math.PI * 2,
        v = 0.4 + Math.random() * 1.4;
      return {
        x: (Math.random() - 0.5) * 0.5,
        y: -(0.08 + Math.random() * 0.85),
        vx: kind === "smoke" ? (Math.random() - 0.5) * 0.4 : Math.cos(a) * v,
        vy: kind === "smoke" ? -(0.3 + Math.random() * 0.7) : Math.sin(a) * v - 0.4,
        size: kind === "smoke" ? 0.025 + Math.random() * 0.055 : 0.012 + Math.random() * 0.02,
        tint: i % 3,
      };
    });
  deaths.push({ f, x: f.x, y: f.y, kind, parts, age: 0, life: 1.3, pose: f.pose });
}
function stepDeaths(dt) {
  for (const e of deaths) {
    e.age += dt;
    for (const q of e.parts) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (e.kind === "sparks") q.vy += 1.6 * dt;
    }
  }
  deaths = deaths.filter((e) => e.age < e.life);
}
function drawDeaths(g) {
  for (const e of deaths) {
    const p = project(e.x, e.y),
      h = fighterHeight(p.s),
      fade = Math.max(0, 1 - e.age / e.life);
    // The intact body fades out during the first quarter second.
    if (e.pose && e.age < 0.25) {
      const { fr, flip, tint } = e.pose,
        z = (h * 1.05) / sheetFrames[e.f.character].height;
      g.save();
      g.globalAlpha = 1 - e.age / 0.25;
      g.translate(p.x, p.y);
      g.scale(flip, 1);
      drawSheetFrame(g, fr, z, tint);
      g.restore();
    }
    for (const q of e.parts) {
      g.save();
      if (e.kind === "smoke") {
        g.globalAlpha = fade * 0.4;
        g.fillStyle = ["#77736d", "#8c8984", "#555451"][q.tint];
        g.beginPath();
        g.arc(p.x + q.x * h, p.y + q.y * h, Math.max(0.5, q.size * h * (1 + e.age * 1.2)), 0, 7);
      } else {
        g.globalAlpha = fade;
        g.fillStyle = ["#ffe36b", "#ff9a2e", "#fff6c8"][q.tint];
        g.beginPath();
        g.arc(p.x + q.x * h, p.y + q.y * h, Math.max(0.5, q.size * h), 0, 7);
      }
      g.fill();
      g.restore();
    }
  }
}
function overtimeMultiplier() {
  if (battleMode === "skirmish") {
    if (elapsed < SKIRMISH_OVERTIME) return 1;
    if (elapsed < SKIRMISH_TARGET) return 2;
    return 3 + Math.floor((elapsed - SKIRMISH_TARGET) / SKIRMISH_OVERTIME_STEP);
  }
  if (time < FINAL_TIME) return 2;
  return 1;
}
// raw: physical damage before armor. Mana from damage taken follows TFT: 1% of the raw damage + 7% of the damage taken.
function hurt(f, raw, src) {
  if (f.hp <= 0) return;
  // Grain shots ignore part of the armor (Grain synergy).
  let d = raw * matchupDamageMultiplier(src, f) * (100 / (100 + f.stats.armor * (1 - (src?.pierce || 0))));
  d *= overtimeMultiplier();
  if (f.shield > 0) d /= 2;
  d = Math.max(1, Math.round(d));
  applyDamage(f, d, src);
  gainMana(f, Math.min(42.5, raw * 0.01 + d * 0.07));
  // Fruit synergy: the attacker heals by part of the damage it dealt.
  if (src?.lifesteal && src.hp > 0) src.hp = Math.min(src.max, src.hp + d * src.lifesteal);
  // The pineapple's spikes: part of the blow goes back to whoever struck (not passed on again).
  if (f.thorns > 0 && src && src !== f && src.hp > 0) applyDamage(src, Math.max(1, Math.round(d * 0.4)), f);
}
function teamHealth(team) {
  return F.filter((f) => f.team === team).reduce((s, f) => s + Math.max(0, f.hp) / f.max, 0) / TEAM_SIZE;
}

// ---------- Attacks and abilities ----------
function attack(f, t, mult = 1, big = false) {
  if (!big) gainMana(f, 10);
  f.cast = 0.42;
  // The cucumber's fury: attacks half as often again while it lasts.
  f.cool = 1 / (f.stats.attackSpeed * (f.rage > 0 ? 1.5 : 1));
  f.pending = { to: t, mult, big, t: f.stats.range <= 1 ? 0.2 : 0.16 };
}
const CASTER_EFFECT_RADIUS = { tomato: 2, potato: 0, walnut: 1, peach: 1, grape: 2, beet: 1, parsley: 1, cabbage: 1 };
const TARGET_SPLASH_RADIUS = { pepper: 1, banana: 1 };
const VOLLEY_EXTRA_TARGETS = 2;
function volleyTargets(target) {
  return alive(target.team)
    .filter((q) => q !== target)
    .sort((a, b) => hexDist(a, target) - hexDist(b, target))
    .slice(0, VOLLEY_EXTRA_TARGETS);
}

function releasePending(f, dt) {
  const p = f.pending;
  if (!p) return;
  p.t -= dt;
  if (p.t > 0) return;
  f.pending = null;
  if (f.hp <= 0 || p.to.hp <= 0) return;
  if (f.stats.range <= 1) {
    // Melee: the beet's whirl hits every enemy next to it, any other blow hits the target if it is still there.
    if (p.whirl) for (const q of alive(1 - f.team)) hexDist(f, q) <= CASTER_EFFECT_RADIUS[f.character] && (impact(q, f, true), hurt(q, f.stats.ad * p.mult, f));
    else if (hexDist(f, p.to) <= f.stats.range) {
      impact(p.to, f, p.big);
      const before = p.to.hp;
      hurt(p.to, f.stats.ad * p.mult, f);
      // The zucchini's mace stuns: the target neither moves nor attacks for a moment.
      if (p.stun && p.to.hp > 0) p.to.stun = p.stun;
      // The banana's cut: half of the blow to every enemy next to the target.
      if (p.cleave) for (const q of alive(1 - f.team)) q !== p.to && hexDist(p.to, q) <= TARGET_SPLASH_RADIUS.banana && (impact(q, f, false), hurt(q, (f.stats.ad * p.mult) / 2, f));
      // The dill's fresh cut heals it by half the damage done.
      if (p.drain) f.hp = Math.min(f.max, f.hp + (before - Math.max(0, p.to.hp)) / 2);
    }
    return;
  }
  // The shot leaves from the weapon in front of the body, not from its centre: otherwise a shot fired down the
  // board (toward the camera) seemed to come out of the shooter's back.
  const dx = p.to.x - f.x,
    dy = p.to.y - f.y,
    d = Math.hypot(dx, dy) || 1;
  const x = f.x + (dx / d) * 0.45,
    y = f.y + (dy / d) * 0.45,
    speed = f.character === "pepper" || f.character === "eggplant" ? 6.8 : 11;
  shots.push({ x, y, to: p.to, from: f, kind: f.character, big: p.big, raw: f.stats.ad * p.mult, speed, stun: p.stun, drain: p.drain });
  if (WEAPON[f.character] === "arrow") sfx("shoot", { kind: "arrow", who: f.character });
  // The onion's volley: one more arrow at each of the two enemies closest to its target.
  if (p.volley)
    for (const q of volleyTargets(p.to)) shots.push({ x, y, to: q, from: f, kind: f.character, raw: f.stats.ad, speed });
}
// Full mana: the unit casts its ability instead of the next attack; mana starts again from zero.
function castAbility(f, t) {
  f.mana = 0;
  if (f.character === "tomato") {
    for (const q of alive(f.team)) if (hexDist(f, q) <= CASTER_EFFECT_RADIUS.tomato) q.shield = 4;
    f.cast = 0.42;
    f.cool = 1 / f.stats.attackSpeed;
    say(f, "Щит отряда");
    return;
  }
  if (f.character === "pepper") {
    attack(f, t, 2.4, true);
    say(f, "Огненный шар");
    return;
  }
  if (f.character === "zucchini") {
    attack(f, t, 2, true);
    f.pending.stun = 1.5;
    say(f, "Оглушающий удар");
    return;
  }
  if (f.character === "corn") {
    attack(f, t, 2.5, true);
    say(f, "Залп");
    return;
  }
  if (f.character === "beet") {
    attack(f, t, 1.6, true);
    f.pending.whirl = true;
    say(f, "Вихрь");
    return;
  }
  if (f.character === "potato" || f.character === "walnut" || f.character === "peach") {
    // Defensive casts: no blow, only the effect around the caster.
    const near = alive(f.team).filter((q) => hexDist(f, q) <= CASTER_EFFECT_RADIUS[f.character]);
    if (f.character === "potato") {
      f.shield = 4;
      f.hp = Math.min(f.max, f.hp + f.max * 0.1);
      say(f, "Крепость");
    } else if (f.character === "walnut") {
      for (const q of near) q.shield = 4;
      say(f, "Скорлупа");
    } else {
      for (const q of near) q.hp = Math.min(q.max, q.hp + 70);
      say(f, "Сладкий сок");
    }
    f.cast = 0.42;
    f.cool = 1 / f.stats.attackSpeed;
    return;
  }
  if (f.character === "onion") {
    attack(f, t, 1.6, true);
    f.pending.volley = true;
    say(f, "Залп стрел");
    return;
  }
  if (f.character === "cucumber") {
    attack(f, t, 1.8, true);
    f.rage = 4;
    say(f, "Колючая ярость");
    return;
  }
  if (f.character === "eggplant") {
    attack(f, t, 2.4, true);
    f.pending.stun = 1.5;
    say(f, "Тёмная сфера");
    return;
  }
  if (f.character === "cabbage") {
    f.shield = 3;
    for (const q of alive(1 - f.team)) if (hexDist(f, q) <= CASTER_EFFECT_RADIUS.cabbage) q.stun = 1;
    f.cast = 0.42;
    f.cool = 1 / f.stats.attackSpeed;
    say(f, "Кочан");
    return;
  }
  if (f.character === "grape") {
    const hurtMost = alive(f.team)
      .filter((q) => q !== f && hexDist(f, q) <= CASTER_EFFECT_RADIUS.grape)
      .sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
    f.shield = 4;
    if (hurtMost) hurtMost.shield = 4;
    f.cast = 0.42;
    f.cool = 1 / f.stats.attackSpeed;
    say(f, "Лоза");
    return;
  }
  if (f.character === "pineapple") {
    f.thorns = 4;
    attack(f, t, 1, true);
    say(f, "Колючая броня");
    return;
  }
  if (f.character === "banana") {
    attack(f, t, 1.6, true);
    f.pending.cleave = true;
    say(f, "Банановый разрез");
    return;
  }
  if (f.character === "cherry") {
    attack(f, t, 1.4, true);
    // The second blade follows at once.
    f.cool = 0.25;
    say(f, "Двойной удар");
    return;
  }
  if (f.character === "parsley") {
    attack(f, t, 1.2, true);
    f.pending.whirl = true;
    f.rage = 3;
    say(f, "Вихрь нунчаков");
    return;
  }
  if (f.character === "dill") {
    attack(f, t, 1.7, true);
    f.pending.drain = true;
    say(f, "Свежий срез");
    return;
  }
  attack(f, t, 2.8, true);
  say(f, "Удар из тени");
}
function say(f, text) {
  floaters.push({ x: f.x, y: f.y, lift: 1.35, text, t: 1.2, color: "#fff4c2", size: 0.9 });
}

// ---------- Simulation ----------
function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function step(dt) {
  if (!running || result) return;
  elapsed += dt;
  time = Math.max(0, BATTLE_TIME - elapsed);
  for (const f of F) {
    if (f.hp <= 0) continue;
    f.cool -= dt;
    f.cast = Math.max(0, f.cast - dt);
    f.hit = Math.max(0, f.hit - dt);
    f.shield = Math.max(0, f.shield - dt);
    f.rage = Math.max(0, (f.rage || 0) - dt);
    f.thorns = Math.max(0, (f.thorns || 0) - dt);
    // Greens synergy: health comes back a little every second.
    if (f.regen) f.hp = Math.min(f.max, f.hp + f.max * f.regen * dt);
    f.moving = false;
    releasePending(f, dt);
  }
  // A fresh random order every frame: otherwise the first team in F always moved and struck first.
  for (const f of shuffled(F)) {
    if (f.hp <= 0) continue;
    if (f.move) {
      stepMove(f, dt);
      continue;
    }
    if (f.stun > 0) {
      f.stun -= dt;
      continue;
    }
    const t = chooseTarget(f);
    if (!t) continue;
    if (inRange(f, t)) {
      f.charged = true;
      if (f.cool <= 0 && f.cast <= 0 && !f.pending) f.mana >= f.stats.mana ? castAbility(f, t) : attack(f, t);
    } else if (f.cast <= 0) {
      const h = nextStep(f, t);
      if (h) startMove(f, h, sprintOf(f, t));
    }
  }
  updateShots(dt);
  for (const p of floaters) p.t -= dt;
  floaters = floaters.filter((p) => p.t > 0);
  for (const b of blasts) b.t -= dt;
  blasts = blasts.filter((b) => b.t > 0);
  for (const e of impacts) e.t -= dt;
  impacts = impacts.filter((e) => e.t > 0);
  for (const e of trails) e.t -= dt;
  trails = trails.filter((e) => e.t > 0);
  if (!alive(0).length || !alive(1).length || (battleMode === "tournament" && time <= 0)) finish();
}
function updateShots(dt) {
  for (const s of shots) {
    const dx = s.to.x - s.x,
      dy = s.to.y - s.y,
      d = Math.hypot(dx, dy),
      move = s.speed * dt;
    if (s.to.hp <= 0) {
      s.dead = true;
      continue;
    }
    if (d <= Math.max(BODY, move)) {
      s.dead = true;
      if (s.big && s.kind === "pepper") {
        blasts.push({ x: s.to.x, y: s.to.y, t: 0.45, life: 0.45, r: 1.2 });
        for (const q of alive(s.to.team)) if (q !== s.to && hexDist(q, s.to) <= TARGET_SPLASH_RADIUS.pepper) hurt(q, s.raw / 2, s.from);
      }
      impact(s.to, s.from, s.big);
      const before = s.to.hp;
      hurt(s.to, s.raw, s.from);
      if (s.stun && s.to.hp > 0) s.to.stun = s.stun;
      // The dill's fresh leaf heals it by half the damage done.
      if (s.drain && s.from.hp > 0) s.from.hp = Math.min(s.from.max, s.from.hp + (before - Math.max(0, s.to.hp)) / 2);
      continue;
    }
    // The last positions make the streak drawn behind the shot.
    (s.path ||= []).push({ x: s.x, y: s.y });
    if (s.path.length > SHOT_TRAIL) s.path.shift();
    s.x += (dx / d) * move;
    s.y += (dy / d) * move;
  }
  shots = shots.filter((s) => !s.dead);
}
function finish() {
  running = false;
  const lead = teamHealth(0) - teamHealth(1),
    outcome = !alive(1).length && alive(0).length ? "win" : !alive(0).length && alive(1).length ? "loss" : lead > 0.02 ? "win" : lead < -0.02 ? "loss" : "draw";
  result = { outcome, lead };
  shots = [];
  if (typeof onBattleEnd === "function") onBattleEnd(result);
}
let onBattleEnd = null;

// ---------- Rendering ----------
const view = { W: 0, H: 0, cx: 0, y0: 0, y1: 0, cell: 1 };
const MAX_ARENA_ZOOM = 2.5;

function arenaScreenPoint(camera, point) {
  return { x: point.x * camera.scale + camera.x, y: point.y * camera.scale + camera.y };
}

function arenaViewPoint(camera, point) {
  return { x: (point.x - camera.x) / camera.scale, y: (point.y - camera.y) / camera.scale };
}

function positionArenaCamera(camera, scale, anchor, screen, width, height) {
  camera.scale = Math.max(1, Math.min(MAX_ARENA_ZOOM, scale));
  camera.x = Math.max(width * (1 - camera.scale), Math.min(0, screen.x - anchor.x * camera.scale));
  camera.y = Math.max(height * (1 - camera.scale), Math.min(0, screen.y - anchor.y * camera.scale));
}

function touchSpread(touches) {
  const [a, b] = touches.values();
  return {
    center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    distance: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)),
  };
}

// Perspective: the far edge of the board is narrower and its rows are shorter.
// On a phone the far edge narrows less, so the far rows also reach the sides of the screen.
const NEAR = 1;
let FAR = 0.74;
function depthScale(t) {
  return FAR + (NEAR - FAR) * t;
}
function project(x, y) {
  const t = Math.max(-0.2, Math.min(1.2, y / BOARD_D)),
    s = depthScale(t),
    // Screen depth grows with the scale so near rows are taller than far ones.
    k = (FAR * t + ((NEAR - FAR) * t * t) / 2) / ((FAR + NEAR) / 2);
  return { x: view.cx + (x - BOARD_W / 2) * view.cell * s, y: view.y0 + (view.y1 - view.y0) * k, s };
}
function unproject(px, py) {
  const Y = ((py - view.y0) / (view.y1 - view.y0)) * ((FAR + NEAR) / 2),
    a = (NEAR - FAR) / 2,
    t = a > 0 ? (-FAR + Math.sqrt(FAR * FAR + 4 * a * Y)) / (2 * a) : Y / FAR,
    s = depthScale(t);
  return { x: BOARD_W / 2 + (px - view.cx) / (view.cell * s), y: t * BOARD_D };
}
const PHONE_TILT = 0.85;
function compactLandscape(width, height) {
  return width > height && height <= 450;
}
function layoutView(W, H, top, bottom) {
  view.W = W;
  view.H = H;
  if (compactLandscape(W, H)) {
    const available = Math.max(16, H - top - bottom);
    // Keep the board shallower on short displays to use more of their width.
    const cell = Math.min((W * 0.92) / BOARD_W, available / (BOARD_D * 0.43 + 1.02));
    view.cell = cell;
    view.cx = W / 2;
    view.y0 = top + cell * 1.02;
    view.y1 = top + available;
    return;
  }
  if (FAR > 0.8) {
    // Phone board: full width, the rows were chosen to fill the height, the camera looks down steeply.
    // Normally full width; if the screen was turned during a battle, the deep board shrinks to fit the height.
    const cell = Math.min((W * 0.98) / BOARD_W, (H - top - bottom) / (BOARD_D * 0.62)),
      tilt = Math.min(1, (H - top - bottom) / (BOARD_D * cell));
    view.cell = cell;
    view.cx = W / 2;
    view.y0 = top;
    view.y1 = top + BOARD_D * tilt * cell;
    return;
  }
  // Give the far row room for both the heroes and the role emblems.
  let maxTilt = 1;
  if (H > W) maxTilt = 1.15;
  const HEAD = 0.85,
    wide = (W * 0.98) / BOARD_W,
    // The board is seen at about 50° (depth on screen ~0.62 of its width); on a tall screen the camera looks down
    // more steeply so the board fills the height instead of leaving empty space.
    tilt = Math.max(0.62, Math.min(maxTilt, (H - top - bottom - HEAD * wide) / (BOARD_D * wide))),
    cell = Math.max(1, Math.min(wide, (H - top - bottom) / (BOARD_D * tilt + HEAD))),
    boardH = BOARD_D * tilt * cell,
    spare = H - top - bottom - HEAD * cell - boardH;
  view.cell = cell;
  view.cx = W / 2;
  view.y0 = top + HEAD * cell + spare * 0.5;
  view.y1 = view.y0 + boardH;
}

const sprites = Object.fromEntries(CHARACTERS.map((id) => [id, {}]));
// Heroes drawn from one generated sheet (rows = directions, columns = poses); see sheet-sprites.js.
const sheetFrames = {};
let spritesReady = null;
function loadSprites() {
  spritesReady = Promise.all([
    // Without the badge picture the vector badges stay.
    loadBadges().catch(() => {}),
    ...CHARACTERS.map(async (id) => {
      const profile = characterProfiles[id] || (characterProfiles[id] = await (await fetch("/assets/characters/" + id + "/manifest.json")).json());
      if (profile.sheet) {
        sheetFrames[id] = await loadSheetFrames(id, profile);
        return;
      }
      // Only the front sprites, exactly as in the 3×3 battle.
      for (const viewName of ["front"])
        for (const [state, config] of Object.entries(profile.states))
          sprites[id][state + "/" + viewName] = config.files.map((file) => {
            const image = new Image();
            image.src = "/assets/characters/" + id + "/sprites/" + viewName + "/" + file;
            return image;
          });
    }),
  ]);
  return spritesReady;
}
function poseImage(f, viewName) {
  const state = f.cast > 0 ? "attack" : f.moving ? "walk" : "idle",
    frames = sprites[f.character][state + "/" + viewName] || sprites[f.character][state + "/front"] || [];
  if (!frames.length) return null;
  const index = state === "walk" ? Math.floor((f.walk % 1) * frames.length) : state === "attack" ? Math.min(frames.length - 1, Math.floor((1 - f.cast / 0.42) * frames.length)) : 0;
  return frames[index];
}
// On a narrow phone screen the hexes are small, so the fighters stand a bit taller than one hex.
function fighterHeight(s) {
  let scale = 1.12;
  if (view.W < 600) scale *= 1.15;
  return view.cell * scale * s;
}
function drawSheetFighter(g, f, p, frames) {
  const t = f.target && f.target.hp > 0 ? f.target : null,
    m = f.move,
    dx = m ? m.toX - m.fromX : t ? t.x - f.x : f.dirX ?? 0,
    dy = m ? m.toY - m.fromY : t ? t.y - f.y : f.dirY ?? (f.team ? 1 : -1),
    dir = steadyDirection(f, dx, dy);
  f.dirX = dx;
  f.dirY = dy;
  const state = f.cast > 0 ? "attack" : f.moving ? "walk" : "idle",
    list = frames[state + "/" + dir.row] || frames["idle/" + dir.row];
  if (!list?.length) return;
  const index = state === "walk" ? Math.floor((f.walk % 1) * list.length) : state === "attack" ? Math.min(list.length - 1, Math.floor((1 - f.cast / 0.42) * list.length)) : 0,
    fr = list[index],
    z = (fighterHeight(p.s) * 1.05) / frames.height;
  g.save();
  // The leap rises about two body heights; at the top the hero looks a little bigger, as if closer to the camera.
  g.translate(p.x, p.y - (f.lift || 0) * fighterHeight(p.s) * JUMP_HEIGHT);
  g.scale(dir.flip * (1 + (f.lift || 0) * 0.15), 1 + (f.lift || 0) * 0.15);
  if (f.hit) g.filter = "brightness(1.35)";
  if (!f.moving && f.cast <= 0) g.scale(1, 1 + 0.004 * Math.sin((performance.now() / 1000) * 2 + f.index));
  // Enemies are tinted purple: rings and health bars alone did not tell the teams apart in a crowd.
  drawSheetFrame(g, fr, z, f.team === 1, !battleStarted);
  g.restore();
  // Remembered for the death effect.
  f.pose = { fr, flip: dir.flip, tint: f.team === 1 };
}
function drawGroundMarks(g, f, p) {
  g.save();
  g.globalAlpha = 0.35;
  g.fillStyle = "#000";
  g.beginPath();
  // In the air the shadow shrinks under the leaping hero.
  const air = 1 - (f.lift || 0) * 0.6;
  g.ellipse(p.x, p.y, radiusOf(f) * view.cell * p.s * 1.1 * air, radiusOf(f) * view.cell * p.s * 0.45 * air, 0, 0, 7);
  g.fill();
  // Only a shadow: the teams are told apart by the purple tint of the enemies.
  g.globalAlpha = 1;
  g.restore();
}
function drawFighter(g, f) {
  const p = project(f.x, f.y),
    profile = characterProfiles[f.character];
  if (!profile) return;
  if (sheetFrames[f.character]) {
    drawGroundMarks(g, f, p);
    drawSheetFighter(g, f, p, sheetFrames[f.character]);
    return;
  }
  const t = f.target && f.target.hp > 0 ? f.target : null,
    // The same front sprites as the 3×3 battle; they only turn left or right toward the target.
    image = poseImage(f, "front");
  if (!image || !image.complete || !image.naturalWidth) return;
  const h = fighterHeight(p.s) * (profile.scale || 1),
    z = h / profile.visualHeight,
    // Same placement as drawMixedFighter in combat-mix.js.
    drawH = profile.canvas.height * z,
    drawW = Math.max(profile.canvas.width, image.naturalWidth) * z,
    ax = profile.anchor.x * z,
    ay = profile.anchor.y * z,
    dirX = t ? Math.sign(t.x - f.x) || f.facing || 1 : f.facing || (f.index % 2 ? -1 : 1),
    // Pepper and carrot sprites face right, the tomato faces left.
    flip = dirX * (f.character === "tomato" ? -1 : 1);
  f.facing = dirX;
  g.save();
  g.globalAlpha = 0.35;
  g.fillStyle = "#000";
  g.beginPath();
  g.ellipse(p.x, p.y, radiusOf(f) * view.cell * p.s * 1.1, radiusOf(f) * view.cell * p.s * 0.45, 0, 0, 7);
  g.fill();
  // Only a shadow: the teams are told apart by the purple tint of the enemies.
  g.globalAlpha = 1;
  g.translate(p.x, p.y);
  g.scale(flip, 1);
  if (f.hit) g.filter = "brightness(1.35)";
  // The same small motions as in the 3×3 battle: carrot lunge, tomato recoil, idle breathing.
  const k = h / 300;
  if (f.character === "carrot" && f.cast > 0) {
    const phase = Math.sin((1 - f.cast / 0.42) * Math.PI);
    g.translate(phase * 8 * k, -phase * k);
    g.rotate(phase * 0.04);
  }
  if (f.character === "tomato" && f.cast > 0) g.translate(Math.sin((1 - f.cast / 0.42) * Math.PI) * 6 * k, 0);
  if (!f.moving && f.cast <= 0) g.scale(1, 1 + 0.004 * Math.sin((performance.now() / 1000) * 2 + f.index));
  const img = image;
  g.drawImage(img, -ax, -ay, drawW, drawH);
  g.restore();
}
function fighterHead(f) {
  const { x, y, s } = project(f.x, f.y);
  const height = fighterHeight(s) * ((characterProfiles[f.character]?.scale || 1) * 1.02 + (f.lift || 0) * JUMP_HEIGHT);
  return { x, y: y - height, s };
}

function drawPlacementBadge(g, f) {
  const badge = BADGE_CANVAS[HERO_TAGS[f.character]?.[0]];
  if (!badge) return;
  const { x, y, s } = fighterHead(f);
  const size = Math.max(26, view.cell * 0.46 * s);
  g.save();
  g.shadowColor = "rgba(255,225,130,0.85)";
  g.shadowBlur = size * 0.18;
  g.drawImage(badge, x - size / 2, y - size * 0.8, size, size);
  g.restore();
  if (f.team !== 1) return;
  const markerX = x + size * 0.36;
  const markerY = y - size * 0.57;
  const radius = Math.max(4, size * 0.16);
  g.beginPath();
  g.moveTo(markerX, markerY - radius);
  g.lineTo(markerX + radius, markerY);
  g.lineTo(markerX, markerY + radius);
  g.lineTo(markerX - radius, markerY);
  g.closePath();
  g.fillStyle = "#3c294a";
  g.fill();
  g.strokeStyle = "#e2d0ed";
  g.lineWidth = 1.4;
  g.stroke();
}

function stackCombatLabels(labels, reserved = []) {
  const placed = [...reserved];
  const ordered = labels.sort((a, b) => b.y - a.y);
  for (const label of ordered) {
    const gap = 3;
    let blocker;
    do {
      blocker = placed.find((other) =>
        label.x < other.x + other.width + gap && label.x + label.width + gap > other.x &&
        label.y < other.y + other.height + gap && label.y + label.height + gap > other.y
      );
      if (blocker) label.y = blocker.y - label.height - gap;
    } while (blocker);
    placed.push(label);
  }
  return ordered;
}

function combatHealthLayout(fighters, camera) {
  const left = -camera.x / camera.scale;
  const right = left + view.W / camera.scale;
  const height = 11;
  const plates = [];
  for (const f of fighters) {
    const head = fighterHead(f);
    if (head.x < left || head.x > right) continue;
    const width = Math.max(28, Math.round(view.cell * 0.58 * head.s));
    const x = Math.max(left + 2, Math.min(right - width - 2, head.x - width / 2));
    plates.push({ f, x, y: head.y - height - 2, width, height });
  }
  return stackCombatLabels(plates);
}

function drawCombatHealth(g, layout) {
  g.save();
  for (const { f, x, y, width } of layout) {
    const teamColor = TEAM_COLORS[f.team];
    const health = Math.max(0, Math.min(1, f.hp / f.max));
    const mana = Math.max(0, Math.min(1, f.mana / f.stats.mana));
    g.fillStyle = "#5f4a37";
    g.fillRect(x, y, width, 6);
    g.fillStyle = teamColor;
    g.fillRect(x, y, width * health, 6);
    g.fillStyle = "#334653";
    g.fillRect(x, y + 8, width, 3);
    g.fillStyle = "#69c8ff";
    g.fillRect(x, y + 8, width * mana, 3);
  }
  g.restore();
}
function hexPath(g, col, row, inset = 0.94) {
  const c = hexCenter(col, row);
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i * Math.PI) / 3,
      q = project(c.x + Math.cos(a) * HEX * inset, c.y + Math.sin(a) * HEX * inset);
    i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y);
  }
  g.closePath();
}
function placementSwap(hero, cell) {
  return alive(hero.team).find((ally) => ally !== hero && hexDist(ally, cell) === 0);
}

function placementCoverage(hero, origin) {
  const { character, team } = hero;
  const from = { col: hero.col, row: hero.row };
  const swap = placementSwap(hero, origin);
  const allies = alive(team).filter((ally) => ally !== hero).map((ally) => {
    if (ally === swap) return { ...ally, ...from };
    return ally;
  });
  const foes = alive(1 - team);
  const proposed = { ...hero, ...origin, ...hexCenter(origin.col, origin.row) };
  const isOccupied = (cell) => allies.some((ally) => hexDist(ally, cell) === 0) || foes.some((foe) => hexDist(foe, cell) === 0);
  const coverage = { origin, from, swap, ...previewOpening(proposed, foes, isOccupied) };
  const { target, landing } = coverage;

  let attackFrom = proposed;
  if (landing) attackFrom = { ...proposed, ...landing };
  coverage.attackable = foes.filter((foe) => inRange(attackFrom, foe));

  const radius = CASTER_EFFECT_RADIUS[character];
  if (character === "tomato" || character === "walnut" || character === "grape" || character === "peach") {
    const recipients = allies.filter((ally) => hexDist(origin, ally) <= radius);
    if (character === "peach") {
      coverage.heal = recipients;
    } else {
      coverage.shield = recipients;
    }
  }
  if (character === "beet" || character === "parsley" || character === "cabbage") {
    coverage.affectedFoes = foes.filter((foe) => hexDist(origin, foe) <= radius);
  }
  if (inRange(proposed, target)) {
    if (character === "onion") {
      coverage.affectedFoes = [target, ...volleyTargets(target)];
    } else if (TARGET_SPLASH_RADIUS[character]) {
      coverage.splash = { target, radius: TARGET_SPLASH_RADIUS[character] };
      coverage.affectedFoes = foes.filter((foe) => hexDist(target, foe) <= coverage.splash.radius);
    }
  }
  return coverage;
}

function previewOpening(hero, foes, isOccupied) {
  if (hero.character === "carrot") {
    const { quarry, spot } = findHunt(hero, foes, isOccupied);
    if (spot) return { target: quarry, landing: spot };
    if (quarry) {
      if (inRange(hero, quarry)) return { target: quarry };
      const path = attackPath(hero, quarry, isOccupied);
      if (path) return { target: quarry, path };
    }
  }
  const target = closestFoe(hero);
  if (target && !inRange(hero, target)) return { target, path: attackPath(hero, target, isOccupied) };
  return { target };
}

const COVERAGE_COLORS = {
  attack: { fill: "#e6444d45", edge: "#ff8187" },
  offense: { fill: "#ed525b99", edge: "#ffaab1" },
  shield: { fill: "#48baffbb", edge: "#b5eaff" },
  heal: { fill: "#5cdb70bb", edge: "#c0ffa9" },
  jump: { fill: "#a477f588", edge: "#e3caff" },
  swap: { fill: "#ffca5266", edge: "#ffdf7b" },
};

const PLACEMENT_COLORS = {
  grid: "#c6ad8770",
  zone: { fill: "#6da9a434", edge: "#6da9a4b8" },
  available: { fill: "#a7ddd54a", edge: "#a7ddd5" },
  selected: "#f6cf72",
};

function drawCoverageHex(g, cell, inset, colors, lineWidth) {
  hexPath(g, cell.col, cell.row, inset);
  g.fillStyle = colors.fill;
  g.fill();
  g.strokeStyle = colors.edge;
  g.lineWidth = lineWidth;
  g.stroke();
}

function drawPlacementArrow(g, cells, color) {
  const points = cells.map((cell) => {
    const { x, y } = hexCenter(cell.col, cell.row);
    return project(x, y);
  });
  const start = points[0], from = points.at(-2), to = points.at(-1);
  const angle = Math.atan2(to.y - from.y, to.x - from.x), tip = Math.max(7, view.cell * 0.21);
  g.save();
  g.strokeStyle = color;
  g.lineWidth = Math.max(2, view.cell * 0.055);
  g.shadowColor = "#28180f";
  g.shadowBlur = 5;
  g.setLineDash([tip * 0.72, tip * 0.45]);
  g.beginPath();
  g.moveTo(start.x, start.y);
  for (let i = 1; i < points.length; i++) g.lineTo(points[i].x, points[i].y);
  g.stroke();
  g.setLineDash([]);
  g.beginPath();
  for (const side of [-0.55, 0.55]) {
    g.moveTo(to.x - tip * Math.cos(angle + side), to.y - tip * Math.sin(angle + side));
    g.lineTo(to.x, to.y);
  }
  g.stroke();
  g.restore();
}

function drawPlacementTarget(g, target) {
  const { x, y, s } = project(target.x, target.y);
  const radius = Math.max(7, view.cell * s * 0.18);
  g.save();
  g.strokeStyle = "#ffaf9f";
  g.lineWidth = Math.max(2, radius * 0.18);
  g.shadowColor = "#5c140e";
  g.shadowBlur = 5;
  g.beginPath();
  g.arc(x, y, radius, 0, Math.PI * 2);
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2, dx = Math.cos(angle) * radius, dy = Math.sin(angle) * radius;
    g.moveTo(x + dx * 0.68, y + dy * 0.68);
    g.lineTo(x + dx * 1.32, y + dy * 1.32);
  }
  g.stroke();
  g.restore();
}

function drawPlacementSelection(g, fighter) {
  const { x, y, s } = project(fighter.x, fighter.y);
  const radius = view.cell * s * 0.38;
  g.save();
  g.beginPath();
  g.ellipse(x, y, radius, radius * 0.47, 0, 0, Math.PI * 2);
  g.strokeStyle = "#382715";
  g.lineWidth = 5;
  g.stroke();
  g.strokeStyle = PLACEMENT_COLORS.selected;
  g.lineWidth = 2.5;
  g.stroke();
  g.restore();
}

function drawBoard(g, coverage, selected) {
  const origin = coverage?.origin;
  const source = coverage?.from || selected;
  const occupied = new Set();
  if (selected) {
    for (const fighter of alive(0)) {
      if (fighter !== selected) occupied.add(fighter.row * COLS + fighter.col);
    }
  }
  for (let row = 0; row < ROWS; row++)
    for (let col = 0; col < COLS; col++) {
      hexPath(g, col, row);
      const mine = row >= ROWS_PER_SIDE;
      g.fillStyle = "#952e191a";
      if (mine) g.fillStyle = "#526c1918";
      g.strokeStyle = "#fff0c454";
      g.lineWidth = Math.max(1, view.cell * 0.025);
      if (!battleStarted) {
        g.strokeStyle = PLACEMENT_COLORS.grid;
        if (mine) {
          g.fillStyle = PLACEMENT_COLORS.zone.fill;
          g.strokeStyle = PLACEMENT_COLORS.zone.edge;
          const isSource = source?.col === col && source.row === row;
          if (selected && !isSource && !occupied.has(row * COLS + col)) {
            g.fillStyle = PLACEMENT_COLORS.available.fill;
            g.strokeStyle = PLACEMENT_COLORS.available.edge;
            g.lineWidth = Math.max(1.6, view.cell * 0.039);
          }
        }
      }
      g.fill();
      g.stroke();
      if (coverage) {
        const cell = { col, row };
        const attack = coverage.attackable.some((foe) => hexDist(foe, cell) === 0);
        const shield = coverage.shield?.some((ally) => hexDist(ally, cell) === 0);
        const heal = coverage.heal?.some((ally) => hexDist(ally, cell) === 0);
        const affected = coverage.affectedFoes?.some((foe) => hexDist(foe, cell) === 0);
        const splash = coverage.splash && hexDist(coverage.splash.target, cell) <= coverage.splash.radius;
        const line = Math.max(1.3, view.cell * 0.031);
        if (splash || attack) drawCoverageHex(g, cell, 0.9, COVERAGE_COLORS.attack, line);
        if (affected) drawCoverageHex(g, cell, 0.73, COVERAGE_COLORS.offense, line);
        if (shield) drawCoverageHex(g, cell, 0.85, COVERAGE_COLORS.shield, line);
        if (heal) drawCoverageHex(g, cell, 0.85, COVERAGE_COLORS.heal, line);
        if (coverage.swap && hexDist(coverage.from, cell) === 0) drawCoverageHex(g, cell, 0.94, COVERAGE_COLORS.swap, line);
        if (coverage.landing?.col === col && coverage.landing.row === row) {
          drawCoverageHex(g, cell, 0.88, COVERAGE_COLORS.jump, Math.max(2, line * 1.8));
        }
      }
      if (origin?.col === col && origin.row === row) {
        hexPath(g, col, row);
        g.save();
        g.strokeStyle = PLACEMENT_COLORS.available.edge;
        g.lineWidth = Math.max(2, view.cell * 0.032);
        g.shadowColor = "#234b4b";
        g.shadowBlur = 5;
        g.stroke();
        g.restore();
      }
    }
  if (coverage?.swap) drawPlacementArrow(g, [origin, coverage.from], COVERAGE_COLORS.swap.edge);
  if (coverage?.landing) drawPlacementArrow(g, [origin, coverage.landing], COVERAGE_COLORS.jump.edge);
  if (coverage?.path?.length) drawPlacementArrow(g, [origin, ...coverage.path], COVERAGE_COLORS.attack.edge);
}
// A streak behind every shot, so a small arrow or tomato is easy to follow on a phone: a glowing line that thins
// and fades toward its tail, in the shot's own colour.
const SHOT_TRAIL = 9,
  TRAIL_COLOR = { onion: "255,244,200", tomato: "255,110,80", corn: "255,222,90", eggplant: "205,110,255", pepper: "255,160,50", cherry: "255,90,110", dill: "150,240,120" };
function drawShotTrail(g, s) {
  if (!s.path || s.path.length < 2) return;
  const pts = [...s.path, { x: s.x, y: s.y }].map((q) => {
      const p = project(q.x, q.y);
      return { x: p.x, y: p.y - fighterHeight(p.s) * 0.55, s: p.s };
    }),
    rgb = TRAIL_COLOR[s.kind] || TRAIL_COLOR.pepper,
    w = view.cell * (s.big ? 0.16 : 0.1);
  g.save();
  g.globalCompositeOperation = "lighter";
  g.lineCap = "round";
  for (let i = 1; i < pts.length; i++) {
    const k = i / (pts.length - 1);
    g.strokeStyle = `rgba(${rgb},${(0.75 * k).toFixed(2)})`;
    g.lineWidth = Math.max(1.5, w * pts[i].s * (0.25 + 0.75 * k));
    g.beginPath();
    g.moveTo(pts[i - 1].x, pts[i - 1].y);
    g.lineTo(pts[i].x, pts[i].y);
    g.stroke();
  }
  g.restore();
}
function drawShots(g) {
  for (const s of shots) {
    drawShotTrail(g, s);
    const p = project(s.x, s.y),
      y = p.y - fighterHeight(p.s) * 0.55;
    if (s.kind === "onion") {
      // An arrow along its flight: a light shaft with a dark edge, so it shows on the brown ground.
      const a = Math.atan2(project(s.to.x, s.to.y).y - p.y, project(s.to.x, s.to.y).x - p.x),
        l = view.cell * 0.36 * p.s,
        lw = Math.max(2, view.cell * 0.045);
      g.save();
      g.translate(p.x, y);
      g.rotate(a);
      g.lineCap = "round";
      g.strokeStyle = "#2a1a0c";
      g.lineWidth = lw + 2;
      g.beginPath();
      g.moveTo(-l, 0);
      g.lineTo(l * 0.6, 0);
      g.stroke();
      g.strokeStyle = "#f3dca0";
      g.lineWidth = lw;
      g.stroke();
      // Fletching at the tail.
      g.fillStyle = "#e8f4ff";
      g.beginPath();
      g.moveTo(-l, 0);
      g.lineTo(-l * 0.7, -l * 0.2);
      g.lineTo(-l * 0.55, 0);
      g.lineTo(-l * 0.7, l * 0.2);
      g.fill();
      g.fillStyle = "#f2f4f7";
      g.strokeStyle = "#2a1a0c";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(l * 1.05, 0);
      g.lineTo(l * 0.5, -l * 0.24);
      g.lineTo(l * 0.5, l * 0.24);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    } else if (s.kind === "eggplant") {
      const r = view.cell * (s.big ? 0.2 : 0.11) * p.s,
        q = g.createRadialGradient(p.x, y, 0, p.x, y, r * 2);
      q.addColorStop(0, "#fbe6ff");
      q.addColorStop(0.35, "#c04bff");
      q.addColorStop(1, "#7a1bd000");
      g.fillStyle = q;
      g.beginPath();
      g.arc(p.x, y, r * 2, 0, 7);
      g.fill();
    } else if (s.kind === "corn") {
      // A corn kernel: small yellow oval.
      g.fillStyle = "#ffd23a";
      g.strokeStyle = "#b8860b";
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(p.x, y, view.cell * (s.big ? 0.11 : 0.07) * p.s, view.cell * (s.big ? 0.08 : 0.05) * p.s, 0, 0, 7);
      g.fill();
      g.stroke();
    } else if (s.kind === "cherry" || s.kind === "dill") {
      // A thrown blade spinning in flight: the cherry's curved dagger, the dill's leaf.
      const l = view.cell * (s.big ? 0.26 : 0.2) * p.s,
        spin = performance.now() / 60;
      g.save();
      g.translate(p.x, y);
      g.rotate(spin);
      g.strokeStyle = "#2a1a0c";
      g.lineWidth = 1.2;
      g.fillStyle = s.kind === "cherry" ? "#e9e3d2" : "#7bd14a";
      g.beginPath();
      g.moveTo(-l, 0);
      g.quadraticCurveTo(0, -l * 0.55, l, 0);
      g.quadraticCurveTo(0, -l * 0.2, -l, 0);
      g.fill();
      g.stroke();
      g.fillStyle = s.kind === "cherry" ? "#b8862f" : "#3f8a22";
      g.fillRect(-l * 0.25, -l * 0.08, l * 0.5, l * 0.16);
      g.restore();
    } else if (s.kind === "tomato") {
      // A cherry tomato: bigger than before, with a dark edge and a shine so it reads against the ground.
      const r = view.cell * 0.12 * p.s;
      g.fillStyle = "#e3241a";
      g.strokeStyle = "#4a0c06";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(p.x, y, r, 0, 7);
      g.fill();
      g.stroke();
      g.fillStyle = "#ffd0c0";
      g.beginPath();
      g.arc(p.x - r * 0.35, y - r * 0.35, r * 0.28, 0, 7);
      g.fill();
      g.fillStyle = "#3f8a22";
      g.beginPath();
      g.arc(p.x, y - r * 0.85, r * 0.38, 0, 7);
      g.fill();
    } else {
      const r = view.cell * (s.big ? 0.2 : 0.1) * p.s,
        q = g.createRadialGradient(p.x, y, 0, p.x, y, r * 2);
      q.addColorStop(0, "#fffde0");
      q.addColorStop(0.35, "#ffb52e");
      q.addColorStop(1, "#ff3c0800");
      g.fillStyle = q;
      g.beginPath();
      g.arc(p.x, y, r * 2, 0, 7);
      g.fill();
    }
  }
  for (const b of blasts) {
    const p = project(b.x, b.y),
      a = b.t / b.life;
    g.strokeStyle = `rgba(255,120,30,${(0.9 * a).toFixed(2)})`;
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(p.x, p.y, b.r * view.cell * p.s * (1.2 - a * 0.2), b.r * view.cell * p.s * 0.55, 0, 0, 7);
    g.stroke();
  }
}
// A puff of dust on the ground: a few trail pieces at one spot.
function dust(x, y, n) {
  for (let i = 0; i < n; i++) trails.push({ x: x + (Math.random() - 0.5) * 0.5, y: y + (Math.random() - 0.5) * 0.3, kind: "dust", t: 0.55, life: 0.55, seed: Math.random() });
}
// Trails on the ground behind running fighters: dust clouds that swell and fade, or small flames that rise.
function drawTrails(g) {
  for (const e of trails) {
    const p = project(e.x, e.y),
      k = 1 - e.t / e.life,
      a = e.t / e.life,
      size = view.cell * p.s;
    g.save();
    if (e.kind === "mote") {
      // A small walking mark at waist height: embers and magic rise, leaves and pollen drift down.
      const h = fighterHeight(p.s),
        up = e.mote === "ember" || e.mote === "magic",
        y = p.y - h * 0.4 + (up ? -1 : 1) * k * h * 0.3,
        x = p.x + Math.sin(e.seed * 6.28 + k * 4) * size * 0.06,
        r = size * (e.mote === "leaf" ? 0.05 : 0.035) * (0.6 + a * 0.4),
        color = { ember: "255,140,40", magic: "190,110,255", leaf: "120,200,70", pollen: "255,225,90" }[e.mote];
      g.fillStyle = `rgba(${color},${(0.9 * a).toFixed(2)})`;
      g.shadowColor = `rgba(${color},0.8)`;
      g.shadowBlur = r * 3;
      g.beginPath();
      if (e.mote === "leaf") g.ellipse(x, y, r * 1.6, r * 0.7, e.seed * 6.28 + k * 3, 0, 7);
      else g.arc(x, y, r, 0, 7);
      g.fill();
    } else if (e.kind === "air") {
      // A glowing mote left in the air by the leaping assassin: bright, small, fading fast.
      const h = fighterHeight(p.s),
        y = p.y - e.lift * h * JUMP_HEIGHT - h * 0.5,
        r = size * 0.11 * a,
        q = g.createRadialGradient(p.x, y, 0, p.x, y, r * 2);
      q.addColorStop(0, `rgba(255,255,235,${(0.95 * a).toFixed(2)})`);
      q.addColorStop(0.45, `rgba(255,170,60,${(0.6 * a).toFixed(2)})`);
      q.addColorStop(1, "rgba(255,120,30,0)");
      g.fillStyle = q;
      g.beginPath();
      g.arc(p.x, y, r * 2, 0, 7);
      g.fill();
    } else if (e.kind === "fire") {
      const r = size * (0.12 - k * 0.06),
        y = p.y - size * k * 0.35,
        q = g.createRadialGradient(p.x, y, 0, p.x, y, r * 2);
      q.addColorStop(0, `rgba(255,240,160,${(0.9 * a).toFixed(2)})`);
      q.addColorStop(0.4, `rgba(255,120,20,${(0.7 * a).toFixed(2)})`);
      q.addColorStop(1, "rgba(255,60,0,0)");
      g.fillStyle = q;
      g.beginPath();
      g.arc(p.x + (e.seed - 0.5) * size * 0.15, y, r * 2, 0, 7);
      g.fill();
    } else {
      // Light, almost white dust, so it shows on the brown ground; it swells and drifts up a little.
      g.fillStyle = `rgba(${(225 + e.seed * 25) | 0},${(210 + e.seed * 25) | 0},${(175 + e.seed * 30) | 0},${(0.7 * a).toFixed(2)})`;
      g.beginPath();
      g.ellipse(p.x + (e.seed - 0.5) * size * 0.2, p.y - size * (0.06 + k * 0.12), size * (0.1 + k * 0.22), size * (0.07 + k * 0.12), 0, 0, 7);
      g.fill();
    }
    g.restore();
  }
}
// Hit effects: a short mark on the target, by weapon. Small and quick (a quarter second), so a crowded fight stays readable.
const WEAPON = {
  pepper: "fire",
  eggplant: "magic",
  tomato: "juice",
  onion: "arrow",
  corn: "kernel",
  carrot: "thrust",
  beet: "slash",
  peach: "slash",
  zucchini: "blunt",
  cucumber: "blunt",
  potato: "blunt",
  walnut: "blunt",
  cabbage: "blunt",
  pineapple: "blunt",
  parsley: "blunt",
  grape: "slash",
  banana: "slash",
  cherry: "slash",
  dill: "slash",
};
function impact(t, src, big) {
  const kind = WEAPON[src?.character] || "blunt",
    life = kind === "fire" || kind === "magic" ? 0.32 : 0.24;
  impacts.push({ x: t.x, y: t.y, kind, big, t: life, life, ang: Math.atan2(t.y - src.y, t.x - src.x), seed: Math.random() * 6.28 });
  sfx("hit", { kind, big, who: src?.character });
}
function drawImpacts(g) {
  for (const e of impacts) {
    const p = project(e.x, e.y),
      h = fighterHeight(p.s),
      k = 1 - e.t / e.life,
      a = e.t / e.life,
      r = h * (e.big ? 0.55 : 0.4),
      x = p.x,
      y = p.y - h * 0.45,
      // Screen direction of the blow: depth is squeezed by the camera tilt.
      dx = Math.cos(e.ang),
      dy = Math.sin(e.ang) * 0.6;
    g.save();
    g.lineCap = "round";
    if (e.kind === "fire" || e.kind === "magic" || e.kind === "kernel") {
      // A soft flash that swells and fades, with a few embers or motes.
      const [core, mid] = e.kind === "fire" ? ["255,250,220", "255,140,30"] : e.kind === "magic" ? ["245,225,255", "170,80,255"] : ["255,250,210", "255,215,70"],
        R = r * (e.kind === "kernel" ? 0.7 : 1) * (0.6 + k * 0.6),
        q = g.createRadialGradient(x, y, 0, x, y, R);
      q.addColorStop(0, `rgba(${core},${(0.9 * a).toFixed(2)})`);
      q.addColorStop(0.45, `rgba(${mid},${(0.6 * a).toFixed(2)})`);
      q.addColorStop(1, `rgba(${mid},0)`);
      g.fillStyle = q;
      g.beginPath();
      g.arc(x, y, R, 0, 7);
      g.fill();
      g.fillStyle = `rgba(${mid},${a.toFixed(2)})`;
      for (let i = 0; i < 5; i++) {
        const t = e.seed + i * 1.26,
          d = r * (0.4 + k * 0.9);
        g.beginPath();
        g.arc(x + Math.cos(t) * d, y + Math.sin(t) * d * 0.8, Math.max(1.5, r * 0.09 * (0.5 + a * 0.5)), 0, 7);
        g.fill();
      }
    } else if (e.kind === "juice") {
      // Tomato juice: a few red drops thrown back from the hit.
      g.fillStyle = `rgba(220,30,25,${(0.9 * a).toFixed(2)})`;
      for (let i = 0; i < 7; i++) {
        const t = Math.atan2(dy, dx) + (i - 3) * 0.6 + Math.sin(e.seed + i * 2.1) * 0.25,
          d = r * (0.25 + k * 0.85) * (0.6 + ((i * 37) % 10) / 15);
        g.beginPath();
        g.arc(x + Math.cos(t) * d, y + Math.sin(t) * d + k * k * r * 0.5, Math.max(2, r * 0.16 * (1 - k * 0.5)), 0, 7);
        g.fill();
      }
    } else if (e.kind === "slash") {
      // A blade: a bright crescent swept across the body, drawn quickly then fading.
      const sweep = Math.min(1, k * 3),
        tilt = e.seed > 3.14 ? 0.5 : -0.5,
        from = Math.PI + 0.3,
        to = from + (Math.PI - 0.6) * sweep;
      g.translate(x, y);
      g.rotate(tilt);
      g.fillStyle = `rgba(255,255,240,${(0.85 * a).toFixed(2)})`;
      g.beginPath();
      g.ellipse(0, 0, r * 1.1, r * 0.55, 0, from, to);
      g.ellipse(0, -r * 0.14, r * 0.95, r * 0.3, 0, to, from, true);
      g.fill();
    } else {
      // A thrust (spear, arrow) or a blunt blow (mace, club, hammer): short rays from the point of impact.
      const rays = e.kind === "blunt" ? 7 : 4,
        len = r * (e.kind === "blunt" ? 0.75 : 0.55) * (0.5 + k * 0.7);
      g.strokeStyle = e.kind === "blunt" ? `rgba(255,236,170,${(0.9 * a).toFixed(2)})` : `rgba(255,255,255,${(0.85 * a).toFixed(2)})`;
      g.lineWidth = Math.max(2, r * 0.1);
      for (let i = 0; i < rays; i++) {
        const t = e.kind === "blunt" ? e.seed + (i * 6.28) / rays : Math.atan2(-dy, -dx) + (i - (rays - 1) / 2) * 0.55,
          c = Math.cos(t),
          s = Math.sin(t);
        g.beginPath();
        g.moveTo(x + c * len * 0.35, y + s * len * 0.35);
        g.lineTo(x + c * len, y + s * len);
        g.stroke();
      }
      if (e.kind === "blunt") {
        // A small dust ring at the feet for the heavy blows.
        g.strokeStyle = `rgba(200,170,120,${(0.5 * a).toFixed(2)})`;
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(p.x, p.y, r * (0.6 + k), r * (0.25 + k * 0.35), 0, 0, 7);
        g.stroke();
      }
    }
    g.restore();
  }
}
function drawFloaters(g, healthLayout, camera) {
  const left = -camera.x / camera.scale;
  const right = left + view.W / camera.scale;
  const labels = [];
  g.save();
  g.textAlign = "center";
  for (const f of floaters) {
    const p = project(f.x, f.y);
    if (p.x < left || p.x > right) continue;
    const rise = (0.8 - Math.min(0.8, f.t)) * view.cell * 0.6;
    const size = Math.round(Math.max(14, view.cell * 0.22 * (f.size || 1)));
    const font = `900 ${size}px system-ui`;
    g.font = font;
    if (f.font !== font) {
      f.font = font;
      f.width = Math.ceil(g.measureText(f.text).width) + 4;
    }
    const width = f.width;
    const x = Math.max(left + 2, Math.min(right - width - 2, p.x - width / 2));
    const baseline = p.y - fighterHeight(p.s) * (f.lift || 1.15) - rise;
    labels.push({ f, x, y: baseline - size, width, height: size + 4, size, font });
  }
  for (const { f, x, y, width, size, font } of stackCombatLabels(labels, healthLayout)) {
    g.globalAlpha = Math.min(1, f.t / 0.5);
    g.font = font;
    g.lineWidth = 3;
    g.strokeStyle = "#000b";
    g.strokeText(f.text, x + width / 2, y + size);
    g.fillStyle = f.color;
    g.fillText(f.text, x + width / 2, y + size);
  }
  g.restore();
}
function render(g, coverage, selected, camera) {
  g.clearRect(0, 0, view.W, view.H);
  g.save();
  g.translate(camera.x, camera.y);
  g.scale(camera.scale, camera.scale);
  drawBoard(g, coverage, selected);
  if (selected) drawPlacementSelection(g, selected);
  const live = F.filter((f) => f.hp > 0).sort((a, b) => a.y - b.y);
  drawTrails(g);
  for (const f of live) drawFighter(g, f);
  if (coverage?.target) drawPlacementTarget(g, coverage.target);
  drawDeaths(g);
  drawShots(g);
  drawImpacts(g);
  if (battleStarted) {
    const healthLayout = combatHealthLayout(live, camera);
    drawFloaters(g, healthLayout, camera);
    drawCombatHealth(g, healthLayout);
  } else {
    for (const f of live) drawPlacementBadge(g, f);
  }
  g.restore();
}

// ---------- Page ----------
function formatTime(t) {
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
}
function placementPointerMoved(press, point) {
  return press.moved || Math.hypot(point.x - press.x, point.y - press.y) > 8;
}

function initPage() {
  const canvas = document.querySelector("#cv");
  if (!canvas) return;
  const scorePanel = document.querySelector(".top");
  const actionPanel = document.querySelector(".bottom");
  const placementNote = document.querySelector("#placementNote");
  const camera = { scale: 1, x: 0, y: 0 };
  const sceneFrame = globalThis.frameElement;
  const backdrop = sceneFrame?.parentElement?.closest(".arena-backdrop") ?? document.documentElement;
  let placementHero = null;
  let tapCoverage = null;
  // A tall phone screen: 6 columns and as many rows as fit the height (the board fills the screen to the edges);
  // a wide screen: the TFT board, 7 × 4 per side. Chosen again when the phone is turned, while nobody fights yet.
  function boardInsets(width, height) {
    let bottom = height - actionPanel.offsetTop + 8;
    if (compactLandscape(width, height) && actionPanel.hidden) bottom = 14;
    return { top: scorePanel.offsetTop + scorePanel.offsetHeight + 8, bottom };
  }
  function boardFor(w, h) {
    const insets = boardInsets(w, h);
    h -= insets.top + insets.bottom;
    // The deep phone board for a phone held upright (decided by the screen, not by the field, whose height changes
    // with the panels around it); a phone turned sideways and any big screen get the TFT board.
    const upright = globalThis.innerHeight > globalThis.innerWidth && globalThis.innerWidth < 600;
    if (!upright) return { cols: 7, rows: 4, far: 0.74 };
    const cell = (w * 0.98) / 6.5,
      depth = (h - cell * 0.7 - 8) / (cell * PHONE_TILT),
      rows = Math.floor((depth - 2 * HEX) / ROW_STEP) + 1;
    return { cols: 6, rows: Math.max(4, Math.min(7, Math.floor(rows / 2))), far: 0.88 };
  }
  function useBoard(b) {
    FAR = b.far;
    setBoard(b.cols, b.rows);
  }
  const box0 = canvas.getBoundingClientRect();
  useBoard(boardFor(box0.width, box0.height));
  const g = canvas.getContext("2d"),
    $ = (s) => document.querySelector(s),
    dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  let drag = null;
  function syncBackdropCamera() {
    backdrop.style.setProperty("--arena-camera-transform", `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`);
  }

  function moveCamera(scale, anchor, screen) {
    positionArenaCamera(camera, scale, anchor, screen, view.W, view.H);
    syncBackdropCamera();
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (r.width < 50 || r.height < 50) return;
    if (view.W && view.H) {
      camera.x *= r.width / view.W;
      camera.y *= r.height / view.H;
    }
    if (backdrop !== document.documentElement) {
      const frameRect = sceneFrame.getBoundingClientRect();
      const hostRect = backdrop.getBoundingClientRect();
      const frameStyle = sceneFrame.ownerDocument.defaultView.getComputedStyle(sceneFrame);
      // The backdrop covers the host's safe areas, so its transform pivots at the canvas origin.
      const left = frameRect.left - hostRect.left + sceneFrame.clientLeft + parseFloat(frameStyle.paddingLeft) + r.left;
      const top = frameRect.top - hostRect.top + sceneFrame.clientTop + parseFloat(frameStyle.paddingTop) + r.top;
      backdrop.style.setProperty("--arena-camera-origin", `${left}px ${top}px`);
    }
    syncBackdropCamera();
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // The phone was turned before the battle: take the board that fits the new shape and set the squads again.
    const b = boardFor(r.width, r.height);
    if (!battleStarted && F.length && (b.cols !== COLS || b.far !== FAR)) {
      clearPlacementPress();
      selectPlacementHero(null);
      // Keep both squads and the player's placement: each hero goes to the nearest free hex of the same place on the new board.
      const spots = F.map((f) => ({ f, u: (f.col + 0.5) / COLS, v: f.team ? f.row / ROWS_PER_SIDE : (f.row - ROWS_PER_SIDE) / ROWS_PER_SIDE }));
      useBoard(b);
      for (const f of F) f.col = f.row = -1;
      for (const { f, u, v } of spots) {
        const row = f.team ? Math.round(v * ROWS_PER_SIDE) : ROWS_PER_SIDE + Math.round(v * ROWS_PER_SIDE),
          c = hexCenter(Math.round(u * COLS - 0.5), Math.min(ROWS - 1, row)),
          spot = freeHexNear(f.team, c.x, c.y, f);
        placeOnHex(f, spot.col, spot.row);
      }
    }
    // Room above the board for the far row, whose bodies stand up over its edge.
    const insets = boardInsets(r.width, r.height);
    let top = insets.top;
    if (FAR > 0.8 && !compactLandscape(r.width, r.height)) top = Math.max(top + Math.min(52, ((r.width * 0.98) / BOARD_W) * 0.85), r.height * 0.235);
    layoutView(r.width, r.height, top, insets.bottom);
  }
  function selectPlacementHero(hero) {
    placementHero = hero;
    tapCoverage = null;
    let summary = "";
    let instruction = "Нажмите на бойца, затем на клетку";
    if (hero) {
      summary = TFT_NAMES[hero.character];
      instruction = "Выберите клетку для прогноза";
    }
    $("#placementSummary").textContent = summary;
    $("#placementInstruction").textContent = instruction;
  }
  function previewTappedPlacement(spot) {
    if (tapCoverage && hexDist(tapCoverage.origin, spot) === 0) {
      movePlacementHero(placementHero, spot, placementHero);
      selectPlacementHero(null);
      return;
    }
    tapCoverage = placementCoverage(placementHero, spot);
    const { target, shield, heal, swap } = tapCoverage;
    let summary = "Прогноз расстановки";
    if (target) summary = `Первая цель: ${TFT_NAMES[target.character]}`;
    if (heal?.length) summary = `Лечение рядом: ${heal.length}`;
    if (shield?.length) summary = `Щит рядом: ${shield.length}`;
    let instruction = "Нажмите эту клетку ещё раз, чтобы переставить";
    if (swap) instruction = `Нажмите ещё раз для обмена · ${TFT_NAMES[swap.character]}`;
    $("#placementSummary").textContent = summary;
    $("#placementInstruction").textContent = instruction;
  }
  // ---------- Squad picker: a screen before the board to choose the six heroes and read about each in large type ----------
  let draft = fitToBarn(lineup);
  // The group whose heroes the list shows (null: all heroes).
  let pickFilter = null;
  function portraitUrl(c) {
    return `/assets/garden/portraits/${c}.webp`;
  }
  let mode = "skirmish";
  let backPath = "/main";
  let backLabel = "На главную";
  const entrance = new URLSearchParams(location.search);
  if (entrance.get("mode") === "tournament" && CHARACTERS.reduce((count, hero) => count + inBarn(hero), 0) >= TOURNAMENT_MIN_FIGHTERS) {
    mode = "tournament";
  }
  if (entrance.get("from") === "garden") {
    backPath = "/garden";
    backLabel = "В огород";
  }
  const battleBack = $(".actions .gb-back");
  battleBack.href = backPath;
  battleBack.textContent = backLabel;
  let match = null;
  let placementDeadline = 0;
  let placementRemaining = null;
  let nextSkirmishDraft = [...draft];

  function newMatch() {
    const enemy = enemyLineup();
    match = { mode, round: 1, wins: [0, 0], enemy, base: [], over: false };
    if (mode === "tournament") {
      match.rosters = [tournamentRoster(lineup), rosterOf([...enemy, ...enemyLineup()])];
      match.active = match.rosters.map((roster) => roster.slice(0, TEAM_SIZE));
    } else {
      nextSkirmishDraft = [...lineup];
    }
    newBattle(false, enemy, match.mode);
    beginPlacement();
  }
  function beginPlacement(duration = PLACEMENT_SECONDS * 1000) {
    placementDeadline = performance.now() + duration;
    selectPlacementHero(null);
    setPlacementControls(true);
    $("#team").hidden = true;
    hud();
  }
  function setPlacementControls(active) {
    placementNote.hidden = !active;
    $("#placementCountdown").hidden = !active;
    $("#editPlacement").hidden = !active;
    battleBack.hidden = active;
  }
  function editPlacement() {
    if (!placementDeadline) return;
    placementRemaining = placementDeadline - performance.now();
    if (placementRemaining <= 0) {
      placementRemaining = null;
      confirmPlacement();
      return;
    }
    placementDeadline = 0;
    clearPlacementPress();
    selectPlacementHero(null);
    draft = [...lineup];
    while (draft.length < targetSize()) draft.push(null);
    $("#picker").hidden = false;
    renderPicker();
  }
  function resumePlacement() {
    const duration = placementRemaining;
    placementRemaining = null;
    $("#picker").hidden = true;
    beginPlacement(duration);
  }
  function confirmPlacement() {
    if (!placementDeadline) return;
    clearPlacementPress();
    selectPlacementHero(null);
    if (heroCard.open) heroCard.close();
    placementDeadline = 0;
    setPlacementControls(false);
    startBattle();
    $(".bottom").hidden = true;
    hud();
  }
  // The battle's glory (decided 14.11.2026, numbers for the test): 10 for a match played, 20 more for a match won;
  // kept in localStorage "glory-battle", never falls. Titles: Новобранец → Боец → Ветеран → Полководец.
  const B_TITLES = [
    [0, "Новобранец"],
    [300, "Боец"],
    [1500, "Ветеран"],
    [5000, "Полководец"],
  ];
  const battleGlory = () => {
    try {
      return +localStorage.getItem("glory-battle") || 0;
    } catch {
      return 0;
    }
  };
  const battleTitle = (n) => B_TITLES.filter(([at]) => n >= at).pop()[1];
  function addBattleGlory(points) {
    try {
      localStorage.setItem("glory-battle", String(battleGlory() + points));
    } catch {}
  }
  // Gold varies with the result and whether the losing side won a round.
  function matchPay([a, b], mode) {
    if (mode === "skirmish") {
      if (a > b) return 400;
      return 100;
    }
    if (a > b && b === 0) return 1000;
    if (a > b) return 800;
    if (a < b && a === 0) return 200;
    if (a < b) return 300;
    return 500;
  }
  function listNames(list) {
    const counts = new Map();
    for (const hero of list) counts.set(hero, (counts.get(hero) || 0) + 1);
    return [...counts].map(([hero, count]) => {
      if (count > 1) return `${TFT_NAMES[hero]} ×${count}`;
      return TFT_NAMES[hero];
    }).join(", ");
  }
  function openNextPicker() {
    if (!$("#picker").hidden) return;
    if (match && !match.over && match.mode === "tournament") {
      match.round++;
      match.base = match.active[0].filter((unit) => !unit.eliminated).map((unit) => unit.hero);
      draft = match.active[0].map((unit) => {
        if (unit.eliminated) return null;
        return unit.hero;
      });
      while (draft.length < TEAM_SIZE) draft.push(null);
    } else {
      match = null;
      draft = fitToBarn(nextSkirmishDraft);
    }
    $("#picker").hidden = false;
    renderPicker();
  }
  function requestRematch() {
    if (!resultShown || match?.mode !== "skirmish" || !match.over || match.rematch) return;
    // The local opponent accepts. Keep its previous lineup and starting positions.
    match = { mode: "skirmish", rematch: true, round: 1, wins: [0, 0], over: false, enemy: match.enemy, base: [...lineup] };
    draft = [...lineup];
    $("#picker").hidden = false;
    renderPicker();
  }
  const swapping = () => match && !match.over && (match.round > 1 || match.rematch);
  function targetSize() {
    if (swapping() && match.mode === "tournament") {
      return Math.min(TEAM_SIZE, match.rosters[0].filter((unit) => !unit.eliminated).length);
    }
    return TEAM_SIZE;
  }
  function availableCopies(hero) {
    if (swapping() && match.mode === "tournament") {
      return match.rosters[0].filter((unit) => unit.hero === hero && !unit.eliminated).length;
    }
    return inBarn(hero);
  }
  // The replacement budget counts only fighters who survived the previous round.
  function keptPlaces(list) {
    const left = [...(match?.base || [])];
    return list.map((hero) => {
      if (!hero) return false;
      const i = left.indexOf(hero);
      if (i < 0) return false;
      left.splice(i, 1);
      return true;
    });
  }
  // How many heroes of the game belong to a group.
  const inGroup = (id) => CHARACTERS.filter((c) => HERO_TAGS[c]?.includes(id)).length;
  // A group's progress as dots: one per hero up to the top step, lit for those in the squad, a gap after each step.
  function steps(id, count) {
    const tiers = TRAITS[id].tiers;
    let out = "";
    for (let n = 1; n <= tiers[tiers.length - 1]; n++) out += `<i class="dot${n <= count ? " on" : ""}${tiers.includes(n) ? " step" : ""}"></i>`;
    return `<span class="dots" title="бонус при ${tiers.join(" и ")}">${out}</span>`;
  }
  // The groups whose bonus a hero would switch on or raise a step if taken into the squad.
  function gainsOf(c, chosen, t) {
    if (chosen.includes(c)) return [];
    const w = teamTraits([...chosen, c]);
    return (HERO_TAGS[c] || []).filter((id) => w[id].tier > t[id].tier);
  }
  // What each step of a group's bonus gives, in a few words.
  const BONUS_SHORT = {
    guard: ["все союзники +12 брони", "все союзники +24 брони"],
    shooter: ["стрелки бьют на 10% сильнее", "стрелки бьют на 30% сильнее"],
    fighter: ["бойцы атакуют на 25% чаще", "бойцы атакуют на 45% чаще"],
    fruit: ["плоды лечатся на 15% урона", "плоды лечатся на 30% урона"],
    root: ["корнеплоды +15% здоровья", "корнеплоды +30% здоровья"],
    grain: ["зёрна пробивают половину брони"],
    greens: ["зелень лечится 1,5% в секунду", "зелень лечится 3% в секунду"],
  };
  // A group's progress as "2/4": heroes in the squad over the next step of the bonus (the top one once reached).
  function progress(id, t) {
    const tiers = TRAITS[id].tiers;
    return `${t[id].count}/${tiers[t[id].tier] || tiers[tiers.length - 1]}`;
  }
  // A group in words: what the squad has of it now and what the next step gives.
  function groupNote(id, t) {
    const tr = TRAITS[id],
      { count, tier } = t[id],
      next = tr.tiers[tier],
      now = tier ? `<b>${tr.name} ${count}:</b> ${BONUS_SHORT[id][tier - 1]}.` : `<b>${tr.name} ${count}:</b> бонуса пока нет.`,
      more = next ? ` При ${next} разных (ещё ${next - count}): ${BONUS_SHORT[id][tier]}.` : " Это наибольший бонус.";
    return now + more;
  }
  // A hero of the squad whose groups have no bonus on yet: the first one to think of replacing.
  const idle = (c, t) => !(HERO_TAGS[c] || []).some((id) => t[id].tier);
  // Picker state besides the draft: a short message after a failed tap and the rules overlay.
  let pickNote = "";
  let pickHelp = false;
  const heroCard = $("#pickerHeroCard");
  const heroCardActions = heroCard.querySelector(".object-card-actions");
  const heroCardAction = heroCardActions.querySelector("button");
  heroCard.addEventListener("click", (event) => {
    if (event.target !== heroCard) return;
    const rect = heroCard.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
      heroCard.close();
    }
  });
  function openHeroCard(hero, status, details = "") {
    const picture = `<img class="face" src="${portraitUrl(hero)}" alt="">`;
    fillObjectCard(heroCard, TFT_NAMES[hero], picture, status, fighterCardDetails(hero) + details);
    heroCard.showModal();
    heroCard.querySelector(".object-card-scroll").scrollTop = 0;
    $("#pickerHeroTitle").focus({ preventScroll: true });
  }
  function renderPicker() {
    const box = $("#picker");
    if (!box || box.hidden) return;
    const chosen = draft.filter(Boolean),
      mine = new Set(chosen),
      t = teamTraits(chosen),
      size = targetSize(),
      full = chosen.length === size,
      // Between rounds only MATCH_SWAPS heroes of the round's squad may leave it; the rest are locked once that is
      // used up, so the squad can always be filled again. A hero put back counts as kept, whatever place it took.
      kept = keptPlaces(draft),
      left = MATCH_SWAPS - ((match?.base.length || 0) - kept.filter(Boolean).length),
      locked = (i) => swapping() && kept[i] && left <= 0;
    let title = `Отряд ${chosen.length}/${size}`;
    let modeControls = "";
    let rosterStatus = "";
    const editingPlacement = placementRemaining !== null;
    const lineupChanged = editingPlacement && draft.some((hero, index) => hero !== (lineup[index] ?? null));
    let back = `<a class="gb-back" href="${backPath}" target="_top" aria-label="${backLabel}">← Назад</a>`;
    if (editingPlacement) back = "";
    if (lineupChanged) back = '<button class="gb-back" type="button" id="resetPlacementEdit">Вернуть прежний состав</button>';
    const barracksCount = CHARACTERS.reduce((total, hero) => total + inBarn(hero), 0);
    if (swapping()) {
      title = `Реванш · замен осталось ${Math.max(0, left)}`;
      if (match.mode === "tournament") {
        title = `Раунд ${match.round}/${MATCH_ROUNDS} · замен осталось ${Math.max(0, left)}`;
        const gone = match.rosters[0].filter((unit) => unit.eliminated).map((unit) => unit.hero);
        const available = match.rosters[0].length - gone.length - chosen.length;
        rosterStatus = `<p class="pk-note">В строю ${chosen.length}/${size} · В запасе ${available} · Выбыли: ${listNames(gone) || "никто"}</p>`;
      }
    } else if (!editingPlacement) {
      let tournamentDisabled = "";
      let tournamentLabel = "Турнир";
      if (barracksCount < TOURNAMENT_MIN_FIGHTERS) {
        tournamentDisabled = "disabled";
        tournamentLabel += ` · ${TOURNAMENT_MIN_FIGHTERS}+`;
      }
      modeControls = `<div class="pk-modes" role="group" aria-label="Режим боя"><button class="pk-q" data-mode="skirmish" aria-pressed="${mode === "skirmish"}">Стычка</button><button class="pk-q" data-mode="tournament" aria-pressed="${mode === "tournament"}" title="Нужно от ${TOURNAMENT_MIN_FIGHTERS} бойцов" ${tournamentDisabled}>${tournamentLabel}</button></div>`;
    }
    const head = `<header class="pk-head"><h2>${title}</h2><div class="pk-links">${modeControls}<details class="pk-tools"><summary class="pk-q">Ещё</summary><div class="pk-tool-menu"><a class="pk-glory" href="/glory?tab=battle" target="_top">⚔ ${battleGlory()} · ${battleTitle(battleGlory())}</a><button type="button" data-help>Правила</button><a href="/scenes/garden/recovery.html" target="_top">Сброс игры</a></div></details></div></header>`;
    // Tapping a selected fighter takes it out. A locked fighter opens its details.
    const squad = Array.from({ length: TEAM_SIZE }, (_, i) => {
      const c = draft[i];
      if (!c) return `<div class="pk-slot empty">пусто</div>`;
      // A second copy adds nothing to the groups: it is marked like a hero without a bonus.
      const cls = [locked(i) && "locked", (idle(c, t) || draft.indexOf(c) < i) && "idle", pickFilter && HERO_TAGS[c]?.includes(pickFilter) && "hl"].filter(Boolean).join(" ");
      const role = HERO_TAGS[c][0];
      let action = `data-out="${i}"`;
      let label = `Убрать: ${TFT_NAMES[c]}`;
      let lock = "";
      if (locked(i)) {
        action = `data-info="${c}"`;
        label = `Подробнее: ${TFT_NAMES[c]}`;
        lock = '<i class="lock" aria-hidden="true">🔒</i>';
      }
      return `<button type="button" class="pk-slot ${cls}" ${action} aria-label="${label}" title="${label} · ${TRAITS[role].name}">
        <img class="pk-slot-portrait" src="${portraitUrl(c)}" alt=""><span class="pk-slot-name">${TFT_NAMES[c]}</span>
        <span class="pk-slot-role" data-role="${role}" aria-hidden="true">${TRAITS[role].icon}</span>${lock}</button>`;
    }).join("");
    // The bonus row: every group with its progress; grey without a bonus, green with one, gold at the top step.
    function bonusGroup(title, ids) {
      const buttons = ids.map((id) => {
        const tr = TRAITS[id];
        const { count, tier } = t[id];
        let state = "off";
        if (!count) state = "zero";
        else if (tier === tr.tiers.length) state = "max";
        else if (tier) state = "on";
        const selected = pickFilter === id;
        const amount = progress(id, t);
        let name = tr.name;
        if (id === "root") name = '<span class="pk-filter-full">Корнеплоды</span><span class="pk-filter-short">Корни</span>';
        return `<button type="button" class="pk-pill ${state}" data-f="${id}" aria-pressed="${selected}" aria-label="${tr.name} ${amount}">${tr.icon}${name} ${amount}</button>`;
      }).join("");
      return `<div class="pk-bonus-group" role="group" aria-label="${title}"><span class="pk-bonus-label" aria-hidden="true">${title}</span>${buttons}</div>`;
    }
    const bonus = bonusGroup("Роли", ["guard", "shooter", "fighter"]) + bonusGroup("Виды", ["fruit", "root", "grain", "greens"]);
    // From the garden with too few grown to fill the squad: say how many more to grow, with the way back.
    const grownLeft = CHARACTERS.reduce((n, c) => n + Math.max(0, availableCopies(c) - draft.filter((x) => x === c).length), 0);
    let required = size;
    if (!swapping() && mode === "tournament") required = TOURNAMENT_MIN_FIGHTERS;
    const short = required - chosen.length - grownLeft;
    let note = "";
    if (pickNote) note = `<p class="pk-note warn" role="status">${pickNote}</p>`;
    else if (short > 0) note = `<p class="pk-note warn">В Сборном пункте нужно ещё ${short} бойцов.</p>`;
    else if (pickFilter) note = `<p class="pk-note" role="status">${groupNote(pickFilter, t)} Нажмите на группу ещё раз, чтобы показать всех.</p>`;
    // From the garden: only the heroes grown there.
    const shown = CHARACTERS.filter((c) => availableCopies(c) > 0 && (!pickFilter || HERO_TAGS[c]?.includes(pickFilter)));
    const tiles = shown
      .map((c) => {
        const g = full ? [] : gainsOf(c, chosen, t),
          copies = draft.filter((x) => x === c).length,
          // From the garden: how many of this hero are still in the barn, not yet taken.
          stockLeft = availableCopies(c) - copies;
        let gain = "";
        if (!copies && g.length) {
          const label = `Усилит: ${g.map((id) => TRAITS[id].name).join(", ")}`;
          gain = `<span class="pk-gain" role="img" aria-label="${label}" title="${label}"><span aria-hidden="true">+</span>${g.map((id) => TRAITS[id].icon).join("")}</span>`;
        }
        let stock = "";
        if (Number.isFinite(stockLeft)) stock = `<i class="pk-stock">доступно ${stockLeft}</i>`;
        let stateClass = "";
        if (copies) stateClass = " in";
        const role = HERO_TAGS[c][0];
        return `<article class="pk-tile${stateClass}">
          <button class="pk-add" type="button" data-add="${c}" aria-label="Добавить: ${TFT_NAMES[c]}">
            <img class="pk-tile-portrait" src="${portraitUrl(c)}" alt="">
            <span class="pk-tile-text"><b>${TFT_NAMES[c]}</b><small>${fighterKind(c)}</small><span class="pk-tile-footer">${stock}${gain}</span></span>
          </button>
          <button class="pk-i" type="button" data-info="${c}" data-role="${role}" aria-label="Подробнее: ${TFT_NAMES[c]}" title="Карточка бойца · ${fighterTagLabels[role]}">${TRAITS[role].icon}<span aria-hidden="true">i</span></button>
        </article>`;
      })
      .join("");
    // The rules and every group in full, behind the "?".
    const help = pickHelp
      ? `<div class="pk-sheet" data-close><div class="pk-card"><h3>Как собрать отряд</h3>
        <p>Стычка — один бой до победы над всеми бойцами соперника. Целевая длительность — около 30 секунд. В затяжном бою урон растёт. За победу начисляется 400 золота, за поражение или ничью — 100. В огороде оплачиваются первые 10 стычек за день. Реванш с ботом тренировочный, состав можно поменять на ${MATCH_SWAPS} бойцов.</p>
        <p>Турнир проходит до ${MATCH_WINS} побед, максимум ${MATCH_ROUNDS} раунда. Для входа нужно не меньше ${TOURNAMENT_MIN_FIGHTERS} бойцов в Сборном пункте. Выберите шестерых на первый раунд. Павший боец выбывает до конца матча. Между раундами свободные места можно заполнить в Сборном пункте и дополнительно заменить до ${MATCH_SWAPS} выживших.</p>
        <p>У каждого героя есть <b>роль</b> (страж, боец, стрелок) и <b>вид</b> (плод, корнеплод, зерно, зелень). Когда в отряде
        2 разных героя одной группы, включается её бонус; у многих групп при 4 он сильнее. Один герой может включить сразу две группы.</p>
        <p>Стражи сильнее против бойцов ближнего боя, бойцы — против стрелков, стрелки — против стражей. При преимуществе роли урон увеличивается на ${ROLE_COUNTER_PERCENT}%.</p>
        <p>У каждого героя также есть три личных преимущества и три уязвимости. Они указаны в карточке. Личный бонус складывается с бонусом роли.</p>
        <p>Зелёная метка «+ …» на герое — он включит или усилит бонус. Оранжевая рамка в отряде — герой, который пока не даёт бонуса.</p>
        <div class="pick-traits">${Object.entries(TRAITS)
          .map(([id, tr]) => `<div class="${t[id].tier ? "on" : ""}">${tr.icon} <b>${tr.name}</b> ${steps(id, t[id].count)}<br><small>бонус при ${tr.tiers.join(" и ")} разных · всего в игре ${inGroup(id)}<br>${tr.text}</small></div>`)
          .join("")}</div><div class="pk-foot gb-footer gb-sticky-footer"><button class="gb-back" type="button" data-close aria-label="Назад к выбору">← Назад</button></div></div></div>`
      : "";
    const rosterScroll = box.querySelector(".pk-heroes")?.scrollTop || 0;
    const canContinue = full && short <= 0;
    let goText = "Расставить отряд →";
    if (editingPlacement) goText = "К расстановке →";
    if (lineupChanged) goText = "Применить состав →";
    let goDisabled = "";
    if (!canContinue) goDisabled = "disabled";
    if (!full) goText = "Выберите ещё " + (size - chosen.length);
    box.innerHTML = `${head}<div class="pk-body">
      <section class="pk-team" aria-label="Состав и бонусы"><div class="pk-squad">${squad}</div><div class="pk-bonus" aria-label="Бонусы отряда">${bonus}</div></section>
      <section class="pk-roster" aria-labelledby="pk-roster-title"><header class="pk-catalog-head"><div><h3 id="pk-roster-title">Бойцы</h3><span>Виды бойцов · ${shown.length}</span></div>${note}${rosterStatus}</header><div class="pk-heroes" tabindex="0" role="region" aria-labelledby="pk-roster-title">${tiles || '<p class="pk-note">Доступных бойцов нет.</p>'}</div></section>
      </div><footer class="pick-go gb-footer">${back}<button class="gb-primary" id="pickGo" ${goDisabled}>${goText}</button></footer>${help}`;
    box.querySelector(".pk-heroes").scrollTop = rosterScroll;
    pickNote = "";
    const on = (sel, fn) => box.querySelectorAll(sel).forEach((b) => (b.onclick = (e) => (e.stopPropagation(), fn(b), renderPicker())));
    on("[data-f]", (b) => {
      if (pickFilter === b.dataset.f) pickFilter = null;
      else pickFilter = b.dataset.f;
      box.querySelector(".pk-heroes").scrollTop = 0;
    });
    function addHero(c) {
      if (full) pickNote = "Отряд полон — нажмите на бойца в составе, чтобы освободить место.";
      else if (draft.filter((x) => x === c).length >= availableCopies(c)) pickNote = `${TFT_NAMES[c]}: все доступные бойцы уже в отряде.`;
      else draft[draft.findIndex((x) => !x)] = c;
    }
    for (const opener of box.querySelectorAll("[data-info]")) {
      opener.onclick = (event) => {
        event.stopPropagation();
        const c = opener.dataset.info;
        const available = availableCopies(c) - chosen.filter((hero) => hero === c).length;
        let status = "";
        if (Number.isFinite(available)) status = `Доступно: ${Math.max(0, available)}`;
        heroCardActions.hidden = false;
        heroCardAction.disabled = full || available <= 0;
        heroCardAction.textContent = "Добавить в отряд";
        heroCardAction.onclick = () => {
          heroCard.close();
          addHero(c);
          renderPicker();
          box.querySelector(`button[data-info="${c}"]`)?.focus({ preventScroll: true });
        };
        openHeroCard(c, status);
      };
    }
    on("[data-mode]", (b) => (mode = b.dataset.mode));
    on("[data-help]", () => (pickHelp = true));
    on("[data-close]", () => (pickHelp = false));
    box.querySelectorAll(".pk-card").forEach((b) => (b.onclick = (e) => e.stopPropagation()));
    on("[data-out]", (b) => { draft[+b.dataset.out] = null; });
    for (const button of box.querySelectorAll("[data-add]")) {
      button.onclick = (event) => {
        const c = button.dataset.add;
        addHero(c);
        renderPicker();
        if (event.detail === 0) box.querySelector(`[data-add="${c}"]`)?.focus({ preventScroll: true });
      };
    }
    if (lineupChanged) {
      $("#resetPlacementEdit").onclick = () => {
        draft = Array.from({ length: size }, (_, index) => lineup[index] ?? null);
        renderPicker();
        $("#pickGo").focus({ preventScroll: true });
      };
    }
    $("#pickGo").onclick = () => {
      if (!canContinue) return;
      if (editingPlacement) {
        if (lineupChanged) {
          if (match.mode === "tournament") {
            match.active[0] = selectRosterUnits(match.rosters[0], match.active[0], chosen);
          } else if (!match.rematch) {
            nextSkirmishDraft = [...chosen];
          }
          chosen.forEach((hero, index) => {
            if (hero !== lineup[index]) setLineupSlot(index, hero);
          });
        }
        resumePlacement();
        return;
      }
      if (swapping()) {
        lineup = draft.filter(Boolean);
        if (match.mode === "tournament") {
          match.active[0] = selectRosterUnits(match.rosters[0], match.active[0], lineup);
          match.active[1] = nextRosterRound(match.rosters[1], match.active[1]);
          match.enemy = match.active[1].map((unit) => unit.hero);
        }
        newBattle(true, match.enemy, match.mode);
        beginPlacement();
      } else {
        lineup = [...draft];
        newMatch();
      }
      hideResult();
      box.hidden = true;
    };
  }
  // A pull past either end of the squad list does nothing: no iPhone rubber band, and nothing reaches Telegram (whose
  // swipe down closes the app).
  {
    const box = $("#picker");
    let y0 = 0;
    box?.addEventListener("touchstart", (e) => (y0 = e.touches[0].clientY), { passive: true });
    box?.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches.length !== 1) return;
        let region = e.target;
        while (region && region !== box) {
          if (region.matches?.(".pk-heroes, .pk-card") && region.scrollHeight > region.clientHeight + 1) break;
          region = region.parentElement;
        }
        if (!region || region === box) {
          e.preventDefault();
          return;
        }
        const down = e.touches[0].clientY > y0,
          atTop = region.scrollTop <= 0,
          atBottom = region.scrollTop + region.clientHeight >= region.scrollHeight - 1;
        if ((atTop && down) || (atBottom && !down)) e.preventDefault();
      },
      { passive: false },
    );
  }
  function hud() {
    let seconds = time;
    if (battleMode === "skirmish") seconds = elapsed / rate;
    if (placementDeadline) seconds = Math.max(0, Math.ceil((placementDeadline - performance.now()) / 1000));
    $("#timer").textContent = formatTime(seconds);
    let overtimeText = "";
    let timerColor = "";
    const multiplier = overtimeMultiplier();
    if (battleStarted && !result && multiplier > 1) {
      timerColor = "#ff5a3c";
      overtimeText = `Овертайм: урон ×${multiplier}`;
    }
    $("#timer").style.color = timerColor;
    $("#hp0").style.width = 100 * teamHealth(0) + "%";
    $("#hp1").style.width = 100 * teamHealth(1) + "%";
    const overtime = $("#overtime");
    if (overtime.textContent !== overtimeText) overtime.textContent = overtimeText;
    const start = $("#start");
    start.disabled = !!result && !resultShown;
    start.textContent = "Начать бой";
    if (result && match?.over) start.textContent = "Новый соперник";
    else if (result && match) start.textContent = `Раунд ${match.round + 1} →`;
    const team = $("#team");
    team.hidden = !(resultShown && match?.mode === "skirmish" && match.over && !match.rematch);
    team.textContent = "Запросить реванш";
    // ?sfx=debug: the last sounds, each with its file and the hero who made it, to find one by ear.
    // A tap on the list holds it (and the battle) still, to read which sound it was.
    if (sfxDebug && !sfxHeld)
      $("#sfxlog").innerHTML =
        "<b>нажмите — стоп</b><br>" + (globalThis.BattleSfx?.heard || []).map((h) => `${TFT_NAMES[h.who] || "—"}: ${h.file.split("/").pop()}`).reverse().join("<br>");
    let stage = "Стычка";
    if (match?.rematch) stage = "Бот принял реванш";
    if (match?.mode === "tournament") stage = `Раунд ${match.round}/${MATCH_ROUNDS} · ${match.wins.join(":")}`;
    if (placementDeadline || placementRemaining !== null) {
      stage = "Расстановка";
      if (match?.mode === "tournament") stage += ` · ${match.round}/${MATCH_ROUNDS}`;
    }
    $("#round").textContent = stage;
  }
  // The result comes RESULT_DELAY ms after the last blow: the falls and the last numbers are seen first, then the
  // field dims and the panel rises in (see .result in the page's styles). The buttons are hidden while heroes fight
  // and come back under the result panel, across the whole screen; when the next round is set up they return to
  // their corner.
  const RESULT_DELAY = 1300;
  let resultShown = false,
    resultTimer = 0;
  function hideResult() {
    clearTimeout(resultTimer);
    resultShown = false;
    $("#after").hidden = true;
    $(".bottom").append($(".actions"));
    $(".bottom").hidden = false;
    $(".field").classList.remove("over");
  }
  onBattleEnd = (r) => {
    if (r.outcome === "win") match.wins[0]++;
    if (r.outcome === "loss") match.wins[1]++;
    let detail = "";
    let title = "Ничья";
    if (r.outcome === "win") title = "Победа!";
    if (r.outcome === "loss") title = "Поражение";
    match.over = true;
    if (match.mode === "tournament") {
      eliminateFallen(F, match.active);
      match.over = tournamentOver(match);
      const eliminated = match.rosters[0].filter((unit) => unit.eliminated).map((unit) => unit.hero);
      detail = `Счёт ${match.wins.join(":")}\nВыбыли из матча — ${listNames(eliminated) || "никто"}`;
      if (match.over) {
        title = "Ничья в матче";
        if (match.wins[0] > match.wins[1]) title = "Победа в матче!";
        if (match.wins[0] < match.wins[1]) title = "Матч проигран";
      } else detail += "\nПеред следующим раундом можно пополнить отряд и сделать до двух замен.";
    }
    if (match.over && !match.rematch) {
      const won = match.wins[0] > match.wins[1];
      const reward = matchPay(match.wins, match.mode);
      let glory = 10;
      if (won) glory += 20;
      const gold = gardenSettle(reward, glory, won, match.mode);
      addBattleGlory(glory);
      if (GARDEN_BARN) {
        if (gold) detail += `\n+${gold} золота`;
        else if (match.mode === "skirmish") detail += "\nЗолото не начислено.";
      }
      detail += `\n+${glory} боевой славы · ${battleTitle(battleGlory())}`;
    }
    if (match.rematch) detail = "Тренировочный реванш";
    $(".field").classList.add("over");
    resultTimer = setTimeout(() => {
      resultShown = true;
      floaters = [];
      $("#after").append($(".actions"));
      $("#after").hidden = false;
      hud();
      $("#result").focus({ preventScroll: true });
    }, RESULT_DELAY);
    $("#resultText").textContent = title;
    $("#resultDetail").textContent = detail.trim();
  };
  $("#start").onclick = () => {
    if (placementDeadline) confirmPlacement();
    else if (resultShown) openNextPicker();
  };
  $("#team").onclick = requestRematch;
  $("#editPlacement").onclick = editPlacement;
  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  function dragGroundPoint(pointer) {
    if (pointer.x < 0 || pointer.x >= view.W || pointer.y < 0 || pointer.y >= view.H) return null;
    const local = arenaViewPoint(camera, pointer);
    const ground = unproject(local.x + drag.dx, local.y + drag.dy);
    if (!Number.isFinite(ground.y)) return null;
    return {
      x: Math.max(0, Math.min(BOARD_W, ground.x)),
      y: Math.max(0, Math.min(BOARD_D, ground.y)),
    };
  }
  function tappedHex(point) {
    const local = arenaViewPoint(camera, point);
    const ground = unproject(local.x, local.y);
    const hex = hexAt(ground.x, ground.y);
    if (!hex) return null;
    const center = hexCenter(hex.col, hex.row);
    const dx = Math.abs(ground.x - center.x);
    if (dx > 0.5 || Math.abs(ground.y - center.y) > HEX * (1 - dx)) return null;
    return hex;
  }
  function movePlacementHero(hero, spot, from) {
    if (!spot || spot.row < ROWS_PER_SIDE) {
      placeOnHex(hero, from.col, from.row);
      return false;
    }
    const { col, row } = spot;
    const other = placementSwap(hero, spot);
    if (other) placeOnHex(other, from.col, from.row);
    placeOnHex(hero, col, row);
    return true;
  }
  const touches = new Map();
  let pinch = null;
  let cameraGesture = false;
  let press = null;

  function clearPlacementPress() {
    if (drag) placeOnHex(drag.f, drag.from.col, drag.from.row);
    press = null;
    drag = null;
  }

  function beginPinch() {
    const { center, distance } = touchSpread(touches);
    pinch = { anchor: arenaViewPoint(camera, center), distance, scale: camera.scale };
  }

  function releaseArenaTouch(e) {
    if (e.pointerType !== "touch" || !touches.delete(e.pointerId) || !cameraGesture) return false;
    if (touches.size >= 2) beginPinch();
    else pinch = null;
    if (!touches.size) cameraGesture = false;
    return true;
  }

  canvas.addEventListener("pointerdown", (e) => {
    const m = point(e);
    if (e.pointerType === "touch") {
      touches.set(e.pointerId, m);
      canvas.setPointerCapture(e.pointerId);
      if (touches.size >= 2) {
        cameraGesture = true;
        clearPlacementPress();
        selectPlacementHero(null);
        beginPinch();
      }
    }
    if (!placementDeadline || cameraGesture || !e.isPrimary || e.button !== 0) return;
    const local = arenaViewPoint(camera, m);
    // Start with the nearest body so the player can grab a fighter in a dense formation.
    const hit = F.filter((f) => f.hp > 0)
      .sort((a, b) => b.y - a.y)
      .find((f) => {
        const p = project(f.x, f.y),
          h = fighterHeight(p.s);
        return Math.abs(local.x - p.x) < h * 0.45 && local.y < p.y + h * 0.3 && local.y > p.y - h * 1.1;
      });
    if (!hit && !placementHero) return;
    press = { f: hit, x: m.x, y: m.y, moved: false };
    if (hit?.team !== 0) return;
    const p = project(hit.x, hit.y);
    drag = { f: hit, dx: p.x - local.x, dy: p.y - local.y, from: { col: hit.col, row: hit.row } };
    if (e.pointerType !== "touch") canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    const m = point(e);
    if (e.pointerType === "touch" && touches.has(e.pointerId)) touches.set(e.pointerId, m);
    if (cameraGesture) {
      if (pinch) {
        const { center, distance } = touchSpread(touches);
        moveCamera(pinch.scale * distance / pinch.distance, pinch.anchor, center);
      }
      return;
    }
    if (!e.isPrimary || !press) return;
    const moved = placementPointerMoved(press, m);
    if (moved && !press.moved) {
      press.moved = true;
      selectPlacementHero(null);
    }
    if (!drag || !press.moved) return;
    drag.ground = dragGroundPoint(m);
    if (drag.ground) {
      drag.f.x = drag.ground.x;
      drag.f.y = drag.ground.y;
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    if (releaseArenaTouch(e) || !placementDeadline || !e.isPrimary || !press) return;
    const m = point(e);
    const moved = placementPointerMoved(press, m);
    const tap = press.f;
    press = null;
    if (moved && drag) {
      const { f, from } = drag;
      const ground = dragGroundPoint(m);
      const spot = ground && hexAt(ground.x, ground.y);
      movePlacementHero(f, spot, from);
      drag = null;
      selectPlacementHero(null);
      return;
    }
    drag = null;
    if (moved) return;
    if (tap?.team === 1) {
      selectPlacementHero(null);
      heroCardActions.hidden = true;
      const traits = teamTraits(F.filter((f) => f.team === tap.team).map((f) => f.character));
      const details = HERO_TAGS[tap.character].map((id) => `<p>${groupNote(id, traits)}</p>`).join("");
      openHeroCard(tap.character, "Соперник", details);
      return;
    }
    if (!placementHero) {
      if (tap) selectPlacementHero(tap);
      return;
    }
    const spot = tap || tappedHex(m);
    if (!spot || spot.row < ROWS_PER_SIDE) return;
    if (hexDist(spot, placementHero) === 0) {
      selectPlacementHero(null);
    } else {
      previewTappedPlacement({ col: spot.col, row: spot.row });
    }
  });
  function cancelDrag(e) {
    if (e.pointerType === "touch" && (!touches.has(e.pointerId) || releaseArenaTouch(e))) return;
    if (!e.isPrimary) return;
    clearPlacementPress();
  }
  canvas.addEventListener("pointercancel", cancelDrag);
  canvas.addEventListener("lostpointercapture", cancelDrag);
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (press || touches.size) return;
    const screen = point(e);
    const anchor = arenaViewPoint(camera, screen);
    let delta = e.deltaY;
    if (e.deltaMode === WheelEvent.DOM_DELTA_LINE) delta *= 16;
    if (e.deltaMode === WheelEvent.DOM_DELTA_PAGE) delta *= view.H;
    moveCamera(camera.scale * Math.exp(-delta * 0.002), anchor, screen);
  }, { passive: false });
  addEventListener("resize", resize);
  const panelObserver = new ResizeObserver(resize);
  panelObserver.observe(scorePanel);
  panelObserver.observe(actionPanel);
  // Some phones report the new size only after the turn has finished.
  addEventListener("orientationchange", () => setTimeout(resize, 250));
  resize();
  newBattle(false);
  // Now the panels around the field are filled in: count the phone board rows again for the real field height.
  const box1 = canvas.getBoundingClientRect(),
    b1 = boardFor(box1.width, box1.height);
  if (b1.rows !== ROWS_PER_SIDE || b1.cols !== COLS) {
    useBoard(b1);
    newBattle(false);
    resize();
  }
  loadSprites().then(() => {
    renderPicker();
  });
  const sfxDebug = /[?&]sfx=debug\b/.test(location.search);
  let sfxHeld = false;
  if (sfxDebug) {
    const log = document.createElement("div");
    log.id = "sfxlog";
    log.className = "sfxlog";
    log.onclick = () => {
      sfxHeld = !sfxHeld;
      if (battleStarted && !result) running = !sfxHeld;
      log.firstElementChild.textContent = sfxHeld ? "стоп · нажмите — дальше" : "нажмите — стоп";
    };
    $(".field").append(log);
  }
  // The sound switch in the top bar.
  const soundButton = $("#sound");
  if (soundButton) {
    const show = () => ((soundButton.textContent = globalThis.BattleSfx?.muted ? "🔇" : "🔊"), (soundButton.ariaLabel = globalThis.BattleSfx?.muted ? "Включить звук" : "Выключить звук"));
    soundButton.onclick = () => (globalThis.BattleSfx?.toggle(), show());
    show();
  }
  // The page starts on the squad picker.
  openNextPicker();
  let last = performance.now(),
    acc = 0;
  // For testing (a hidden tab gets no animation frames): ?loop=timer runs the loop on a timer, ?rate=N speeds it up.
  const query = new URLSearchParams(location.search),
    nextFrame = query.get("loop") === "timer" ? (cb) => setTimeout(() => cb(performance.now()), 16) : requestAnimationFrame;
  if (+query.get("rate") > 0) rate = +query.get("rate");
  let coverage = null;
  function updateDragCoverage() {
    if (!placementDeadline || !drag?.ground || !press?.moved) {
      coverage = null;
      return;
    }
    const hero = drag.f;
    const cell = hexAt(hero.x, hero.y);
    if (cell.row < ROWS_PER_SIDE) {
      coverage = null;
    } else if (!coverage || coverage.origin.col !== cell.col || coverage.origin.row !== cell.row || coverage.hero !== hero) {
      coverage = placementCoverage(hero, cell);
      coverage.hero = hero;
    }
  }

  function frame(now) {
    // The layout may settle after the first frame (iframe, fonts): follow the canvas size.
    const box = canvas.getBoundingClientRect();
    if (Math.round(box.width) !== Math.round(view.W) || Math.round(box.height) !== Math.round(view.H)) resize();
    if (placementDeadline && now >= placementDeadline) confirmPlacement();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt * rate;
    while (acc >= 1 / 60) {
      step(1 / 60);
      acc -= 1 / 60;
    }
    // Death effects play on even when the battle has just ended.
    stepDeaths(dt * rate);
    updateDragCoverage();
    let selected = placementHero;
    if (placementDeadline && press?.moved && drag) selected = drag.f;
    render(g, coverage || tapCoverage, selected, camera);
    hud();
    nextFrame(frame);
  }
  nextFrame(frame);
}
if (typeof document !== "undefined" && document.querySelector?.("#cv")) initPage();
