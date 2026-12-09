// Shared hero stats, abilities and matchups for the arena and planting catalog.
const TFT_SPECS = {
  tomato: { role: "Страж", max: 950, ad: 70, attackSpeed: 0.6, armor: 55, range: 2, step: 0.65, manaStart: 30, mana: 90 },
  pepper: { role: "Стрелок", max: 690, ad: 78, attackSpeed: 0.75, armor: 20, range: 4, step: 0.6, manaStart: 20, mana: 70 },
  carrot: { role: "Ассасин", max: 760, ad: 84, attackSpeed: 0.95, armor: 30, range: 1, step: 0.45, manaStart: 0, mana: 60 },
  corn: { role: "Пушкарь", max: 720, ad: 74, attackSpeed: 0.8, armor: 30, range: 3, step: 0.6, manaStart: 20, mana: 70 },
  zucchini: { role: "Страж", max: 1000, ad: 58, attackSpeed: 0.65, armor: 60, range: 1, step: 0.65, manaStart: 20, mana: 90 },
  beet: { role: "Воин", max: 820, ad: 64, attackSpeed: 0.75, armor: 40, range: 1, step: 0.55, manaStart: 0, mana: 70 },
  potato: { role: "Рыцарь", max: 880, ad: 60, attackSpeed: 0.6, armor: 60, range: 1, step: 0.7, manaStart: 0, mana: 80 },
  walnut: { role: "Страж", max: 1000, ad: 56, attackSpeed: 0.6, armor: 70, range: 1, step: 0.75, manaStart: 30, mana: 90 },
  peach: { role: "Воин", max: 720, ad: 70, attackSpeed: 0.8, armor: 35, range: 1, step: 0.5, manaStart: 0, mana: 60 },
  onion: { role: "Лучник", max: 580, ad: 74, attackSpeed: 0.85, armor: 20, range: 4, step: 0.6, manaStart: 20, mana: 70 },
  eggplant: { role: "Маг", max: 700, ad: 80, attackSpeed: 0.7, armor: 20, range: 4, step: 0.6, manaStart: 20, mana: 70 },
  cucumber: { role: "Берсерк", max: 760, ad: 60, attackSpeed: 0.8, armor: 40, range: 1, step: 0.55, manaStart: 0, mana: 70 },
  // The seven of October 27: three guards (the pineapple is armoured) and four close fighters with a sword, nunchaku,
  // two daggers (the cherry) and two blades (the dill).
  cabbage: { role: "Страж", max: 960, ad: 58, attackSpeed: 0.62, armor: 62, range: 1, step: 0.68, manaStart: 20, mana: 90 },
  grape: { role: "Страж", max: 900, ad: 62, attackSpeed: 0.65, armor: 55, range: 1, step: 0.62, manaStart: 30, mana: 90 },
  pineapple: { role: "Страж", max: 940, ad: 62, attackSpeed: 0.62, armor: 60, range: 1, step: 0.64, manaStart: 10, mana: 80 },
  banana: { role: "Воин", max: 780, ad: 68, attackSpeed: 0.75, armor: 38, range: 1, step: 0.55, manaStart: 0, mana: 70 },
  cherry: { role: "Ассасин", max: 700, ad: 72, attackSpeed: 0.95, armor: 30, range: 1, step: 0.5, manaStart: 0, mana: 60 },
  parsley: { role: "Боец", max: 760, ad: 62, attackSpeed: 0.9, armor: 35, range: 1, step: 0.5, manaStart: 0, mana: 70 },
  dill: { role: "Боец", max: 740, ad: 68, attackSpeed: 0.85, armor: 30, range: 1, step: 0.5, manaStart: 0, mana: 65 },
};
const TFT_ABILITIES = {
  tomato: "Щит отряда: союзники в 2 клетках 4 с получают половину урона",
  pepper: "Огненный шар: 2,4× урона по цели и половина этого врагам рядом",
  carrot: "Удар из тени: 2,8× урона по цели",
  beet: "Вихрь: 1,6× урона всем врагам в соседних клетках",
  corn: "Залп: выстрел из кукурузной пушки на 2,5× урона",
  zucchini: "Оглушающий удар: 2× урона булавой, цель 1,5 с не действует",
  potato: "Крепость — Картофель сразу восстанавливает 10% максимального здоровья. Щит действует 4 секунды и снижает получаемый урон вдвое.",
  walnut: "Скорлупа: себе и союзникам в соседних клетках 4 с половину урона",
  peach: "Сладкий сок: лечит себя и союзников в соседних клетках на 70",
  onion: "Залп стрел: 1,6× урона по цели и стрела каждому из двух ближайших к ней врагов",
  eggplant: "Тёмная сфера: 2,4× урона по цели, цель 1,5 с не действует",
  cucumber: "Колючая ярость: 1,8× урона дубиной, потом 4 с атакует на 50% чаще",
  cabbage: "Кочан: 3 с получает половину урона, враги рядом 1 с не действуют",
  grape: "Лоза: себе и самому раненому союзнику в 2 клетках 4 с половину урона",
  pineapple: "Колючая броня: 4 с каждый, кто бьёт ананас, получает 40% этого урона",
  banana: "Банановый разрез: 1,6× урона по цели и половина этого врагам рядом с ней",
  cherry: "Двойной удар: 1,4× урона и сразу второй удар",
  parsley: "Вихрь нунчаков: 1,2× урона всем врагам рядом, потом 3 с атакует на 50% чаще",
  dill: "Свежий срез: 1,7× урона и лечит себя на половину нанесённого",
};
const TFT_NAMES = {
  pepper: "Перец",
  tomato: "Помидор",
  carrot: "Морковь",
  beet: "Свёкла",
  corn: "Кукуруза",
  zucchini: "Кабачок",
  potato: "Картофель",
  walnut: "Орех",
  peach: "Персик",
  onion: "Лук",
  eggplant: "Баклажан",
  cucumber: "Огурец",
  cabbage: "Капуста",
  grape: "Виноград",
  pineapple: "Ананас",
  banana: "Банан",
  cherry: "Вишня",
  parsley: "Петрушка",
  dill: "Укроп",
};
const CHARACTERS = ["pepper", "tomato", "carrot", "beet", "corn", "zucchini", "potato", "walnut", "peach", "onion", "eggplant", "cucumber", "cabbage", "grape", "pineapple", "banana", "cherry", "parsley", "dill"];

const HERO_TAGS = {
  tomato: ["guard", "fruit"],
  zucchini: ["guard", "fruit"],
  pepper: ["shooter", "fruit"],
  corn: ["shooter", "grain"],
  carrot: ["fighter", "root"],
  beet: ["fighter", "root"],
  // The new five: the potato and the onion grow under the ground, the peach and the eggplant are fruits, the walnut is a seed.
  potato: ["guard", "root"],
  walnut: ["guard", "grain"],
  peach: ["fighter", "fruit"],
  onion: ["shooter", "root"],
  eggplant: ["shooter", "fruit"],
  // The cucumber is botanically a fruit, like the zucchini.
  cucumber: ["fighter", "fruit"],
  // Leaves eaten green — the cabbage, the parsley and the dill — make a group of their own.
  cabbage: ["guard", "greens"],
  grape: ["guard", "fruit"],
  pineapple: ["guard", "fruit"],
  banana: ["fighter", "fruit"],
  cherry: ["fighter", "fruit"],
  parsley: ["fighter", "greens"],
  dill: ["fighter", "greens"],
};
// The first tag is the combat role. Plant groups only affect synergies.
const ROLE_COUNTERS = { guard: "fighter", fighter: "shooter", shooter: "guard" };
const ROLE_COUNTER_PERCENT = 10;
const ROLE_TARGET_NAMES = { guard: "стражам", fighter: "бойцам ближнего боя", shooter: "стрелкам" };

function roleDamageMultiplier(attacker, target) {
  const attackRole = HERO_TAGS[attacker?.character]?.[0];
  const targetRole = HERO_TAGS[target?.character]?.[0];
  if (targetRole && ROLE_COUNTERS[attackRole] === targetRole) return 1 + ROLE_COUNTER_PERCENT / 100;
  return 1;
}
function roleCounterNote(hero) {
  const role = HERO_TAGS[hero]?.[0];
  const target = ROLE_COUNTERS[role];
  if (!target) return "";
  return `<p><b>Преимущество роли</b> +${ROLE_COUNTER_PERCENT}% к урону по ${ROLE_TARGET_NAMES[target]}.</p>`;
}

// Each row lists targets at +10%, +5%, and +3%. Relationships stay fixed across matches.
const HERO_COUNTER_PERCENT = [10, 5, 3];
const HERO_COUNTER_TARGETS = {
  pepper: ["walnut", "zucchini", "potato"],
  tomato: ["pepper", "cherry", "onion"],
  carrot: ["eggplant", "potato", "pepper"],
  beet: ["potato", "cucumber", "tomato"],
  corn: ["cabbage", "pepper", "zucchini"],
  zucchini: ["tomato", "cabbage", "cucumber"],
  potato: ["dill", "eggplant", "banana"],
  walnut: ["onion", "tomato", "cabbage"],
  peach: ["banana", "carrot", "grape"],
  onion: ["corn", "beet", "cherry"],
  eggplant: ["cherry", "corn", "beet"],
  cucumber: ["carrot", "peach", "eggplant"],
  cabbage: ["cucumber", "banana", "dill"],
  grape: ["pineapple", "dill", "walnut"],
  pineapple: ["zucchini", "walnut", "parsley"],
  banana: ["parsley", "grape", "pineapple"],
  cherry: ["grape", "parsley", "corn"],
  parsley: ["beet", "onion", "peach"],
  dill: ["peach", "pineapple", "carrot"],
};
const heroCounters = Object.fromEntries(CHARACTERS.map((hero) => [hero, new Map()]));
const heroVulnerabilities = Object.fromEntries(CHARACTERS.map((hero) => [hero, new Map()]));
for (const [hero, targets] of Object.entries(HERO_COUNTER_TARGETS)) {
  for (const [slot, target] of targets.entries()) {
    const bonus = HERO_COUNTER_PERCENT[slot];
    heroCounters[hero].set(target, bonus);
    heroVulnerabilities[target].set(hero, bonus);
  }
}

function matchupDamageMultiplier(attacker, target) {
  const personalBonus = heroCounters[attacker?.character]?.get(target?.character) ?? 0;
  return roleDamageMultiplier(attacker, target) + personalBonus / 100;
}
function heroMatchupNotes(hero, compact = false) {
  function entries(matchups) {
    return [...matchups.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([opponent, bonus]) => `${TFT_NAMES[opponent]} (+${bonus}%)`)
      .join(", ");
  }
  if (compact) {
    return `<p><b>Сильнее против</b> · ${entries(heroCounters[hero])}</p>
      <p><b>Получает больше урона от</b> · ${entries(heroVulnerabilities[hero])}</p>`;
  }
  return `<p><b>Особенно силён против</b> · урон по цели: ${entries(heroCounters[hero])}.</p>
    <p><b>Особенно уязвим против</b> · получает больше урона: ${entries(heroVulnerabilities[hero])}.</p>`;
}
