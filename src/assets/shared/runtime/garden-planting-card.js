// grow: game minutes from sowing to ripe; yield: fighters gathered from one bed.
// Each crop: grow time (minutes), fighters per seed, and the price of one seed at the bazaar. A seed is used up by
// one sowing. Time and yield belong to the crop, not to when it was opened; any bed gives about as many fighters an
// hour. Seed prices (chosen here) make a grown fighter cost 30–37 gold, against about 100 at the bazaar.
// boost: how many more fighters the harvest fertilizer gives on this crop (shown on the seed's card).
const GARDEN_CROPS = {
  tomato: { name: "Помидор", words: "страж · плод", grow: 15, yield: 2, seed: 60, boost: 1 },
  carrot: { name: "Морковь", words: "боец · корнеплод", grow: 20, yield: 2, seed: 70, boost: 1 },
  potato: { name: "Картофель", words: "страж · корнеплод", grow: 30, yield: 3, seed: 90, boost: 1 },
  peach: { name: "Персик", words: "боец · плод", grow: 45, yield: 3, seed: 110, boost: 1, tree: true },
  onion: { name: "Лук", words: "стрелок · корнеплод", grow: 60, yield: 4, seed: 120, boost: 2 },
  corn: { name: "Кукуруза", words: "стрелок · зерно", grow: 90, yield: 5, seed: 150, boost: 2 },
  // The other heroes of the battle: opened only in the laboratory (locked). Time and yield follow the same rule:
  // about as many fighters an hour as any other crop. No growing pictures yet: drawn as their mark (emoji).
  // The sixth starting crop (27.11.2026, in the peach's place: a battle hero of the tomato > carrot > pepper ring).
  pepper: { name: "Перец", words: "стрелок · плод", grow: 30, yield: 3, seed: 90, boost: 1 }, // growing pictures drawn 26.11.2026
  beet: { name: "Свёкла", words: "боец · корнеплод", grow: 20, yield: 2, seed: 70, boost: 1, locked: true }, // growing pictures: sheet 20
  zucchini: { name: "Кабачок", words: "страж · плод", grow: 45, yield: 3, seed: 110, boost: 1, locked: true }, // growing pictures drawn 26.11.2026
  walnut: { name: "Орех", words: "страж · зерно", grow: 90, yield: 5, seed: 150, boost: 2, locked: true, emoji: "🌰", tree: true },
  eggplant: { name: "Баклажан", words: "стрелок · плод", grow: 60, yield: 4, seed: 120, boost: 2, locked: true }, // growing pictures drawn 26.11.2026
  cucumber: { name: "Огурец", words: "боец · плод", grow: 20, yield: 2, seed: 70, boost: 1, locked: true }, // growing pictures: sheet 19
  cabbage: { name: "Капуста", words: "страж · зелень", grow: 45, yield: 3, seed: 110, boost: 1, locked: true }, // growing pictures: sheet 24
  grape: { name: "Виноград", words: "страж · плод", grow: 60, yield: 4, seed: 120, boost: 2, locked: true, emoji: "🍇", tree: true },
  pineapple: { name: "Ананас", words: "страж · плод", grow: 90, yield: 5, seed: 150, boost: 2, locked: true, emoji: "🍍", tree: true },
  banana: { name: "Банан", words: "боец · плод", grow: 60, yield: 4, seed: 120, boost: 2, locked: true, emoji: "🍌", tree: true },
  cherry: { name: "Вишня", words: "боец · плод", grow: 30, yield: 3, seed: 90, boost: 1, locked: true, emoji: "🍒", tree: true },
  parsley: { name: "Петрушка", words: "боец · зелень", grow: 15, yield: 2, seed: 60, boost: 1, locked: true }, // growing pictures: sheet 21
  dill: { name: "Укроп", words: "боец · зелень", grow: 15, yield: 2, seed: 60, boost: 1, locked: true }, // growing pictures: sheet 22
};

const GARDEN_PIT_PRICE = 50;
const GARDEN_GREENHOUSE_CAPACITY = { greenhouse: 4, "greenhouse-heated": 6, orangery: 8 };
const GARDEN_TEST_MODE = true;
const GARDEN_TEST_SEEDS = 99;
const GARDEN_TEST_GOLD = 1000000;

function seedsWord(n, tree) {
  const last = n % 10;
  const lastTwo = n % 100;
  let form = 2;
  if (last === 1 && lastTwo !== 11) form = 0;
  if (last >= 2 && last <= 4 && (lastTwo < 10 || lastTwo >= 20)) form = 1;
  const labels = ["семя", "семени", "семян"];
  const trees = ["саженец", "саженца", "саженцев"];
  if (tree) return `${n} ${trees[form]}`;
  return `${n} ${labels[form]}`;
}

function catalogMinutes(minutes) {
  if (minutes < 60) return `${minutes} мин`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (rest) return `${hours} ч ${rest} мин`;
  return `${hours} ч`;
}

const goldTag = (n) => `<img src="/assets/ui/hud/hud-coin.png" alt="">${n}`;
const priceTag = (n, label = `${n} золота`) => `<span class="garden-price" aria-label="${label}">${goldTag(n)}</span>`;
const inlineValue = (content, label) => `<strong class="garden-inline-value" aria-label="${label}">${content}</strong>`;
const inlinePrice = (amount) => inlineValue(goldTag(amount), `${amount} золота`);

function gardenBedPrice(state) {
  if (state.freeBeds > 0) return 0;
  return 500 + 100 * (state.bedsBought || 0);
}

function hasFreeGreenhouseSlot(object) {
  const capacity = GARDEN_GREENHOUSE_CAPACITY[object.kind];
  if (!capacity) return false;
  const slots = object.slots || [];
  return slots.length < capacity || slots.some((slot, index) => index < capacity && !slot.crop);
}

function gardenPlantingCost(state, id, plotPrice) {
  if (state.seeds[id] > 0) return plotPrice;
  return plotPrice + GARDEN_CROPS[id].seed;
}

function gardenCropPrices(state, id) {
  const tree = Boolean(GARDEN_CROPS[id].tree);
  let plotPrice = gardenBedPrice(state);
  if (tree) plotPrice = GARDEN_PIT_PRICE;
  const newPlot = gardenPlantingCost(state, id, plotPrice);
  const existingPlot = gardenPlantingCost(state, id, 0);
  let minimum = newPlot;
  if (state.gold < newPlot && state.objects.some((object) => {
    if (object.kind === "bed") return !object.crop && Boolean(object.pit) === tree;
    return !tree && !(object.buildUntil > state.time) && hasFreeGreenhouseSlot(object);
  })) {
    minimum = existingPlot;
  }
  return { newPlot, existingPlot, minimum };
}

function catalogPriceRow(label, amount) {
  return `<div class="catalog-price-row"><span>${label}</span>${inlinePrice(amount)}</div>`;
}

function plantingCardContent(id, state, lockedStatus = null) {
  const crop = GARDEN_CROPS[id];
  const have = state.seeds[id] || 0;
  const duration = catalogMinutes(crop.grow);
  const prices = gardenCropPrices(state, id);
  let detail = `Рост ${duration} · урожай ${crop.yield} · с удобрением +${crop.boost}`;
  let existingLabel = "На грядку";
  let newLabel = "С грядкой";
  if (crop.tree) {
    detail = `Плоды каждые ${duration} · 1–4 бойца за сбор · живёт ${catalogMinutes(crop.grow * 10)}`;
    existingLabel = "В лунку";
    newLabel = "С лункой";
  }
  let status = priceTag(crop.seed);
  if (have > 0) status = `У вас ${seedsWord(have, crop.tree)}`;
  let availability = "";
  let detailAvailability = "";
  if (lockedStatus !== null) {
    status = lockedStatus;
    availability = `<small class="plant-catalog-availability">${lockedStatus}</small>`;
  } else {
    if (state.gold < prices.minimum) {
      availability = '<small class="plant-catalog-availability short">Не хватает золота</small>';
    } else if (state.gold < prices.newPlot) {
      availability = '<small class="plant-catalog-availability">Только на готовое место</small>';
    }
    detailAvailability = availability;
  }
  const priceRows = `<div class="catalog-prices">
    ${catalogPriceRow(existingLabel, prices.existingPlot)}
    ${catalogPriceRow(newLabel, prices.newPlot)}
  </div>`;
  return {
    title: crop.name,
    picture: `<img class="face" src="/assets/garden/portraits/${id}.webp" alt="">`,
    status, prices, priceRows, availability, existingLabel, newLabel,
    body: `${fighterCardDetails(id)}<p>${detail}</p>${priceRows}${detailAvailability}`,
  };
}
