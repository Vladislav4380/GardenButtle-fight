// The garden, test. An open ground that goes on as far as one scrolls; everything on it is a separate object the
// player places and moves himself: beds, the armory (barn), the seed tent (shop), the market tent (bazaar), the well
// and camp decorations. On the beds the army grows: a crop is sown by sliding its icon over empty beds and gathered
// by sliding the sickle over ripe ones; the seed is a fighter of that crop from the barn (1 sown → 2 gathered).
// The player's avatar and his helpers do the work, walking round the objects. No server: kept in this browser.
// Concept: D:\HomeProjects\GardenBattle\Doc\Огород — концепция модуля.md; look: art/garden/concepts/war-garden-2.png.
(() => {
  const $ = (s) => document.querySelector(s);
  const canvas = $("#map");
  let g = canvas.getContext("2d");

  // ---------- Rules ----------
  // grow: game minutes from sowing to ripe; yield: fighters gathered from one bed.
  // Each crop: grow time (minutes), fighters per seed, and the price of one seed at the bazaar. A seed is used up by
  // one sowing. Time and yield belong to the crop, not to when it was opened; any bed gives about as many fighters an
  // hour. Seed prices (chosen here) make a grown fighter cost 30–37 gold, against about 100 at the bazaar.
  // boost: how many more fighters the harvest fertilizer gives on this crop (shown on the seed's card).
  const CROPS = {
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
  // The starting crops are vegetables (Vlad, 26.11.2026: no tree for a newcomer — a tree is slow); the trees open from
  // TREE_LEVEL on (with the fruit nursery), the peach first, the others in the laboratory.
  const TREE_LEVEL = 2;
  const TREE_YIELD = [1, 2, 3, 4, 4, 3, 2, 2, 1, 1];
  // Crops open by level (Vlad, 27.11.2026): ten vegetables from level 1, the rest — three vegetables and everything grown
  // in a pit (trees, bushes, vines) — from level 2; all 19 by level, no study. The laboratory is kept for crops to come.
  const CROP_L2 = ["zucchini", "parsley", "dill"];
  const cropLevel = (id) => (CROPS[id].tree || CROP_L2.includes(id) ? TREE_LEVEL : 1);
  const STARTERS = ["tomato", "carrot", "potato", "onion", "corn", "pepper"];
  const START_GOLD = 3000,
    START_STOCK = 3,
    START_SEEDS = 2, // seeds of each starting crop
    MINUTE = 60000,
    SAVE_KEY = "garden-test-v13";

  // ---------- Objects ----------
  // Every kind of object: its picture (assets/garden/obj, cut from art/garden/objects-sheet.png by
  // tools/cut-objects.cjs; all drawn at one scale, so a picture's pixels are world pixels), its footprint on the
  // ground (a box round the middle of its bottom: half width, depth up from the bottom), and, for what can be bought,
  // a price. "unique" ones come with the garden and stand one at a time: razed, one is bought again from the drawer.
  // "fixed" ones (beds and buildings) stay where they were put: they cannot be moved, only razed (and a new one bought
  // and placed); the rest (crates,
  // racks, dummies, plants…) can be picked up and moved at will.
  // Beds drawn at two thirds of their picture (26.11.2026): smaller beds, wider paths; what stands on a bed (its
  // warriors, badge, the basket) goes with it.
  const BED_K = 0.67;
  // TEST: the test version — everything open (crops, seeds, gold, no level locks) and the test shelf. false for release.
  const TEST = true;
  const KINDS = {
    // The bed's picture is turned at an angle now (03.12.2026): its soil is a slanted shape with empty corners, so a
    // box as big as the picture left wide paths between beds. The footprint is the soil's middle; neighbours' corners
    // go past each other, and the path between beds is as wide as round any other object.
    bed: { name: "Грядка", pic: "bed-empty-v3", sc: BED_K, foot: [140, 164], price: 50, fixed: true },
    // The barracks (the armory's picture): fighters are made here from the harvest and wait for battle, no limit.
    armory: { name: "Сборный пункт", pic: "gathering-post", sc: 1.178, foot: [150, 130], price: 200, unique: true, fixed: true, opens: "barracks" },
    // The barn: what was grown (the harvest), by crop.
    barn: { name: "Амбар", pic: "barn", size: [290, 290], foot: [125, 95], price: 200, unique: true, fixed: true, opens: "barn" },
    "market-tent": { name: "Рынок", pic: "bazaar-stall", sc: 1.095, foot: [140, 110], price: 150, unique: true, fixed: true, opens: "bazaar" },
    well: { name: "Колодец", pic: "well", pour: 450, foot: [80, 70], price: 100, fixed: true, level: 1 },
    // Studies new crops (their seeds then come to the bazaar); from garden level 3. The study itself is still to come.
    // The seed lab (sheet 10, third try 25.11.2026: a building with a glass dome and flasks): step 1 of 3 — breeding station and genetic lab follow.
    laboratory: { name: "Лаборатория", pic: "seed-lab-v2", sc: 0.643, foot: [149, 83], price: 500, unique: true, fixed: true, level: 3, opens: "lab" },
    palisade: { name: "Частокол", pic: "palisade", foot: [135, 30], price: 10 },
    "palisade-corner": { name: "Угол частокола", pic: "palisade-corner", foot: [65, 50], price: 10 },
    gate: { name: "Ворота", pic: "gate", foot: [115, 30], price: 30 },
    "banner-stand": { name: "Знамя на камнях", pic: "banner-stand", foot: [45, 30], price: 25 },
    banner: { name: "Знамя", pic: "banner", foot: [20, 14], price: 20 },
    "spear-rack": { name: "Стойка с копьями", pic: "spear-rack", foot: [60, 45], price: 40 },
    "shield-rack": { name: "Стойка со щитами", pic: "shield-rack", foot: [85, 45], price: 40 },
    "crates-barrels": { name: "Ящики", pic: "crates-barrels", foot: [62, 40], price: 15 },
    barrels: { name: "Бочки", pic: "barrels", foot: [58, 30], price: 10 },
    "hay-sacks": { name: "Сено и мешки", pic: "hay-sacks", foot: [105, 40], price: 15 },
    "rocks-big": { name: "Большие камни", pic: "rocks-big", foot: [75, 40], price: 5 },
    "rocks-small": { name: "Камни", pic: "rocks-small", foot: [52, 26], price: 5 },
    "rock-moss": { name: "Камень со мхом", pic: "rock-moss", foot: [62, 26], price: 5 },
    bush: { name: "Куст", pic: "bush", foot: [52, 30], price: 5 },
    "bush-berries": { name: "Куст с ягодами", pic: "bush-berries", foot: [48, 28], price: 5 },
    "bush-white": { name: "Куст с цветами", pic: "bush-white", foot: [50, 28], price: 5 },
    "bush-yellow": { name: "Жёлтые цветы", pic: "bush-yellow", foot: [46, 26], price: 5 },
    fern: { name: "Папоротник", pic: "fern", foot: [40, 22], price: 5 },
    fern2: { name: "Папоротник-2", pic: "fern2", foot: [46, 24], price: 5 },
    stump: { name: "Пень", pic: "stump", foot: [48, 26], price: 5 },
    logs: { name: "Брёвна", pic: "logs", foot: [58, 32], price: 10 },
    // The scarecrow (the training dummy's picture): birds do not land on beds near it.
    scarecrow: { name: "Чучело", pic: "scarecrow", sc: 1.3, foot: [25, 18], price: 15, level: 1 },
    // No pictures yet either: drawn by code as a coloured board with a mark and a name.
    // Beetle protection (pictures of 25.11.2026; not yet offered in the shop — their place in the levels is to come):
    // hens (how many) come with them and roam the garden.
    // Redrawn 25.11.2026 with an open yard: yard — its floor [x0, y0, x1, y1], gate — the opening's middle at the
    // front [x, y], in the picture's own pixels. Half the hens stay in the yard; the rest go out through the gate.
    "chicken-coop": { name: "Курятник", pic: "chicken-coop-v4", sc: 0.566, foot: [154, 104], price: 300, level: 2, fixed: true, hens: 2, yard: [116, 382, 283, 420], gate: [229, 475] },
    "poultry-house": { name: "Птичник", pic: "poultry-house-v4", sc: 0.579, foot: [235, 105], price: 800, level: 6, fixed: true, hens: 3, yard: [145, 378, 445, 400], gate: [340, 460] },
    "poultry-farm": { name: "Птицеферма", pic: "poultry-farm-v4", sc: 0.609, foot: [324, 106], price: 2000, level: 10, fixed: true, hens: 4, yard: [313, 435, 560, 469], gate: [483, 535] },
    // Mole protection (pictures of 25.11.2026; not yet offered in the shop): dogs (how many) come with them, roam the
    // garden and dig for moles at sown beds.
    // Redrawn 25.11.2026 with an open yard (yard, gate as for the coops): some dogs stay in it, the rest go out.
    "dog-kennel": { name: "Будка с собакой", pic: "dog-kennel-v3", sc: 0.621, foot: [146, 91], price: 300, level: 3, fixed: true, dogs: 1, yard: [110, 285, 264, 355], gate: [220, 435] },
    "kennel-yard": { name: "Псарня", pic: "kennel-yard-v3", sc: 0.593, foot: [240, 97], price: 800, level: 7, fixed: true, dogs: 2, yard: [132, 322, 467, 383], gate: [347, 483] },
    "dog-training": { name: "Кинологический центр", pic: "dog-training-v3", sc: 0.599, foot: [328, 108], price: 2000, level: 11, fixed: true, dogs: 3, yard: [223, 391, 602, 450], gate: [468, 550] },
    // Slug protection (pictures of 25.11.2026; not yet offered in the shop): ducks swim on the water (ducks: how many,
    // water: its middle and half-sizes as parts of the picture's width and height, from the bottom middle) and go out
    // to eat slugs on sown beds near by.
    "duck-pond": { name: "Пруд с утками", pic: "duck-pond", sc: 0.872, foot: [150, 110], price: 300, level: 4, fixed: true, ducks: 2, water: [0.027, 0.282, 0.225, 0.112] },
    "duck-farm": { name: "Утиная ферма", pic: "duck-farm", sc: 0.764, foot: [280, 140], price: 800, level: 8, fixed: true, ducks: 4, water: [-0.025, 0.343, 0.168, 0.115] },
    // New buildings drawn 25.11.2026, set out to look at (no effect yet; their places in the levels are to come).
    "well-pump": { name: "Колодец с насосом", pic: "well-pump", sc: 0.836, pour: 650, foot: [124, 56], price: 300, level: 5, fixed: true },
    "water-tower": { name: "Водонапорная башня", pic: "water-tower", sc: 0.674, pour: 850, foot: [160, 101], price: 600, level: 8, fixed: true },
    "drip-irrigation": { name: "Капельный полив", pic: "drip-irrigation", sc: 0.677, pour: 1050, foot: [224, 101], price: 1000, level: 10, fixed: true },
    "greenhouse-heated": { name: "Отапливаемая теплица", pic: "greenhouse-heated-v2", sc: 0.722, slots: 6, speed: 1.35, opens: "greenhouse", beds: [[135, 230, 76], [253, 221, 58], [409, 204, 74], [148, 298, 80], [259, 281, 66], [420, 262, 82]], foot: [230, 84], price: 1500, level: 7, fixed: true },
    "orangery": { name: "Оранжерея", pic: "orangery-v2", sc: 0.745, slots: 8, speed: 1.6, opens: "greenhouse", beds: [[169, 236, 100], [307, 220, 100], [505, 201, 93], [665, 181, 99], [215, 331, 105], [333, 316, 103], [596, 293, 99], [710, 280, 101]], foot: [348, 65], price: 2500, level: 12, fixed: true },
    "compost-pit": { name: "Компостная яма", pic: "compost-pit-v2", sc: 0.458, foot: [215, 250], price: 80, level: 1, fixed: true },
    "compost-yard": { name: "Компостная площадка", pic: "compost-yard-v2", sc: 0.377, foot: [600, 300], price: 300, level: 6, fixed: true },
    "fertilizer-shop": { name: "Малый цех удобрений", pic: "fertilizer-shop", sc: 0.716, foot: [176, 92], price: 800, level: 8, fixed: true },
    "agro-workshop": { name: "Агроцех", pic: "agro-workshop", sc: 0.695, foot: [241, 99], price: 1800, level: 12, fixed: true },
    "beehive": { name: "Улей", pic: "beehive", sc: 0.534, foot: [50, 35], price: 150, level: 3, fixed: true },
    "apiary": { name: "Пасека", pic: "apiary", sc: 0.631, foot: [154, 53], price: 500, level: 7, fixed: true },
    "apiary-large": { name: "Большая пасека", pic: "apiary-large", sc: 0.631, foot: [289, 110], price: 1200, level: 11, fixed: true },
    "wind-rattle": { name: "Ветряная трещотка", pic: "wind-rattle", sc: 0.6, foot: [62, 80], price: 250, level: 6, fixed: true },
    "falcon-yard": { name: "Соколиный двор", pic: "falcon-yard", sc: 0.892, falcons: 2, perches: [[275, 113], [166, 184]], foot: [200, 80], price: 1200, level: 9, fixed: true },
    "fruit-nursery": { name: "Плодовый питомник", pic: "fruit-nursery-v2", sc: 0.459, foot: [360, 108], price: 400, level: 2, fixed: true },
    // The nursery's second step (27.11.2026): opens the bush and the vine. Drawn as the nursery till its own picture.
    "fruit-garden": { name: "Фруктовый сад", pic: "fruit-nursery-v2", sc: 0.5, foot: [360, 108], price: 900, level: 3, fixed: true },
    // Tools and machinery (sheet 12, 25.11.2026): the shed, the workshop, the machine station (no effect yet).
    "tool-shed": { name: "Сарай", pic: "tool-shed", sc: 0.9, foot: [111, 53], price: 150, level: 4, fixed: true },
    "workshop": { name: "Мастерская", pic: "workshop", sc: 0.82, foot: [210, 54], price: 600, level: 8, fixed: true },
    "machine-station": { name: "Машинно-тракторная станция", pic: "machine-station", sc: 0.7, foot: [355, 61], price: 1500, level: 11, fixed: true },
    // Helpers (sheet 13, 25.11.2026): the gardener's hut, the gnome house, the gnome village (no effect yet).
    "gardener-hut": { name: "Домик садовника", pic: "gardener-hut", sc: 0.85, foot: [124, 62], price: 200, level: 5, fixed: true },
    "gnome-house": { name: "Дом гномов", pic: "gnome-house", sc: 0.82, foot: [212, 62], price: 600, level: 9, fixed: true },
    "gnome-village": { name: "Посёлок гномов", pic: "gnome-village", sc: 0.82, foot: [304, 74], price: 1500, level: 13, fixed: true },
    "breeding-station": { name: "Селекционная станция", pic: "breeding-station-v2", sc: 0.646, foot: [226, 87], price: 600, level: 6, fixed: true },
    "genetic-lab": { name: "Генная лаборатория", pic: "genetic-lab-v2", sc: 0.642, foot: [316, 97], price: 2000, level: 12, fixed: true },
    // Energy (sheet 14, 25.11.2026): the windmill, the solar station, the biogas plant (no effect yet).
    "windmill": { name: "Ветряк", pic: "windmill", sc: 0.51, foot: [120, 60], price: 200, level: 4, fixed: true },
    "solar-station": { name: "Солнечная станция", pic: "solar-station", sc: 0.59, foot: [264, 51], price: 500, level: 7, fixed: true },
    "biogas": { name: "Биогазовая установка", pic: "biogas", sc: 0.649, foot: [247, 79], price: 1000, level: 10, fixed: true },
    // Construction sites (sheet 16, 25.11.2026): to stand in a building's place while it is built or upgraded — small,
    // medium, large by the building's size. Build timers are not in the game yet: on the test shelf to look at.
    "site-small": { name: "Стройка (малая)", pic: "site-small", sc: 0.79, foot: [145, 122], price: 0, fixed: true },
    "site-medium": { name: "Стройка (средняя)", pic: "site-medium", sc: 0.745, foot: [260, 133], price: 0, fixed: true },
    "site-large": { name: "Стройка (большая)", pic: "site-large", sc: 0.709, foot: [393, 183], price: 0, fixed: true },
    // Fruit trees (decided 25.11.2026): a sapling (the crop's seed) is planted on free ground from the drawer; the tree
    // gives 10 harvests (TREE_YIELD fighters each, the crop's growing time apart) and withers; a tap clears it away.
    // Pictures t-<crop>-1..5: sapling, young, with fruit, old, withered.
    "tree-banana": { name: "Банановое дерево", pic: "t-banana-1", sc: 0.92, foot: [60, 45], price: 0, fixed: true, tree: "banana" },
    "tree-cherry": { name: "Вишнёвое дерево", pic: "t-cherry-1", sc: 1.05, foot: [55, 40], price: 0, fixed: true, tree: "cherry" },
    "tree-peach": { name: "Персиковое дерево", pic: "t-peach-1", sc: 1.2, foot: [55, 40], price: 0, fixed: true, tree: "peach" },
    "tree-walnut": { name: "Ореховое дерево", pic: "t-walnut-1", sc: 1.0, foot: [65, 45], price: 0, fixed: true, tree: "walnut" },
    "tree-pineapple": { name: "Куст ананаса", pic: "t-pineapple-1", sc: 0.95, foot: [60, 35], price: 0, fixed: true, tree: "pineapple" },
    "tree-grape": { name: "Виноградная лоза", pic: "t-grape-1", sc: 1.05, foot: [70, 35], price: 0, fixed: true, tree: "grape" },
    // A pit for a tree (Vlad, 26.11.2026): bought and placed like a bed, one price; set out it is a bed marked `pit`:
    // saplings only (beds take seeds only). Its pictures: pit-empty/dry/watered/fertilized (26.11.2026).
    pit: { name: "Лунка под дерево", pic: "pit-empty", sc: BED_K, foot: [200, 235], price: 50, fixed: true },
    "order-board": { name: "Доска задач", pic: "order-board", foot: [70, 30], price: 0, unique: true, fixed: true, opens: "level-tasks" },
    // The gardener's dwelling, better with the gardener's glory: one on the plot, a new one replaces the old.
    "home-1": { name: "Палатка", emoji: "⛺", box: "#8a6d3b", foot: [90, 60], price: 0, dwelling: 1, size: [190, 160] },
    "home-2": { name: "Шалаш", emoji: "🛖", box: "#6f5a2e", foot: [100, 70], price: 0, dwelling: 2, size: [210, 180] },
    "home-3": { name: "Бревенчатый дом", emoji: "🏠", box: "#7a4a24", foot: [120, 80], price: 0, dwelling: 3, size: [240, 200] },
    "home-4": { name: "Каменный дом", emoji: "🏡", box: "#6b6b70", foot: [130, 90], price: 0, dwelling: 4, size: [260, 220] },
    "home-5": { name: "Замок", emoji: "🏰", box: "#5a5f7a", foot: [150, 110], price: 0, dwelling: 5, size: [300, 260] },
    // Greenhouses hold their own beds (slots), sown in their window; under glass a crop grows `speed` times faster.
    greenhouse: { name: "Теплица", pic: "greenhouse-v2", sc: 0.759, foot: [156, 67], price: 800, fixed: true, max: 2, level: 4, slots: 4, speed: 1.2, opens: "greenhouse",
      // The beds drawn inside the picture, a slot each: [x of the middle, y of the front edge, width] in its pixels.
      beds: [[154, 204, 48], [243, 195, 82], [170, 263, 76], [263, 249, 78]] },
  };
  // sc: the picture drawn larger or smaller, so buildings keep one scale (25.11.2026); its footprint goes with it.
  for (const k of Object.values(KINDS)) if (k.sc) (k.foot0 = k.foot), (k.foot = k.foot.map((v) => Math.round(v * k.sc)));
  // What each building does, in plain words (shown in its card; Vlad reviews them in docs\Описания зданий.md):
  // [text, works yet, chain, step, steps].
  const ABOUT = {
    "site-small": ["Здесь строится небольшое здание. Когда стройка закончится, на этом месте появится постройка.", true, null, 0, 0],
    "site-medium": ["Здесь строится или улучшается здание среднего размера.", true, null, 0, 0],
    "site-large": ["Здесь строится или улучшается большое здание.", true, null, 0, 0],
    "windmill": ["Ветер крутит колесо и даёт энергию насосам, тёплым теплицам, цехам и машинам.", true, "Энергия", 0, 0],
    "solar-station": ["Солнечные панели дают больше энергии для насосов, теплиц, цехов и машин.", true, "Энергия", 0, 0],
    "biogas": ["Из ботвы получается газ: больше всего энергии для огорода.", true, "Энергия", 0, 0],
    "armory": ["Собранный урожай сразу становится бойцами и ждёт здесь. Отсюда бойцы идут в бой, лишних можно продать.", true, null, 0, 0],
    "market-tent": ["Здесь покупают семена, удобрения и готовых бойцов. Скупщик берёт лишних бойцов за золото.", true, null, 0, 0],
    "order-board": ["Здесь собраны задачи для перехода на следующий уровень огорода.", true, null, 0, 0],
    "well": ["Даёт воду всему огороду: засеянные грядки поливаются сами, пока воды хватает на всех.", true, "Вода", 1, 4],
    "well-pump": ["Насос даёт больше воды. Нужна энергия.", true, "Вода", 2, 4],
    "water-tower": ["Башня с запасом воды: её хватает на большой огород. Нужна энергия.", true, "Вода", 3, 4],
    "drip-irrigation": ["Трубки подают воду прямо к грядкам: больше всего воды. Нужна энергия.", true, "Вода", 4, 4],
    "greenhouse": ["Свои грядки под стеклом: всё растёт быстрее и не просит воды.", true, "Теплицы", 1, 3],
    "greenhouse-heated": ["Больше грядок под стеклом, с печкой: растёт ещё быстрее.", true, "Теплицы", 2, 3],
    "orangery": ["Самая большая теплица: больше всего грядок и самый быстрый рост.", true, "Теплицы", 3, 3],
    "compost-pit": ["Компост держит землю плодородной: каждая засеянная грядка тратит единицу. Не хватит — с грядок на бойца меньше.", true, "Удобрения", 1, 4],
    "compost-yard": ["Компоста больше: хватает на больший огород.", true, "Удобрения", 2, 4],
    "fertilizer-shop": ["Цех удобрений: земли хватает на большой огород. Нужна энергия.", true, "Удобрения", 3, 4],
    "agro-workshop": ["Агроцех: плодородия больше всего. Нужна энергия.", true, "Удобрения", 4, 4],
    "beehive": ["Пчёлы опыляют грядки: с опылённой грядки на бойца больше.", true, "Опыление", 1, 3],
    "apiary": ["Больше пчёл: опыляют больше грядок.", true, "Опыление", 2, 3],
    "apiary-large": ["Пчёл хватает на огромный огород.", true, "Опыление", 3, 3],
    "scarecrow": ["Птицы не садятся на грядки рядом с ним.", true, "Защита от птиц", 1, 3],
    "wind-rattle": ["Трещит на ветру и отпугивает птиц с грядок дальше, чем чучело.", true, "Защита от птиц", 2, 3],
    "falcon-yard": ["Соколы летают над огородом и прогоняют птиц с грядок.", true, "Защита от птиц", 3, 3],
    "chicken-coop": ["Куры ходят по огороду и склёвывают жуков с грядок.", true, "Защита от жуков", 1, 3],
    "poultry-house": ["Больше кур: жуков с грядок склёвывают быстрее.", true, "Защита от жуков", 2, 3],
    "poultry-farm": ["Много кур: жуки на грядках почти не задерживаются.", true, "Защита от жуков", 3, 3],
    "duck-pond": ["Утки выходят к грядкам рядом с прудом и едят слизней.", true, "Защита от слизней", 1, 2],
    "duck-farm": ["Больше уток: едят слизней на грядках рядом с фермой.", true, "Защита от слизней", 2, 2],
    "dog-kennel": ["Собака обходит огород и выкапывает кротов из грядок.", true, "Защита от кротов", 1, 3],
    "kennel-yard": ["Больше собак: кротов выкапывают быстрее.", true, "Защита от кротов", 2, 3],
    "dog-training": ["Обученные собаки: кроты в огороде почти не задерживаются.", true, "Защита от кротов", 3, 3],
    "laboratory": ["Изучает новые культуры: их семена потом появляются на рынке.", true, "Семена", 1, 3],
    "breeding-station": ["Выводит удачные сорта: на грядках рядом чаще мутация — лишний боец.", true, "Семена", 2, 3],
    "genetic-lab": ["Мутации на всех грядках огорода случаются чаще всего. Нужна энергия.", true, "Семена", 3, 3],
    "fruit-nursery": ["Открывает деревья для посадки: персик, вишню, банан, орех. Здесь сами собой подрастают их саженцы.", true, "Плодовые", 1, 3],
    "fruit-garden": ["Вторая ступень питомника: открывает куст и лозу — ананас и виноград.", true, "Плодовые", 2, 3],
    "tool-shed": ["Хранит инструменты: огородник и гномы работают быстрее.", true, "Инструменты и техника", 1, 3],
    "workshop": ["Чинит и улучшает инструменты: все работают ещё быстрее. Нужна энергия.", true, "Инструменты и техника", 2, 3],
    "machine-station": ["Трактор и машины: все работают быстрее всего. Нужна энергия.", true, "Инструменты и техника", 3, 3],
    "gardener-hut": ["Домик садовника ускоряет работу гномов на 10%.", true, "Помощники", 1, 3],
    "gnome-house": ["Дом гномов: все гномы работают быстрее.", true, "Помощники", 2, 3],
    "gnome-village": ["Посёлок гномов: гномы работают быстрее всего.", true, "Помощники", 3, 3],
  };
  // ---------- What the buildings do (Vlad, 26.11.2026: every building works, nothing hidden) ----------
  // One table, to tune. Times in game minutes, reaches in world pixels (a bed is about 270 wide).
  //   water, fert, pollen, energy — how much of the garden's four resources it gives (Vlad, 27.11.2026: shared by the
  //                 whole garden, «даётся / нужно»); power, drink — how much energy and water it uses. Beds use them
  //                 too (USE below). Short of energy: the powered buildings stand; of water: some beds go unwatered
  //                 (25% slower); of fertility: a fighter less from each bed; pollination: the +1 only on so many beds;
  //   scare       — birds keep off beds within this reach;
  //   saplings    — a sapling of an opened tree crop every `saplings` minutes while you have fewer than `cap`;
  //   work        — the gardener and the gnomes walk and work this many times faster (the best one counts);
  //   gnomes      — the gnomes walk and work this many times faster (the best one counts);
  //   mutate      — the chance of a mutation (a fighter more) on beds within `reach` (5% without);
  //   energy      — power made; power — power used. More used than made: the powered buildings stand still.
  const EFFECTS = {
    well: { water: 8 },
    "compost-pit": { fert: 8 },
    "compost-yard": { fert: 16 },
    "fertilizer-shop": { fert: 30, power: 3 },
    "agro-workshop": { fert: 50, power: 5 },
    beehive: { pollen: 6 },
    apiary: { pollen: 15 },
    "apiary-large": { pollen: 40 },
    "chicken-coop": { drink: 2 },
    "poultry-house": { drink: 3 },
    "poultry-farm": { drink: 4 },
    "duck-pond": { drink: 3 },
    "duck-farm": { drink: 5 },
    "dog-kennel": { drink: 1 },
    "kennel-yard": { drink: 2 },
    "dog-training": { drink: 3 },
    scarecrow: { scare: 500 },
    "wind-rattle": { scare: 900 },
    "fruit-nursery": { saplings: 60, cap: 3 },
    "fruit-garden": { saplings: 45, cap: 4 },
    "tool-shed": { work: 1.15 },
    workshop: { work: 1.3, power: 2 },
    "machine-station": { work: 1.5, power: 4 },
    "gardener-hut": { gnomes: 1.1 },
    "gnome-house": { gnomes: 1.25 },
    "gnome-village": { gnomes: 1.4 },
    "breeding-station": { mutate: 0.1, reach: 900 },
    "genetic-lab": { mutate: 0.15, reach: 1e9, power: 4 },
    windmill: { energy: 6 },
    "solar-station": { energy: 10 },
    biogas: { energy: 16 },
    "well-pump": { water: 16, power: 2 },
    "water-tower": { water: 28, power: 3 },
    "drip-irrigation": { water: 45, power: 4 },
    "greenhouse-heated": { power: 3 },
    orangery: { power: 5 },
  };
  // What a sown bed uses: water 1, fertility 1, pollination 1 (a tree 2); a sown place in a greenhouse the same.
  const USE = { water: 1, fert: 1, pollen: 1, treePollen: 2 };
  const building = (o) => o.buildUntil > state.time;
  function operatingKind(o) {
    if (building(o)) return o.upgradingFrom;
    return o.kind;
  }
  const fx = (o) => EFFECTS[operatingKind(o)] || {};
  // Power made and used, and whether it is enough (every building that uses power works only then).
  function energy() {
    let made = 0,
      used = 0;
    for (const o of state.objects) (made += fx(o).energy || 0), (used += fx(o).power || 0);
    return { made, used, ok: made >= used };
  }
  const works = (o) => !!operatingKind(o) && (!fx(o).power || energy().ok);
  // A resource counts (its icon, its shortage, its penalty) only from the level its first giver opens at — before
  // that the player could do nothing about it (Vlad, 27.11.2026).
  const RES_FROM = { energy: "windmill", water: "well", fert: "compost-pit", pollen: "beehive" };
  const resOn = (k) => TEST || state.level >= (KINDS[RES_FROM[k]].level || 1) || state.objects.some((o) => fx(o)[k] || (k === "energy" && fx(o).power));
  // The four resources: { made, used } of each (the powered givers count only with power enough).
  function resources() {
    const en = energy(),
      r = { energy: en, water: { made: 0, used: 0 }, fert: { made: 0, used: 0 }, pollen: { made: 0, used: 0 } };
    for (const o of state.objects) {
      const e = fx(o),
        on = !e.power || en.ok;
      if (on) for (const k of ["water", "fert", "pollen"]) r[k].made += e[k] || 0;
      r.water.used += e.drink || 0;
      if (o.kind === "bed" && o.crop && !(o.pit && withered(o))) {
        r.water.used += USE.water;
        r.fert.used += USE.fert;
        r.pollen.used += CROPS[o.crop].tree ? USE.treePollen : USE.pollen;
      }
      for (const sl of o.slots || [])
        if (sl.crop) (r.water.used += USE.water), (r.fert.used += USE.fert), (r.pollen.used += USE.pollen);
    }
    for (const k of ["water", "fert", "pollen", "energy"]) if (!resOn(k)) r[k] = k === "energy" ? { made: 0, used: 0, ok: true } : { made: 0, used: 0 };
    return r;
  }
  // Upgrades (Vlad, 27.11.2026): a chain's building can be raised to its next step in place — the price difference
  // less 30%. Some steps can also be bought as separate buildings.
  // Build time (Vlad, 27.11.2026: every building is first a construction site), in game minutes, by its price in gold:
  // up to 1000 — 1, up to 3000 — 3, up to 6000 — 5, up to 10000 — 15, up to 20000 — 30, dearer — 60. The same for
  // an upgrade (by the step's price). Decor, the camp, beds and dwellings go up at once.
  const buildMin = (kind) => {
    const p = priceOf0(kind);
    return p <= 1000 ? 1 : p <= 3000 ? 3 : p <= 6000 ? 5 : p <= 10000 ? 15 : p <= 20000 ? 30 : 60;
  };
  const builtSlowly = (kind) => !!ABOUT[kind] && !["armory", "market-tent"].includes(kind) && !kind.startsWith("site-");
  const UP_CHAINS = ["Плодовые", "Вода", "Теплицы", "Удобрения", "Опыление", "Защита от птиц", "Защита от жуков", "Защита от слизней", "Защита от кротов", "Инструменты и техника", "Помощники"];
  function nextStep(kind) {
    const a = ABOUT[kind];
    if (!a || !UP_CHAINS.includes(a[2])) return null;
    return Object.keys(ABOUT).find((k) => KINDS[k] && ABOUT[k][2] === a[2] && ABOUT[k][3] === a[3] + 1) || null;
  }
  const UPGRADE_ONLY = new Set([
    "well-pump", "water-tower", "drip-irrigation",
    "compost-yard", "agro-workshop", "apiary", "apiary-large",
    "wind-rattle", "falcon-yard", "poultry-house", "poultry-farm", "duck-farm", "kennel-yard", "dog-training",
    "fruit-garden", "machine-station",
  ]);
  const UPGRADE_SOURCE = new Map();
  for (const kind of Object.keys(ABOUT)) {
    if (!KINDS[kind]) continue;
    const up = nextStep(kind);
    // TEST: no upgrade-only buildings, every one can be set out straight away.
    if (UPGRADE_ONLY.has(up) && !TEST) UPGRADE_SOURCE.set(up, kind);
  }
  const upgradeCost = (from, to) => Math.round((priceOf0(to) - priceOf0(from)) * 0.7);
  // All prices are in tens of gold (decided 14.11.2026: the economy ×10, so earnings show in hundreds and thousands).
  for (const k of Object.values(KINDS)) if (k.price) k.price *= 10;
  // The paths left round every object, wide enough for a person.
  const GAP = 34;

  // Where the first beds stand: the top left corner of the clearing, under the buildings.
  const BEDS_X = -1500,
    BEDS_Y = -1240;

  // ---------- Saved state ----------
  // objects: [{ kind, x, y, flip?, crop?, at? }], x, y the middle of the bottom in world pixels.
  // time: game time in ms, which runs `speed` times faster than real time (×60 for the test) and also runs while the
  // page is closed; real: the real time it was last brought up to date.
  // A new garden (decided 15.11.2026): six empty beds, one seed of each of the six starting crops in the keeper's
  // chest, an empty barracks; of the buildings only the barn, the barracks and the bazaar (the rest open with levels).
  // The keeper leads: sow → gather → into the barracks → to battle; the first sowing ripens in a minute or two.
  function fresh() {
    const objects = [],
      ids = STARTERS;
    // No beds to start (26.11.2026): a crop dragged out of the 🌱 panel makes its own.
    // The camp round them; the player moves all of it as he likes.
    // The buildings stand in a row under the palisade at the top; the beds begin below them, by the top left corner,
    // and the player spreads them right and down as he likes.
    for (const [kind, x, y, flip] of [
      ["armory", -1500, -1560],
      ["banner-stand", -880, -1600],
      ["spear-rack", -1780, -1300],
      ["shield-rack", -1770, -1050],
      ["scarecrow", -1790, -820],
      ["crates-barrels", -720, -1270],
      ["hay-sacks", -720, -1050],
    ])
      objects.push({ kind, x, y, flip: !!flip });
    // The keeper's chest: a seed of each of the six starting vegetables.
    return { scale: 10, gold: START_GOLD, freeBeds: 6, bedsBought: 0, seeds: Object.fromEntries(ids.map((id) => [id, 1])), barn: {}, objects, time: 0, real: Date.now(), speed: 1, xp: 0, level: 1, tut: 1, newbie: true, pepperGiven: true };
  }
  let state;
  let rawSave;
  let recoveryNotice = "";
  let canSave = true;
  try {
    rawSave = localStorage.getItem(SAVE_KEY);
    if (rawSave === null) state = fresh();
    else {
      state = JSON.parse(rawSave);
      if (!state || typeof state !== "object" || Array.isArray(state) || !Array.isArray(state.objects)) {
        throw new Error("Invalid garden save");
      }
      delete state.weeds;
    }
  } catch {
    state = fresh();
    canSave = false;
    recoveryNotice = "Не удалось прочитать сохранение. Запись отключена, чтобы сохранить прежние данные.";
    if (typeof rawSave === "string") {
      try {
        const damagedKey = SAVE_KEY + ".damaged";
        const previous = localStorage.getItem(damagedKey);
        if (previous === null || previous === rawSave) {
          localStorage.setItem(damagedKey, rawSave);
          canSave = true;
          recoveryNotice = "Сохранение повреждено. Исходные данные сохранены на этом устройстве.";
        }
      } catch {}
    }
  }
  if (!Number.isFinite(state.time) || state.time < 0) {
    const timestamps = [0];
    for (const object of state.objects) {
      if (!object || typeof object !== "object") continue;
      for (const key of ["born", "at"]) {
        if (Number.isFinite(object[key]) && object[key] >= 0) timestamps.push(object[key]);
      }
    }
    state.time = timestamps.reduce((latest, stamp) => Math.max(latest, stamp), 0);
    if (Number.isFinite(state.nextOrder) && state.nextOrder > state.time + 60 * MINUTE) {
      state.time = state.nextOrder - 60 * MINUTE;
    }
  }
  if (!Number.isFinite(state.real) || state.real <= 0) state.real = Date.now();
  if (!Number.isFinite(state.speed) || state.speed <= 0) state.speed = 1;
  state.xp ??= 0;
  state.level ??= 1;
  // A save from an older version may name kinds of objects or crops that are no more, or lack new crops: those
  // objects are dropped, such beds are emptied, the barn gets the new crops, such tasks are let go. Without this one
  // unknown name would stop the game on its first frame.
  function mend() {
    delete state.offers;
    // The pepper became a starting crop (27.11.2026): a garden below level 5 gets its seed once.
    if (!state.pepperGiven && (state.level || 1) < 5) (state.pepperGiven = true), (state.seeds ||= {}), (state.seeds.pepper = (state.seeds.pepper || 0) + 1);
    for (const o of state.objects || [])
      if (o.kind === "bed" && o.pit && o.crop && CROPS[o.crop]?.tree && o.born == null) o.born = (o.at || 0) - (o.n || 0) * CROPS[o.crop].grow * MINUTE;
    state.objects = (state.objects || []).filter((o) => o.kind !== "bed" || o.crop || o.spent);
    for (const o of state.objects || []) {
      if (o.kind && o.kind.startsWith("tree-")) Object.assign(o, { crop: o.kind.slice(5), kind: "bed", pit: true });
      if (o.kind === "bed" && o.crop && CROPS[o.crop]?.tree) o.pit = true;
    }
    // The training dummy is the scarecrow now (14.11.2026): the same picture on the same spot.
    for (const o of state.objects || []) if (o.kind === "dummy") o.kind = "scarecrow";
    // No barn since 25.11.2026 (Vlad): the harvest goes straight into the Сборный пункт as fighters, one crop — one
    // fighter. An older save loses the barn building; what lay in it and in the baskets becomes fighters.
    state.objects = (state.objects || []).filter((o) => {
      if (o.kind === "barn" || o.kind === "trade-stall") return false;
      if (!KINDS[o.kind]) console.warn(`[garden] unknown building id ${o.kind}: left out`);
      return !!KINDS[o.kind];
    });
    for (const o of state.objects) if (o.kind === "bed" && o.crop && !CROPS[o.crop]) (o.crop = null), (o.at = 0);
    state.barn ||= {};
    for (const id of Object.keys(CROPS)) state.barn[id] ??= 0;
    // Since 15.11.2026 the harvest is not fighters: `crops` is the barn (what was grown), `load` the barracks' baskets
    // (harvest put in towards the next fighter of each crop); `barn` stays the fighters (in the barracks).
    state.crops ||= {};
    state.load ||= {};
    // Existing saves retain their unused bed allowance.
    state.bedsBought ??= Math.max(0, (state.objects || []).filter((o) => o.kind === "bed").length - 6);
    state.freeBeds ??= 0;
    for (const id of Object.keys(CROPS)) {
      const left = (state.crops[id] || 0) + (state.load[id] || 0);
      if (left > 0) state.barn[id] = (state.barn[id] || 0) + left;
      state.crops[id] = 0;
      state.load[id] = 0;
    }
    for (const id of Object.keys(state.barn)) if (!CROPS[id]) delete state.barn[id];
    // Seeds came in with the bazaar (14.11.2026): an older save gets the starting ones.
    state.seeds ||= Object.fromEntries(STARTERS.map((id) => [id, START_SEEDS]));
    for (const id of Object.keys(CROPS)) state.seeds[id] ??= 0;
    state.items ||= { yield: 0, grow: 0 };
    state.lab ||= { opened: [], research: null, make: null };
    // TEST mode (Vlad, 26.11.2026): every crop open, 99 seeds or saplings of each and a million gold, topped up at
    // every start; no level locks. The Laboratory still works. Switch TEST off before release.
    if (TEST) {
      for (const id of Object.keys(CROPS)) if (CROPS[id].locked && !state.lab.opened.includes(id)) state.lab.opened.push(id);
      for (const id of Object.keys(CROPS)) state.seeds[id] = Math.max(state.seeds[id] || 0, 99);
      state.gold = Math.max(state.gold, 1000000);
    }
    state.pests ||= [];
    state.harvestedTrees ||= {};
    for (const id of Object.keys(CROPS)) {
      if (CROPS[id].tree && (state.barn[id] > 0 || state.objects.some((o) => o.crop === id && o.n > 0))) {
        state.harvestedTrees[id] = true;
      }
    }
    // Gnomes come with the buildings now (26.11.2026): the bought ones of older saves are gone.
    state.gnomes = [];
    if (!Number.isFinite(state.gold)) state.gold = START_GOLD;
    // A save from before the ×10 economy: its gold ×10 too.
    if (state.scale === 1) {
      state.gold *= 10;
    }
    state.scale = 10;
    if (Number.isFinite(state.bag?.gold)) state.gold += state.bag.gold;
    const migratedBag = !!state.bag;
    delete state.bag;
    if (!TEST) state.speed = 1;
    return migratedBag;
  }
  const migratedGnomeBag = mend();
  const beds = () => state.objects.filter((o) => o.kind === "bed");
  // Game time follows the real clock, including while the page was closed or in the background.
  function tick() {
    const now = Date.now();
    state.time += Math.max(0, now - state.real) * state.speed;
    state.real = now;
  }
  function save() {
    tick();
    if (!canSave) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      // The barn for the battle: opened from the garden, its squad picker offers only the fighters grown here.
      localStorage.setItem("garden-barn", JSON.stringify(state.barn));
    } catch {}
  }
  // The newcomer's first sowing ripens quickly (a minute and a quarter), so the first battle is minutes away.
  const QUICK = 75000;
  const growMs = (bed) => (bed.quick ? QUICK : CROPS[bed.crop].grow * MINUTE);
  const left = (bed) => growMs(bed) - (state.time - bed.at);
  const ripe = (bed) => bed.crop && left(bed) <= 0 && !(withered(bed));
  const growth = (b) => (state.time - b.at) / growMs(b);
  // Fertilizers apply once per type to a growing bed per sowing:
  //   for the harvest — the bed gives CROPS[crop].boost more fighters;
  //   for growth — the bed grows twice as fast for the rest of its time.
  const FERTS = {
    yield: { category: "yield", name: "Удобрение для урожая", emoji: "🧪", price: 20 },
    grow: { category: "grow", name: "Ускоритель роста", emoji: "⚡", price: 20, growthFactor: 2 },
    build: { category: "grow", name: "Ускоритель стройки", emoji: "🔨", price: 20, buildFactor: 2, art: "/assets/garden/icon-build.png" },
  };
  const fertilizerArt = (item) => item.art || `/assets/garden/garden-item-${item.category}.webp`;
  function growthFactorOf(bed) {
    if (bed.fast === true) return 2;
    return bed.fast;
  }
  function fertilizerEffect(item) {
    if (item.buildFactor) return "Вдвое сокращает оставшееся время строительства или улучшения.";
    if (item.category === "grow") return `Ускорение роста ×${item.growthFactor}`;
    return "Увеличивает урожай грядки";
  }
  function canSpendFertilizer(kind) {
    const item = FERTS[kind];
    return !!item && (state.items[kind] > 0 || state.gold >= item.price);
  }
  function fertilize(b, kind) {
    tick();
    if (!canSpendFertilizer(kind) || !canFert(b, kind)) return false;
    const item = FERTS[kind];
    if (item.buildFactor) {
      const start = b.buildFrom ?? b.buildUntil - buildMin(b.kind) * MINUTE;
      b.buildFrom = state.time - (state.time - start) / item.buildFactor;
      b.buildUntil = state.time + (b.buildUntil - state.time) / item.buildFactor;
      b.buildBoosted = true;
    } else if (item.category === "yield") {
      b.boost = CROPS[b.crop].boost;
    } else {
      const remaining = left(b);
      b.at -= remaining - remaining / item.growthFactor;
      b.fast = item.growthFactor;
    }
    if (state.items[kind] > 0) {
      state.items[kind]--;
    } else {
      state.gold -= item.price;
      bump("buy");
    }
    if (!item.buildFactor) bump("fert");
    return true;
  }
  // Watering: a watered bed grows 1.25 times faster for the rest of its time (once a sowing): what is left shrinks.
  const WET = 1.25;
  function water(b) {
    if (!b.crop || ripe(b) || b.wet) return false;
    const rest = left(b);
    b.at -= rest - rest / WET;
    b.wet = true;
    return true;
  }
  function waterFromSupply(targets) {
    const growing = beds().filter((b) => b.crop && !ripe(b));
    const occupied = state.objects.reduce((n, o) => n + (fx(o).drink || 0) + (o.slots || []).filter((sl) => sl.crop).length * USE.water, 0);
    let available = resources().water.made - occupied - growing.filter((b) => b.wet).length * USE.water;
    let watered = 0;
    for (const bed of targets || growing) {
      if (available < USE.water) break;
      if (water(bed)) {
        available -= USE.water;
        watered++;
      }
    }
    return watered;
  }
  let lastPour = 0;
  function autoWater(now) {
    if (now - lastPour < 300) return;
    lastPour = now;
    waterFromSupply();
  }
  function clock(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000 / state.speed)),
      h = Math.floor(s / 3600),
      m = Math.floor((s % 3600) / 60);
    return h ? `${h} ч ${m} мин` : m ? `${m}:${String(s % 60).padStart(2, "0")}` : `${s} с`;
  }

  // ---------- Pictures ----------
  const ASSET_V = "20261205-garden-building-views"; // raise when pictures are redrawn under the same names
  let groundPicturesVersion = 0;
  const groundPictures = new Set(["tile-dirt", "tile-grass", "tile-grass2", "tile-dirt-stones", "tile-path", "tree", "bush-round", "gate", "palisade"]);
  // Request an image only when the scene first needs it. Keep the Image so repeated frames share one request.
  const pic = new Proxy({}, {
    get(images, name) {
      if (typeof name !== "string" || name in images) return images[name];
      const img = new Image();
      images[name] = img;
      img.onload = () => {
        if (groundPictures.has(name)) groundPicturesVersion++;
      };
      img.onerror = function () {
        if (!this.retried) {
          this.retried = true;
          this.src = `/assets/garden/obj/${name}.png?v=${ASSET_V}-${Date.now()}`;
          return;
        }
        this.failed = true;
        console.warn(`[garden] picture not loaded: ${name}`);
      };
      img.src = `/assets/garden/obj/${name}.png?v=${ASSET_V}`;
      return img;
    },
  });
  // The basket of the harvest, without the round gold badge it was drawn on (cut by tools/cut-basket.cjs).
  pic["icon-basket"] = new Image();
  pic["icon-basket"].src = "/assets/garden/icon-basket.png";
  // The ground: the dirt tile, its rounded rim cut off, laid mirrored (as it is, flipped across, flipped down, both),
  // so neighbouring tiles always meet edge to the same edge and no seam shows.
  let ground = null,
    groundTile = null;
  pic["tile-dirt"].onload = () => {
    const t = pic["tile-dirt"],
      m = 10,
      s = Math.min(t.naturalWidth, t.naturalHeight) - 2 * m,
      k = 2.6,
      c = document.createElement("canvas"),
      cg = c.getContext("2d");
    c.width = c.height = Math.round(s * k * 2);
    const d = s * k;
    for (const [fx, fy] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      cg.save();
      cg.translate(fx < 0 ? 2 * d : 0, fy < 0 ? 2 * d : 0);
      cg.scale(fx, fy);
      cg.drawImage(t, m, m, s, s, 0, 0, d, d);
      cg.restore();
    }
    ground = g.createPattern(c, "repeat");
    groundTile = c;
    groundPicturesVersion++;
  };
  // The garden uses the cropped portraits without downloading the combat sprite sheets.
  const face = {};
  const portraitUrl = (id) => `/assets/garden/portraits/${id}.webp`;
  for (const id of Object.keys(CROPS)) {
    const picture = new Image();
    picture.onload = () => { face[id] = picture; };
    picture.src = portraitUrl(id);
  }
  const faceImg = (id) => `<img class="face" src="${portraitUrl(id)}" alt="">`;

  // ---------- Footprints ----------
  // An object's ground box [left, top, right, bottom] in world pixels; `pad` widens it on every side.
  function footOf(o, pad = 0, x = o.x, y = o.y) {
    const [hw, d] = KINDS[o.kind].foot;
    return [x - hw - pad, y - d - pad, x + hw + pad, y + pad];
  }
  const overlap = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const isGardenPlot = ({ kind }) => kind === "bed" || kind === "pit";
  const hiddenPlantingMessage = "Постройка закрывает место посадки. Выберите открытый участок.";
  function placementHidesPlot(o, x, y, ignore = null) {
    return state.objects.some((other) => {
      if (other === o || other === ignore || other === ghost?.moving) return false;
      if (isGardenPlot(o)) {
        return !isGardenPlot(other) && coversPlot(other, other.x, other.y, o, x, y);
      }
      return isGardenPlot(other) && coversPlot(o, x, y, other, other.x, other.y);
    });
  }
  // Can an object stand at x, y: a path of GAP left between it and every other object.
  // Nor on the land's own trees, bushes, stones and palisade, nor out in the forest.
  function fits(o, x, y, ignore = null) {
    const box = footOf(o, GAP / 2, x, y);
    if (box[0] < LAND.x0 || box[2] > LAND.x1 || box[1] < LAND.y0 || box[3] > LAND.y1) return false;
    if (scenery.some((q) => !q.forest && overlap(box, sceneryFoot(q, GAP / 2)))) return false;
    // Nor under the crown of a tree or a big bush (the forest's ragged edge included): it would stand hidden in it.
    if (crowns().some((c) => overlap(box, c))) return false;
    if (state.objects.some((q) => q !== o && q !== ignore && q !== ghost?.moving && overlap(box, footOf(q, GAP / 2)))) return false;
    return !placementHidesPlot(o, x, y, ignore);
  }
  function placeOrderBoard() {
    const armory = state.objects.find((o) => o.kind === "armory") || { x: -1500, y: -1560 };
    const distance = (o) => Math.hypot(o.x - armory.x, o.y - armory.y);
    const boards = state.objects.filter((o) => o.kind === "order-board");
    const board = boards.sort((a, b) => distance(a) - distance(b))[0];
    const removedDuplicates = boards.length > 1;
    if (removedDuplicates) state.objects = state.objects.filter((o) => o.kind !== "order-board" || o === board);
    if (board && state.orderBoardSpaced) return removedDuplicates;

    const probe = board || { kind: "order-board" };
    const offsets = [[-40, 250], [130, 260], [420, 10], [430, 140], [-420, 10], [430, 250], [-420, 240], [600, 180], [0, 310]];
    if (!board) offsets.push([300, 10], [-300, 10], [300, 200], [-300, 200], [0, 230], [600, 0], [-600, 0]);
    for (const [dx, dy] of offsets) {
      const x = armory.x + dx;
      const y = armory.y + dy;
      if (!fits(probe, x, y)) continue;
      Object.assign(probe, { x, y });
      if (!board) state.objects.push(probe);
      state.orderBoardSpaced = true;
      return true;
    }
    return removedDuplicates;
  }
  function placeBazaar() {
    const existing = state.objects.find((object) => object.kind === "market-tent");
    if (existing) {
      const count = state.objects.length;
      state.objects = state.objects.filter((object) => object.kind !== "market-tent" || object === existing);
      return state.objects.length !== count;
    }
    const armory = state.objects.find((object) => object.kind === "armory") || { x: -1500, y: -1560 };
    for (const [dx, dy] of [[510, 270], [720, 120], [530, 430], [780, 400], [270, 510], [-260, 520], [1000, 300]]) {
      const market = { kind: "market-tent", x: armory.x + dx, y: armory.y + dy };
      if (!fits(market, market.x, market.y)) continue;
      state.objects.push(market);
      return true;
    }
    return false;
  }
  function spaceGardenLandmarks() {
    if (state.coreRowSpaced) return false;
    const armory = state.objects.find((object) => object.kind === "armory");
    const board = state.objects.find((object) => object.kind === "order-board");
    const market = state.objects.find((object) => object.kind === "market-tent");
    if (!armory || !board || !market) return false;

    const y = armory.y;
    const oldBoard = { x: board.x, y: board.y };
    // The roof and awning extend past the footprints: leave space between the artwork as well.
    for (const boardOffset of [430, -430, 490, -490, 550, -550, 610, -610, 670, -670]) {
      const boardX = armory.x + boardOffset;
      if (!fits(board, boardX, y, market)) continue;
      Object.assign(board, { x: boardX, y });

      const side = Math.sign(boardOffset);
      for (const marketOffset of [boardOffset + side * 390, boardOffset + side * 470, boardOffset + side * 550, -side * 550, -side * 630, -side * 710]) {
        const marketX = armory.x + marketOffset;
        if (!fits(market, marketX, y)) continue;
        Object.assign(market, { x: marketX, y });
        state.coreRowSpaced = true;
        return true;
      }
      Object.assign(board, oldBoard);
    }
    return false;
  }
  // The ground of a plant, stone or piece of palisade of the land: about its trunk or base, scaled with it.
  const SCENERY_FOOT = { tree: [55, 45], "bush-round": [55, 34], palisade: [135, 30], gate: [115, 30], "rocks-big": [70, 36], "rock-moss": [60, 24], logs: [55, 30] };
  // The ground under the crowns of the trees and big bushes, as boxes: the middle of each picture as drawn, from its
  // foot up to near its top (the crown's round corners are left out). Worked out once.
  const CROWN = { tree: [325, 359], "bush-round": [212, 159] };
  let crownBoxes = null;
  function crowns() {
    return (crownBoxes ||= scenery
      .filter((o) => CROWN[o.pic])
      .map((o) => {
        const [w, h] = CROWN[o.pic];
        return [o.x - 0.36 * w * o.k, o.y - 0.85 * h * o.k, o.x + 0.36 * w * o.k, o.y + 6];
      }));
  }
  function sceneryFoot(o, pad = 0) {
    const [hw, d] = SCENERY_FOOT[o.pic] || [40, 24];
    return [o.x - hw * o.k - pad, o.y - d * o.k - pad, o.x + hw * o.k + pad, o.y + pad];
  }

  // ---------- People: the gardener (the player's avatar) and his helpers ----------
  // Their sheets are cut like a hero's (tools/cut-sheets.cjs gardener gnome): rows are directions facing right,
  // columns are idle, four walk frames and two work frames. They are only a sight: the beds change at once, they
  // follow. The gardener walks to each bed sown or gathered and works it; the helpers, on their own, go from one
  // growing bed to another and water it. They find their way round the objects on a grid of CELL pixels.
  // Gnomes with a sheet of their own (assets/characters/gnome-<role>); the rest wear the shared gnome.
  const GNOME_SHEETS = ["water", "compost", "tech", "greens", "bees", "guard", "hens", "ducks", "lab", "orchard", "mech", "power"];
  // Work frames: most play their two in turn; these hold one a job (two different deeds) — the greenhouse keeper plants
  // on a bed (the first) and opens a window at his greenhouse (the second).
  const ONE_FRAME = ["mech", "power", "bees", "ducks", "greens"];
  // Steps a second, matched to the pace: a gnome (0.75 of the gardener's speed, a shorter stride) about 6.
  const STEP_FPS = (w) => (w.role ? 6 : 8);
  const SPEED = 140,
    WORK_TIME = 1.1,
    CELL = 20;
  const sheets = {};
  const walkingSheetRequests = new Set();
  function loadWalkingSheet(id) {
    if (walkingSheetRequests.has(id)) return;
    walkingSheetRequests.add(id);
    fetch(`/assets/characters/${id}/manifest.json`)
      .then((r) => r.json())
      .then((m) => {
        const img = new Image();
        img.onload = () => (sheets[id] = { img, sheet: m.sheet });
        img.src = `/assets/characters/${id}/${m.sheet.file}`;
      })
      .catch((error) => console.warn(`[garden] failed to load walking sheet for ${id}`, error));
  }
  // height: of the figure in world pixels; home: where one stands when there is nothing to do.
  const walker = (sheet, home, height) => ({ sheet, home, height, x: home[0], y: home[1], dx: 0, dy: 1, jobs: [], doing: null, t: 0, rest: 0, aim: null, path: [] });
  // Gnome helpers (Vlad, 26.11.2026): one gnome a chain of buildings, not one a building — five wells, one water
  // carrier. He comes with the first building of his chain, lives by it and works among its buildings.
  // The water carrier waters growing beds, the watchman drives pests off, and the orchard gardener tends trees.
  // The other gnomes go about their buildings.
  // All drawn with the one gnome picture and their job's icon until each has his own sheet.
  const GNOMES = {
    water: { name: "Водонос", emoji: "💧", does: "поливает грядки", chain: "Вода" },
    tech: { name: "Техник", emoji: "🔧", does: "следит за капельным поливом", kinds: ["drip-irrigation"] },
    greens: { name: "Тепличник", emoji: "🪴", does: "сажает рассаду и смотрит за теплицами", chain: "Теплицы" },
    compost: { name: "Компостёр", emoji: "♻️", does: "обходит грядки и компостные постройки", chain: "Удобрения" },
    bees: { name: "Пасечник", emoji: "🐝", does: "ухаживает за ульями", chain: "Опыление" },
    guard: { name: "Сторож", emoji: "🛡️", does: "прогоняет вредителей с грядок", chain: "Защита от птиц" },
    hens: { name: "Птичник", emoji: "🐔", does: "кормит кур", chain: "Защита от жуков" },
    ducks: { name: "Утятник", emoji: "🦆", does: "смотрит за утками", chain: "Защита от слизней" },
    dogs: { name: "Псарь", emoji: "🐕", does: "водит собак", chain: "Защита от кротов" },
    lab: { name: "Лаборант", emoji: "🧪", does: "работает в лаборатории", chain: "Семена" },
    orchard: { name: "Садовник", emoji: "🍑", does: "ухаживает за деревьями", chain: "Плодовые" },
    mech: { name: "Механик", emoji: "🔩", does: "чинит инструменты и машины", chain: "Инструменты и техника" },
    power: { name: "Энергетик", emoji: "⚡", does: "следит за энергией", chain: "Энергия" },
  };
  const roleOfKind = (kind) =>
    Object.keys(GNOMES).find((r) => GNOMES[r].kinds?.includes(kind)) ||
    (kind !== "drip-irrigation" && kind !== "gardener-hut" && Object.keys(GNOMES).find((r) => GNOMES[r].chain && GNOMES[r].chain === ABOUT[kind]?.[2]));
  const isTree = (o) => o.kind === "bed" && o.pit && o.crop;
  // The buildings of each gnome present: role → its buildings (the orchard gardener's: the trees too).
  function gnomePlaces() {
    const m = new Map();
    for (const o of state.objects) {
      const kind = operatingKind(o);
      if (!kind) continue;
      let r;
      if (isTree(o)) r = "orchard";
      else if (kind !== "bed") r = roleOfKind(kind);
      if (r) m.set(r, [...(m.get(r) || []), o]);
    }
    return m;
  }
  const standBy = (o) => {
    const [, t, , bh] = drawBox(o);
    return [o.x, Math.max(footOf(o)[3] + 18, t + bh + 34 + CELL)];
  };
  let nextGnomeSync = 0,
    walkLayout = "";
  // The gardener walking the garden is the keeper chosen at the start (player-v1.keeper), drawn by his own walking sheet
  // (assets/characters/<sheet>); keepers with no walking sheet yet walk in the general look (the young gardener's).
  const KEEPER_WALK = { young_gardener: "gardener" }; // forest_druid, harvest_guardian, season_traveler: sheets to come
  const keeperSheet = (() => {
    try {
      return KEEPER_WALK[JSON.parse(localStorage.getItem("player-v1"))?.keeper] || "gardener";
    } catch {
      return "gardener";
    }
  })();
  const avatar = walker(keeperSheet, [-1500, -1450], 150),
    walkers = [avatar];
  loadWalkingSheet(keeperSheet);
  // Gnomes come and go with their buildings (looked at once a second); one's home is by the first of his buildings.
  let gnomesSeen = false; // after the first look, a gnome coming is told
  function syncGnomes() {
    setTimeout(() => (gnomesSeen = true), 0);
    pace = {
      work: Math.max(1, ...state.objects.filter((o) => fx(o).work && works(o)).map((o) => fx(o).work)),
      gnomes: Math.max(1, ...state.objects.filter((o) => fx(o).gnomes).map((o) => fx(o).gnomes)),
    };
    const places = gnomePlaces();
    for (const w of [...walkers]) if (w.role && (!places.has(w.role) || !GNOME_SHEETS.includes(w.role) || walkers.find((q) => q.role === w.role) !== w)) walkers.splice(walkers.indexOf(w), 1);
    for (const [role, list] of places) {
      if (!GNOME_SHEETS.includes(role)) continue;
      let w = walkers.find((q) => q.role === role);
      const sb = standBy(list[0]),
        home = freeNear(...sb) || sb;
      if (!w) {
        const sheet = `gnome-${role}`;
        loadWalkingSheet(sheet);
        w = walker(sheet, home, 120);
        w.role = role;
        w.rest = -Math.random() * 3;
        walkers.push(w);
        if (gnomesSeen) say(`От постройки «${KINDS[list[0].kind].name}» пришёл гном — ${GNOMES[role].name}: он ${GNOMES[role].does}.`);
      }
      w.home = home;
      w.places = list;
    }
  }
  // The walkable grid over the whole clearing, CELL pixels a cell: 1 where an object's footprint (a little narrower
  // than the GAP round it) is. Built again only when something was placed or moved.
  let nav = null;
  const layoutKey = () => state.objects.map((o) => `${o.kind}${o.x},${o.y}`).join("|");
  function navGrid() {
    const key = layoutKey();
    if (nav?.key === key) return nav;
    const x0 = Math.floor((WORLD.x0 - 200) / CELL),
      y0 = Math.floor((WORLD.y0 - 200) / CELL),
      w = Math.ceil((WORLD.x1 - WORLD.x0 + 400) / CELL),
      h = Math.ceil((WORLD.y1 - WORLD.y0 + 400) / CELL),
      cells = new Uint8Array(w * h);
    // The forest round the clearing is no place to walk.
    for (let gy = 0; gy < h; gy++)
      for (let gx = 0; gx < w; gx++) {
        const x = (gx + x0) * CELL,
          y = (gy + y0) * CELL;
        if (x < LAND.x0 || x > LAND.x1 || y < LAND.y0 || y > LAND.y1) cells[gy * w + gx] = 1;
      }
    const boxes = [...state.objects.map((o) => footOf(o, GAP / 2 - 12)), ...scenery.filter((o) => !o.forest).map((o) => sceneryFoot(o, 4))];
    for (const [l, t, r, b] of boxes) {
      for (let cy = Math.ceil(t / CELL); cy * CELL < b; cy++)
        for (let cx = Math.ceil(l / CELL); cx * CELL < r; cx++) {
          const gx = cx - x0,
            gy = cy - y0;
          if (gx >= 0 && gy >= 0 && gx < w && gy < h) cells[gy * w + gx] = 1;
        }
    }
    return (nav = { key, x0, y0, w, h, cells });
  }
  // The way to a point round the objects: A* on the grid (a binary heap of open cells); a straight line if none.
  // strict: null when there is no way (else a straight line).
  // nearest: with no way to the goal, the way to the reached cell nearest it (else null or a straight line).
  function findPath(px0, py0, px1, py1, grid = navGrid(), strict = false, nearest = false) {
    const { x0, y0, w, h, cells } = grid,
      clampX = (x) => Math.max(0, Math.min(w - 1, x)),
      clampY = (y) => Math.max(0, Math.min(h - 1, y)),
      sx = clampX(Math.round(px0 / CELL) - x0),
      sy = clampY(Math.round(py0 / CELL) - y0),
      tx = clampX(Math.round(px1 / CELL) - x0),
      ty = clampY(Math.round(py1 / CELL) - y0),
      start = sy * w + sx,
      goal = ty * w + tx,
      cost = new Float32Array(w * h).fill(Infinity),
      from = new Int32Array(w * h).fill(-1),
      heap = [],
      push = (f, k) => {
        heap.push([f, k]);
        for (let i = heap.length - 1; i > 0; ) {
          const p = (i - 1) >> 1;
          if (heap[p][0] <= heap[i][0]) break;
          [heap[p], heap[i]] = [heap[i], heap[p]];
          i = p;
        }
      },
      pop = () => {
        const top = heap[0],
          last = heap.pop();
        if (heap.length) {
          heap[0] = last;
          for (let i = 0; ; ) {
            const l = 2 * i + 1,
              r = l + 1;
            let m = i;
            if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
            if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
            if (m === i) break;
            [heap[m], heap[i]] = [heap[i], heap[m]];
            i = m;
          }
        }
        return top;
      },
      free = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !cells[y * w + x];
    cost[start] = 0;
    push(0, start);
    let steps = 0,
      best = start,
      bestH = Math.hypot(tx - sx, ty - sy);
    while (heap.length && steps++ < 80000) {
      const [, k] = pop();
      if (k === goal) break;
      const x = k % w,
        y = (k - x) / w,
        hk = Math.hypot(tx - x, ty - y);
      if (hk < bestH) (bestH = hk), (best = k);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + dx,
          ny = y + dy,
          nk = ny * w + nx;
        if (nk !== goal && !free(nx, ny)) continue;
        // No cutting a corner of an object.
        if (dx && dy && (!free(x + dx, y) || !free(x, y + dy))) continue;
        const c = cost[k] + (dx && dy ? 1.414 : 1);
        if (c >= cost[nk]) continue;
        cost[nk] = c;
        from[nk] = k;
        push(c + Math.hypot(tx - nx, ty - ny), nk);
      }
    }
    if (from[goal] < 0 && nearest && best !== start) {
      const way = [];
      for (let k = best; k >= 0 && k !== start; k = from[k]) way.push([((k % w) + x0) * CELL, (Math.floor(k / w) + y0) * CELL]);
      return way.reverse();
    }
    if (from[goal] < 0) return strict && start !== goal ? null : [[px1, py1]];
    const path = [];
    for (let k = goal; k >= 0 && k !== start; k = from[k]) path.push([((k % w) + x0) * CELL, (Math.floor(k / w) + y0) * CELL]);
    path.reverse();
    path[path.length - 1] = [px1, py1];
    return path;
  }
  // Where one stands to work a bed: on the path round it, on whichever side is free and near, facing the bed. From
  // below one works with one's back to us, from above facing us, from a side in profile, from a corner three-quarter
  // (the sheets have all five views). fx, fy: the way one faces there.
  function workSpots(b) {
    const [hw, d] = KINDS.bed.foot,
      m = GAP / 2,
      list = [];
    for (const k of [-0.5, 0, 0.5]) list.push({ x: b.x + k * hw, y: b.y + m, fx: -k * 0.8 || 0.3, fy: -1 }, { x: b.x + k * hw, y: b.y - d - m, fx: -k * 0.8 || 0.3, fy: 1 });
    for (const s of [-1, 1]) {
      list.push({ x: b.x + s * (hw + m), y: b.y - d / 2, fx: -s, fy: 0 });
      list.push({ x: b.x + s * (hw + m), y: b.y + m, fx: -s, fy: -1 }, { x: b.x + s * (hw + m), y: b.y - d - m, fx: -s, fy: 1 });
    }
    const { x0, y0, w, h, cells } = navGrid();
    return list.filter((p) => {
      const gx = Math.round(p.x / CELL) - x0,
        gy = Math.round(p.y / CELL) - y0;
      return gx >= 0 && gy >= 0 && gx < w && gy < h && !cells[gy * w + gx];
    });
  }
  // One of the two free spots nearest to the walker (so they do not always come to the same side).
  function pickSpot(b, w) {
    const free = workSpots(b).sort((p, q) => Math.hypot(p.x - w.x, p.y - w.y) - Math.hypot(q.x - w.x, q.y - w.y));
    return free[Math.floor(Math.random() * Math.min(2, free.length))] || { x: b.x, y: b.y + GAP / 2, fx: 0.4, fy: -1 };
  }
  const workSpot = (b, w) => (b.stroll ? b.stroll : b.visit ? ((w.spot = { fx: 0.3, fy: -1 }), b.at) : b.target ? [b.x, b.y + 30] : ((w.spot = pickSpot(b, w)), [w.spot.x, w.spot.y]));
  function job(b) {
    if (avatar.jobs.includes(b)) return;
    // What the player asks comes before what he found to do himself.
    if (!avatar.given) (avatar.jobs = []), (avatar.aim = null);
    avatar.given = true;
    avatar.jobs.push(b);
  }
  // Someone with nothing to do finds something after a short rest: a helper waters a growing bed nobody is at; the
  // gardener hoes an empty bed or looks over another. With no bed to go to, they stroll somewhere near.
  function findWork(w) {
    if (w.jobs.length || w.rest < 2 + Math.random() * 3) return;
    const busy = new Set(walkers.flatMap((o) => [o.doing, ...o.jobs]).map((j) => j?.target || j));
    if (w.role === "guard") {
      const targets = state.pests
        .filter((pest) => !pest.test)
        .map((target) => ({ target, at: pestPlace(target) }))
        .filter((job) => job.at)
        .map(({ target, at }) => ({ target, x: at[0], y: at[1] + 90 }));
      const free = targets.filter((j) => !busy.has(j.target));
      if (free.length) return w.jobs.push(free[0]);
      return visit(w);
    }
    if (w.role === "orchard") {
      const trees = (w.places || []).filter((o) => isTree(o) && !busy.has(o));
      if (trees.length && Math.random() < 0.7) return w.jobs.push(trees[Math.floor(Math.random() * trees.length)]);
      return visit(w);
    }
    // The compost worker scatters on sown beds (now and then), else goes about his buildings.
    if (w.role === "compost") {
      const sown = beds().filter((b) => b.crop && !ripe(b) && !busy.has(b));
      if (sown.length && Math.random() < 0.7) return w.jobs.push(sown[Math.floor(Math.random() * sown.length)]);
      return visit(w);
    }
    if (w.role === "greens") {
      const sown = beds().filter((b) => b.crop && !ripe(b) && !CROPS[b.crop].tree && !busy.has(b));
      if (sown.length && Math.random() < 0.5) return w.jobs.push(sown[Math.floor(Math.random() * sown.length)]);
      return visit(w);
    }
    if (w.role && w.role !== "water") return visit(w);
    const open = beds().filter((b) => !busy.has(b)),
      list = w === avatar ? [...open.filter((b) => !b.crop), ...open] : open.filter((b) => b.crop && !ripe(b) && !b.wet);
    // No dry bed: the water carrier still goes round the sown ones now and then.
    if (w.role === "water" && !list.length && Math.random() < 0.5) {
      const sown = open.filter((b) => b.crop && !ripe(b));
      if (sown.length) return w.jobs.push(sown[Math.floor(Math.random() * sown.length)]);
    }
    if (list.length && (w === avatar || Math.random() < 0.75)) return w.jobs.push(list[Math.floor(Math.random() * Math.min(list.length, w === avatar ? 3 : list.length))]);
    if (w.role) return visit(w);
    w.jobs.push({ stroll: [w.home[0] + (Math.random() - 0.5) * 300, w.home[1] + (Math.random() - 0.5) * 200] });
  }
  // A gnome goes to one of his buildings and works there a while, facing it.
  function visit(w) {
    // Idle, no gnome stands frozen (Vlad, 27.11.2026): often he walks a round among the sown beds (the watchman
    // patrols them, the water carrier and the compost worker look them over, the beekeeper goes by the flowering
    // ones), or about his building; only now and then he goes back to it.
    const sown = beds().filter((b) => b.crop),
      roam = ["guard", "water", "compost", "bees", "hens", "ducks", "dogs", "orchard"].includes(w.role);
    if (roam && sown.length && Math.random() < 0.6) {
      const b = sown[Math.floor(Math.random() * sown.length)];
      return w.jobs.push({ stroll: [b.x + (Math.random() - 0.5) * 260, b.y + 30 + Math.random() * 40] });
    }
    if (Math.random() < 0.35) return w.jobs.push({ stroll: [w.home[0] + (Math.random() - 0.5) * 500, w.home[1] + (Math.random() - 0.5) * 300] });
    const list = (w.places || []).filter((o) => !isTree(o)),
      o = list[Math.floor(Math.random() * list.length)];
    if (!o) return w.jobs.push({ stroll: [w.home[0] + (Math.random() - 0.5) * 300, w.home[1] + (Math.random() - 0.5) * 200] });
    const [x, y] = standBy(o),
      hw = KINDS[o.kind].foot[0];
    const at = [x + (Math.random() - 0.5) * hw, y];
    // The water carrier only fills his buckets at a well (stands there a while); he pours on beds alone.
    // So do the gnomes still in the shared picture: its work frames are watering, out of place at a building.
    if (["water", "compost", "guard"].includes(w.role) || w.sheet === "gnome") {
      w.jobs.push({ stroll: at });
    } else {
      w.jobs.push({ visit: o, at });
    }
  }
  // How much faster one works (plants, gathers, waters — not walks): the tools (everyone), the gnomes' homes (the
  // gnomes); the best of each counts.
  let pace = { work: 1, gnomes: 1 };
  const paceOf = (w) => pace.work * (w === avatar ? 1 : pace.gnomes);
  function step(w, dt) {
    if (w.doing) {
      w.t += dt;
      if (w.t >= (WORK_TIME * (w === avatar ? 1 : 2)) / paceOf(w)) {
        gnomeDone(w, w.doing);
        w.doing = null;
      }
      return;
    }
    findWork(w);
    const next = w.jobs[0];
    if (!next && w === avatar) avatar.given = false;
    // A new aim: the next bed, or home after a rest.
    const aim = next || (w.rest > 4 ? "home" : null);
    if (aim !== w.aim) {
      w.aim = aim;
      const [x1, y1] = !aim ? [w.x, w.y] : aim === "home" ? w.home : workSpot(next, w);
      w.path = aim ? walkerPath(w, x1, y1) : [];
    }
    while (w.path.length && Math.hypot(w.path[0][0] - w.x, w.path[0][1] - w.y) <= 2) w.path.shift();
    const [tx, ty] = w.path[0] || [w.x, w.y],
      ddx = tx - w.x,
      ddy = ty - w.y,
      d = Math.hypot(ddx, ddy);
    if (d > 2) {
      // Walking keeps its own pace (matched to the step frames); the buildings speed up the work only.
      const k = Math.min(1, (SPEED * (w === avatar ? 1 : 0.75) * dt) / d);
      w.x += ddx * k;
      w.y += ddy * k;
      w.dx = ddx;
      w.dy = ddy;
      w.walking = true;
      w.t += dt;
      return;
    }
    w.walking = false;
    if (next?.stroll) (w.jobs.shift(), (w.aim = null), (w.rest = 0));
    else if (next) {
      w.jobs.shift();
      w.aim = null;
      w.doing = next;
      w.t = 0;
      w.workCol = !ONE_FRAME.includes(w.role) ? null : w.role === "greens" ? (next.visit ? 6 : 5) : 5 + Math.floor(Math.random() * 2);
      w.rest = 0;
      // Facing the bed while working it, from the side one came to.
      w.dx = w.spot?.fx ?? 0.4;
      w.dy = w.spot?.fy ?? -1;
    } else w.rest += dt;
  }
  function gnomeDone(w, job) {
    if (w.role === "water" && job.crop) waterFromSupply([job]);
    if (w.role === "guard" && state.pests.includes(job.target)) {
      const k = PESTS[job.target.kind];
      pestLeaves(job.target);
      state.pests.splice(state.pests.indexOf(job.target), 1);
      state.gold += k.gold[0];
    }
  }
  // A walker under a screen point (his body above his feet).
  function walkerAt(sx, sy) {
    let best = null,
      bd = Infinity;
    for (const w of walkers) {
      const [x, y] = toScreen(w.x, w.y - w.height * 0.45),
        d = Math.hypot(sx - x, sy - y);
      if (d < Math.max(26, w.height * 0.4 * cam.zoom) && d < bd) (bd = d), (best = w);
    }
    return best;
  }
  function walkerText(w) {
    if (!w.role) return "Огородник — это вы: сажает и собирает урожай, за которым вы его посылаете.";
    const g = GNOMES[w.role],
      home = w.places?.[0] ? KINDS[w.places[0].kind].name : "",
      now = w.doing ? (w.doing.visit ? "работает у постройки" : w.doing.target ? "прогоняет вредителя" : "работает на грядке") : w.walking ? "идёт" : "отдыхает";
    return `${g.name}${home ? ` (от постройки «${home}»)` : ""}: ${g.does}. Сейчас ${now}.`;
  }
  let hoverW = null;
  function drawWalker(w) {
    const s = sheets[w.sheet];
    if (!s) return;
    const { img, sheet } = s,
      ang = (Math.atan2(w.dy, Math.abs(w.dx)) * 180) / Math.PI,
      row = ang > 67.5 ? "front" : ang > 22.5 ? "front34" : ang > -22.5 ? "side" : ang > -67.5 ? "back34" : "back",
      flip = w.dx < -0.01,
      col = w.doing ? (w.workCol ?? 5 + (Math.floor(w.t * (w.role ? 2.5 : 5)) % 2)) : w.walking ? (sheet.walk?.[sheet.rows.indexOf(row)]?.[Math.floor(w.t * STEP_FPS(w)) % 4] ?? 1 + (Math.floor(w.t * STEP_FPS(w)) % 4)) : 0,
      k = w.height / sheet.height,
      cw = sheet.cell.w * k,
      ch = sheet.cell.h * k;
    if (w.role && w.sheet === "gnome") {
      g.font = "40px system-ui";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(GNOMES[w.role].emoji, w.x, w.y - w.height - 18);
    }
    g.save();
    g.translate(w.x, w.y);
    if (flip) g.scale(-1, 1);
    // A soft shadow under the feet.
    g.fillStyle = "#0005";
    g.beginPath();
    g.ellipse(0, 0, cw * 0.22, cw * 0.08, 0, 0, Math.PI * 2);
    g.fill();
    g.drawImage(img, col * sheet.cell.w, sheet.rows.indexOf(row) * sheet.cell.h, sheet.cell.w, sheet.cell.h, -sheet.feet.x * k, -sheet.feet.y * k, cw, ch);
    g.restore();
    if (hoverW === w) {
      const t = w.role ? GNOMES[w.role].name : "Огородник";
      g.font = "800 26px system-ui";
      g.textAlign = "center";
      g.textBaseline = "middle";
      const tw = g.measureText(t).width + 24,
        y = w.y - w.height - 26;
      g.fillStyle = "#1a130be0";
      g.beginPath();
      g.roundRect?.(w.x - tw / 2, y - 18, tw, 36, 14);
      g.fill();
      g.fillStyle = "#ffe9a8";
      g.fillText(t, w.x, y);
    }
  }

  // ---------- The world: its bounds, the forest round it, grass and wild plants on the ground ----------
  // The garden is a clearing of WORLD pixels each way (several phone screens; most of it in view on a big monitor),
  // closed by a palisade along the top and bottom and a forest all round. Nothing of this can be moved: it is the
  // land itself, laid out the same way every time (a fixed seed).
  const WORLD = { x0: -2000, x1: 2000, y0: -1900, y1: 2100 },
    FOREST = 520,
    // The ground one can build and walk on: the clearing inside the palisade and the first trees.
    LAND = { x0: WORLD.x0 + 70, x1: WORLD.x1 - 70, y0: WORLD.y0 + 60, y1: WORLD.y1 - 40 };
  function seeded(seed) {
    return () => {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rnd = seeded(7);
  // The middle where the garden stands at first: kept clear of wild plants.
  // Wild plants and lone trees keep to a band along the forest; the clearing inside it is the player's to build on.
  const clear = (x, y, m = 0) => x > WORLD.x0 + 380 - m && x < WORLD.x1 - 380 + m && y > WORLD.y0 + 330 - m && y < WORLD.y1 - 330 + m;
  // The top left corner where the garden stands at first (buildings, beds, racks): no wild plants there.
  const startArea = (x, y, m = 0) => x > -1900 - m && x < -40 + m && y > -1760 - m && y < -480 + m;
  // Patches of grass and of stony ground over the bare earth: soft round blots of the sheet's tiles.
  const patches = [];
  for (let i = 0; i < 260; i++) {
    const x = WORLD.x0 + rnd() * (WORLD.x1 - WORLD.x0),
      y = WORLD.y0 + rnd() * (WORLD.y1 - WORLD.y0),
      kind = rnd() < 0.8 ? (rnd() < 0.5 ? "tile-grass" : "tile-grass2") : "tile-dirt-stones";
    patches.push({ x, y, kind, r: (clear(x, y) ? 90 : 160) + rnd() * 200, sx: 1 + rnd() * 0.6, a: rnd() * Math.PI });
  }
  // Wild plants and stones, and the forest: trees in a band round the clearing, thickest away from it.
  const scenery = [];
  const wild = ["bush", "bush-round", "fern", "fern2", "rocks-small", "rock-moss", "stump", "bush-yellow", "bush-white", "bush-berries"];
  // Wild plants in clumps of three to five, thicker towards the forest, none in the middle.
  for (let i = 0; i < 140; i++) {
    const cx = WORLD.x0 + 150 + rnd() * (WORLD.x1 - WORLD.x0 - 300),
      cy = WORLD.y0 + 220 + rnd() * (WORLD.y1 - WORLD.y0 - 360);
    if (clear(cx, cy, -60) || startArea(cx, cy, 120)) continue;
    const n = 3 + Math.floor(rnd() * 3),
      kinds = [wild[Math.floor(rnd() * wild.length)], wild[Math.floor(rnd() * wild.length)]];
    for (let j = 0; j < n; j++) scenery.push({ pic: kinds[j % 2], x: cx + (rnd() - 0.5) * 160, y: cy + (rnd() - 0.5) * 90, k: 0.75 + rnd() * 0.45, flip: rnd() < 0.5 });
  }
  // A few lone trees on the clearing, smaller than the forest's.
  for (let i = 0; i < 70; i++) {
    const x = WORLD.x0 + 200 + rnd() * (WORLD.x1 - WORLD.x0 - 400),
      y = WORLD.y0 + 260 + rnd() * (WORLD.y1 - WORLD.y0 - 520);
    if (clear(x, y, -120) || startArea(x, y, 220)) continue;
    scenery.push({ pic: "tree", x, y, k: 0.75 + rnd() * 0.3, flip: rnd() < 0.5, tint: Math.floor(rnd() * 3) });
  }
  // The forest: rows of trees just outside the clearing on every side, the outer rows packed tighter.
  for (let row = 0; row < 4; row++) {
    const step = 150 - row * 15,
      out = 40 + row * 120;
    for (let x = WORLD.x0 - FOREST; x <= WORLD.x1 + FOREST; x += step) {
      for (const y of [WORLD.y0 - out + 60, WORLD.y1 + out + 40]) scenery.push({ pic: rnd() < 0.85 ? "tree" : "bush-round", x: x + (rnd() - 0.5) * 70, y: y + (rnd() - 0.5) * 50, k: 1.1 + rnd() * 0.5, flip: rnd() < 0.5, forest: true, tint: Math.floor(rnd() * 3) });
    }
    for (let y = WORLD.y0 - FOREST; y <= WORLD.y1 + FOREST; y += step * 0.75) {
      for (const x of [WORLD.x0 - out - 70, WORLD.x1 + out + 70]) scenery.push({ pic: rnd() < 0.85 ? "tree" : "bush-round", x: x + (rnd() - 0.5) * 60, y: y + (rnd() - 0.5) * 40, k: 1.1 + rnd() * 0.5, flip: rnd() < 0.5, forest: true, tint: Math.floor(rnd() * 3) });
    }
  }
  // A palisade along the top and the bottom of the clearing, with a gate in the middle of each.
  for (const y of [WORLD.y0 + 40, WORLD.y1 - 10])
    for (let x = WORLD.x0 + 140; x <= WORLD.x1 - 140; x += 270) scenery.push({ pic: Math.abs(x) < 140 ? "gate" : "palisade", x, y, k: 1, flip: false });
  // Back to front, as they are drawn.
  scenery.sort((a, b) => a.y - b.y);
  // Three shades of each tree, made once, so the forest is not one tree copied: as it is, darker and bluer, warmer.
  const TINTS = ["none", "brightness(0.82) hue-rotate(12deg) saturate(0.9)", "brightness(0.95) hue-rotate(-14deg) saturate(1.1)"],
    tinted = {};
  function shade(name, tint) {
    const key = name + tint;
    if (tinted[key]) return tinted[key];
    groundPictures.add(name);
    const img = pic[name];
    if (!img?.complete || !img.naturalWidth) return null;
    if (!tint) return (tinted[key] = img);
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const cg = c.getContext("2d");
    cg.filter = TINTS[tint];
    cg.drawImage(img, 0, 0);
    return (tinted[key] = c);
  }
  // A picture as it stands on the ground, made once: a soft dark oval where it touches the ground (cw wide), the
  // sun's shadow a little to the right and down (the sun is up on the left), and the picture itself, in a canvas a
  // margin M larger on every side. Shadows are costly to draw every frame; baked like this they cost nothing.
  const M = 40,
    lit = {};
  function litSprite(key, img, cw, sun = true, filter = "none") {
    if (lit[key]) return lit[key];
    const iw = img.width || img.naturalWidth,
      ih = img.height || img.naturalHeight;
    if (!iw) return null;
    const c = document.createElement("canvas");
    c.width = iw + 2 * M;
    c.height = ih + 2 * M;
    const cg = c.getContext("2d"),
      cx = M + iw / 2,
      cy = M + ih - 6;
    const gr = cg.createRadialGradient(cx, cy, 0, cx, cy, cw / 2);
    gr.addColorStop(0, "rgba(30,20,5,0.35)");
    gr.addColorStop(1, "rgba(30,20,5,0)");
    cg.save();
    cg.translate(cx, cy);
    cg.scale(1, 0.28);
    cg.fillStyle = gr;
    cg.beginPath();
    cg.arc(0, 0, cw / 2, 0, Math.PI * 2);
    cg.fill();
    cg.restore();
    cg.filter = filter;
    if (sun) {
      cg.shadowColor = "rgba(40,25,5,0.32)";
      cg.shadowBlur = 14;
      cg.shadowOffsetX = 12;
      cg.shadowOffsetY = 8;
    }
    cg.drawImage(img, M, M);
    return (lit[key] = c);
  }
  function drawScenery(o) {
    const base = shade(o.pic, o.tint || 0);
    if (!base) return;
    // The forest's trees darker, so the clearing stands in light; they cast no sun shadow (unseen in a mass).
    const img = litSprite(`s:${o.pic}:${o.tint || 0}:${!!o.forest}`, base, base.width * 0.72, !o.forest, o.forest ? "brightness(0.85)" : "none");
    if (!img) return;
    const k = o.k;
    g.save();
    g.translate(o.x, o.y);
    if (o.flip) g.scale(-1, 1);
    g.drawImage(img, -img.width * k / 2, (-img.height + M + 6) * k, img.width * k, img.height * k);
    g.restore();
  }
  // Grass and stony patches over the earth.
  function drawPatches() {
    for (const p of patches) {
      const b = blot(p.kind);
      if (!b) continue;
      g.save();
      g.translate(p.x, p.y);
      g.scale(p.sx, 0.62);
      g.rotate(p.a);
      g.drawImage(b, -p.r, -p.r, 2 * p.r, 2 * p.r);
      g.restore();
    }
  }
  // The trodden ground of the garden, worked out from where things stand: blots of path texture under and round each
  // bed, and along a line from each building's door to the nearest bed.
  function drawPaths() {
    const b = blot("tile-path");
    if (!b) return;
    const spot = (x, y, r) => g.drawImage(b, x - r, y - r * 0.62, 2 * r, 2 * r * 0.62);
    const list = beds();
    for (const o of list) for (let dx = -180; dx <= 180; dx += 90) spot(o.x + dx, o.y - 60, 120);
    for (const o of state.objects) {
      if (o.kind === "bed" || !KINDS[o.kind].unique) continue;
      let near = null;
      for (const q of list) if (!near || Math.hypot(q.x - o.x, q.y - o.y) < Math.hypot(near.x - o.x, near.y - o.y)) near = q;
      if (!near) continue;
      const x0 = o.x,
        y0 = o.y + 10,
        x1 = near.x,
        y1 = near.y - 70,
        n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 40);
      for (let i = 0; i <= n; i++) spot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 62);
    }
  }
  // A soft round blot of a tile, made once per tile: the tile repeated over a disc that fades out at its rim.
  const blots = {};
  function blot(kind) {
    if (blots[kind]) return blots[kind];
    groundPictures.add(kind);
    const t = pic[kind];
    if (!t?.complete || !t.naturalWidth) return null;
    const S = 256,
      c = document.createElement("canvas"),
      cg = c.getContext("2d"),
      m = 10;
    c.width = c.height = S;
    for (let y = 0; y < S; y += t.naturalHeight - 2 * m) for (let x = 0; x < S; x += t.naturalWidth - 2 * m) cg.drawImage(t, m, m, t.naturalWidth - 2 * m, t.naturalHeight - 2 * m, x, y, t.naturalWidth - 2 * m, t.naturalHeight - 2 * m);
    const fade = cg.createRadialGradient(S / 2, S / 2, S * 0.18, S / 2, S / 2, S / 2);
    fade.addColorStop(0, "#000");
    fade.addColorStop(1, "#0000");
    cg.globalCompositeOperation = "destination-in";
    cg.fillStyle = fade;
    cg.fillRect(0, 0, S, S);
    return (blots[kind] = c);
  }
  // The ground, drawn once into chunks of CHUNK world pixels at GROUND_K of their size (earth, paths, patches and the
  // forest floor beyond the clearing) and kept; drawn again only when the layout changes (the paths follow the beds).
  // At full size: at a lower one the ground looked blurred beside the sharp objects standing on it.
  const CHUNK = 1024,
    GROUND_K = 1,
    chunks = new Map(); // "ix,iy" -> { c: canvas, key: the paths' layout it was drawn for }
  let chunkKey = "",
    keepChunks = 16,
    builtThisFrame = 0;
  function groundChunk(ix, iy) {
    const key = `${ix},${iy}`,
      have = chunks.get(key);
    if (have) {
      chunks.delete(key);
      chunks.set(key, have);
      // Drawn for an older layout of the paths: still shown while chunks are drawn anew, two a frame at most, so a
      // moved bed does not freeze the screen while the whole view is drawn again.
      if (have.key === chunkKey || builtThisFrame >= 2) return have.c;
    } else if (builtThisFrame >= 2) return null;
    const c = document.createElement("canvas"),
      size = Math.round(CHUNK * GROUND_K);
    c.width = c.height = size;
    const cg = c.getContext("2d"),
      wx = ix * CHUNK,
      wy = iy * CHUNK;
    cg.scale(GROUND_K, GROUND_K);
    cg.translate(-wx, -wy);
    cg.fillStyle = "#705532";
    if (groundTile) cg.fillStyle = cg.createPattern(groundTile, "repeat");
    cg.fillRect(wx, wy, CHUNK, CHUNK);
    const draw0 = g;
    g = cg; // the helpers below draw on `g`
    try {
      drawPaths(true);
      drawPatches(true);
    } finally {
      g = draw0;
    }
    // Beyond the clearing: the forest floor, dark under the trees.
    cg.fillStyle = "#33461f";
    const fx0 = WORLD.x0 - 60,
      fy0 = WORLD.y0 - 80,
      fx1 = WORLD.x1 + 60,
      fy1 = WORLD.y1 + 60;
    if (wx < fx0) cg.fillRect(wx, wy, fx0 - wx, CHUNK);
    if (wx + CHUNK > fx1) cg.fillRect(fx1, wy, wx + CHUNK - fx1, CHUNK);
    if (wy < fy0) cg.fillRect(wx, wy, CHUNK, fy0 - wy);
    if (wy + CHUNK > fy1) cg.fillRect(wx, fy1, CHUNK, wy + CHUNK - fy1);
    // The land's own plants, stones, palisade and forest belong to the ground too: they never move, and the forest's
    // hundreds of trees would be far too many to draw every frame. Each is drawn into every chunk it reaches.
    g = cg;
    try {
      for (const o of scenery) {
        const r = 230 * o.k;
        if (o.x + r > wx && o.x - r < wx + CHUNK && o.y + 40 > wy && o.y - 560 * o.k < wy + CHUNK) drawScenery(o);
      }
    } finally {
      g = draw0;
    }
    builtThisFrame++;
    chunks.set(key, { c, key: chunkKey });
    // Only so many are kept: those on the screen and a few round them.
    while (chunks.size > keepChunks) chunks.delete(chunks.keys().next().value);
    return c;
  }
  function drawGround() {
    // The ground changes only with the paths, and they follow only the beds and the main buildings.
    chunkKey = state.objects
      .filter((o) => o.kind === "bed" || KINDS[o.kind].unique)
      .map((o) => `${o.x},${o.y}`)
      .join("|") + `:${groundPicturesVersion}`;
    builtThisFrame = 0;
    const [x0, y0] = toWorld(0, 0),
      [x1, y1] = toWorld(W, H);
    keepChunks = (Math.ceil((x1 - x0) / CHUNK) + 2) * (Math.ceil((y1 - y0) / CHUNK) + 2);
    for (let iy = Math.floor(y0 / CHUNK); iy * CHUNK < y1; iy++)
      for (let ix = Math.floor(x0 / CHUNK); ix * CHUNK < x1; ix++) {
        const c = groundChunk(ix, iy);
        if (c) g.drawImage(c, ix * CHUNK, iy * CHUNK, CHUNK + 1, CHUNK + 1);
      }
  }
  // Is a world box on the screen (with a margin)?
  function inView(l, t, r, b) {
    const [x0, y0] = toWorld(0, 0),
      [x1, y1] = toWorld(W, H);
    return r > x0 && l < x1 && b > y0 && t < y1;
  }

  // ---------- The view: pan with a finger, zoom with two fingers or the wheel ----------
  let W = 0,
    H = 0,
    dpr = 1;
  const cam = { x: 0, y: 0, zoom: 1 };
  const gardenViewKey = SAVE_KEY + ".view";
  let gardenViewRestored = false;
  function readGardenView() {
    try {
      const view = JSON.parse(sessionStorage.getItem(gardenViewKey));
      if (view && [view.x, view.y, view.zoom].every(Number.isFinite) && view.zoom > 0) {
        return { x: view.x, y: view.y, zoom: view.zoom };
      }
    } catch {}
    return null;
  }
  function rememberGardenView() {
    if (inBazaar || !W || !H) return;
    try {
      sessionStorage.setItem(gardenViewKey, JSON.stringify(cam));
    } catch {}
  }
  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  function fit(view = null) {
    resize();
    // Loaded with no size yet (a hidden frame): fitted once it has one, else the view would be lost (zoom 0).
    if (!W || !H) return addEventListener("resize", () => fit(view), { once: true });
    gardenViewRestored = Boolean(view);
    if (view) {
      Object.assign(cam, view);
    } else if (W <= 600 && H > W) {
      // In portrait, frame the starting beds and the forest edge at phone scale.
      cam.zoom = W / 760;
      cam.x = -2010 + W / 2 / cam.zoom;
      cam.y = -1900 + H / 2 / cam.zoom;
    } else {
      cam.zoom = Math.min(1.2, W / 1530, Math.max(H / 1100, 0.3));
      cam.x = -Infinity;
      cam.y = -1980 + H / 2 / cam.zoom;
    }
    clampCam();
  }
  const toScreen = (x, y) => [(x - cam.x) * cam.zoom + W / 2, (y - cam.y) * cam.zoom + H / 2];
  const toWorld = (sx, sy) => [(sx - W / 2) / cam.zoom + cam.x, (sy - H / 2) / cam.zoom + cam.y];
  // The view stays over the clearing and the first trees of the forest round it; zooming out stops when it holds
  // all of that.
  function clampCam() {
    const ex = 260,
      ey = 300,
      spanX = WORLD.x1 - WORLD.x0 + 2 * ex,
      spanY = WORLD.y1 - WORLD.y0 + 2 * ey;
    cam.zoom = Math.min(1.6, Math.max(W / spanX, H / spanY, cam.zoom));
    if (!Number.isFinite(cam.zoom) || cam.zoom <= 0) cam.zoom = 0.5;
    if (!Number.isFinite(cam.x)) cam.x = WORLD.x0;
    if (!Number.isFinite(cam.y)) cam.y = WORLD.y0;
    const hw = W / 2 / cam.zoom,
      hh = H / 2 / cam.zoom;
    cam.x = Math.max(WORLD.x0 - ex + hw, Math.min(WORLD.x1 + ex - hw, cam.x));
    cam.y = Math.max(WORLD.y0 - ey + hh, Math.min(WORLD.y1 + ey - hh, cam.y));
  }

  // ---------- What is under a point ----------
  // The size an object is drawn at: its picture's own size (the sheet's scale is the world's).
  function drawBox(o, x = o.x, y = o.y) {
    // Every stage of a bed is drawn in the empty bed's box, so a bed keeps its shape as it grows.
    const img = pic[o.kind === "bed" ? (o.pit ? "pit-empty" : "bed-empty-v3") : picOf(o)],
      sc = KINDS[o.kind].sc || 1,
      [w, h] = KINDS[o.kind].size || [(img?.naturalWidth || 100) * sc, (img?.naturalHeight || 100) * sc];
    return [x - w / 2, y - h + footPad(o), w, h];
  }
  const coverMaskSize = 32;
  const coverMasks = new WeakMap();
  // Check the soil's centre against the foreground sprite, including transparent roof corners.
  function coversPlot(object, x, y, plot, plotX, plotY) {
    if (plotY >= y) return false;
    const [left, top, width, height] = drawBox(object, x, y);
    let column = (plotX - left) / width;
    const row = (plotY - KINDS[plot.kind].foot[1] / 2 - top) / height;
    if (column <= 0 || column >= 1 || row <= 0 || row >= 1) return false;
    const image = pic[picOf(object)];
    if (!image?.naturalWidth) return true;
    if (object.flip) column = 1 - column;
    let mask = coverMasks.get(image);
    if (!mask) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = coverMaskSize;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(image, 0, 0, coverMaskSize, coverMaskSize);
      mask = context.getImageData(0, 0, coverMaskSize, coverMaskSize).data;
      coverMasks.set(image, mask);
    }
    const index = Math.floor(row * coverMaskSize) * coverMaskSize + Math.floor(column * coverMaskSize);
    return mask[index * 4 + 3] >= 192;
  }
  // The picture's bottom edge stands a little below the footprint's front (its own soft shadow).
  const footPad = (o) => (o.kind === "bed" ? 10 : 8);
  // The topmost object whose picture is under a screen point (beds by their footprint, which is their picture).
  function objectAt(sx, sy) {
    const [x, y] = toWorld(sx, sy);
    return [...state.objects]
      .sort((a, b) => b.y - a.y)
      .find((o) => {
        const [l, t, w, h] = drawBox(o);
        return x >= l && x < l + w && y >= t && y < t + h;
      });
  }
  // A carried crop over an empty (abandoned) bed or pit — under where the ghost is drawn, over the bed's whole
  // picture — goes onto it (26.11.2026); the ghost sits on it, green if it fits there (a vegetable on a bed, a tree or
  // bush in a pit), red if not.
  const emptyBedAt = (x, y) =>
    state.objects.find((b) => {
      if (b.kind !== "bed" || b.crop) return false;
      const [l, t, r, bt] = footOf(b, 25);
      return x >= l && x < r && y >= t && y < bt + 20;
    });
  const bedUnder = (sx, sy) => {
    const [x, y] = toWorld(sx, sy);
    return beds().find((b) => {
      const [l, t, r, bt] = footOf(b);
      return x >= l && x < r && y >= t && y < bt;
    });
  };

  // ---------- Drawing ----------
  // ghost: an object being placed or moved, { kind, x, y, moving: the object it was picked up from }.
  let ghost = null;
  // tool: what the finger is sliding over the beds: {kind: "seed", crop} or {kind: "sickle"}, with its screen point.
  let tool = null;
  // Every stage of an ordinary bed shares its angled sprite. Soil treatment changes its colour.
  function picOf(o) {
    if (KINDS[o.kind].tree) return `t-${KINDS[o.kind].tree}-${treeStage(o)}`;
    if (o.kind !== "bed" || !o.pit) return KINDS[o.kind].pic;
    if (!o.crop && o.spent) {
      if (pic["pit-harvested"]?.naturalWidth) return "pit-harvested";
      return "pit-dry";
    }
    if (!o.crop || ripe(o)) return "pit-empty";
    if (o.boost || o.fast) return "pit-fertilized";
    if (o.wet) return "pit-watered";
    return "pit-dry";
  }
  function bedSurfaceFilter(o) {
    if (o.kind !== "bed" || o.pit) return "none";
    if (!o.crop && o.spent) return "saturate(.82)";
    if (!o.crop || ripe(o)) return "none";
    if (o.boost || o.fast) return "brightness(.86) contrast(1.14)";
    if (o.wet) return "brightness(.77) saturate(1.08)";
    return "brightness(1.16) saturate(.86)";
  }
  // The army growing on a bed: its warriors in a row on the soil, as many as it will give. First only their helmets show above
  // little mounds, from half the growth they are half out of the ground, ripe they stand with their weapons.
  // Pictures: assets/garden/obj/w-<crop>-<1..3>.png, cut from art/garden/warriors-sheet.png by tools/cut-objects.cjs.
  const WARRIOR_K = 0.46;
  const BED_FURROW_Y = 62 * BED_K;
  const BED_FURROW_SLOPE = -.23;
  function drawWarriors(o, now) {
    if (!o.crop) return;
    if (CROPS[o.crop].tree) {
      const img = pic[`t-${o.crop}-${treeStage(o)}`],
        k = KINDS[`tree-${o.crop}`]?.sc || 1;
      if (!img?.naturalWidth) return;
      const w = img.naturalWidth * k * 0.85,
        h = img.naturalHeight * k * 0.85;
      g.drawImage(img, o.x - w / 2, o.y - 30 * BED_K - h, w, h);
      return;
    }
    const stage = ripe(o) ? 3 : growth(o) < 0.5 ? 1 : 2,
      img = pic[`w-${o.crop}-${stage}`];
    if (CROPS[o.crop].emoji) {
      // No pictures yet: the crop's mark, small while it grows, bobbing when ripe.
      const n = CROPS[o.crop].yield + (o.boost || 0);
      g.font = `${[0, 50, 72, 96][stage] * BED_K}px system-ui`;
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      for (let i = 0; i < n; i++) {
        const dx = (i - (n - 1) / 2) * (300 * BED_K / n);
        let bob = 0;
        if (stage === 3) bob = Math.sin(now / 260 + i) * 3;
        g.fillText(CROPS[o.crop].emoji, o.x + dx, o.y - BED_FURROW_Y + dx * BED_FURROW_SLOPE + bob);
      }
      return;
    }
    if (!img?.complete || !img.naturalWidth) return;
    const w = img.naturalWidth * WARRIOR_K * BED_K,
      h = img.naturalHeight * WARRIOR_K * BED_K;
    // As many as the bed will give (with the harvest fertilizer's extra): what is gathered is what was seen growing.
    // Up to three stand in one row; more in two — up to three at the back, the rest in front, half a step aside, a
    // little lower and over the back row. Their size never changes: where a row would not fit inside the bed's frame
    // (its soil is about SOIL_W across), only the step between them shrinks.
    const n = CROPS[o.crop].yield + (o.boost || 0),
      SOIL_W = 290 * BED_K,
      back = n > 3 ? Math.min(3, Math.ceil(n / 2)) : n,
      rows = n > 3 ? [[back, -34 * BED_K], [n - back, 6 * BED_K]] : [[n, -4 * BED_K]];
    let i = 0;
    for (const [count, dy] of rows) {
      const step = count > 1 ? Math.min((count > 2 ? 112 : 130) * BED_K, (SOIL_W - w) / (count - 1)) : 0;
      for (let k = 0; k < count; k++, i++) {
        // The furrow rises to the right, so draw from its far end toward the viewer.
        const dx = ((count - 1) / 2 - k) * step;
        let bob = 0;
        if (stage === 3) bob = Math.sin(now / 260 + i * 1.7 + o.x) * 2;
        g.drawImage(img, o.x + dx - w / 2, o.y - BED_FURROW_Y + dy + dx * BED_FURROW_SLOPE - h + bob, w, h);
      }
    }
  }
  // A picture's outline filled with one colour (for the haze round the object in hand), made once per picture and colour.
  const sils = new WeakMap();
  function silhouette(img, color) {
    const byColor = sils.get(img) || (sils.set(img, {}), sils.get(img));
    if (byColor[color]) return byColor[color];
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const cg = c.getContext("2d");
    cg.drawImage(img, 0, 0);
    cg.globalCompositeOperation = "source-in";
    cg.fillStyle = `rgb(${color})`;
    cg.fillRect(0, 0, c.width, c.height);
    return (byColor[color] = c);
  }
  // An object with no picture yet, drawn by code: a wooden pole with a crossbar and its mark on top.
  function drawMissing(o, alpha) {
    const k = KINDS[o.kind],
      w = Math.max(120, (k.foot0 || k.foot)[0] * 2 * (k.sc || 1)),
      h = w * 0.7;
    g.save();
    g.globalAlpha = alpha * 0.85;
    g.fillStyle = "#7a5a32";
    g.strokeStyle = "#3b2a14";
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(o.x - w / 2, o.y - h, w, h, 14);
    g.fill();
    g.stroke();
    g.fillStyle = "#fff4d8";
    g.font = "700 26px system-ui";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(k.name, o.x, o.y - h / 2, w - 16);
    g.restore();
  }
  function drawStandIn(o, alpha, glow, now) {
    const k = KINDS[o.kind],
      [w, h] = k.size;
    g.save();
    g.globalAlpha = alpha;
    if (glow) {
      g.shadowColor = `rgba(${glow},${0.8 + 0.2 * Math.sin(now / 220)})`;
      g.shadowBlur = 24;
    }
    if (k.box) {
      // A board: a coloured block standing on its footprint, its mark on it.
      g.fillStyle = "#00000040";
      g.beginPath();
      g.ellipse(o.x, o.y, w * 0.55, w * 0.14, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = k.box;
      g.strokeStyle = "#2a1a0a";
      g.lineWidth = 6;
      g.beginPath();
      g.roundRect(o.x - w / 2, o.y - h, w, h - 6, 18);
      g.fill();
      g.stroke();
      g.shadowBlur = 0;
      g.textAlign = "center";
      g.textBaseline = "middle";
      // Only the mark: its name shows when it is pointed at (and in its window's title).
      g.font = `${Math.min(w, h) * 0.55}px system-ui`;
      g.fillText(k.emoji, o.x, o.y - h * 0.5);
      g.restore();
      return;
    }
    g.fillStyle = "#00000040";
    g.beginPath();
    g.ellipse(o.x, o.y, w * 0.35, w * 0.12, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#6b4520";
    g.fillRect(o.x - 6, o.y - h * 0.8, 12, h * 0.8);
    g.fillRect(o.x - w / 2, o.y - h * 0.62, w, 10);
    g.shadowBlur = 0;
    g.font = `${w * 0.7}px system-ui`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(KINDS[o.kind].emoji, o.x, o.y - h * 0.78);
    g.restore();
  }
  // glow: a colour ("r,g,b") for a soft haze round the object's outline (the one in hand: green fits, red not).
  // part: "box" draws only a bed's box, "warriors" only what grows on it; anything else draws all of it.
  const SITE_SMALL = ["compost-pit", "compost-yard", "duck-pond", "duck-farm", "well", "well-pump", "drip-irrigation", "scarecrow", "wind-rattle", "beehive", "apiary", "apiary-large", "dog-kennel"];
  function drawSite(o, now, alpha, glow, part) {
    const hw = KINDS[o.kind].foot[0],
      // Low, dug or flat things (pits, ponds, wells, the drip pipes): always the smallest site — bricks and a big
      // scaffold would not fit them (Vlad, 27.11.2026). SITE_SMALL is the list.
      site = { x: o.x, y: o.y, kind: SITE_SMALL.includes(o.kind) || hw < 130 ? "site-small" : hw < 250 ? "site-medium" : "site-large" },
      sw = KINDS[site.kind].foot[0],
      phase = o.x * 0.013 + o.y * 0.007,
      ph = phase - Math.floor(phase),
      t = now / 1000 + ph * 10,
      knock = t % 2.4 < 0.5;
    g.save();
    // the scaffolding gives a little under the hammer, a few times every couple of seconds
    if (knock) g.translate(Math.sin(t * 60) * 1.5, 0);
    drawObject(site, now, alpha, glow, part);
    g.restore();
    // dust rising and wood chips flying from the work
    for (let i = 0; i < 5; i++) {
      const k = (t * 0.6 + i / 5) % 1,
        x = o.x + Math.sin(i * 2.3 + ph * 7) * sw * 0.5 + Math.sin(k * 6 + i) * 10,
        y = o.y - 20 - k * 90;
      g.fillStyle = `rgba(200,180,150,${0.35 * (1 - k)})`;
      g.beginPath();
      g.arc(x, y, 8 + k * 16, 0, Math.PI * 2);
      g.fill();
    }
    if (knock)
      for (let i = 0; i < 4; i++) {
        const k = (t % 2.4) / 0.5,
          dir = i % 2 ? 1 : -1,
          x = o.x + dir * (20 + i * 12) * k + Math.sin(i * 3) * 30,
          y = o.y - 90 - 60 * k + 90 * k * k;
        g.fillStyle = "#c8955a";
        g.fillRect(x, y, 6, 3);
      }
    // the progress bar above it
    const done = Math.min(1, (state.time - (o.buildFrom ?? o.buildUntil - buildMin(o.kind) * MINUTE)) / Math.max(1, o.buildUntil - (o.buildFrom ?? o.buildUntil - buildMin(o.kind) * MINUTE))),
      [l, top, bw] = drawBox(site),
      w = Math.min(220, bw * 0.7),
      x0 = o.x - w / 2,
      y0 = top - 18;
    g.fillStyle = "#0b1710cc";
    g.fillRect(x0 - 3, y0 - 3, w + 6, 16);
    g.fillStyle = "#9bd96b";
    g.fillRect(x0, y0, w * done, 10);
  }
  function drawObject(o, now, alpha = 1, glow = null, part = "all") {
    if (o.buildUntil > state.time && part !== "warriors") return drawSite(o, now, alpha, glow, part);
    if (part === "warriors") {
      g.save();
      g.globalAlpha = alpha;
      if (PEST_WILT && o.kind === "bed" && pestOn(o)) {
        if ("filter" in g) g.filter = "saturate(0.55) sepia(0.6) brightness(1.08)";
        g.translate(o.x, o.y);
        g.scale(0.93, 0.88);
        g.translate(-o.x, -o.y);
      }
      drawWarriors(o, now);
      g.restore();
      return;
    }
    if (KINDS[o.kind].emoji) return drawStandIn(o, alpha, glow, now);
    const name = picOf(o),
      raw = pic[name];
    // A picture that failed to load: a plain board with the name, so the object is never invisible (while it is
    // still loading, nothing).
    if (!raw?.complete || !raw.naturalWidth) return raw?.failed && o.kind !== "bed" ? drawMissing(o, alpha) : undefined;
    // Buildings and decorations stand with their shadows (baked once).
    const filter = bedSurfaceFilter(o);
    let shadowWidth = 0;
    if (o.kind !== "bed") shadowWidth = (KINDS[o.kind].foot0 || KINDS[o.kind].foot)[0] * 2.3;
    const img = litSprite(`o:${name}:${filter}`, raw, shadowWidth, o.kind !== "bed", filter);
    if (!img) return;
    const [l, t] = drawBox(o);
    g.save();
    g.globalAlpha = alpha;
    // A ripe bed glows softly gold, so it is seen from afar (only a few at a time: a live shadow is fine).
    if (o.kind === "bed" && ripe(o) && !glow) {
      g.shadowColor = `rgba(255,214,90,${0.65 + 0.3 * Math.sin(now / 300)})`;
      g.shadowBlur = 26;
    }
    if (o.flip) {
      g.translate(o.x, 0);
      g.scale(-1, 1);
      g.translate(-o.x, 0);
    }
    // A bed's picture fitted to the empty bed's size (the ripe one was drawn a little taller and more from the front).
    const [, , bw, bh] = drawBox(o),
      sx = o.kind === "bed" ? bw / raw.naturalWidth : KINDS[o.kind].sc || 1,
      sy = o.kind === "bed" ? bh / raw.naturalHeight : KINDS[o.kind].sc || 1;
    if (o.kind === "order-board" && !glow) {
      const halo = silhouette(raw, "255,207,108");
      const rim = Math.max(7, 2 / cam.zoom);
      g.save();
      g.filter = `blur(${Math.max(2.5, 7 * cam.zoom) * dpr}px)`;
      g.globalAlpha = alpha * 0.63;
      g.drawImage(halo, l - rim, t - rim, bw + 2 * rim, bh + 2 * rim);
      g.restore();
    }
    if (glow) {
      // The haze: the object's outline filled with the colour, blurred and a little larger than the object.
      const sil = silhouette(img, glow),
        cx = l - M * sx + (img.width * sx) / 2,
        cy = t - M * sy + (img.height * sy) / 2,
        k = 1.07;
      g.filter = `blur(${Math.max(4, 14 * cam.zoom)}px)`;
      g.globalAlpha = 0.75 + 0.25 * Math.sin(now / 220);
      for (let i = 0; i < 2; i++) g.drawImage(sil, cx - (img.width * sx * k) / 2, cy - (img.height * sy * k) / 2, img.width * sx * k, img.height * sy * k);
      g.filter = "none";
      g.globalAlpha = alpha;
    }
    g.drawImage(img, l - M * sx, t - M * sy, img.width * sx, img.height * sy);
    g.restore();
    if (o.kind === "bed" && part !== "box") {
      g.save();
      g.globalAlpha = alpha;
      drawWarriors(o, now);
      g.restore();
    }
  }
  function draw(now) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#3f5a26";
    g.fillRect(0, 0, W, H);
    g.setTransform(dpr * cam.zoom, 0, 0, dpr * cam.zoom, dpr * (W / 2 - cam.x * cam.zoom), dpr * (H / 2 - cam.y * cam.zoom));
    // The ground: earth, trodden paths, grass and stony patches, the forest floor (cached chunks).
    drawGround();
    // While placing: every footprint with its path round it, so the free ground is plain to see.
    if (ghost) {
      g.fillStyle = "#00000022";
      for (const o of state.objects) if (o !== ghost.moving) {
        const [l, t, r, b] = footOf(o, GAP / 2);
        g.fillRect(l, t, r - l, b - t);
      }
    }
    // Objects and people back to front by where they stand.
    // A bed is a low box on the ground: it is drawn under everyone, so no one walking by it is cut by its edge. What
    // grows on it stands up, and takes its place among the walkers by where it stands.
    const padding = 180;
    const left = cam.x - W / 2 / cam.zoom - padding;
    const right = cam.x + W / 2 / cam.zoom + padding;
    const top = cam.y - H / 2 / cam.zoom - padding;
    const bottom = cam.y + H / 2 / cam.zoom + padding;
    const placed = state.objects.filter((o) => {
      if (o === ghost?.moving) return false;
      if (building(o)) {
        if (o.x < left - 600 || o.x > right + 600) return false;
        return o.y >= top && o.y - 600 <= bottom;
      }
      const [x, y, width, height] = drawBox(o);
      return x + width >= left && x <= right && y + height >= top && y <= bottom;
    });
    for (const o of placed) if (o.kind === "bed") drawObject(o, now, 1, null, "box");
    // Hens and dogs move here and are drawn among the objects by where they stand.
    zq = [];
    drawHens(now);
    drawDogs(now);
    drawPests(now);
    const animals = zq;
    zq = null;
    const list = [
      ...animals,
      ...placed.map((o) => (o.kind === "bed" ? { y: o.y - 44 * BED_K, draw: () => drawObject(o, now, 1, null, "warriors") } : { y: o.y, draw: () => (drawObject(o, now), drawSlotPlants(o, now)) })),
      ...walkers.map((w) => ({ y: w.y + 1, draw: () => drawWalker(w) })),
    ].sort((a, b) => a.y - b.y);
    // One object that fails to draw must never hide the rest (each is drawn on its own; the first failure is reported).
    for (const it of list)
      try {
        it.draw();
      } catch (e) {
        g.restore?.();
        if (!draw.failed) (draw.failed = true), console.error("[garden] drawing failed:", e);
      }
    drawDucks(now);
    drawPuffs(now);
    drawFalcons(now);
    drawBees(now);
    if (!gardenTour.hidden && tutorialTarget.object) {
      drawObject(tutorialTarget.object, now, 1, "255,199,91");
    }
    // Names appear on hover.
    for (const o of state.objects) {
      const named = o === nameOf.o && performance.now() < nameOf.until;
      if (!named || o === ghost?.moving || CORE.includes(o.kind)) continue;
      const t = KINDS[o.kind].name;
      g.font = "800 30px system-ui";
      const w = g.measureText(t).width + 28,
        y = o.y + 26;
      g.fillStyle = "#2b2013e6";
      g.strokeStyle = "#c8a24a";
      g.lineWidth = 3;
      g.beginPath();
      g.roundRect(o.x - w / 2, y - 22, w, 44, 12);
      g.fill();
      g.stroke();
      g.fillStyle = "#ffd56b";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(t, o.x, y + 1);
    }
    // A bed or building offered for razing: ringed in red, so it is plain which one is meant.
    if (razing) drawObject(razing, now, 1, "255,60,45", "box");
    // The object being placed, in a haze round its outline: green where it fits, red where not (as foes are ringed in
    // battle).
    if (ghost?.back) {
      const k = Math.min(1, (performance.now() - ghost.back.t0) / 280),
        e = 1 - (1 - k) * (1 - k);
      ghost.x = ghost.back.x + (ghost.moving.x - ghost.back.x) * e;
      ghost.y = ghost.back.y + (ghost.moving.y - ghost.back.y) * e;
      if (k >= 1) endPlacing();
    }
    if (ghost) {
      let ok;
      if (ghost.catalog) ok = catalogPlacementFits();
      else ok = !placementIssue();
      let glow = "255,60,45";
      if (ok) glow = "110,235,90";
      if (ghost.onGreenhouse) {
        drawObject(ghost.onGreenhouse, now, 0.9, glow);
      } else {
        let held = ghost;
        if (ghost.moving) held = { ...ghost.moving, x: ghost.x, y: ghost.y };
        if (ghost.crop) held = { ...ghost, kind: "bed", pit: !!CROPS[ghost.crop].tree, at: state.time };
        drawObject(held, now, 0.9, glow);
      }
      if (ghost.catalog && !$("#placementChecks").hidden) positionPlacementChecks(ok);
      const okBtn = $('#place [data-p="ok"]');
      if (okBtn) okBtn.disabled = !ok;
    }
    // Plain daylight (a warm wash over everything made it look like sunset); the corners only a little darker, in a
    // cool shade, so the eye stays on the middle.
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.5, W / 2, H / 2, Math.hypot(W, H) * 0.62);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(6,14,22,0.2)");
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);
    // A long press under way: a ring fills round the finger; full, the object is taken (or offered for razing).
    if (pressAt) {
      const k = Math.min(1, (performance.now() - pressAt.t0) / 550);
      if (k > 0.15) {
        g.lineWidth = 5;
        g.lineCap = "round";
        g.strokeStyle = "rgba(0,0,0,0.35)";
        g.beginPath();
        g.arc(pressAt.x, pressAt.y - 70, 26, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = "#ffd56b";
        g.beginPath();
        g.arc(pressAt.x, pressAt.y - 70, 26, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
        g.stroke();
      }
    }
    // Show a single seed or tool above the pointer, at screen size.
    if (ghost?.onGreenhouse) {
      const portrait = face[ghost.crop];
      if (portrait) {
        const [x, y] = toScreen(ghost.x, ghost.y);
        const size = 64;
        g.drawImage(portrait, x - size / 2, y - size - 20, size, size);
      }
    } else if (tool?.x != null) {
      const s = 64;
      if (tool.kind === "sickle") pic["icon-basket"].complete && g.drawImage(pic["icon-basket"], tool.x - s / 2, tool.y - s - 20, s, s);
      else if (face[tool.crop]) g.drawImage(face[tool.crop], tool.x - s / 2, tool.y - s - 20, s, s);
    }
  }

  // ---------- Animals about the garden ----------
  // Hens, dogs and ducks come with their buildings (as many as the building says) but do not stay inside them: hens
  // and dogs roam the whole garden between the buildings and the beds; ducks swim on their pond and go out to beds near
  // it for slugs. No animal walks over a building or a decoration (only over beds and open ground): a spot or a way
  // that crosses one is not taken. Each animal starts on the ground in front of its building.
  // Frames: hen.png 96-px cells facing left (row 0: 0–4 walk, 5 peck); dog.png 112-px cells facing right (row 0 walk,
  // row 1 run, row 2 dig 0–1 and sit 2–3); duck.png 96-px cells facing right (row 0 walk, row 1 swim, row 2 eat).
  // hen.png (25.11.2026): the same 5 views × 6 frames as the dog (stand, 4 walk, peck), 120×120 cells, feet at 114.
  const HEN_C = 120,
    HEN_FOOT = 114,
    HEN_K = 0.58, // a hen is smaller than the dog
    // dog.png (25.11.2026): 5 views × 6 frames, 140×160 cells, the feet at y 154. Rows: toward the viewer, ¾ toward
    // (facing right), side (right), ¾ away (right), away; columns 0–3 a walk cycle (0 also the stand), 5 dig. Each
    // frame keeps its place in its cell as drawn, so the walk does not jitter. Facing left is mirrored.
    DOG_W = 140,
    DOG_H = 160,
    DOG_FOOT = 154,
    DOG_K = 0.8, // drawn a little smaller than the sheet
    DUCK_C = 120,
    DUCK_FOOT = 114,
    DUCK_K = 0.68,
    DUCK_REACH = 650;
  // Is a ground point clear of every building and decoration (their pictures), but for `own`?
  function clearAt(x, y, own, noBeds = false) {
    for (const o of state.objects) {
      if ((o.kind === "bed" && !noBeds) || o === own || o === ghost?.moving) continue;
      const [l, t, w, h] = drawBox(o);
      // With a margin for the animal's own body (it is drawn round its foot point).
      if (x > l - 25 && x < l + w + 25 && y > t + h * 0.1 && y < t + h + 30) return false;
    }
    return x > WORLD.x0 + 60 && x < WORLD.x1 - 60 && y > WORLD.y0 + 60 && y < WORLD.y1 - 20;
  }
  function wayClear(x0, y0, x1, y1, own, noBeds = false) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 40);
    for (let i = 1; i <= n; i++) if (!clearAt(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, own, noBeds)) return false;
    return true;
  }
  // Somewhere to go: beside a bed or by another object, anywhere in the garden; or (near) near the given point.
  // The sheets have only side views (the dog and the duck facing right, the hen facing left) and, for the hen, a
  // front view: so an animal goes only where its picture faces the way — sideways (a gentle slope at most), and the
  // hen also straight down towards us (the front view). No way up: there is no back view yet.
  const SIDE = (dx, dy) => Math.abs(dy) <= Math.abs(dx) * 0.35;
  function roamSpot(a, own, near = 0, way = SIDE, noBeds = false) {
    for (let i = 0; i < 12; i++) {
      let x, y;
      if (near) {
        const r = near * Math.sqrt(Math.random()),
          f = Math.random() * Math.PI * 2;
        (x = a.x + Math.cos(f) * r), (y = a.y + Math.sin(f) * r * 0.6);
      } else {
        // Anywhere in the garden, the far side as likely as the near one.
        (x = WORLD.x0 + 100 + Math.random() * (WORLD.x1 - WORLD.x0 - 200)), (y = WORLD.y0 + 150 + Math.random() * (WORLD.y1 - WORLD.y0 - 250));
      }
      if (!way(x - a.x, y - a.y)) continue;
      if (clearAt(x, y, own, noBeds) && wayClear(a.x, a.y, x, y, own, noBeds)) return [x, y];
      // Something in the way of a long walk: go as far as it is clear (the next walk goes on from there).
      if (!near) {
        const n = Math.ceil(Math.hypot(x - a.x, y - a.y) / 40);
        let last = 0;
        for (let k = 1; k <= n && clearAt(a.x + ((x - a.x) * k) / n, a.y + ((y - a.y) * k) / n, own, noBeds); k++) last = k;
        if (last * 40 > 160) return [a.x + ((x - a.x) * last) / n, a.y + ((y - a.y) * last) / n];
      }
    }
    return null;
  }
  // In front of the building: the first clear spot below its picture.
  function doorOf(o) {
    for (const dy of [40, 90, 150, 220])
      for (const dx of [0, -120, 120, -240, 240]) if (clearAt(o.x + dx, o.y + dy, o)) return [o.x + dx, o.y + dy];
    return [o.x, o.y + 40];
  }
  const hens = new Map(), // object → [{ x, y, tx, ty, mode, until, dir, ph }]
    dogs = new Map();
  // The animals of one building, made on first sight (and anew when the building is moved).
  function herdOf(map, o, n, mode) {
    let herd = map.get(o);
    if (!herd || herd.ox !== o.x || herd.oy !== o.y) {
      const [x, y] = doorOf(o);
      herd = Array.from({ length: n }, (_, i) => ({ x: x + (i - (n - 1) / 2) * 40, y: y + (i % 2) * 20, tx: x, ty: y, mode, until: 0, dir: Math.random() < 0.5 ? -1 : 1, ph: Math.random() * 10 }));
      (herd.ox = o.x), (herd.oy = o.y);
      map.set(o, herd);
    }
    return herd;
  }
  // One step towards the target; true when there.
  function stepTo(a, speed, own, noBeds = false) {
    const dx = a.tx - a.x,
      dy = a.ty - a.y,
      d = Math.hypot(dx, dy);
    if (d < speed) return true;
    const nx = a.x + (dx / d) * speed,
      ny = a.y + (dy / d) * speed;
    // Something was put in the way since: stop here and choose again.
    if (!clearAt(nx, ny, own, noBeds)) return (a.tx = a.x), (a.ty = a.y), true;
    (a.x = nx), (a.y = ny);
    if (Math.abs(dx) > 0.5) a.dir = dx < 0 ? -1 : 1;
    return false;
  }
  // Of five views (toward, ¾ toward, side, ¾ away, away) the one for a way (dx, dy) on the screen.
  function viewOf(dx, dy) {
    const a = (Math.atan2(dy, Math.abs(dx)) * 180) / Math.PI;
    return a > 62 ? 0 : a > 22 ? 1 : a > -22 ? 2 : a > -62 ? 3 : 4;
  }
  function sprite(img, cell, col, row, a, flip) {
    g.save();
    g.translate(a.x, a.y);
    if (flip) g.scale(-1, 1);
    g.drawImage(img, col * cell, row * cell, cell, cell, -cell / 2, -cell + 6, cell, cell);
    g.restore();
  }
  // Hens and dogs walk the garden's paths like the gardener does: a way found round the beds and buildings (findPath
  // on the walking grid), followed point by point. A hen goes to a bed anywhere in the garden (a sown one mostly),
  // pecks by it 4–8 s, then on to another; a dog makes rounds between far points of the garden, and now and then runs
  // to a sown bed and digs by it. They are drawn among the objects by where they stand (see draw()).
  // The animals' own walking grid: a building or decoration blocks the whole ground its picture stands on (the lower
  // picture but its very top, and an animal's half-width round it), not only the narrow footprint the gardener
  // keeps off; a bed its footprint and the path's edge.
  let navA = null;
  // The free cell (on the animals' grid) nearest a point, or null when the point is free itself.
  // Only cells of the open ground's biggest stretch count: a pocket shut in between buildings and the forest is no place to
  // stand (one would have to walk out of it through a building).
  function mainGround(grid) {
    if (grid.main) return grid.main;
    const { w: gw, h: gh, cells } = grid,
      label = new Int32Array(gw * gh),
      sizes = [0];
    for (let k = 0; k < gw * gh; k++) {
      if (cells[k] || label[k]) continue;
      const id = sizes.length,
        stack = [k];
      label[k] = id;
      let n = 0;
      while (stack.length) {
        const c = stack.pop(),
          x = c % gw,
          y = (c - x) / gw;
        n++;
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          const nk = ny * gw + nx;
          if (nx >= 0 && ny >= 0 && nx < gw && ny < gh && !cells[nk] && !label[nk]) (label[nk] = id), stack.push(nk);
        }
      }
      sizes.push(n);
    }
    const big = sizes.indexOf(Math.max(...sizes));
    grid.main = label.map((l) => (l === big ? 1 : 0));
    return grid.main;
  }
  function freeNear(px, py) {
    const grid = animalGrid(),
      { x0, y0, w: gw, h: gh } = grid,
      main = mainGround(grid),
      free = (gx, gy) => gx >= 0 && gy >= 0 && gx < gw && gy < gh && main[gy * gw + gx],
      cx = Math.round(px / CELL) - x0,
      cy = Math.round(py / CELL) - y0;
    if (free(cx, cy)) return null;
    for (let r = 1; r < 30; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) if ((Math.abs(dx) === r || Math.abs(dy) === r) && free(cx + dx, cy + dy)) return [(cx + dx + x0) * CELL, (cy + dy + y0) * CELL];
    return null;
  }
  function walkerPath(w, x1, y1) {
    const grid = animalGrid(),
      near = freeNear;
    // Standing where a building now is (it was put down on him): he steps out at once, not through it.
    const out = near(w.x, w.y);
    if (out) [w.x, w.y] = out;
    const from = [w.x, w.y],
      // A bed's work spot is on the path round it: free already. A point inside a picture: the free cell nearest it.
      to = near(x1, y1) || [x1, y1],
      path = findPath(from[0], from[1], to[0], to[1], grid, true, true);
    // No way at all (shut in): stay put rather than walk through a building.
    if (!path) return from[0] !== w.x || from[1] !== w.y ? [from] : [];
    // Only part of the way (the goal is shut off): as far as one can get.
    if (Math.hypot(path[path.length - 1][0] - to[0], path[path.length - 1][1] - to[1]) > CELL * 1.5) return [...(from[0] !== w.x || from[1] !== w.y ? [from] : []), ...path];
    // To the free cell by the goal (a point inside a picture or a pocket stays out of reach).
    return [...(from[0] !== w.x || from[1] !== w.y ? [from] : []), ...path];
  }
  function animalGrid() {
    const key = layoutKey();
    if (navA?.key === key) return navA;
    const base = navGrid(),
      { x0, y0, w, h } = base,
      cells = new Uint8Array(base.cells);
    const mark = (l, t, r, b) => {
      for (let cy = Math.floor(t / CELL); cy * CELL <= b; cy++)
        for (let cx = Math.floor(l / CELL); cx * CELL <= r; cx++) {
          const gx = cx - x0,
            gy = cy - y0;
          if (gx >= 0 && gy >= 0 && gx < w && gy < h) cells[gy * w + gx] = 1;
        }
    };
    for (const o of state.objects) {
      if (o.kind === "bed") {
        mark(...footOf(o, 4));
        continue;
      }
      const [l, t, bw, bh] = drawBox(o);
      mark(l - 30, t + bh * 0.1, l + bw + 30, t + bh + 34);
    }
    return (navA = { key, x0, y0, w, h, cells });
  }
  // A way there on the animals' grid, from the nearest free cell if it stands on a blocked one; false if none.
  function walkTo(a, x, y) {
    const grid = animalGrid(),
      { x0, y0, w, h, cells } = grid,
      free = (gx, gy) => gx >= 0 && gy >= 0 && gx < w && gy < h && !cells[gy * w + gx];
    let sx = Math.round(a.x / CELL) - x0,
      sy = Math.round(a.y / CELL) - y0,
      lead = [];
    if (!free(sx, sy))
      search: for (let r = 1; r < 15; r++)
        for (let dy = -r; dy <= r; dy++)
          for (let dx = -r; dx <= r; dx++)
            if ((Math.abs(dx) === r || Math.abs(dy) === r) && free(sx + dx, sy + dy)) {
              (sx += dx), (sy += dy), (lead = [[(sx + x0) * CELL, (sy + y0) * CELL]]);
              break search;
            }
    const path = findPath((sx + x0) * CELL, (sy + y0) * CELL, x, y, grid, true);
    if (!path) return false;
    a.path = [...lead, ...path];
    [a.tx, a.ty] = a.path[0];
    return true;
  }
  // One step along the path; true when its end is reached.
  function follow(a, speed) {
    for (;;) {
      const dx = a.tx - a.x,
        dy = a.ty - a.y,
        d = Math.hypot(dx, dy);
      if (d > speed) {
        (a.x += (dx / d) * speed), (a.y += (dy / d) * speed);
        if (Math.abs(dx) > 0.5) a.dir = dx < 0 ? -1 : 1;
        a.view = viewOf(dx, dy);
        return false;
      }
      (a.x = a.tx), (a.y = a.ty);
      a.path.shift();
      if (!a.path.length) return true;
      [a.tx, a.ty] = a.path[0];
      speed -= d;
    }
  }
  // A free spot by a bed (on the path round it), the bed a sown one mostly.
  function bedGoal(a, sownFirst = 0.7) {
    const all = beds(),
      sown = all.filter((b) => b.crop),
      list = sown.length && Math.random() < sownFirst ? sown : all;
    const b = list[Math.floor(Math.random() * list.length)];
    if (!b) return null;
    const s = spotFor(b);
    return s && [s.x, s.y];
  }
  // A spot by a bed that is free on the animals' grid (not under a building's picture).
  function spotFor(b) {
    const { x0, y0, w, h, cells } = animalGrid(),
      ok = workSpots(b).filter((p) => {
        const gx = Math.round(p.x / CELL) - x0,
          gy = Math.round(p.y / CELL) - y0;
        return gx >= 0 && gy >= 0 && gx < w && gy < h && !cells[gy * w + gx];
      });
    return ok[Math.floor(Math.random() * ok.length)] || null;
  }
  // A free point anywhere on the clearing (a cell of the walking grid with nothing on it).
  function freeGoal() {
    const { x0, y0, w, h, cells } = animalGrid();
    for (let i = 0; i < 60; i++) {
      const gx = Math.floor(Math.random() * w),
        gy = Math.floor(Math.random() * h);
      if (!cells[gy * w + gx]) return [(gx + x0) * CELL, (gy + y0) * CELL];
    }
    return null;
  }
  // Their jobs (25.11.2026): a hen goes first to a bed with a beetle, a dog to one with a mole, a falcon dives at a
  // bird on a bed — the pest is gone and its gold goes into the garden balance. One animal per pest.
  const claimed = new WeakMap(); // pest → the animal on its way to it
  const pestBed = (p) => beds().find((q) => bedKey(q) === p.bed);
  function takePest(a, kind) {
    if (state.pests.every((p) => p.test || p.kind !== kind)) return null;
    let best = null,
      bd = Infinity;
    for (const p of state.pests) {
      if (p.kind !== kind || p.test || (claimed.has(p) && claimed.get(p) !== a)) continue;
      const b = pestBed(p);
      if (!b) continue;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < bd) (bd = d), (best = p);
    }
    if (best) claimed.set(best, a);
    return best;
  }
  const puffs = []; // a little burst where a pest was caught: { x, y, t0 }
  function catchPest(p) {
    claimed.delete(p);
    if (!state.pests.includes(p)) return false;
    const b = pestBed(p);
    state.pests.splice(state.pests.indexOf(p), 1);
    state.gold += PESTS[p.kind].gold[0];
    if (b) puffs.push({ x: b.x, y: b.y - 60, t0: performance.now() });
    save();
    return true;
  }
  function drawPuffs(now) {
    for (let i = puffs.length - 1; i >= 0; i--) {
      const f = puffs[i],
        k = (now - f.t0) / 700;
      if (k >= 1) {
        puffs.splice(i, 1);
        continue;
      }
      g.fillStyle = `rgba(255,245,220,${0.85 * (1 - k)})`;
      for (let j = 0; j < 7; j++) {
        const a = (j / 7) * Math.PI * 2 + f.t0;
        g.beginPath();
        g.ellipse(f.x + Math.cos(a) * 60 * k, f.y + Math.sin(a) * 30 * k - 30 * k, 9 * (1 - k * 0.5), 5 * (1 - k * 0.5), a, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  // To a pest's bed (a free spot by it).
  function toPest(a, p) {
    const s = spotFor(pestBed(p));
    if (!s || !walkTo(a, s.x, s.y)) return false;
    a.pest = p;
    return true;
  }
  // A soft shadow on the ground under an animal's feet, so it stands on the ground and does not float.
  function footShadow(x, y, rx) {
    g.fillStyle = "rgba(30,20,5,0.28)";
    g.beginPath();
    g.ellipse(x, y - 2, rx, rx * 0.32, 0, 0, Math.PI * 2);
    g.fill();
  }
  let zq = null; // while drawing: the animals, to be drawn among the objects by where they stand
  const paint = (y, fn) => (zq ? zq.push({ y, draw: fn }) : fn());
  // A coop's yard in the world: its floor and the gate (just inside and just outside it).
  function yardOf(o) {
    const k = KINDS[o.kind],
      [l, t] = drawBox(o),
      sc = k.sc || 1,
      [x0, y0, x1, y1] = k.yard,
      gx = l + k.gate[0] * sc;
    return { x0: l + x0 * sc, y0: t + y0 * sc, x1: l + x1 * sc, y1: t + y1 * sc, gin: [gx, t + (y1 - 8) * sc], gout: [gx, o.y + 46] };
  }
  const inYard = (yd) => [yd.x0 + Math.random() * (yd.x1 - yd.x0), yd.y0 + Math.random() * (yd.y1 - yd.y0)];
  function drawHens(now) {
    const img = pic.hen;
    if (!img?.naturalWidth) return;
    for (const o of state.objects) {
      const k = KINDS[o.kind];
      if (!k.hens || building(o) || o === ghost?.moving) continue;
      const yd = k.yard && yardOf(o);
      let herd = hens.get(o);
      if (yd && (!herd || herd.ox !== o.x || herd.oy !== o.y)) {
        // In a coop with a yard all start in the yard; every second one is a wanderer that goes out now and then.
        herd = Array.from({ length: k.hens }, (_, i) => {
          const [x, y] = inYard(yd);
          return { x, y, tx: x, ty: y, mode: "idle", until: now + Math.random() * 3000, dir: Math.random() < 0.5 ? -1 : 1, ph: Math.random() * 10, home: true, roamer: i % 2 === 1 };
        });
        (herd.ox = o.x), (herd.oy = o.y);
        hens.set(o, herd);
      }
      for (const h of yd ? herd : herdOf(hens, o, k.hens, "idle")) {
        if (h.mode === "walk") {
          if (follow(h, 1.5)) {
            if (h.leaving) (h.leaving = false), (h.home = false), (h.trips = 2 + Math.floor(Math.random() * 3)), (h.until = 0), (h.mode = "idle");
            else if (h.coming) (h.coming = false), (h.home = true), (h.until = now + 15000 + Math.random() * 15000), (h.mode = "idle");
            else (h.mode = "peck"), (h.until = now + (h.pest ? 1800 : 4000 + Math.random() * 4000));
          }
        } else if (yd && h.home) {
          // In the yard: a few steps about it; a wanderer goes out through the gate when it has been in a while.
          if (now > h.until) {
            if (h.roamer && h.until && Math.random() < 0.35) {
              h.path = [yd.gin, yd.gout];
              [h.tx, h.ty] = h.path[0];
              (h.mode = "walk"), (h.leaving = true);
            } else {
              h.path = [inYard(yd)];
              [h.tx, h.ty] = h.path[0];
              h.mode = "walk";
            }
          }
        } else if (yd && !h.home && !h.pest && h.trips <= 0 && now > h.until) {
          // Back home: to the gate outside, in through it, into the yard.
          if (walkTo(h, ...yd.gout)) h.path.push(yd.gin, inYard(yd)), (h.mode = "walk"), (h.coming = true);
          else h.until = now + 1000;
        } else if (now > h.until) {
          if (h.trips) h.trips--;
          // Pecked a beetle off its bed: it is gone.
          if (h.pest) catchPest(h.pest), (h.pest = null);
          const p = takePest(h, "bug"),
            to = p ? null : bedGoal(h);
          if (p && toPest(h, p)) h.mode = "walk";
          else if (to && walkTo(h, ...to)) h.mode = "walk";
          else (h.until = now + 1000), p && claimed.delete(p);
        }
        const col = h.mode === "walk" ? 1 + (Math.floor(now / 100 + h.ph) % 4) : h.mode === "peck" ? (Math.floor(now / 260 + h.ph) % 3 ? 5 : 0) : 0,
          { x, y, dir, view } = h;
        paint(yd && (h.home || h.leaving || h.coming) && y < o.y + 10 ? o.y + 0.5 : y, () => {
          footShadow(x, y, 15);
          g.save();
          g.translate(x, y);
          if (dir < 0) g.scale(-1, 1);
          g.drawImage(img, col * HEN_C, (view ?? 2) * HEN_C, HEN_C, HEN_C, -(HEN_C / 2) * HEN_K, -HEN_FOOT * HEN_K, HEN_C * HEN_K, HEN_C * HEN_K);
          g.restore();
        });
      }
    }
  }
  function drawDogs(now) {
    const img = pic.dog;
    if (!img?.naturalWidth) return;
    for (const o of state.objects) {
      const k = KINDS[o.kind];
      if (!k.dogs || building(o) || o === ghost?.moving) continue;
      const yd = k.yard && yardOf(o);
      let herd = dogs.get(o);
      if (yd && (!herd || herd.ox !== o.x || herd.oy !== o.y)) {
        // All start in the yard; all go out on rounds over the whole garden (but one stays home where there are three).
        herd = Array.from({ length: k.dogs }, (_, i) => {
          const [x, y] = inYard(yd);
          return { x, y, tx: x, ty: y, mode: "sit", until: now + Math.random() * 3000, dir: Math.random() < 0.5 ? -1 : 1, ph: Math.random() * 10, home: true, roamer: !(k.dogs >= 3 && i === 1) };
        });
        (herd.ox = o.x), (herd.oy = o.y);
        dogs.set(o, herd);
      }
      for (const d of yd ? herd : herdOf(dogs, o, k.dogs, "sit")) {
        if (d.mode === "walk" || d.mode === "run") {
          // Speed matched to the step (the paws do not slide): a walk ~85, a run ~170 a second.
          if (follow(d, d.mode === "walk" ? 1.4 : 2.8)) {
            if (d.leaving) (d.leaving = false), (d.home = false), (d.trips = 4 + Math.floor(Math.random() * 3)), (d.until = 0), (d.mode = "sit");
            else if (d.coming) (d.coming = false), (d.home = true), (d.until = now + 6000 + Math.random() * 6000), (d.mode = "sit");
            else (d.mode = d.mode === "run" ? "dig" : "sit"), (d.until = now + (d.mode === "dig" ? 3000 : 1500 + Math.random() * 2500));
          }
        } else if (yd && d.home) {
          // In the yard: a few steps about; a rover goes out through the gate when it has sat a while — at once for a mole.
          const mole = d.roamer && state.pests.some((p) => p.kind === "mole" && !claimed.has(p));
          if (now > d.until || mole) {
            if (d.roamer && (mole || (d.until && Math.random() < 0.8))) {
              d.path = [yd.gin, yd.gout];
              [d.tx, d.ty] = d.path[0];
              (d.mode = "walk"), (d.leaving = true);
            } else {
              d.path = [inYard(yd)];
              [d.tx, d.ty] = d.path[0];
              d.mode = "walk";
            }
          }
        } else if (yd && !d.home && !d.pest && d.trips <= 0 && now > d.until) {
          // Back home through the gate.
          if (walkTo(d, ...yd.gout)) d.path.push(yd.gin, inYard(yd)), (d.mode = "walk"), (d.coming = true);
          else d.until = now + 1000;
        } else if (now > d.until) {
          if (d.trips) d.trips--;
          // Dug the mole out: it is gone.
          if (d.pest) catchPest(d.pest), (d.pest = null);
          // A mole first; else now and then a run to a sown bed to dig, else a round to a far point of the garden.
          const p = takePest(d, "mole"),
            dig = !p && beds().some((b) => b.crop) && Math.random() < 0.3,
            to = p ? null : dig ? bedGoal(d, 1) : freeGoal();
          if (p && toPest(d, p)) d.mode = "run";
          else if (to && walkTo(d, ...to)) d.mode = dig ? "run" : "walk";
          else (d.until = now + 1000), p && claimed.delete(p);
        }
        const moving = d.mode === "walk" || d.mode === "run",
          // The walk is the row's first four frames, one full step cycle (Vlad, 25.11.2026); the dig is the last one.
          col = moving ? Math.floor(now / (d.mode === "run" ? 95 : 150) + d.ph) % 4 : d.mode === "dig" ? (Math.floor(now / 300) % 2 ? 5 : 0) : 0,
          { x, y, dir, view, mode, ph } = d;
        paint(yd && (d.home || d.leaving || d.coming) && y < o.y + 10 ? o.y + 0.5 : y, () => {
          footShadow(x, y, 26);
          g.save();
          g.translate(x, y);
          if (dir < 0) g.scale(-1, 1);
          g.drawImage(img, col * DOG_W, (view ?? 2) * DOG_H, DOG_W, DOG_H, (-DOG_W / 2) * DOG_K, -DOG_FOOT * DOG_K, DOG_W * DOG_K, DOG_H * DOG_K);
          g.restore();
          // Dirt flying while it digs.
          if (mode === "dig") {
            g.fillStyle = "#5a3a1e";
            for (let i = 0; i < 4; i++) {
              const t = (now / 400 + i / 4 + ph) % 1,
                px = x - dir * (14 + t * 40) + (i - 1.5) * 6,
                py = y - 6 - Math.sin(t * Math.PI) * 30;
              g.beginPath();
              g.arc(px, py, 3.5, 0, Math.PI * 2);
              g.fill();
            }
          }
        });
      }
    }
  }
  // Ducks: the water is given as parts of the picture (its middle and half-sizes, from the bottom middle).
  const ducks = new Map();
  function waterOf(o) {
    const k = KINDS[o.kind],
      img = pic[k.pic],
      sc = k.sc || 1,
      w = (img?.naturalWidth || 300) * sc,
      h = (img?.naturalHeight || 300) * sc,
      [cx, cy, rx, ry] = k.water;
    return { x: o.x + w * cx, y: o.y - h * cy, rx: w * rx, ry: h * ry };
  }
  const inWater = (wt) => {
    const a = Math.random() * Math.PI * 2,
      r = Math.sqrt(Math.random());
    return [wt.x + Math.cos(a) * wt.rx * r, wt.y + Math.sin(a) * wt.ry * r];
  };
  // A duck spends most of its time on land by the beds nearest its pond (DUCK_BEDS of them, sown ones first): it
  // waddles out, eats slugs by one bed, often goes on to another of them, and only now and then back to the water for
  // a swim. It keeps off buildings (but for its own pond) and goes any way, in the view of that way.
  // duck.png (25.11.2026, a mallard): 5 views × 6 frames as the dog's, 120×120 cells, feet at 114; on the water the
  // same frames, sunk to the waterline, with ripples.
  const DUCK_BEDS = 3;
  function duckBeds(o) {
    const near = beds()
      .filter((b) => Math.hypot(b.x - o.x, b.y - o.y) < DUCK_REACH)
      .sort((a, b) => !!b.crop - !!a.crop || Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y));
    return near.slice(0, DUCK_BEDS);
  }
  // A spot by one of those beds (in front of it) it can waddle to from where it is.
  function duckSpot(d, o) {
    const bs = duckBeds(o);
    for (let i = 0; i < 6 && bs.length; i++) {
      const b = bs[Math.floor(Math.random() * bs.length)],
        x = b.x + (Math.random() - 0.5) * 300,
        y = b.y + 45 + Math.random() * 30;
      if (clearAt(x, y, o) && wayClear(d.x, d.y, x, y, o)) return [x, y];
    }
    return null;
  }
  function drawDucks(now) {
    const img = pic.duck;
    if (!img?.naturalWidth) return;
    for (const o of state.objects) {
      const k = KINDS[o.kind];
      if (!k.ducks || building(o) || o === ghost?.moving) continue;
      const wt = waterOf(o);
      let flock = ducks.get(o);
      if (!flock || flock.ox !== o.x || flock.oy !== o.y) {
        flock = Array.from({ length: k.ducks }, () => {
          const [x, y] = inWater(wt);
          return { x, y, tx: x, ty: y, mode: "float", until: now + Math.random() * 3000, dir: Math.random() < 0.5 ? -1 : 1, ph: Math.random() * 10 };
        });
        (flock.ox = o.x), (flock.oy = o.y);
        ducks.set(o, flock);
      }
      for (const d of [...flock].sort((a, b) => a.y - b.y)) {
        const moving = d.mode === "swim" || d.mode === "out" || d.mode === "home";
        if (moving) {
          if (stepTo(d, d.mode === "swim" ? 0.5 : 0.9, o)) {
            if (d.mode === "out") (d.mode = "eat"), (d.until = now + 4000 + Math.random() * 4000);
            else (d.mode = "float"), (d.until = now + 2000 + Math.random() * 3000);
          }
        } else if (now > d.until) {
          // A slug eaten by its bed: gone. Then to the next slug near the pond, if there is one it can waddle to.
          if (d.slug) catchPest(d.slug), (d.slug = null);
          let to = null;
          const sl = takePest(d, "slug"),
            sb = sl && pestBed(sl);
          if (sb && Math.hypot(sb.x - o.x, sb.y - o.y) < DUCK_REACH) {
            const x = sb.x - 60 + (Math.random() - 0.5) * 60,
              y = sb.y + 50;
            if (clearAt(x, y, o) && wayClear(d.x, d.y, x, y, o)) (to = [x, y]), (d.slug = sl);
          }
          if (sl && !d.slug) claimed.delete(sl);
          to ||= d.mode === "eat" ? (Math.random() < 0.7 ? duckSpot(d, o) : null) : Math.random() < 0.8 ? duckSpot(d, o) : null;
          if (to) ([d.tx, d.ty] = to), (d.mode = "out");
          else if (d.mode === "eat") {
            // Back to the water: the nearest edge of it it can reach.
            const ways = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [wt.x + Math.cos((i * Math.PI) / 4) * wt.rx * 0.7, wt.y + Math.sin((i * Math.PI) / 4) * wt.ry * 0.7]).sort((a, b) => Math.hypot(a[0] - d.x, a[1] - d.y) - Math.hypot(b[0] - d.x, b[1] - d.y));
            const back = ways.find(([x, y]) => wayClear(d.x, d.y, x, y, o)) || ways[0];
            [d.tx, d.ty] = back;
            d.mode = "home";
          } else ([d.tx, d.ty] = inWater(wt)), (d.mode = "swim");
        }
        if (moving) d.view = viewOf(d.tx - d.x, d.ty - d.y);
        const wet = Math.hypot((d.x - wt.x) / wt.rx, (d.y - wt.y) / wt.ry) <= 1.0;
        const col = d.mode === "eat" ? (Math.floor(now / 400 + d.ph) % 3 ? 5 : 0) : moving && !wet ? 1 + (Math.floor(now / 130 + d.ph) % 4) : 0;
        if (!wet) footShadow(d.x, d.y, 17);
        g.save();
        g.translate(d.x, d.y);
        if (wet) {
          // Sunk to the waterline: only what is above it shows; ripples round.
          g.strokeStyle = "rgba(255,255,255,0.55)";
          g.lineWidth = 2;
          g.beginPath();
          g.ellipse(0, -2, 30 + Math.sin(now / 300 + d.ph) * 3, 8, 0, 0, Math.PI * 2);
          g.stroke();
          g.beginPath();
          g.rect(-80, -120, 160, 118);
          g.clip();
          g.translate(0, 16 + Math.sin(now / 400 + d.ph) * 1.5);
        }
        if (d.dir < 0) g.scale(-1, 1);
        g.drawImage(img, col * DUCK_C, (d.view ?? 2) * DUCK_C, DUCK_C, DUCK_C, -(DUCK_C / 2) * DUCK_K, -DUCK_FOOT * DUCK_K, DUCK_C * DUCK_K, DUCK_C * DUCK_K);
        g.restore();
      }
    }
  }

  // ---------- Falcons over the garden ----------
  // The falcon yard keeps its falcons (falcons: how many). A falcon takes off from the yard and flies over the whole
  // garden in smooth curves — over buildings too, it is in the air — with a soft shadow on the ground under it; now and
  // then it glides, dives at a pest bird on a bed, and from time to time goes home and stays in the yard a while.
  // falcon.png (25.11.2026): 5 views × 6 frames, 140×120 cells, the bird in the middle; rows toward the viewer, ¾
  // toward (right), side (right), ¾ away (right), away; columns glide, 4 flaps, dive. Facing left is mirrored.
  const FAL_W = 140,
    FAL_H = 120,
    FAL_ALT = 260,
    FAL_K = 0.8; // drawn a little smaller than the sheet // how high it flies (world units above its shadow)
  // The falcons take turns: one sits on the yard's perch while the other is out. The one out circles over the garden
  // for a while, dives at pest birds on beds (the bird flies away), then flies back, slows down and lands on the
  // perch (wings up); after 8–15 s there the other takes off. Perches: KINDS[…].perches, points in the picture's
  // pixels (the tall T-perch, the tower's window). Sitting uses a stand-in frame until the perched sheet comes.
  const falcons = new Map(); // object → [{ x, y, alt, vx, vy, tx, ty, mode, until, ph, seat }]
  function perchAt(o, i) {
    const k = KINDS[o.kind],
      [l, t] = drawBox(o),
      sc = k.sc || 1,
      [px, py] = k.perches[i % k.perches.length];
    // The ground under it (a little in front of the building's back) and how high it is above that.
    const x = l + px * sc,
      y = t + py * sc,
      gy = o.y - 40;
    return { x, y, gy, alt: gy - y };
  }
  function falconAim(f) {
    // A bird on a bed: the falcon goes for it (one falcon a bird) and it flies away.
    const p = takePest(f, "bird"),
      at = p && pestPlace(p);
    if (at) {
      f.pest = p;
      return [at[0], at[1], "dive"];
    }
    return [WORLD.x0 + 200 + Math.random() * (WORLD.x1 - WORLD.x0 - 400), WORLD.y0 + 200 + Math.random() * (WORLD.y1 - WORLD.y0 - 400), "fly"];
  }
  // ---------- Bees (sheet 46, 26.11.2026: bees-1..6, a small swarm, cells of 128) ----------
  // Each hive sends out swarms (a hive 1, an apiary 2, a big apiary 3): a swarm flies to a sown bed in its reach,
  // hovers over it a few seconds, drifting, and goes on to another (home over the hive when none is sown).
  const BEE_SWARMS = { beehive: [1, 500], apiary: [2, 850], "apiary-large": [3, 1e9] }, // the reaches as their pollen (EFFECTS)
    BEE_SIZE = 110,
    swarms = new Map();
  function drawBees(now) {
    if (!pic["bees-1"]?.naturalWidth) return;
    for (const o of state.objects) {
      const kind = BEE_SWARMS[o.kind];
      if (!kind || building(o) || o === ghost?.moving) continue;
      let list = swarms.get(o);
      if (!list || list.ox !== o.x || list.oy !== o.y) {
        list = Array.from({ length: kind[0] }, (_, i) => ({ x: o.x, y: o.y - 120, tx: o.x, ty: o.y - 120, until: now + i * 1500, ph: Math.random() * 10, dir: 1 }));
        (list.ox = o.x), (list.oy = o.y);
        swarms.set(o, list);
      }
      for (const b of list) {
        if (now > b.until) {
          const near = beds().filter((q) => q.crop && !ripe(q) && Math.hypot(q.x - o.x, q.y - o.y) < kind[1]),
            q = near[Math.floor(Math.random() * near.length)];
          [b.tx, b.ty] = q ? [q.x + (Math.random() - 0.5) * 120, q.y - 110] : [o.x + (Math.random() - 0.5) * 80, o.y - 140];
          b.until = now + 4000 + Math.random() * 4000;
        }
        const dx = b.tx - b.x,
          dy = b.ty - b.y,
          d = Math.hypot(dx, dy),
          v = Math.min(d, 2.2);
        if (d > 1) (b.x += (dx / d) * v), (b.y += (dy / d) * v);
        if (Math.abs(dx) > 4) b.dir = dx > 0 ? 1 : -1;
        const t = now / 1000 + b.ph,
          x = b.x + Math.sin(t * 1.3) * 18,
          y = b.y + Math.sin(t * 2.1) * 10,
          img = pic[`bees-${1 + (Math.floor(now / 90 + b.ph * 10) % 6)}`];
        if (!img?.naturalWidth) continue;
        g.save();
        g.translate(x, y);
        if (b.dir < 0) g.scale(-1, 1);
        g.drawImage(img, -BEE_SIZE / 2, -BEE_SIZE / 2, BEE_SIZE, BEE_SIZE);
        g.restore();
      }
    }
  }
  function drawFalcons(now) {
    const img = pic.falcon;
    if (!img?.naturalWidth) return;
    for (const o of state.objects) {
      const k = KINDS[o.kind];
      if (!k.falcons || building(o) || o === ghost?.moving) continue;
      let flock = falcons.get(o);
      if (!flock || flock.ox !== o.x || flock.oy !== o.y) {
        // The first sits on the perch; the others are out.
        flock = Array.from({ length: k.falcons }, (_, i) => {
          const p = perchAt(o, i);
          return { x: p.x, y: p.gy, alt: p.alt, vx: 0, vy: 0, tx: p.x, ty: p.gy, mode: i ? "takeoff" : "perch", until: now + 8000 + Math.random() * 7000, ph: Math.random() * 10, seat: i };
        });
        (flock.ox = o.x), (flock.oy = o.y);
        falcons.set(o, flock);
      }
      for (const f of flock) {
        const seat = perchAt(o, f.seat);
        if (f.mode === "perch") {
          (f.x = seat.x), (f.y = seat.gy), (f.alt = seat.alt);
          // Its turn is over when the one out is back on its perch (or there is no other).
          const out = flock.find((q) => q !== f && q.mode !== "perch");
          // Before taking off it raises its wings a moment (frame 5).
          if (now > f.until && !out) {
            if (!f.go) f.go = now + 900;
            else if (now > f.go) (f.go = 0), (f.mode = "takeoff"), (f.vx = (Math.random() - 0.5) * 2), (f.vy = 1);
          }
          // Sitting: calm, a turn of the head, preening, a wing stretch, by turns.
          if (!(now < f.idleNext)) (f.idle = [0, 0, 1, 1, 2, 3][Math.floor(Math.random() * 6)]), (f.idleNext = now + 1500 + Math.random() * 2500);
        } else {
          if (f.mode === "takeoff") {
            [f.tx, f.ty, f.mode] = falconAim(f);
            f.until = now + 25000 + Math.random() * 15000; // then home
          }
          if (f.mode !== "home" && f.mode !== "land" && now > f.until) (f.mode = "home"), f.pest && claimed.delete(f.pest), (f.pest = null);
          if (f.mode === "home" || f.mode === "land") (f.tx = seat.x), (f.ty = seat.gy);
          const dx = f.tx - f.x,
            dy = f.ty - f.y,
            d = Math.hypot(dx, dy) || 1;
          // Coming in to land: slower the nearer, down to the perch's height.
          if (f.mode === "home" && d < 260) f.mode = "land";
          const speed = f.mode === "dive" ? 4.2 : f.mode === "glide" ? 2.4 : f.mode === "land" ? Math.max(0.6, d / 80) : 2.8,
            turn = f.mode === "dive" || f.mode === "land" ? 0.1 : 0.035;
          f.vx += ((dx / d) * speed - f.vx) * turn;
          f.vy += ((dy / d) * speed - f.vy) * turn;
          f.x += f.vx;
          f.y += f.vy;
          const wantAlt = f.mode === "dive" ? Math.min(FAL_ALT, d * 0.5) + 20 : f.mode === "land" ? seat.alt : FAL_ALT;
          f.alt += (wantAlt - f.alt) * (f.mode === "land" ? 0.08 : 0.03);
          if (f.mode === "land" && d < 6 && Math.abs(f.alt - seat.alt) < 8) {
            (f.mode = "perch"), (f.until = now + 8000 + Math.random() * 7000), (f.landed = now), (f.idleNext = now + 800), (f.idle = 0);
            continue;
          }
          if (d < 60 && f.mode !== "land" && f.mode !== "home") {
            if (f.pest) catchPest(f.pest), (f.pest = null);
            // Next: glide a stretch, or a new aim.
            if (f.mode !== "glide" && Math.random() < 0.3) {
              f.mode = "glide";
              const a = Math.atan2(f.vy, f.vx) + (Math.random() - 0.5);
              (f.tx = f.x + Math.cos(a) * 700), (f.ty = f.y + Math.sin(a) * 700);
            } else [f.tx, f.ty, f.mode] = falconAim(f);
            (f.tx = Math.max(WORLD.x0 + 150, Math.min(WORLD.x1 - 150, f.tx))), (f.ty = Math.max(WORLD.y0 + 150, Math.min(WORLD.y1 - 150, f.ty)));
          }
          // The shadow on the ground, smaller and fainter the higher it is.
          const s = 1 - Math.min(1, f.alt / FAL_ALT) * 0.45;
          g.fillStyle = `rgba(30,20,5,${0.28 * s})`;
          g.beginPath();
          g.ellipse(f.x, f.y, 46 * s, 14 * s, 0, 0, Math.PI * 2);
          g.fill();
        }
        // On the perch: falcon-perched.png, 6 frames of 180×112, side view facing right, feet at (90, 108): calm, head
        // turn, preening, wing stretch, wings half up (before take-off), wings up (just landed).
        if (f.mode === "perch" && pic["falcon-perched"]?.naturalWidth) {
          const fr = f.go ? 4 : now - (f.landed || 0) < 800 ? 5 : f.idle || 0;
          g.save();
          g.translate(f.x, f.y - f.alt);
          if (f.vx < 0) g.scale(-1, 1);
          g.drawImage(pic["falcon-perched"], fr * 180, 0, 180, 112, -90 * FAL_K, -108 * FAL_K, 180 * FAL_K, 112 * FAL_K);
          g.restore();
          continue;
        }
        const perched = f.mode === "perch",
          view = perched ? 2 : viewOf(f.vx, f.vy),
          // Sitting: the side view with the wings down (a stand-in); landing: wings up; diving close: the dive.
          col = perched ? 3 : f.mode === "land" ? 1 : f.mode === "dive" && Math.hypot(f.tx - f.x, f.ty - f.y) < 400 ? 5 : f.mode === "glide" ? 0 : 1 + (Math.floor(now / 110 + f.ph) % 4),
          size = perched ? 0.62 : f.mode === "land" ? 0.62 + 0.38 * Math.min(1, Math.hypot(f.tx - f.x, f.ty - f.y) / 260) : 1;
        g.save();
        g.translate(f.x, f.y - f.alt);
        if (f.vx < 0) g.scale(-1, 1);
        // Perched: its feet on the perch (the frame's lower part), not its middle.
        g.drawImage(img, col * FAL_W, view * FAL_H, FAL_W, FAL_H, (-FAL_W / 2) * size * FAL_K, (perched ? -FAL_H * 0.78 * size : -FAL_H / 2) * FAL_K, FAL_W * size * FAL_K, FAL_H * size * FAL_K);
        g.restore();
      }
    }
  }

  // ---------- Pests ----------
  // Pests stop growth on occupied beds. A tap drives most of them off for 5 gold; the mole takes quick taps and leaves a chest.
  const PESTS = {
    bug: { name: "Жук", off: "прогнан", taps: 1, gold: [5, 5] },
    bird: { name: "Птица", off: "прогнана", taps: 1, gold: [5, 5] },
    mole: { name: "Крот", taps: 5, gold: [300, 300] },
    slug: { name: "Слизень", off: "прогнан", taps: 1, gold: [5, 5] },
  };
  const bedKey = (b) => `${b.x},${b.y}`;
  const pestOn = (b) => state.pests.find((p) => p.bed === bedKey(b));
  const SCARE = 500; // birds keep this far from a scarecrow
  const scared = (b) => state.objects.some((o) => fx(o).scare && Math.hypot(o.x - b.x, o.y - b.y) < fx(o).scare);
  // since: the game time the pest came; the bed stands still only from then on (decided 23.11.2026).
  function spawnPest(since = state.time) {
    // No pests while the keeper is still showing the newcomer round.
    if (state.tut || state.pests.length >= 3) return;
    const free = beds().filter((b) => b.crop && !withered(b) && !ripe(b) && !pestOn(b));
    if (!free.length) return;
    const b = free[Math.floor(Math.random() * free.length)],
      r = Math.random();
    let kind = r < 0.04 ? "mole" : r < 0.4 ? "bug" : r < 0.7 ? "slug" : "bird";
    if (kind === "bird" && scared(b)) kind = "bug";
    state.pests.push({ kind, bed: bedKey(b), hits: 0, since, dir: Math.random() < 0.5 ? 1 : -1 });
  }
  // While away, up to two pests may appear, one per half hour.
  {
    const away = (Date.now() - (state.real || Date.now())) / 60000;
    // Each came at some moment while the page was closed: its bed grew till then and stands only after.
    const awayGame = Math.max(0, Date.now() - (state.real || Date.now())) * state.speed;
    for (let i = 0; i < Math.min(2, Math.floor(away / 30)); i++) spawnPest(state.time + Math.random() * awayGame);
  }
  // While away, watchmen drive off pests and water carriers water growing beds. The gold goes into the garden balance.
  let awaySummary = null;
  {
    const away = (Date.now() - (state.real || Date.now())) / 60000,
      roles = gnomePlaces(),
      has = (role) => roles.has(role),
      done = { water: 0, pest: 0, gold: 0 };
    if (away > 3) {
      if (has("guard")) for (const p of [...state.pests]) state.pests.splice(state.pests.indexOf(p), 1), (done.pest++, (done.gold += PESTS[p.kind].gold[0]));
      if (has("water")) done.water = waterFromSupply();
      state.gold += done.gold;
      if (done.water || done.pest || state.pests.length) awaySummary = { away, ...done, pestsLeft: state.pests.length };
    }
  }
  // Birds already sitting on a bed near a scarecrow (one just put or moved there) fly off at once: no gold for them,
  // the bed grows on. Checked twice a second, so it looks immediate.
  let nextScare = 0;
  function scareBirds(now) {
    state.pests = state.pests.filter((p) => {
      if (p.kind !== "bird" || p.test) return true;
      const b = beds().find((q) => bedKey(q) === p.bed);
      if (!b || !scared(b)) return true;
      const at = pestPlace(p);
      if (at) leaving.push({ kind: "bird", x: at[0], y: at[1] + 45, dir: p.dir || 1, t0: performance.now() });
      return false;
    });
  }
  let lastGame = state.time,
    nextPest = performance.now() + 20000;
  // Each frame: a pest holds its bed's growth (its start moves on with the time); new ones now and then.
  function stepPests(now) {
    stepMakers();
    stepListings();
    const dt = state.time - lastGame;
    lastGame = state.time;
    state.pests = state.pests.filter((p) => {
      const b = beds().find((q) => bedKey(q) === p.bed);
      if (!b || !b.crop || ripe(b)) return false;
      // Standing still only for the time the pest has been on it (one that came while the page was closed held it
      // only from its coming; an older save's pests, with no time, held it all along).
      b.at += Math.min(dt, Math.max(0, state.time - (p.since ?? -Infinity)));
      return true;
    });
    if (now > nextScare) (nextScare = now + 500), scareBirds(now);
    if (now > nextPest) (nextPest = now + 25000 + Math.random() * 20000), Math.random() < 0.6 && spawnPest();
  }
  // Buildings that make something as the time goes (counted in game time, so the time away counts too).
  function stepMakers() {
    for (const o of state.objects) {
      const e = fx(o),
        every = (e.saplings || 0) * MINUTE;
      if (!every) continue;
      if (o.madeAt == null || o.madeAt > state.time) o.madeAt = state.time;
      for (let n = 0; n < 50 && state.time - o.madeAt >= every; n++) {
        o.madeAt += every;
        if (!works(o)) continue;
        const trees = Object.keys(CROPS).filter((id) => CROPS[id].tree && opened(id));
        if (trees.length && trees.reduce((a, id) => a + (state.seeds[id] || 0), 0) < e.cap) {
          const id = trees[Math.floor(Math.random() * trees.length)];
          state.seeds[id] = (state.seeds[id] || 0) + 1;
        }
      }
    }
  }
  // Where a pest sits: on its bed, a little left of the middle.
  const pestPlace = (p) => {
    const b = beds().find((q) => bedKey(q) === p.bed);
    return b && [b.x - 60, b.y - 90];
  };
  // A tap on any one of a band takes the whole band (or on the middle of its bed's pests).
  function pestUnder(sx, sy) {
    const now = performance.now();
    return state.pests.find((p) => {
      const at = pestPlace(p),
        feet = pestFeet(p);
      if (!at) return false;
      const [x, y] = toScreen(...at);
      if (Math.hypot(sx - x, sy - y) < Math.max(36, 70 * cam.zoom)) return true;
      const size = PEST_SIZE[p.kind];
      const hitRadius = Math.max(30, Math.max(50, size * .66) * cam.zoom);
      const hitHeight = Math.max(20, size * .30);
      let count = 1;
      if (PEST_BAND) count = BAND[p.kind];
      for (let i = 0; i < count; i++) {
        const m = bandMember(p, i, feet, now);
        const [mx, my] = toScreen(m.x, m.y - hitHeight);
        if (Math.hypot(sx - mx, sy - my) < hitRadius) return true;
      }
      return false;
    });
  }
  // Pest sprites use 140 px cells and face right. FOOT is the ground line in the cell, SIZE is in world pixels.
  // Frames 1–2 loop on the bed
  // (beetle: sits, eats; bird: pecks, looks up; slug: crawls; mole: hill, peeks, half out — 1–3), 3–4 as it goes
  // (beetle and slug crawl off, the bird takes off and flies, the mole dives back).
  const PEST_FOOT = { bug: 108, bird: 125, mole: 119, slug: 91 },
    PEST_SIZE = { bug: 60, bird: 66, mole: 132, slug: 144 },
    leaving = []; // { kind, x, y, dir, t0 }
  function pestFrame(kind, n, x, y, dir = 1, alpha = 1) {
    const img = pic[`pest-${kind}-${n}`];
    if (!img?.naturalWidth) return false;
    const S = PEST_SIZE[kind],
      k = S / 140;
    g.save();
    g.globalAlpha = alpha;
    g.translate(x, y);
    if (dir < 0) g.scale(-1, 1);
    g.drawImage(img, -S / 2, -PEST_FOOT[kind] * k, S, S);
    g.restore();
    return true;
  }
  const pestFeet = (p) => {
    const at = pestPlace(p);
    return at && [at[0], at[1] + 45];
  };
  // Birds and bugs move around the bed in groups. The larger slug and mole occupy it alone.
  const PEST_BAND = true,
    PEST_WILT = true,
    BAND = { bug: 4, bird: 3, slug: 1, mole: 1 };
  // Where one of the band is now, the bed's middle at (x, y): its own place, wandering slowly about it.
  function bandMember(p, i, at, now) {
    const n = PEST_BAND ? BAND[p.kind] : 1;
    if (n === 1) {
      const ph = now / 1000 + at[0] / 97;
      let x = at[0];
      if (p.kind === "slug") x += Math.sin(ph * .55) * 20;
      return { x, y: at[1], dir: p.dir || 1, ph };
    }
    const seed = i * 2.39 + (at[0] % 97) / 13,
      t = now / 1000,
      sp = p.kind === "slug" ? 0.12 : p.kind === "bird" ? 0.18 : 0.3,
      bx = at[0] + 60 + Math.cos(seed * 2.1) * 60,
      by = at[1] + Math.sin(seed * 1.7) * 22,
      dx = Math.sin(t * sp + seed) * (p.kind === "bird" ? 14 : 24),
      dy = Math.sin(t * sp * 0.7 + seed * 2) * 8;
    return { x: bx + dx, y: by + dy, dir: Math.cos(t * sp + seed) >= 0 ? 1 : -1, ph: t + seed * 3.1 };
  }
  function pestLeaves(p) {
    const at = pestFeet(p);
    if (!at) return;
    const now = performance.now();
    for (let i = 0; i < (PEST_BAND ? BAND[p.kind] : 1); i++) {
      const m = bandMember(p, i, at, now);
      leaving.push({ kind: p.kind, x: m.x, y: m.y, dir: m.dir, t0: now + i * 90 });
    }
  }
  // TEST (Vlad, 26.11.2026: they come rarely and go before one can look): one of each pest on sown beds near the view
  // (test beds made if too few). Helpers leave them alone so they can be tapped.
  function testPests() {
    const cx = cam.x,
      cy = cam.y,
      near = (o) => Math.hypot(o.x - cx, o.y - cy);
    const kinds = ["bug", "bird", "mole", "slug"],
      free = beds().filter((b) => b.crop && !ripe(b) && !CROPS[b.crop].tree && !pestOn(b) && near(b) < 600).sort((a, b) => near(a) - near(b));
    for (let r = 150; free.length < kinds.length && r < 2000; r += 120)
      for (let a = 0; a < 12 && free.length < kinds.length; a++) {
        const x = Math.round((cx + Math.cos((a * Math.PI) / 6) * r) / 10) * 10,
          y = Math.round((cy + Math.sin((a * Math.PI) / 6) * r * 0.7) / 10) * 10,
          b = { kind: "bed", pit: false, x, y, crop: "tomato", at: state.time, test: true };
        if (fits(b, x, y)) state.objects.push(b), free.push(b);
      }
    kinds.forEach((kind, i) => free[i] && state.pests.push({ kind, bed: bedKey(free[i]), hits: 0, since: state.time, dir: i % 2 ? -1 : 1, test: true }));
    save();
    say("Тест: жук, птица, крот и слизень рядом. Их никто не тронет, пока не нажмёте.");
  }
  // The «Вредители (тест)» button is off (Vlad, 04.12.2026: it gets in the way); true to bring it back.
  const PEST_TEST_BUTTON = false;
  if (TEST && PEST_TEST_BUTTON) {
    const btn = document.createElement("button");
    btn.className = "chip";
    btn.textContent = "Вредители (тест)";
    btn.setAttribute("aria-label", "Позвать вредителей (тест)");
    btn.onclick = testPests;
    $("#ferts").appendChild(btn);
  }
  function hitPest(p) {
    if (!state.pests.includes(p)) return;
    const k = PESTS[p.kind];
    // The mole wants its taps quickly: a pause of 2 seconds and it has hidden again.
    if (p.kind === "mole" && performance.now() - (p.last || 0) > 2000) p.hits = 0;
    p.last = performance.now();
    p.hits++;
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light");
    if (p.hits < k.taps) return say(`${k.name}: ещё ${k.taps - p.hits}! Быстрее, пока не спрятался.`);
    pestLeaves(p);
    state.pests.splice(state.pests.indexOf(p), 1);
    bump("pests");
    const gold = k.gold[0] + Math.floor(Math.random() * (k.gold[1] - k.gold[0] + 1)),
      b = beds().find((q) => bedKey(q) === p.bed);
    state.gold += gold;
    if (b) floaters.push({ b, text: `+${gold}`, t0: performance.now() });
    if (p.kind === "mole") {
      // The chest: gold and two seeds of a random starting crop.
      const ids = STARTERS,
        id = ids[Math.floor(Math.random() * ids.length)];
      state.seeds[id] = (state.seeds[id] || 0) + 2;
      say(`Крот пойман! Сундучок: +${gold} золота и 2 семени: ${CROPS[id].name.toLowerCase()}.`);
    } else say(`${k.name} ${k.off}: +${gold} золота. Грядка снова растёт.`);
    save();
  }
  // Pests are queued among objects by depth.
  function pestExitDuration(kind) {
    if (kind === "mole") return 1;
    return 0.9;
  }
  function drawPests(now) {
    for (const p of state.pests) {
      const at = pestFeet(p);
      if (at) paint(at[1] + 46, () => drawPest(p, at, now));
    }
    for (let i = leaving.length - 1; i >= 0; i--) {
      const f = leaving[i];
      if ((now - f.t0) / 1000 >= pestExitDuration(f.kind)) {
        leaving.splice(i, 1);
      } else if (now >= f.t0) {
        let depth = f.y + 46;
        if (f.kind === "bird") depth = 1e9;
        paint(depth, () => drawLeaving(f, now));
      }
    }
  }
  const MOLE_IDLE_FRAMES = [2, 3, 3, 3, 3, 2];
  function pestIdleFrame(p, phase) {
    const step = Math.floor(phase * 1.2);
    if (p.kind === "mole") {
      if (p.hits) return 3;
      const cycle = MOLE_IDLE_FRAMES.length;
      return MOLE_IDLE_FRAMES[(step % cycle + cycle) % cycle];
    }
    if (p.kind === "slug") return 1 + (step % 2 + 2) % 2;
    const peck = (phase % 3.5 + 3.5) % 3.5;
    if (peck < .7) return 2;
    return 1;
  }

  function drawPest(p, at, now) {
    let count = 1;
    if (PEST_BAND) count = BAND[p.kind];
    for (let i = 0; i < count; i++) {
      const m = bandMember(p, i, at, now);
      pestFrame(p.kind, pestIdleFrame(p, m.ph), m.x, m.y, m.dir);
    }
  }
  // Going away: the last frames, moving off (the bird up and away), fading.
  function drawLeaving(f, now) {
    {
      const t = (now - f.t0) / 1000,
        T = pestExitDuration(f.kind),
        fade = Math.min(1, (T - t) / 0.4);
      if (f.kind === "bird") pestFrame("bird", t < 0.25 ? 3 : 4, f.x + f.dir * t * 300, f.y - t * t * 500, f.dir, fade);
      else if (f.kind === "mole") pestFrame("mole", t < 0.45 ? 4 : 1, f.x, f.y, f.dir, fade);
      else pestFrame(f.kind, f.kind === "slug" ? 4 : 3 + (Math.floor(t * 8) % 2), f.x + f.dir * t * (f.kind === "slug" ? 60 : 160), f.y, f.dir, fade);
    }
  }

  // ---------- Sowing and gathering ----------
  // Sow one empty bed with a seed of the crop (used up); gather one ripe bed into the barn.
  function sow(b, id) {
    if (b.crop || !(state.seeds[id] > 0) || !!CROPS[id].tree !== !!b.pit) return false;
    if (placementHidesPlot(b, b.x, b.y)) {
      say(hiddenPlantingMessage);
      return false;
    }
    b.spent = false;
    // One way for all (Vlad, 26.11.2026): a sapling is planted in a bed like a seed; the bed then holds the tree (or
    // bush, or vine) through its 10 harvests; withered, a tap clears the bed.
    if (CROPS[id].tree) {
      job(b);
      state.seeds[id]--;
      bump("sow");
      Object.assign(b, { crop: id, at: state.time, born: state.time, n: 0, quick: false, wet: false, boost: 0, fast: false });
      gain(4);
      return true;
    }
    job(b);
    state.seeds[id]--;
    bump("sow");
    b.crop = id;
    b.at = state.time;
    b.quick = !!state.tut;
    b.wet = false;
    b.boost = 0;
    b.fast = false;
    gain(4);
    return true;
  }
  function fertilityPenalty(bed, fertility) {
    if (bed.quick && (state.tutorialHarvests || 0) < 6) return 0;
    if (fertility.made < fertility.used) return 1;
    return 0;
  }
  function gather(b, walk = true) {
    if (!ripe(b)) return false;
    recordTutorialBed(b);
    if (walk) job(b);
    // A mutation now and then: one fighter more (5%).
    const tree = CROPS[b.crop].tree,
      near = (o, r) => Math.hypot(o.x - b.x, o.y - b.y) < r,
      chance = Math.max(0.05, ...state.objects.filter((o) => fx(o).mutate && works(o) && near(o, fx(o).reach)).map((o) => fx(o).mutate)),
      res = resources(),
      // Pollinated as the bees given cover the beds used (a share of the beds gets the +1); short of fertility — one less.
      bees = res.pollen.made && Math.random() < Math.min(1, res.pollen.made / Math.max(1, res.pollen.used)) ? 1 : 0,
      poor = fertilityPenalty(b, res.fert),
      twin = Math.random() < chance,
      n = Math.max(1, (tree ? TREE_YIELD[b.n || 0] : CROPS[b.crop].yield + (b.boost || 0)) + (twin ? 1 : 0) + bees - poor);
    if (b.quick) state.tutorialHarvests = (state.tutorialHarvests || 0) + 1;
    gloryHarvest(b.crop, n);
    bump("harvest", n);
    lvl().crops[b.crop] = (lvl().crops[b.crop] || 0) + n;
    if (twin) say(`Мутация! Урожай больше: ${CROPS[b.crop].name.toLowerCase()} +1.`);
    // Straight into the Сборный пункт: one crop — one fighter (25.11.2026, no barn).
    state.barn[b.crop] = (state.barn[b.crop] || 0) + n;
    floaters.push({ b, text: `+${n}`, t0: performance.now() });
    const [sx, sy] = toScreen(b.x, b.y - 80);
    for (let i = 0; i < n; i++) flyers.push({ crop: b.crop, x: sx + i * 14, y: sy, t0: performance.now() + i * 120 });
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light");
    gain(10);
    if (tree) {
      state.harvestedTrees[b.crop] = true;
      // The tree stays: the next harvest grows from now; after the 10th it withers.
      b.n = (b.n || 0) + 1;
      b.at = state.time;
      b.wet = false;
      if (b.n >= TREE_YIELD.length) say(`${CROPS[b.crop].name}: это был последний урожай — растение засохло.`);
      return true;
    }
    b.crop = null;
    b.wet = false;
    b.boost = 0;
    b.fast = false;
    // Gathered (Vlad, 26.11.2026): the bed stays abandoned — old leaves, loose soil; a new crop goes straight onto it,
    // or a tap on it clears the spot.
    if (state.objects.includes(b)) b.spent = true;
    return true;
  }
  // ---------- Fruit trees ----------
  function treeCrop(o) {
    return o.crop || KINDS[o.kind]?.tree;
  }
  function treeLife(o) {
    return 10 * CROPS[treeCrop(o)].grow * MINUTE;
  }
  function treeAge(o) {
    return state.time - (o.born ?? o.at ?? state.time);
  }
  function withered(o) {
    const crop = CROPS[treeCrop(o)];
    if (!crop?.tree) return false;
    const harvests = o.n || 0;
    if (harvests >= TREE_YIELD.length) return true;
    let life = treeLife(o);
    if (harvests === TREE_YIELD.length - 1) life += crop.grow * MINUTE;
    return treeAge(o) >= life;
  }
  // Fruit waits to be picked. A tree kept through its first nine harvests has one growing cycle to pick the last one.
  function treeStage(o) {
    if (withered(o)) return 5;
    const fraction = treeAge(o) / treeLife(o);
    if (fraction < 0.1) return 1;
    if (fraction < 0.2) return 2;
    if (fraction < 0.6) return 3;
    return 4;
  }
  const treeLeft = (o) => CROPS[KINDS[o.kind].tree].grow * MINUTE - (state.time - (o.at || 0));
  const treeRipe = (o) => (o.n || 0) < 10 && treeLeft(o) <= 0;
  function tapTree(o) {
    const crop = KINDS[o.kind].tree,
      name = CROPS[crop].name;
    if (withered(o)) {
      state.objects.splice(state.objects.indexOf(o), 1);
      save();
      return say("Засохшее дерево убрано, место свободно.");
    }
    if (!treeRipe(o)) return say(`${KINDS[o.kind].name}: урожай через ${clock(treeLeft(o))} · осталось урожаев ${10 - (o.n || 0)}.`);
    const n = TREE_YIELD[o.n || 0];
    state.harvestedTrees[crop] = true;
    state.barn[crop] = (state.barn[crop] || 0) + n;
    floaters.push({ b: o, text: `+${n}`, t0: performance.now() });
    const [sx, sy] = toScreen(o.x, o.y - 160);
    for (let i = 0; i < n; i++) flyers.push({ crop, x: sx + i * 14, y: sy, t0: performance.now() + i * 120 });
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light");
    gain(10);
    o.n = (o.n || 0) + 1;
    o.at = state.time;
    save();
    say(o.n >= 10 ? `${name}: последний урожай, +${n}. Дерево засохло — нажмите, чтобы убрать.` : `${name}: +${n} бойца в Сборный пункт.`);
  }
  // Over a tree: the basket when ripe, else a ring of its growing (like a bed's badge).
  function drawTreeBadges(now) {
    const r = badgeR();
    for (const o of state.objects) {
      if (!KINDS[o.kind].tree || withered(o) || o === ghost?.moving) continue;
      const [x, y0] = toScreen(o.x + 70, o.y - 170);
      if (treeRipe(o)) {
        const icon = pic["icon-basket"];
        if (icon?.naturalWidth) g.drawImage(icon, x - r * 1.05, y0 - r * 1.05 - 4 - 4 * Math.sin(now / 200 + o.x), r * 2.1, r * 2.1);
        continue;
      }
      g.beginPath();
      g.arc(x, y0, r + 3, 0, Math.PI * 2);
      g.fillStyle = "#0b1710cc";
      g.fill();
      g.beginPath();
      g.arc(x, y0, r + 1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, 1 - treeLeft(o) / (CROPS[KINDS[o.kind].tree].grow * MINUTE)));
      g.strokeStyle = "#9bd96b";
      g.lineWidth = 4;
      g.stroke();
      const icon = face[KINDS[o.kind].tree];
      if (icon && (icon.width || icon.naturalWidth)) g.drawImage(icon, x - r * 0.8, y0 - r * 0.8, r * 1.6, r * 1.6);
    }
  }
  // ---------- Greenhouses: beds under glass ----------
  // Each greenhouse holds its own beds. Under glass a crop grows `speed` times faster and needs no water. The harvest goes
  // to the Сборный пункт like any bed's. A slot is a bed with no place of its own: it stands at its greenhouse.
  function slotsOf(o) {
    const k = KINDS[o.kind];
    o.slots ||= [];
    while (o.slots.length < k.slots) o.slots.push({ crop: null, at: 0 });
    if (o.slots.length > k.slots) o.slots.length = k.slots;
    for (const sl of o.slots) (sl.x = o.x), (sl.y = o.y + 20), (sl.wet = true);
    return o.slots;
  }
  function hasFreeGreenhouseSlot(object) {
    const capacity = KINDS[object.kind].slots;
    if (!capacity) return false;
    const slots = object.slots || [];
    return slots.length < capacity || slots.some((slot, index) => index < capacity && !slot.crop);
  }
  function greenhouseSpeed(o) {
    if (works(o)) return KINDS[o.kind].speed;
    return KINDS.greenhouse.speed;
  }
  function sowSlot(o, sl, id) {
    if (!sl || sl.crop || building(o) || !CROPS[id] || CROPS[id].tree || !(state.seeds[id] > 0)) return false;
    state.seeds[id]--;
    bump("sow");
    sl.crop = id;
    sl.quick = false;
    sl.at = state.time - CROPS[id].grow * MINUTE * (1 - 1 / greenhouseSpeed(o));
    sl.boost = 0;
    sl.fast = false;
    gain(4);
    return true;
  }
  let greenObj = null;
  let displayedGreenhouse = null;
  let selectedGreenhouseSlot = -1;
  let greenhouseTimer;
  function greenhouseCard() {
    clearTimeout(greenhouseTimer);
    const o = greenObj;
    if (!o || !state.objects.includes(o)) return close();
    if (building(o)) {
      infoObj = o;
      return open(infoCard);
    }
    const k = KINDS[o.kind];
    const slots = slotsOf(o);
    const speed = greenhouseSpeed(o);
    const firstFree = slots.findIndex((slot) => !slot.crop);
    if (displayedGreenhouse !== o || !slots[selectedGreenhouseSlot]) selectedGreenhouseSlot = Math.max(firstFree, 0);
    displayedGreenhouse = o;
    const plots = slots.map((slot, index) => {
      const selected = index === selectedGreenhouseSlot;
      const ready = ripe(slot);
      let label = "Свободна";
      let badge = "";
      if (slot.crop) {
        label = CROPS[slot.crop].name;
        if (ready) {
          label += ", урожай готов";
          badge = '<span class="greenhouse-slot-time">Готово</span>';
        } else badge = `<span class="greenhouse-slot-time" data-slot-timer="${index}">${plantingDuration(left(slot))}</span>`;
      }
      return `<li><button type="button" class="garden-key greenhouse-slot" data-do="gslot" data-arg="${index}" aria-pressed="${selected}"
        aria-label="Грядка ${index + 1}: ${label}">${plantingPlotPicture(slot)}${badge}${plantingCheck(selected)}</button></li>`;
    }).join("");
    const selectedSlot = slots[selectedGreenhouseSlot];
    let detailIndex = selectedGreenhouseSlot;
    if (!selectedSlot.crop) detailIndex = slots.findIndex((slot) => slot.crop);
    const detail = slots[detailIndex];
    let progress = "";
    if (detail) {
      let status = `<div class="greenhouse-growth" data-greenhouse-growing="${detailIndex}">
        <progress max="1" value="${growth(detail)}" aria-label="Рост"></progress><span class="greenhouse-time">${plantingDuration(left(detail))}</span>
      </div>`;
      if (ripe(detail)) status = `<button type="button" class="garden-key greenhouse-collect" data-do="gget" data-arg="${detailIndex}">Собрать</button>`;
      progress = `<div class="greenhouse-plot-planted">${faceImg(detail.crop)}<div class="greenhouse-crop"><h4>${CROPS[detail.crop].name}</h4>${status}</div></div>`;
    }
    let gatherAll = "";
    if (slots.some((slot) => ripe(slot))) {
      gatherAll = '<div class="object-card-actions"><button class="gb-primary" type="button" data-do="gall">Собрать всё</button></div>';
    }
    let market = "";
    if (firstFree >= 0) market = '<div class="object-card-actions"><button class="gb-primary" type="button" data-do="gseeds">Купить семена на рынке</button></div>';
    let seeds = "";
    if (!selectedSlot.crop) seeds = seedPicker({ slot: selectedGreenhouseSlot, speed });
    else if (firstFree >= 0) seeds = '<p>Выберите свободную грядку, чтобы посадить семена.</p>';
    showObjectCard(k.name, objectPicture(k.pic), `Грядок под стеклом: ${slots.length}`,
      `<h4 class="planting-section-title">Место посадки</h4><ul class="greenhouse-plots" aria-label="Грядки">${plots}</ul>
      ${progress}${gatherAll}${seeds}`, "planting-card greenhouse-card", market,
    );
    const timers = $("#sheet").querySelectorAll("[data-slot-timer]");
    const growing = $("#sheet [data-greenhouse-growing]");
    if (!timers.length) return;
    const updateTimes = () => {
      if (panel !== greenhouseCard || o !== greenObj || $("#sheet").hidden) return;
      for (const timer of timers) {
        const slot = slots[timer.dataset.slotTimer];
        if (ripe(slot)) return greenhouseCard();
        timer.textContent = plantingDuration(left(slot));
      }
      if (growing) {
        const slot = slots[growing.dataset.greenhouseGrowing];
        growing.querySelector("progress").value = growth(slot);
        growing.querySelector(".greenhouse-time").textContent = plantingDuration(left(slot));
      }
      greenhouseTimer = setTimeout(updateTimes, 1000);
    };
    greenhouseTimer = setTimeout(updateTimes, 1000);
  }
  // Inside a greenhouse: each slot's crop on its bed drawn in the picture (KINDS[…].beds), the warriors of its stage
  // at the picture's scale (the bed's width against an ordinary bed's soil), behind a light film of glass.
  function drawSlotPlants(o, now) {
    const k = KINDS[o.kind];
    if (!k.beds) return;
    const [l, t] = drawBox(o),
      sc = k.sc || 1;
    slotsOf(o).forEach((sl, i) => {
      const spot = k.beds[i];
      if (!spot || !sl.crop) return;
      const x = l + spot[0] * sc,
        y = t + spot[1] * sc,
        bw = spot[2] * sc,
        stage = ripe(sl) ? 3 : growth(sl) < 0.5 ? 1 : 2,
        img = pic[`w-${sl.crop}-${stage}`],
        f = (bw / 290) * WARRIOR_K * 1.6; // a little larger than true scale, to be seen
      let top = y - bw * 0.5;
      g.save();
      if (CROPS[sl.crop].emoji || !img?.naturalWidth) {
        const size = Math.round(bw * [0, 0.3, 0.42, 0.55][stage]);
        g.font = `${size}px system-ui`;
        g.textAlign = "center";
        g.textBaseline = "alphabetic";
        g.fillText(CROPS[sl.crop].emoji || "🌱", x, y - 2);
        top = y - size;
      } else {
        const w = img.naturalWidth * f,
          h = img.naturalHeight * f;
        for (const dx of [-0.22, 0.22]) g.drawImage(img, x + dx * bw - w / 2, y - h - 2 + (stage === 3 ? Math.sin(now / 260 + dx * 9 + i) * 1.2 : 0), w, h);
        top = y - h - 4;
      }
      // The glass in front: a light film over what grows.
      g.fillStyle = "rgba(215,235,245,0.22)";
      g.fillRect(x - bw / 2, top, bw, y - top);
      g.restore();
    });
  }
  // Over a greenhouse on the field: a small badge a slot — the crop in its ring, the basket when ripe, a dim dot empty.
  function drawSlotBadges(now) {
    const r = Math.max(9, Math.min(16, 26 * cam.zoom));
    for (const o of state.objects) {
      if (!KINDS[o.kind].slots || building(o) || o === ghost?.moving) continue;
      const ss = slotsOf(o),
        [, t] = drawBox(o),
        per = 4,
        rows = Math.ceil(ss.length / per),
        [cx, cy] = toScreen(o.x, t + 10);
      if (cx < -200 || cx > W + 200 || cy < -200 || cy > H + 200) continue;
      ss.forEach((sl, i) => {
        const row = Math.floor(i / per),
          inRow = Math.min(per, ss.length - row * per),
          x = cx + (i % per - (inRow - 1) / 2) * r * 2.4,
          y = cy - (rows - row) * r * 2.4 + r * 2.2;
        g.beginPath();
        g.arc(x, y, r + 2, 0, Math.PI * 2);
        g.fillStyle = sl.crop ? "#0b1710cc" : "#0b171066";
        g.fill();
        if (!sl.crop) return;
        if (ripe(sl)) {
          const icon = pic["icon-basket"];
          if (icon?.naturalWidth) {
            const basketY = y - 2 * Math.sin(now / 200 + i);
            g.drawImage(icon, x - r, basketY - r, r * 2, r * 2);
            harvestBadges.push({ bed: sl, greenhouse: o, x, y: basketY, halfSize: r + 2 });
          }
          return;
        }
        g.beginPath();
        g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, growth(sl)));
        g.strokeStyle = "#9bd96b";
        g.lineWidth = 3;
        g.stroke();
        const icon = face[sl.crop];
        if (icon && (icon.width || icon.naturalWidth)) g.drawImage(icon, x - r * 0.75, y - r * 0.75, r * 1.5, r * 1.5);
      });
    }
  }
  // Growing crops have a progress ring. Ripe crops show a basket that harvests on tap.
  const badgeR = () => Math.max(14, Math.min(24, 40 * cam.zoom));
  const badgeAt = (b) => toScreen(b.x + 150 * BED_K, b.y - 150 * BED_K);
  const harvestBadges = [];
  function harvestBadgeUnder(sx, sy) {
    // Use the bounds from the last draw so the hit area moves with the basket.
    return harvestBadges.findLast(({ x, y, halfSize }) =>
      Math.abs(sx - x) <= halfSize && Math.abs(sy - y) <= halfSize);
  }
  function badgeUnder(sx, sy) {
    const r = badgeR() + 14;
    return beds().find((b) => {
      if (!b.crop || ripe(b) || withered(b)) return false;
      const [x, y] = badgeAt(b);
      return Math.hypot(sx - x, sy - y) < r;
    });
  }
  // The water drop beside a dry growing bed's badge: a tap on it waters the bed.
  const dropAt = (b) => {
    const [x, y] = badgeAt(b);
    return [x - badgeR() * 1.7, y];
  };
  function dropUnder(sx, sy) {
    const r = badgeR() + 10;
    return beds().find((b) => {
      if (!b.crop || ripe(b) || b.wet) return false;
      const [x, y] = dropAt(b);
      return Math.hypot(sx - x, sy - y) < r;
    });
  }
  // Each item can be applied once per crop or construction stage.
  function canFert(bed, kind) {
    if (FERTS[kind]?.buildFactor) return Boolean(bed && building(bed) && !bed.buildBoosted);
    if (!bed?.crop || ripe(bed) || withered(bed)) return false;
    if (FERTS[kind].category === "yield") return !bed.boost;
    return !bed.fast;
  }
  function drawBadges(now) {
    harvestBadges.length = 0;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawSlotBadges(now);
    drawTreeBadges(now);
    const r = badgeR();
    for (const b of beds()) {
      if (!b.crop || b === ghost?.moving || (withered(b))) continue;
      // In the bed's back right corner, clear of the warriors.
      const [x, y0] = badgeAt(b);
      if (x < -40 || x > W + 40 || y0 < -40 || y0 > H + 40) continue;
      const done = ripe(b),
        y = y0 - (done ? 4 + 4 * Math.sin(now / 200 + b.x) : 0);
      // A ripe bed shows just the basket, bobbing (no disc behind it); a growing one its crop in a ring of progress.
      if (done) {
        const icon = pic["icon-basket"];
        if (icon?.naturalWidth) {
          g.save();
          g.shadowColor = "rgba(0,0,0,0.55)";
          g.shadowBlur = 6;
          g.shadowOffsetY = 2;
          const halfSize = r * 1.05;
          g.drawImage(icon, x - halfSize, y - halfSize, halfSize * 2, halfSize * 2);
          g.restore();
          harvestBadges.push({ bed: b, x, y, halfSize });
        }
        continue;
      }
      g.beginPath();
      g.arc(x, y, r + 3, 0, Math.PI * 2);
      g.fillStyle = "#0b1710cc";
      g.fill();
      {
        g.beginPath();
        g.arc(x, y, r + 1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, growth(b)));
        // Red while a pest holds the bed (its growth stands still).
        g.strokeStyle = pestOn(b) ? "#ff5a4a" : "#9bd96b";
        g.lineWidth = 4;
        g.stroke();
      }
      const icon = face[b.crop];
      if (icon && (icon.width || icon.naturalWidth)) g.drawImage(icon, x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
      // A dry bed asks for water: a drop beside its badge.
      if (!b.wet) {
        g.font = `${Math.round(r * 1.1)}px system-ui`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText("💧", ...dropAt(b));
      }
    }
  }
  // Fighters flying from a gathered bed into the barn button: a small portrait along an arc, then the button bounces.
  const flyers = [];
  function drawFlyers(now) {
    if (!flyers.length) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Into the Сборный пункт (the building on the field).
    const barnObj = state.objects.find((o) => o.kind === "armory"),
      [tx, ty] = barnObj ? toScreen(barnObj.x, barnObj.y - 120) : [W / 2, 0];
    for (let i = flyers.length - 1; i >= 0; i--) {
      const f = flyers[i],
        k = (now - f.t0) / 700;
      if (k < 0) continue;
      if (k >= 1) {
        flyers.splice(i, 1);
        continue;
      }
      const x = f.x + (tx - f.x) * k,
        y = f.y + (ty - f.y) * k - Math.sin(Math.PI * k) * 120,
        s = 44 * (1 - 0.4 * k);
      if (face[f.crop]) g.drawImage(face[f.crop], x - s / 2, y - s / 2, s, s);
    }
  }
  // "+2" rising over a gathered bed.
  const floaters = [];
  function drawFloaters(now) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i],
        k = (now - f.t0) / 900;
      if (k >= 1) {
        floaters.splice(i, 1);
        continue;
      }
      const [x, y] = toScreen(f.b.x, f.b.y - 80);
      g.globalAlpha = 1 - k;
      g.font = "900 22px system-ui";
      g.fillStyle = "#ffd56b";
      g.strokeStyle = "#2a1600";
      g.lineWidth = 4;
      g.strokeText(f.text, x - 14, y - 40 - k * 40);
      g.fillText(f.text, x - 14, y - 40 - k * 40);
      g.globalAlpha = 1;
    }
  }

  // ---------- The menu by the finger for actions on a held object ----------
  const menu = $("#menu");
  let SAFE = { t: 0, r: 0, b: 0, l: 0 };
  // The building whose name is shown just now, and till when.
  const nameOf = { o: null, until: 0 };
  function showMenu(sx, sy, html) {
    menu.innerHTML = html;
    menu.hidden = false;
    const r = menu.getBoundingClientRect(),
      clampX = (v) => Math.max(SAFE.l + 8, Math.min(W - SAFE.r - r.width - 8, v)),
      clampY = (v) => Math.max(SAFE.t + 50, Math.min(H - SAFE.b - r.height - 8, v));
    let x, y;
    // Above the finger, or below it — as long as it then fits whole without covering the place tapped.
    const above = sy - r.height - 40,
      below = sy + 40;
    if (above >= SAFE.t + 50) (x = clampX(sx - r.width / 2)), (y = above);
    else if (below + r.height <= H - SAFE.b - 8) (x = clampX(sx - r.width / 2)), (y = below);
    else {
      // A short field (a phone held sideways): beside the finger, on the side with more room, kept whole.
      x = sx > W / 2 ? clampX(sx - 40 - r.width) : clampX(sx + 40);
      y = clampY(sy - r.height / 2);
    }
    menu.style.left = x + "px";
    menu.style.top = y + "px";
  }
  function hideMenu() {
    menu.hidden = true;
    menu.classList.remove("holdmenu");
    holdObj = null;
  }
  menu.addEventListener("click", (e) => {
    const hb = e.target.closest("[data-hold]");
    if (hb) return holdAct(hb.dataset.hold, hb);
  });
  // A seed or basket can be dragged out of the card to act on several beds.
  let cardBed = null;
  let sheetPressedButton = null;
  $("#sheet").addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    const button = e.target.closest("[data-do]");
    sheetPressedButton = button;
    if (!button?.matches('[data-do="bed-sow"],[data-do="bed-gather"]') || button.disabled || !cardBed || tool) return;
    e.preventDefault();
    const crop = button.dataset.arg;
    let kind = "sickle";
    if (crop) kind = "seed";
    const { x, y } = local(e);
    tool = { kind, crop, bed: cardBed, id: e.pointerId, done: 0, x, y, x0: x, y0: y };
    close();
  });
  addEventListener("pointermove", (e) => {
    if (!tool || e.pointerId !== tool.id) return;
    ({ x: tool.x, y: tool.y } = local(e));
    // Sweeping over beds starts only once the finger has really moved: a trembling finger on the button does the bed
    // the menu was opened for, not the one that happens to lie under the menu.
    if (!tool.sweeping && Math.hypot(tool.x - tool.x0, tool.y - tool.y0) < 14) return;
    tool.sweeping = true;
    const b = bedUnder(tool.x, tool.y);
    if (!b) return;
    if (tool.kind === "seed" ? sow(b, tool.crop) : gather(b)) tool.done++;
    if (tool.kind === "seed" && !(state.seeds[tool.crop] > 0)) say(`Семена закончились: ${CROPS[tool.crop].name.toLowerCase()}.`);
  });
  addEventListener("pointerup", (e) => {
    if (!tool || e.pointerId !== tool.id) return;
    if (!tool.done && state.objects.includes(tool.bed)) {
      if (tool.kind === "seed") sow(tool.bed, tool.crop);
      else gather(tool.bed);
    }
    tool = null;
    save();
  });
  // Taken away by the system (a Telegram swipe, a call): the seed or basket is let go, the map answers again.
  addEventListener("pointercancel", (e) => {
    if (!tool || e.pointerId !== tool.id) return;
    tool = null;
    save();
  });

  // ---------- Touch on the map ----------
  // A pointer's place on the canvas.
  function local(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  const pointers = new Map();
  let drag = null; // { kind: "pan" | "ghost" | "catalog" }
  let pinch = null;
  let press = null, // a long press on an object picks it up to move it
    pressAt = null; // where and when that press began: a ring fills round the finger till it takes
  function cancelPress() {
    clearTimeout(press);
    pressAt = null;
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (tool) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    hideMenu();
    const p = local(e);
    if (ghost?.catalog) $("#placementChecks").hidden = true;
    pointers.set(e.pointerId, { ...p, x0: p.x, y0: p.y, t0: performance.now() });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: cam.zoom };
      drag = null;
      cancelPress();
      return;
    }
    const [wx, wy] = toWorld(p.x, p.y);
    if (ghost?.catalog) {
      const [left, top, width, height] = drawBox(ghost);
      if (wx >= left && wx <= left + width && wy >= top && wy <= top + height) {
        drag = { kind: "catalog", id: e.pointerId, dx: ghost.x - wx, dy: ghost.y - wy, edgeX: 0, edgeY: 0 };
        return;
      }
    } else if (ghost && !ghost.back) {
      const [l, t, r, b] = footOf(ghost, 40);
      // A finger on the object being placed drags it; elsewhere it moves the map.
      if (wx > l && wx < r && wy > t - 120 && wy < b) return (drag = { kind: "ghost", dx: ghost.x - wx, dy: ghost.y - wy });
    }
    cancelPress();
    drag = { kind: "pan", cx: cam.x, cy: cam.y };
    const o = !ghost && objectAt(p.x, p.y);
    if (o && !selectedFertilizer) (press = setTimeout(() => pickUp(o), 550)), (pressAt = { x: p.x, y: p.y, t0: performance.now() });
  });
  // The building under the mouse (no button pressed) shows its name.
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || e.buttons) return;
    const p = local(e),
      o = objectAt(p.x, p.y);
    hoverW = walkerAt(p.x, p.y);
    if (o && KINDS[o.kind].fixed && o.kind !== "bed") (nameOf.o = o), (nameOf.until = performance.now() + 600);
    canvas.style.cursor = "";
    if (harvestBadgeUnder(p.x, p.y) || (o && KINDS[o.kind].opens)) canvas.style.cursor = "pointer";
  });
  canvas.addEventListener("pointermove", (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const { x: previousX, y: previousY } = p;
    ({ x: p.x, y: p.y } = local(e));
    if (Math.hypot(p.x - p.x0, p.y - p.y0) > 10) cancelPress();
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      cam.zoom = (pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d;
      clampCam();
    } else if (drag?.kind === "pan") {
      cam.x = drag.cx - (p.x - p.x0) / cam.zoom;
      cam.y = drag.cy - (p.y - p.y0) / cam.zoom;
      clampCam();
    } else if (drag?.kind === "catalog") {
      if (p.x !== previousX) drag.edgeX = Math.sign(p.x - previousX);
      if (p.y !== previousY) drag.edgeY = Math.sign(p.y - previousY);
      aimCatalogPlacement(p.x, p.y, drag.dx, drag.dy);
    } else if (drag?.kind === "ghost") {
      const [wx, wy] = toWorld(p.x, p.y);
      // Snapped to 10 px, so rows line up easily.
      ghost.x = Math.round((wx + drag.dx) / 10) * 10;
      ghost.y = Math.round((wy + drag.dy) / 10) * 10;
    }
  });
  const up = (e, cancelled = false) => {
    cancelPress();
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!p) return;
    const tap = Math.hypot(p.x - p.x0, p.y - p.y0) < 10 && performance.now() - p.t0 < 500;
    if (ghost?.catalog && !pointers.size) {
      if (!cancelled && (drag?.kind === "catalog" || (tap && drag?.kind === "pan"))) {
        const spot = local(e);
        aimCatalogPlacement(spot.x, spot.y, drag.dx, drag.dy);
      }
      showPlacementChecks();
    } else if (tap && !cancelled && drag?.kind !== "ghost" && !pointers.size) onTap(p.x, p.y);
    if (!pointers.size && drag?.kind === "ghost" && ghost?.hold && !ghost.back) dropMoved();
    if (!pointers.size) {
      drag = null;
      if (selectedFertilizer) updateFertilizerPreview();
    }
  };
  canvas.addEventListener("pointerup", up);
  // A touch taken away by the system is no tap.
  canvas.addEventListener("pointercancel", (e) => up(e, true));
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      cam.zoom *= e.deltaY < 0 ? 1.1 : 1 / 1.1;
      clampCam();
    },
    { passive: false },
  );
  function onTap(sx, sy) {
    // An object picked up from the hold menu: a tap off it puts it back as it was.
    if (ghost?.hold) return ghost.back || endPlacing();
    if (ghost) {
      // A tap on the ground moves the object being placed there.
      const [wx, wy] = toWorld(sx, sy);
      ghost.x = Math.round(wx / 10) * 10;
      ghost.y = Math.round(wy / 10) * 10;
      return;
    }
    if (selectedFertilizer) {
      const target = fertilizerTarget(selectedFertilizer, sx, sy);
      if (applyGardenFertilizer(target, selectedFertilizer)) selectFertilizer(null);
      else cancelFertilizerSelection();
      return;
    }
    const harvestBadge = harvestBadgeUnder(sx, sy);
    if (harvestBadge) {
      const { bed, greenhouse } = harvestBadge;
      if (greenhouse && (!state.objects.includes(greenhouse) || building(greenhouse))) return;
      if (gather(bed, !greenhouse)) save();
      return;
    }
    const pest = pestUnder(sx, sy);
    if (pest) return hitPest(pest);
    const dry = dropUnder(sx, sy);
    if (dry && water(dry)) {
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light");
      floaters.push({ b: dry, text: "💧", t0: performance.now() });
      save();
      return say("Полито: грядка растёт быстрее.");
    }
    // The bed or its growth indicator opens the card.
    const o = objectAt(sx, sy);
    let b = badgeUnder(sx, sy) || bedUnder(sx, sy);
    if (!b && o?.kind === "bed") b = o;
    if (b) {
      if (withered(b)) return Object.assign(b, { crop: null, n: 0, wet: false, spent: true }), save(), say("Засохшее растение убрано. В лунку можно посадить новое — или нажмите на неё, чтобы убрать.");
      cardBed = b;
      return open(bedCard);
    }
    const opens = o && KINDS[o.kind].opens;
    if (!o) {
      const walker = walkerAt(sx, sy);
      if (walker) {
        hoverW = walker;
        setTimeout(() => { if (hoverW === walker) hoverW = null; }, 3000);
        return say(walkerText(walker));
      }
    }
    if (o && KINDS[o.kind].tree) return tapTree(o);
    // A building's own window shows what it does on top (see show()).
    if (opens === "shop") return toggleDrawer(true, "build");
    if (opens === "barracks") return open(barracksCard);
    if (opens === "bazaar") return goToBazaar();
    if (opens === "lab") return open(labCard);
    if (opens === "level-tasks") return open(levelTaskBoard);
    if (opens === "greenhouse" && !building(o)) {
      greenObj = o;
      return open(greenhouseCard);
    }
    // Any other building: its card — what it does, in plain words.
    if (o && ABOUT[o.kind]) return (infoObj = o), open(infoCard);
    if (o) say(`${KINDS[o.kind].name}. ${KINDS[o.kind].fixed ? "Подержите палец, чтобы снести." : "Подержите палец, чтобы передвинуть."}`);
  }
  // A long press on an object opens a small menu of icons beside it: decor — «Передвинуть» and «Продать за N»; a bed
  // or a building is not moved — «Снести» (half its price back). Selling and razing ask once more: the first tap turns
  // the button into «Точно?», the second does it. A tap anywhere else closes the menu and nothing happens.
  let holdObj = null;
  let holdOpenedAt = 0;
  // Always there, by the Сборный пункт: neither bought, sold, razed nor moved (the task board — Vlad, 27.11.2026).
  const CORE = ["armory", "order-board", "market-tent"];
  const backPrice = (o) => Math.floor((KINDS[o.kind].price || 0) / 2);
  function pickUp(o) {
    const touch = pressAt;
    pressAt = null;
    if (!touch || pointers.size !== 1) return;
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");
    showHoldMenu(o, touch.x, touch.y);
  }
  function showHoldMenu(o, x, y) {
    const k = KINDS[o.kind];
    if (o.kind === "bed" && o.crop) return say("На грядке растёт урожай: соберите его, потом грядку можно снести.");
    holdObj = o;
    holdOpenedAt = performance.now();
    const btn = (id, icon, text) => `<button data-hold="${id}"><i>${icon}</i><small>${text}</small></button>`;
    let actions;
    if (CORE.includes(o.kind)) actions = `<p>${k.name} — основная постройка: её нельзя снести.</p>`;
    else if (k.fixed) actions = btn("raze", "🔨", `Снести · +${backPrice(o)}`);
    else {
      actions = btn("move", "✋", "Передвинуть");
      if (!k.unique) actions += btn("sell", "💰", `Продать · +${backPrice(o)}`);
    }
    showMenu(x, y, `<div class="hold">${actions}</div>`);
    menu.classList.add("holdmenu");
    if (["crates-barrels", "hay-sacks"].includes(o.kind)) finishGardenTour("prepare");
  }
  // Gone from the garden: a part of its price back; the helpers forget it.
  function removeObject(o) {
    state.objects.splice(state.objects.indexOf(o), 1);
    state.gold += backPrice(o);
    for (const w of walkers) (w.jobs = w.jobs.filter((j) => j !== o)), w.doing === o && (w.doing = null), (w.aim = null);
    save();
    renderDrawer();
  }
  function holdAct(what, b) {
    const o = holdObj;
    if (!o || !state.objects.includes(o)) return hideMenu();
    if (pointers.size || performance.now() - holdOpenedAt < 300) return;
    if (what === "move") {
      hideMenu();
      // In hand: drag it with a finger (green where it fits, red where not) and let go — it stays where it fits, or
      // goes back to its place.
      ghost = { kind: o.kind, x: o.x, y: o.y, moving: o, hold: true };
      placeBar("hold");
      return;
    }
    if (!b.classList.contains("sure")) {
      b.classList.add("sure");
      b.querySelector("small").textContent = `Точно? +${backPrice(o)}`;
      return;
    }
    hideMenu();
    removeObject(o);
    say(`${what === "raze" ? "Снесено" : "Продано"}: ${KINDS[o.kind].name.toLowerCase()} · +${backPrice(o)}`);
  }
  // Let go of an object being moved: where it fits it stays (saved at once); where not it slides back to its place.
  function dropMoved() {
    const o = ghost?.moving;
    if (!o) return;
    if (fits(o, ghost.x, ghost.y)) {
      Object.assign(o, { x: ghost.x, y: ghost.y });
      save();
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("light");
      return endPlacing();
    }
    say("Здесь тесно: вокруг нужен проход.");
    ghost.back = { t0: performance.now(), x: ghost.x, y: ghost.y };
  }

  // ---------- Level, tasks, the army ----------
  // Experience for sowing and gathering; each level asks for more and pays some gold.
  // Experience for everything done in the garden (sowing, gathering, fighters made, orders); each level gives gold,
  // every second one a free bed, and opens buildings (decided 15.11.2026, as in Family Farm). The level never falls.
  const needFor = (level) => 40 + level * 30;
  // A level's tasks (Vlad, 27.11.2026): to go on to the next level, the experience bar full is not enough — every
  // task of the level must be done. Kinds:
  //   build: K     — have a K (built, not still a construction site);
  //   up: K        — have a K or a higher step of its chain (an upgrade);
  //   beds: N      — N sown beds at once;
  //   orders: N    — N orders done at this level;
  //   harvest: N   — N fighters gathered at this level.
  // Built or upgraded already — the task is done at once. The table is docs/Задачи по уровням.md, to tune.
  const LEVEL_TASKS = {
    1: [{sow: 15}, {harvest: 40}, {harvest: 7, crop: "tomato"}, {beds: 7}, {battles: 3}, {wins: 1}, {sell: 3}, {buy: 2}],
    2: [{build: "fruit-nursery"}, {build: "chicken-coop"}, {build: "well"}, {sow: 25}, {harvest: 70}, {harvest: 10, crop: "carrot"}, {beds: 8}, {battles: 4}, {wins: 2}, {sell: 4}, {buy: 3}],
    3: [{build: "dog-kennel"}, {build: "beehive"}, {up: "fruit-garden"}, {sow: 25}, {harvest: 80}, {harvest: 15, crop: "potato"}, {beds: 9}, {battles: 4}, {wins: 2}, {sell: 4}, {buy: 3}],
    4: [{build: "duck-pond"}, {build: "windmill"}, {build: "greenhouse"}, {sow: 30}, {harvest: 90}, {harvest: 15, crop: "onion"}, {beds: 10}, {battles: 4}, {wins: 2}, {sell: 4}, {buy: 3}],
    5: [{up: "well-pump"}, {build: "gardener-hut"}, {build: "compost-pit", n: 2}, {sow: 30}, {harvest: 95}, {harvest: 15, crop: "corn"}, {beds: 11}, {battles: 4}, {wins: 2}, {sell: 4}, {buy: 3}],
    6: [{up: "poultry-house"}, {up: "compost-yard"}, {up: "wind-rattle"}, {sow: 40}, {harvest: 110}, {harvest: 20, crop: "pepper"}, {beds: 12}, {battles: 4}, {wins: 2}, {sell: 5}, {buy: 3}],
    7: [{up: "kennel-yard"}, {build: "solar-station"}, {up: "apiary"}, {sow: 45}, {harvest: 130}, {harvest: 20, crop: "tomato"}, {beds: 13}, {battles: 5}, {wins: 2}, {sell: 5}, {buy: 3}],
    8: [{up: "duck-farm"}, {up: "water-tower"}, {build: "workshop"}, {sow: 50}, {harvest: 150}, {harvest: 25, crop: "carrot"}, {beds: 14}, {battles: 5}, {wins: 3}, {sell: 5}, {buy: 4}],
    9: [{up: "falcon-yard"}, {build: "gnome-house"}, {build: "tool-shed"}, {sow: 60}, {harvest: 180}, {harvest: 30, crop: "potato"}, {beds: 15}, {battles: 6}, {wins: 3}, {sell: 6}, {buy: 4}],
    10: [{up: "poultry-farm"}, {build: "biogas"}, {up: "fertilizer-shop"}, {sow: 65}, {harvest: 200}, {harvest: 35, crop: "onion"}, {beds: 16}, {battles: 6}, {wins: 3}, {sell: 6}, {buy: 4}],
    11: [{up: "dog-training"}, {up: "greenhouse-heated"}, {build: "breeding-station"}, {sow: 75}, {harvest: 220}, {harvest: 40, crop: "corn"}, {beds: 17}, {battles: 6}, {wins: 3}, {sell: 7}, {buy: 4}],
    12: [{up: "apiary-large"}, {up: "drip-irrigation"}, {sow: 80}, {harvest: 240}, {harvest: 40, crop: "pepper"}, {beds: 18}, {battles: 6}, {wins: 3}, {sell: 7}, {buy: 5}],
    13: [{up: "orangery"}, {up: "agro-workshop"}, {build: "gnome-village"}, {sow: 90}, {harvest: 270}, {harvest: 45, crop: "tomato"}, {beds: 19}, {battles: 7}, {wins: 3}, {sell: 7}, {buy: 5}],
    14: [{up: "machine-station"}, {build: "genetic-lab"}, {sow: 100}, {harvest: 290}, {harvest: 50, crop: "carrot"}, {beds: 20}, {battles: 7}, {wins: 4}, {sell: 8}, {buy: 5}, {pests: 4}],
    15: [{build: "windmill", n: 2}, {sow: 110}, {harvest: 320}, {harvest: 55, crop: "potato"}, {beds: 21}, {battles: 7}, {wins: 4}, {sell: 8}, {buy: 5}, {pests: 4}, {fert: 4}],
    16: [{build: "well", n: 2}, {sow: 120}, {harvest: 360}, {harvest: 60, crop: "onion"}, {beds: 22}, {battles: 8}, {wins: 4}, {sell: 8}, {buy: 6}, {pests: 4}, {fert: 4}],
    17: [{build: "compost-pit", n: 2}, {sow: 130}, {harvest: 390}, {harvest: 65, crop: "corn"}, {beds: 23}, {battles: 8}, {wins: 4}, {sell: 9}, {buy: 6}, {pests: 4}, {fert: 4}],
    18: [{build: "beehive", n: 2}, {sow: 140}, {harvest: 420}, {harvest: 75, crop: "pepper"}, {beds: 24}, {battles: 8}, {wins: 4}, {sell: 9}, {buy: 6}, {pests: 4}, {fert: 4}],
    19: [{build: "solar-station", n: 2}, {sow: 150}, {harvest: 460}, {harvest: 80, crop: "tomato"}, {beds: 25}, {battles: 9}, {wins: 4}, {sell: 9}, {buy: 6}, {pests: 5}, {fert: 5}],
    20: [{build: "chicken-coop", n: 2}, {sow: 160}, {harvest: 490}, {harvest: 85, crop: "carrot"}, {beds: 26}, {battles: 9}, {wins: 4}, {sell: 10}, {buy: 6}, {pests: 5}, {fert: 5}],
    21: [{build: "dog-kennel", n: 2}, {sow: 170}, {harvest: 520}, {harvest: 90, crop: "potato"}, {beds: 27}, {battles: 9}, {wins: 5}, {sell: 10}, {buy: 7}, {pests: 5}, {fert: 5}],
    22: [{build: "duck-pond", n: 2}, {sow: 190}, {harvest: 560}, {harvest: 95, crop: "onion"}, {beds: 28}, {battles: 10}, {wins: 5}, {sell: 10}, {buy: 7}, {pests: 5}, {fert: 5}],
    23: [{build: "windmill", n: 3}, {sow: 200}, {harvest: 610}, {harvest: 110, crop: "corn"}, {beds: 29}, {battles: 10}, {wins: 5}, {sell: 10}, {buy: 7}, {pests: 5}, {fert: 5}],
    24: [{build: "well", n: 3}, {sow: 220}, {harvest: 650}, {harvest: 110, crop: "pepper"}, {beds: 30}, {battles: 10}, {wins: 5}, {sell: 10}, {buy: 7}, {pests: 6}, {fert: 6}],
    25: [{build: "compost-pit", n: 3}, {sow: 230}, {harvest: 690}, {harvest: 120, crop: "tomato"}, {beds: 31}, {battles: 10}, {wins: 5}, {sell: 10}, {buy: 8}, {pests: 6}, {fert: 6}],
    26: [{build: "beehive", n: 3}, {sow: 240}, {harvest: 730}, {harvest: 130, crop: "carrot"}, {beds: 32}, {battles: 10}, {wins: 5}, {sell: 10}, {buy: 8}, {pests: 6}, {fert: 6}],
    27: [{build: "solar-station", n: 3}, {sow: 260}, {harvest: 780}, {harvest: 130, crop: "potato"}, {beds: 33}, {battles: 10}, {wins: 6}, {sell: 10}, {buy: 8}, {pests: 6}, {fert: 6}],
    28: [{build: "chicken-coop", n: 3}, {sow: 270}, {harvest: 820}, {harvest: 140, crop: "onion"}, {beds: 34}, {battles: 10}, {wins: 6}, {sell: 10}, {buy: 8}, {pests: 6}, {fert: 6}],
    29: [{build: "dog-kennel", n: 3}, {sow: 290}, {harvest: 860}, {harvest: 150, crop: "corn"}, {beds: 35}, {battles: 10}, {wins: 6}, {sell: 15}, {buy: 8}, {pests: 6}, {fert: 6}],
    30: [{build: "duck-pond", n: 3}, {sow: 310}, {harvest: 930}, {harvest: 160, crop: "pepper"}, {beds: 36}, {battles: 10}, {wins: 6}, {sell: 15}, {buy: 9}, {pests: 7}, {fert: 7}],
    31: [{build: "windmill", n: 4}, {sow: 330}, {harvest: 980}, {harvest: 170, crop: "tomato"}, {battles: 15}, {wins: 6}, {sell: 15}, {buy: 9}, {pests: 7}, {fert: 7}],
    32: [{build: "well", n: 4}, {sow: 340}, {harvest: 1030}, {harvest: 180, crop: "carrot"}, {battles: 15}, {wins: 6}, {sell: 15}, {buy: 9}, {pests: 7}, {fert: 7}],
    33: [{build: "compost-pit", n: 4}, {sow: 360}, {harvest: 1080}, {harvest: 180, crop: "potato"}, {battles: 15}, {wins: 7}, {sell: 15}, {buy: 9}, {pests: 7}, {fert: 7}],
    34: [{build: "beehive", n: 4}, {sow: 380}, {harvest: 1130}, {harvest: 190, crop: "onion"}, {battles: 15}, {wins: 7}, {sell: 15}, {buy: 10}, {pests: 7}, {fert: 7}],
    35: [{build: "solar-station", n: 4}, {sow: 380}, {harvest: 1150}, {harvest: 200, crop: "corn"}, {battles: 15}, {wins: 7}, {sell: 15}, {buy: 10}, {pests: 7}, {fert: 7}],
    36: [{build: "chicken-coop", n: 4}, {sow: 390}, {harvest: 1180}, {harvest: 200, crop: "pepper"}, {battles: 15}, {wins: 7}, {sell: 15}, {buy: 10}, {pests: 8}, {fert: 8}],
    37: [{build: "dog-kennel", n: 4}, {sow: 410}, {harvest: 1220}, {harvest: 210, crop: "tomato"}, {battles: 15}, {wins: 7}, {sell: 15}, {buy: 10}, {pests: 8}, {fert: 8}],
    38: [{build: "duck-pond", n: 4}, {sow: 420}, {harvest: 1250}, {harvest: 210, crop: "carrot"}, {battles: 15}, {wins: 7}, {sell: 15}, {buy: 10}, {pests: 8}, {fert: 8}],
    39: [{build: "windmill", n: 5}, {sow: 420}, {harvest: 1270}, {harvest: 220, crop: "potato"}, {battles: 15}, {wins: 8}, {sell: 15}, {buy: 10}, {pests: 8}, {fert: 8}],
    40: [{build: "well", n: 5}, {sow: 430}, {harvest: 1290}, {harvest: 220, crop: "onion"}, {battles: 15}, {wins: 8}, {sell: 15}, {buy: 10}, {pests: 8}, {fert: 8}],
  };
  // What was done at this level (counted from its start; the battle page adds battles and wins to the save).
  const lvl = () => {
    state.lvlDone ||= {};
    for (const k of ["harvest", "sow", "battles", "wins", "sell", "buy", "pests", "fert", "study"]) state.lvlDone[k] ||= 0;
    state.lvlDone.crops ||= {};
    return state.lvlDone;
  };
  const bump = (k, n = 1) => (lvl()[k] += n);
  // Has the garden a K, or (for an upgrade) K or any higher step of K's chain — a finished one.
  function hasBuilt(kind, orHigher) {
    const a = ABOUT[kind];
    return state.objects.some((o) => {
      if (building(o)) return false;
      if (o.kind === kind) return true;
      const b = ABOUT[o.kind];
      return orHigher && a && b && a[2] && b[2] === a[2] && b[3] > a[3];
    });
  }
  // One task: its text, how far it is, whether done, and the building to show in the shop.
  function taskOf(t) {
    const L = lvl(),
      sown = Math.max(L.sownAtOnce || 0, beds().filter((b) => b.crop).length),
      count = (n, need) => ({ current: Math.min(n, need), total: need, done: n >= need });
    if (t.build && t.n) {
      const a = ABOUT[t.build],
        have = state.objects.filter((o) => !building(o) && (o.kind === t.build || (a?.[2] && ABOUT[o.kind]?.[2] === a[2] && ABOUT[o.kind][3] >= a[3]))).length;
      return { text: `Постройте: ${KINDS[t.build].name}`, ...count(have, t.n), kind: t.build };
    }
    if (t.build) return { text: `Постройте: ${KINDS[t.build].name}`, done: hasBuilt(t.build, true), kind: t.build };
    if (t.up) {
      let instruction = "Получите";
      if (UPGRADE_SOURCE.has(t.up)) instruction = "Улучшите до";
      return { text: `${instruction}: ${KINDS[t.up].name}`, done: hasBuilt(t.up, true), kind: t.up };
    }
    if (t.beds) return { text: `Засейте грядок одновременно`, ...count(sown, t.beds) };
    if (t.harvest && t.crop) return { text: `Соберите бойцов: ${CROPS[t.crop].name.toLowerCase()}`, ...count(L.crops[t.crop] || 0, t.harvest) };
    if (t.harvest) return { text: `Соберите бойцов`, ...count(L.harvest, t.harvest) };
    if (t.sow) return { text: `Посадите на грядки`, ...count(L.sow, t.sow) };
    if (t.battles) return { text: `Сыграйте боёв`, ...count(L.battles, t.battles) };
    if (t.wins) return { text: `Победите в боях`, ...count(L.wins, t.wins) };
    if (t.sell) return { text: "Продайте бойцов на рынке", ...count(L.sell, t.sell), go: "tosell" };
    if (t.buy) return { text: "Купите товары на рынке", ...count(L.buy, t.buy) };
    if (t.pests) return { text: `Прогоните вредителей`, ...count(L.pests, t.pests) };
    if (t.fert) return { text: `Удобрите грядки`, ...count(L.fert, t.fert) };
    if (t.study) return { text: `Изучите культуру в Лаборатории`, ...count(L.study, t.study), kind: "laboratory" };
    return { text: "", done: true };
  }
  const levelTasks = () => (LEVEL_TASKS[state.level] || []).map(taskOf);
  const tasksDone = () => TEST || levelTasks().every((t) => t.done);
  function gain(xp) {
    state.xp += xp;
    levelCheck();
  }
  // The bar full and every task of the level done: the next level (the tasks' counts begin again).
  function levelCheck() {
    const progress = lvl();
    progress.sownAtOnce = Math.max(progress.sownAtOnce || 0, beds().filter((bed) => bed.crop).length);
    while (state.xp >= needFor(state.level) && tasksDone()) {
      state.xp -= needFor(state.level);
      state.level++;
      state.lvlDone = null;
      levelUp(state.level);
    }
    if (state.xp >= needFor(state.level) && !state.toldTasks) {
      state.toldTasks = state.level;
      say("Опыт набран — осталось выполнить задачи уровня на Доске задач.");
    }
    if (state.toldTasks && state.toldTasks !== state.level) state.toldTasks = 0;
  }
  function levelUp(level) {
    const gold = 500;
    const beds = 2;
    const seeds = 3;
    state.gold += gold;
    state.freeBeds += beds;
    const gifts = [
      { art: '<img src="/assets/garden/garden-reward-gold.png" alt="">', text: `+${gold} золота` },
      { art: '<img src="/assets/garden/garden-reward-beds.png" alt="">', text: `+${beds} бесплатные грядки` },
    ];
    const crops = Object.keys(CROPS).filter((id) => opened(id) && !CROPS[id].tree);
    const [seed] = crops.sort((a, b) => (state.seeds[a] || 0) - (state.seeds[b] || 0));
    if (seed) {
      state.seeds[seed] = (state.seeds[seed] || 0) + seeds;
      let seedArt = "bazaar-seed-sack.webp";
      let seedLabel = `(${CROPS[seed].name.toLowerCase()})`;
      if (seed === "beet") {
        seedArt = "garden-reward-beet.png";
        seedLabel = "свёклы";
      }
      gifts.push({ art: `<img class="level-up-seed-art" src="/assets/garden/${seedArt}" alt="">`, text: `+${seeds} семени ${seedLabel}` });
    }
    const unlocked = Object.values(KINDS).filter((kind) => kind.level === level);
    if (level >= 2) placeOrderBoard();
    renderDrawer();
    window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.("success");
    // Show the level card after the action that awarded experience updates its own window.
    setTimeout(() => {
      if (inBazaar) return;
      levelRewards.push(() => showLevelUpCard(level, gifts, unlocked));
      showNextLevelReward();
    }, 60);
  }
  function showLevelUpCard(level, gifts, unlocked) {
    const rewards = gifts.map(({ art, text }) => `<li>${art}<b>${text}</b></li>`).join("");
    let buildings = "";
    if (unlocked.length) {
      const items = unlocked.map((kind) => {
        let art = "";
        if (kind.pic) art = objectPicture(kind.pic);
        return `<li>${art}<b>${kind.name}</b></li>`;
      }).join("");
      let scrollFocus = "";
      if (unlocked.length > 2) scrollFocus = ' tabindex="0"';
      buildings = `<section class="level-up-unlocks" aria-labelledby="levelUpUnlocks">
        <h4 id="levelUpUnlocks" class="level-up-section-title"><span>Открыто</span></h4>
        <ul class="level-up-buildings" aria-labelledby="levelUpUnlocks"${scrollFocus}>${items}</ul>
      </section>`;
    }
    const emblem = `<div class="level-up-emblem" aria-hidden="true"><img src="/assets/garden/garden-level-emblem.png" alt=""><b>${level}</b></div>`;
    show(`<h3 id="gardenObjectTitle" class="level-up-title" tabindex="-1">Уровень огорода ${level}</h3>
      <section aria-labelledby="levelUpRewards">
        <h4 id="levelUpRewards" class="level-up-section-title"><span>Награды</span></h4>
        <ul class="level-up-rewards">${rewards}</ul>
      </section>${buildings}`, "gardenObjectTitle", "level-up-card", emblem,
    '<footer class="object-card-actions level-up-actions"><button class="gb-primary" type="button" data-do="close">Продолжить</button></footer>');
  }
  // What a bed costs now: free while a level's gift lasts, else 500 and 100 more for each bed bought before.
  // TEST: the buildings cost nothing (to set out and look at); for real, each its one price.
  const priceOf = (kind) => (TEST && TEST_KINDS.includes(kind) ? 0 : priceOf0(kind));
  const priceOf0 = (kind) => (kind === "bed" ? (state.freeBeds > 0 ? 0 : 500 + 100 * (state.bedsBought || 0)) : KINDS[kind].price);
  function paidFor(kind) {
    if (kind !== "bed") return;
    if (state.freeBeds > 0) state.freeBeds--;
    else state.bedsBought = (state.bedsBought || 0) + 1;
  }
  // The army: every fighter in the barracks; a squad of six can go to battle. A tap on it opens the barracks.
  $(".army").onclick = () => open(barracksCard);
  // Each ready bed, greenhouse slot, or fruit tree counts as one harvest ready to collect.
  function readyHarvests() {
    let total = 0;
    for (const object of state.objects) {
      const kind = KINDS[object.kind];
      if (!kind) continue;
      if (kind.tree) {
        if (!withered(object) && treeRipe(object)) total++;
      } else if (kind.slots) {
        for (const slot of object.slots || []) {
          if (ripe(slot)) total++;
        }
      } else if (object.kind === "bed" && ripe(object)) total++;
    }
    return total;
  }
  function renderArmy() {
    const n = Object.values(state.barn).reduce((a, b) => a + b, 0);
    const count = $("#army");
    const total = String(n);
    if (count.textContent !== total) {
      count.textContent = total;
      count.parentElement.setAttribute("aria-label", `Сборный пункт, бойцов: ${total}`);
    }
    $("#fight").classList.toggle("ready", n >= 6);
  }
  // With fewer than six in the barn there is no squad: the battle is not opened.
  $("#fight").addEventListener("click", (e) => {
    const n = Object.values(state.barn).reduce((a, b) => a + b, 0);
    if (n >= 6) {
      finishGardenTour("battle");
      state.tut = 0;
      save();
      return;
    }
    e.preventDefault();
    say(`Для боя нужно 6 бойцов, в Сборном пункте ${n}. Бойцы из собранного урожая попадут в Сборный пункт.`);
  });

  // ---------- Panels ----------
  let panel = null;
  let openedAt = 0;
  let bedStatusTimer;
  let sheetOpener = null;
  let suspendedSheet = null;
  const levelRewards = [];
  const sheetNotice = document.createElement("div");
  sheetNotice.className = "garden-notices";
  sheetNotice.innerHTML = '<p class="garden-notice" role="alert"></p><p class="garden-notice" role="status"></p>';
  function showNextLevelReward() {
    if (!levelRewards.length || suspendedSheet || catalogDetails.open) return;
    const sheet = $("#sheet");
    const scrollers = sheet.querySelectorAll(".object-card-scroll, .lab-scroll, .barracks-roster");
    suspendedSheet = { panel, focus: document.activeElement, content: [...sheet.childNodes],
      positions: [...scrollers].map((node) => node.scrollTop) };
    open(levelRewards.shift(), true);
  }
  function continueAfterReward() {
    if (levelRewards.length) return open(levelRewards.shift(), true);
    const previous = suspendedSheet;
    suspendedSheet = null;
    const sheet = $("#sheet");
    const obsolete = (previous.panel === infoCard && !state.objects.includes(infoObj)) ||
      (previous.panel === bedCard && !state.objects.includes(cardBed)) ||
      (previous.panel === greenhouseCard && !state.objects.includes(greenObj));
    if (!previous.panel || obsolete) {
      close();
      if (!obsolete) previous.focus?.focus({ preventScroll: true });
      return;
    }
    panel = previous.panel;
    sheet.replaceChildren(...previous.content);
    const focusables = [...sheet.querySelectorAll("button, [tabindex], a[href]")];
    const focusIndex = focusables.indexOf(previous.focus);
    panel();
    sheet.querySelectorAll(".object-card-scroll, .lab-scroll, .barracks-roster").forEach((node, index) => {
      node.scrollTop = previous.positions[index] || 0;
    });
    const focus = sheet.querySelectorAll("button, [tabindex], a[href]")[focusIndex];
    (focus || sheet.querySelector("#gardenObjectTitle"))?.focus({ preventScroll: true });
  }
  function open(fn, reward = false) {
    openedAt = performance.now();
    sheetPressedButton = null;
    const sheet = $("#sheet");
    const scroller = sheet.querySelector(".lab-scroll") || sheet.querySelector(".object-card-scroll");
    if (panel !== fn && scroller) scroller.scrollTop = 0;
    if (sheet.hidden) sheetOpener = document.activeElement;
    panel = fn;
    sheet.hidden = false;
    if (!reward) {
      selectFertilizer(null);
      closeFertilizerPicker();
      setResourcesOpen();
      hideMenu();
    }
    setGardenBackgroundInert(true);
    fn();
    sheet.querySelector("#gardenObjectTitle")?.focus({ preventScroll: true });
  }
  function close() {
    clearTimeout(bedStatusTimer);
    panel = null;
    cardBed = null;
    $("#sheet").hidden = true;
    setGardenBackgroundInert(false);
    sheetOpener?.focus({ preventScroll: true });
    sheetOpener = null;
  }
  $("#sheet").addEventListener("click", (e) => {
    if (e.target === $("#sheet") && !suspendedSheet && panel !== awayCard && performance.now() - openedAt > 400) act("close");
  });
  const show_ = (card) => card();
  let infoObj = null;
  let upMove = null; // the building whose upgrade found no room (its card offers to carry it)
  // Does it stand over a neighbour (footprints overlap, the path between left out) — an older save's upgrade.
  const crowded = (o) =>
    !building(o) &&
    o.kind !== "bed" &&
    state.objects.some((q) => {
      if (q === o) return false;
      const a = footOf(o),
        b = footOf(q);
      return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    });
  function buildingDetails(kind, e) {
    const k = KINDS[kind];
    const nums = [];
    if (k.hens) nums.push(`Кур: ${k.hens}`);
    if (k.dogs) nums.push(`Собак: ${k.dogs}`);
    if (k.ducks) nums.push(`Уток: ${k.ducks}`);
    if (k.falcons) nums.push(`Соколов: ${k.falcons}`);

    if (k.slots) nums.push(`Грядок внутри: ${k.slots}`, `растёт быстрее в ${String(k.speed).replace(".", ",")} раза`);
    {
      const role = roleOfKind(kind);
      if (role && GNOME_SHEETS.includes(role)) nums.push(`Гном: ${GNOMES[role].name} — ${GNOMES[role].does}`);
    }
    const reach = (r) => {
      if (r >= 1e9) return "по всему огороду";
      return `на ${Math.round(r / 270)} грядки вокруг`;
    };
    const E0 = EFFECTS[kind] || {},
      gives = [E0.energy && `⚡${E0.energy}`, E0.water && `💧${E0.water}`, E0.fert && `♻️${E0.fert}`, E0.pollen && `🐝${E0.pollen}`].filter(Boolean),
      uses = [E0.power && `⚡${E0.power}`, E0.drink && `💧${E0.drink}`].filter(Boolean);
    if (gives.length) nums.push(`Даёт огороду: ${gives.join(", ")}`);
    if (uses.length) nums.push(`Тратит: ${uses.join(", ")}`);
    if (e.scare) nums.push(`Птицы не садятся на грядки ${reach(e.scare)}`);
    if (e.saplings) nums.push(`Саженец открытого дерева раз в ${e.saplings} мин, пока у вас меньше ${e.cap}`);
    if (e.work) nums.push(`Огородник и гномы работают быстрее в ${String(e.work).replace(".", ",")} раза`);
    if (e.gnomes) nums.push(`Гномы работают быстрее в ${String(e.gnomes).replace(".", ",")} раза`);
    if (e.mutate) nums.push(`Мутация (боец сверху) ${Math.round(e.mutate * 100)}% вместо 5% ${reach(e.reach)}`);
    return nums;
  }
  function buildingStatus(o) {
    if (!building(o)) return "";
    let status = "Начнёт работать по завершении.";
    if (o.upgradingFrom) status = `До завершения действует ступень «${KINDS[o.upgradingFrom].name}».`;
    return `<p><em>Идёт стройка: ещё ${clock(o.buildUntil - state.time)}. ${status}</em></p>`;
  }
  function objectCardHeader(titleId, title, picture, status) {
    return `<header class="object-card-header"><div class="object-card-art">${picture}</div>
      <div><h3 id="${titleId}" tabindex="-1">${title}</h3><p class="object-card-status">${status}</p></div></header>`;
  }
  function showObjectCard(title, picture, status, body, variant = "", footer = "") {
    show(objectCardHeader("gardenObjectTitle", title, picture, status) +
      `<div class="object-card-body">${body}</div>`, "gardenObjectTitle", variant, "", footer);
  }
  function objectPicture(name) {
    return `<img src="/assets/garden/obj/${name}.png?v=${ASSET_V}" alt="">`;
  }
  function bedGrowingStatus(bed) {
    const pest = pestOn(bed);
    if (pest) return `${PESTS[pest.kind].name} · рост остановлен`;
    return `До урожая ${clock(left(bed))}`;
  }
  function updateBedStatus(bed, wet) {
    if (panel !== bedCard || cardBed !== bed) return;
    if (!state.objects.includes(bed)) return close();
    if (!bed.crop || ripe(bed) || withered(bed) || bed.wet !== wet) return bedCard();
    const timer = $("#sheet .object-card-timer");
    const text = bedGrowingStatus(bed);
    if (timer.textContent !== text) timer.textContent = text;
    bedStatusTimer = setTimeout(() => updateBedStatus(bed, wet), 1000);
  }
  const BED_CARD_PLOTS = new Set(["carrot", "corn", "onion", "potato", "tomato"]);
  function bedCardPicture(bed) {
    if (!bed.crop) return objectPicture(picOf(bed));
    if (bed.pit) return objectPicture(`t-${bed.crop}-${treeStage(bed)}`);
    if (BED_CARD_PLOTS.has(bed.crop)) return `<img src="/assets/garden/plot-${bed.crop}.png" alt="">`;
    return `<div class="object-card-bed-art">${objectPicture(picOf(bed))}${faceImg(bed.crop)}</div>`;
  }
  function plantingDuration(ms) {
    const seconds = Math.max(0, Math.ceil(ms / 1000 / state.speed));
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    if (minutes >= 60 || !remainder) return catalogMinutes(minutes);
    if (!minutes) return `${remainder} с`;
    return `${minutes} мин ${remainder} с`;
  }
  function plantingPlotPicture(plot) {
    return `<span class="planting-plot-art">${bedCardPicture({ ...plot, kind: "bed" })}</span>`;
  }
  function plantingCheck(selected) {
    if (!selected) return "";
    return '<img class="planting-check" src="/assets/ui/dashboard/hub-ok.png" alt="">';
  }
  function seedPicker({ pit = false, slot = null, speed = 1 } = {}) {
    const tiles = Object.entries(CROPS).filter(([id, crop]) => opened(id) && Boolean(crop.tree) === pit).map(([id, crop]) => {
      const count = state.seeds[id] || 0;
      let action = "bed-sow";
      let value = id;
      if (slot !== null) {
        action = "gsow";
        value = `${slot}:${id}`;
      }
      let disabled = "";
      if (!count) disabled = "disabled";
      let fullTime = crop.grow * MINUTE;
      if (slot === null && state.tut && !pit) fullTime = QUICK;
      const duration = plantingDuration(fullTime / speed);
      let fighters = `${crop.yield} бойцов`;
      if (crop.yield === 1) fighters = `${crop.yield} боец`;
      if (crop.yield >= 2 && crop.yield <= 4) fighters = `${crop.yield} бойца`;
      if (pit) fighters = "1–4 бойца";
      return `<button type="button" class="garden-key seed" data-do="${action}" data-arg="${value}" ${disabled}
        aria-label="${crop.name}, в запасе ${count}, рост ${duration}, урожай ${fighters}">
        ${faceImg(id)}<b>${count}</b><strong>${crop.name}</strong><small>${duration}</small><small>${fighters}</small></button>`;
    });
    let title = "Семена";
    if (pit) title = "Саженцы";
    return `<h4 class="planting-section-title planting-seeds-title">${title}</h4><div class="seeds">${tiles.join("")}</div>`;
  }
  function bedCard() {
    clearTimeout(bedStatusTimer);
    const bed = cardBed;
    if (!bed || !state.objects.includes(bed)) return close();
    let title = "Грядка";
    let emptyStatus = "Свободна";
    let plant = "семена";
    let remove = "грядку";
    if (bed.pit) {
      title = "Лунка";
      emptyStatus = "Свободна для саженца";
      plant = "саженцы";
      remove = "лунку";
    }
    const picture = bedCardPicture(bed);
    if (!bed.crop) {
      showObjectCard(title, picture, emptyStatus, `<h4 class="planting-section-title">Место посадки</h4>
        <div class="planting-outdoor"><div>${plantingPlotPicture(bed)}${plantingCheck(true)}</div><p class="object-card-status">${emptyStatus}</p></div>
        ${seedPicker({ pit: Boolean(bed.pit) })}`, "planting-card",
        `<div class="object-card-actions"><button class="gb-primary" data-do="bed-bazaar">Купить ${plant} на рынке</button>
        <button class="gb-back" data-do="bed-clear">Убрать ${remove}</button></div>`);
      return;
    }
    const crop = CROPS[bed.crop].name;
    if (withered(bed)) {
      showObjectCard(title, picture, `${crop} · растение засохло`, '<div class="object-card-actions"><button class="gb-primary" data-do="bed-clear">Убрать растение</button></div>');
      return;
    }
    if (ripe(bed)) {
      showObjectCard(title, picture, `${crop} · урожай готов`, `<p>Урожай пополнит Сборный пункт. Проведите корзиной по готовым грядкам, чтобы собрать несколько сразу.</p>
        <div class="object-card-actions"><button class="gb-primary bed-gather" data-do="bed-gather"><img src="/assets/garden/icon-basket.png" alt="">Собрать урожай</button></div>`);
      return;
    }
    const stats = [];
    if (bed.wet) stats.push("Грядка полита");
    if (fertilityPenalty(bed, resources().fert)) stats.push("Мало плодородия: −1 боец, минимум 1");
    if (bed.boost) stats.push(`Удобрено: +${bed.boost} к урожаю`);
    if (bed.fast) stats.push(`Ускорение роста ×${growthFactorOf(bed)}`);
    let details = `<p class="object-card-timer">${bedGrowingStatus(bed)}</p>`;
    if (stats.length) details += `<ul class="object-card-facts">${stats.map((fact) => `<li>${fact}</li>`).join("")}</ul>`;
    if (!bed.boost || !bed.fast) details += "<p><small>Удобрения и ускорители доступны в меню слева.</small></p>";
    if (!bed.wet) details += '<div class="object-card-actions"><button class="gb-primary" data-do="bed-water">Полить</button></div>';
    showObjectCard(title, picture, `${crop} · растёт`, details);
    const wet = bed.wet;
    bedStatusTimer = setTimeout(() => updateBedStatus(bed, wet), 1000);
  }
  function actOnBed(what, crop) {
    const bed = cardBed;
    if (!bed || !state.objects.includes(bed)) return close();
    if (what === "bed-bazaar") return goToBazaar();
    if (what === "bed-water") {
      if (water(bed)) save();
      return bedCard();
    }
    if (what === "bed-sow" && !sow(bed, crop)) return bedCard();
    if (what === "bed-gather" && !gather(bed)) return bedCard();
    if (what === "bed-clear") {
      if (withered(bed)) Object.assign(bed, { crop: null, n: 0, wet: false, spent: true });
      else if (!bed.crop) state.objects.splice(state.objects.indexOf(bed), 1);
      else return bedCard();
      say("Убрано, место свободно.");
    }
    save();
    close();
  }
  function infoCard() {
    const o = infoObj;
    if (!o || !state.objects.includes(o)) return close();
    const k = KINDS[o.kind];
    const [text, , chain, step, steps] = ABOUT[o.kind];
    const e = fx(o);
    const nums = buildingDetails(o.kind, e);
    const resourceEffect = EFFECTS[o.kind] || {};
    const usesResources = ["energy", "water", "fert", "pollen", "power", "drink"].some((key) => resourceEffect[key]);
    const build = buildingStatus(o);
    const up = nextStep(o.kind);
    let upgrade = "";
    if (up && !build) {
      const cost = upgradeCost(o.kind, up);
      const power = EFFECTS[up]?.power;
      let requirement = "";
      if (power) requirement = ` · будет тратить ⚡${power}`;
      let button;
      if (!TEST && KINDS[up].level > state.level) button = `<button class="gb-primary" disabled>Улучшить — с ${KINDS[up].level} уровня</button>`;
      else if (state.gold < cost) button = `<button class="gb-primary" disabled>Улучшить — не хватает золота: нужно ${cost}</button>`;
      else button = '<button class="gb-primary" data-do="upgrade" aria-describedby="gardenUpgradeCost">Улучшить</button>';
      upgrade = `<p>Следующая ступень: <b>${KINDS[up].name}</b>${requirement}</p><p class="object-card-cost" id="gardenUpgradeCost">${priceTag(cost)} · стройка ${buildMin(up)} мин</p><div class="object-card-actions">${button}</div>`;
    } else if (!up && !build && UP_CHAINS.includes(chain)) {
      upgrade = `<p><small>Это высшая ступень цепочки «${chain}».</small></p>`;
    }
    if (up && upMove === o) upgrade += `<p><em>Не хватает места для «${KINDS[up].name}». Уберите мешающее рядом или перенесите на свободное место.</em></p><div class="object-card-actions"><button class="gb-back" data-do="upmove">Перенести и улучшить</button></div>`;
    const en = energy();
    let off = "";
    if (resourceEffect.power && !en.ok && !build) off = `<p><em>Не хватает энергии (${en.made} из ${en.used}): не работает. Поставьте ветряк, солнечную станцию или биогаз.</em></p>`;
    let balance = "";
    if (usesResources) {
      const res = resources();
      balance = `<p><small>Огород: ⚡ ${res.energy.made}/${res.energy.used} · 💧 ${res.water.made}/${res.water.used} · ♻️ ${res.fert.made}/${res.fert.used} · 🐝 ${res.pollen.made}/${res.pollen.used} (даётся / нужно)</small></p>`;
    }
    let headingPicture = "";
    if (k.pic) headingPicture = objectPicture(k.pic);
    else if (k.emoji) headingPicture = `<span aria-hidden="true">${k.emoji} </span>`;
    let status = "Работает";
    if (build) status = "Идёт стройка";
    else if (off) status = "Не хватает энергии";
    let body = "";
    if (steps) {
      body += `<p><small>${chain} · ступень ${step} из ${steps}</small></p>`;
    }
    body += `<p>${text}</p>`;
    if (nums.length) body += `<p><b>${nums.join(" · ")}</b></p>`;
    body += off + build + balance;
    if (crowded(o)) body += "<p><em>⚠ Стоит вплотную к соседям — передвиньте его или соседнее.</em></p>";
    if (k.fixed) body += "<p><small>Подержите палец на здании, чтобы снести его.</small></p>";
    else body += "<p><small>Подержите палец, чтобы передвинуть.</small></p>";
    body += upgrade;
    showObjectCard(k.name, headingPicture, status, body);
  }
  // «Выставить на продажу»: fighters put up at your price (taken from the Сборный пункт meanwhile). Till the server
  // comes the buyers are the game's: a lot priced up to 1.5 of the merchant's sells within LIST_MIN game minutes; a
  // dearer one waits (it can be taken back). Live players come with the server.
  const LIST_MIN = 30,
    listPrice = (id) => Math.round(sellFighterPrice(id) * 1.3);
  function listingsTab() {
    const mine = (state.listings || []).map(bazaarListedFighter).join("");
    const offer = Object.keys(CROPS)
      .filter((id) => state.barn[id] > 0)
      .map(bazaarFighterToList)
      .join("");
    let sections = "";
    if (mine) sections += "<h4>Активные ордера</h4>" + mine;
    sections += "<h4>Выставить на продажу</h4>" + (offer || '<p class="soon">В Сборном пункте нет бойцов.</p>');
    return "<p>Укажите количество и свою цену за бойца.</p>" + sections;
  }
  // The buyers take the lots in time.
  function stepListings() {
    for (const l of [...(state.listings || [])])
      if (l.price <= sellFighterPrice(l.crop) * 1.5 && state.time >= l.at + LIST_MIN * MINUTE) {
        state.listings.splice(state.listings.indexOf(l), 1);
        state.gold += l.n * l.price;
        bump("sell", l.n);
        say(`Куплено по вашему ордеру: ${CROPS[l.crop].name.toLowerCase()} ×${l.n} · +${l.n * l.price}`);
      }
  }
  function show(html, titleId, variant = "", decoration = "", footer = "") {
    const box = $("#sheet");
    const active = document.activeElement;
    const restoreFocus = box.contains(active);
    const previousScroller = box.querySelector(".lab-scroll") || box.querySelector(".object-card-scroll");
    const scrolled = previousScroller?.scrollTop || 0;
    let dismiss = "";
    if (variant !== "away-card" && variant !== "level-up-card" && !variant.includes("barracks-screen")) {
      dismiss = `<button class="garden-key object-card-close" type="button" data-do="close" aria-label="Закрыть">
        <img src="/assets/garden/garden-object-card-close.webp" alt=""></button>`;
    }
    box.innerHTML = `<div class="object-card ${variant}" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
      ${dismiss}${decoration}<div class="object-card-scroll">${html}</div>${footer}</div>`;
    box.querySelector(".object-card-scroll").after(sheetNotice);
    const scroller = box.querySelector(".lab-scroll") || box.querySelector(".object-card-scroll");
    scroller.scrollTop = scrolled;
    box.querySelectorAll("[data-do]").forEach((button) => {
      button.onclick = (event) => {
        // A touch ending on the canvas can generate a click on the card it just opened.
        if (event.detail > 0 && sheetPressedButton !== button) return;
        sheetPressedButton = null;
        act(button.dataset.do, button.dataset.arg);
      };
    });
    if (restoreFocus) {
      const sameAction = [...box.querySelectorAll("[data-do]:enabled")].find((button) =>
        button.dataset.do === active.dataset.do && button.dataset.arg === active.dataset.arg);
      (sameAction || box.querySelector("#" + titleId))?.focus({ preventScroll: true });
    }
  }
  const goldTag = (n) => `<img src="/assets/ui/hud/hud-coin.png" alt="">${n}`;
  const priceTag = (n, label = `${n} золота`) => `<span class="garden-price" aria-label="${label}">${goldTag(n)}</span>`;
  const inlineValue = (content, label) => `<strong class="garden-inline-value" aria-label="${label}">${content}</strong>`;
  const inlinePrice = (amount) => inlineValue(goldTag(amount), `${amount} золота`);
  // The Сборный пункт (25.11.2026, no barn): the harvest comes here as fighters, one crop — one fighter. They wait
  // for battle, as many as there are; any of them can be sold here at the merchant's price.
  const fighterCost = () => 1;
  function setGardenBackgroundInert(inert) {
    $("#gardenPage > .stage").inert = inert;
    $("#gardenPage > .dock").inert = inert;
    $("#gardenTour").inert = inert;
    $("#gardenFertToken").inert = inert;
  }
  let barracksFighter = "";
  let barracksScroll = 0;
  function barracksCard() {
    const army = Object.values(state.barn).reduce((sum, count) => sum + count, 0);
    let fightDisabled = "";
    if (army < 6) fightDisabled = "disabled";
    let fighters = Object.keys(CROPS)
      .filter((id) => state.barn[id] > 0)
      .map((id) => {
        const crop = CROPS[id];
        const count = state.barn[id] || 0;
        const ready = inlineValue(`<img src="/assets/garden/garden-army-helmet.webp" alt="">${count}`, `Бойцов: ${count}`);
        return `<li><button class="bazaar-offer barracks-fighter" type="button" data-do="barracks-fighter" data-arg="${id}">
          ${faceImg(id)}<span class="bazaar-copy"><b>${crop.name}</b><small>${crop.words}</small></span>
          ${ready}
        </button></li>`;
      }).join("");
    if (!fighters) fighters = '<li class="barracks-empty">В Сборном пункте пока нет бойцов.</li>';
    show(`<header class="bazaar-layout barracks-header">
      <div class="barracks-heading">
        ${objectPicture("gathering-post")}<div><h2 id="gardenObjectTitle" tabindex="-1">Сборный пункт</h2>
        <p class="barracks-total">Бойцов: ${army}</p></div>
      </div>
      <div class="barracks-actions">
        <button class="bazaar-buy-button" type="button" data-do="tofight" ${fightDisabled}>В бой</button>
        <button class="barracks-wood-button" type="button" data-do="tosell">Продать на рынке</button>
      </div>
    </header>
    <ul class="bazaar-layout barracks-roster" aria-label="Бойцы">${fighters}</ul>
    <footer class="bazaar-layout barracks-footer"><button class="barracks-wood-button" type="button" data-do="close">
      <span class="garden-chevron" aria-hidden="true"></span>Назад
    </button></footer>`, "gardenObjectTitle", "barracks-screen");
  }
  function barracksFighterCard() {
    const crop = CROPS[barracksFighter];
    const count = state.barn[barracksFighter] || 0;
    showObjectCard(crop.name, faceImg(barracksFighter), `В Сборном пункте: ${count}`,
      fighterCardDetails(barracksFighter), "barracks-fighter-card");
  }
  function returnToBarracks() {
    open(barracksCard);
    $(".barracks-roster").scrollTop = barracksScroll;
    $(`.barracks-fighter[data-arg="${barracksFighter}"]`)?.focus({ preventScroll: true });
  }
  // The bazaar: seeds of the starting crops, fertilizers and gnome helpers from the game; seeds of new crops and
  // fighters from other players (that needs the server: shown empty for now). One tab at a time, the tabs on top, so
  // every shelf is in sight without scrolling; the tab stays as it was after a purchase.
  const gardenQuery = new URLSearchParams(location.search);
  const bazaarPage = document.querySelector("#bazaarPage");
  const bazaarShelf = document.querySelector("#bazaarShelf");
  const inBazaar = gardenQuery.get("screen") === "bazaar";
  let bazaarTab = "seed";
  let bazaarGameTab = "seed";
  function goToBazaar(tab = "seed") {
    rememberGardenView();
    save();
    const query = new URLSearchParams({ tab });
    window.top.location.assign("/bazaar?" + query);
  }
  function returnToGarden(fertilizer) {
    save();
    let target = "/garden";
    if (fertilizer) target += "?" + new URLSearchParams({ fertilizer });
    window.top.location.replace(target);
  }
  const B_TABS = [
    ["seed", "Семена"],
    ["fert", "Удобрения"],
    ["fighters", "Бойцы"],
    ["sell", "Скупка"],
    ["offers", "Предложения"],
    ["players", "Мои ордера"],
  ];
  // Prices of the game's own trade (decided 17.11.2026): every way pays. One unit of harvest costs about its seed's
  // share (seed ÷ yield, ~50 on Vlad's scale); the game buys it at ~1.6 of that (~80); a fighter is worth ~2.7 per
  // unit put into it in battle (~135) — the battle stays the best way (decided 17.11.2026): the merchant takes a
  // fighter at only ~1.7 per unit, a little over the bare harvest; the game sells one at ~2.8 (~140) — dearer than growing it. Between players the
  // seller sets the price (needs the server).
  const unitCost = (id) => CROPS[id].seed / CROPS[id].yield;
  const sellCropPrice = (id) => Math.round(unitCost(id) * 1.6);
  const sellFighterPrice = (id) => Math.round(unitCost(id) * fighterCost(id) * 0.8);
  const buyFighterPrice = (id) => Math.round(unitCost(id) * fighterCost(id) * 2.8);
  const BAZAAR_SEED_NAMES = {
    tomato: "помидора", carrot: "моркови", corn: "кукурузы", potato: "картофеля", peach: "персика",
    onion: "лука", pepper: "перца", beet: "свёклы", zucchini: "кабачка", walnut: "ореха",
    eggplant: "баклажана", cucumber: "огурца", cabbage: "капусты", grape: "винограда",
    pineapple: "ананаса", banana: "банана", cherry: "вишни", parsley: "петрушки", dill: "укропа",
  };
  const BAZAAR_TAB_ART = {
    seed: "/assets/ui/hud/hud-nav-garden.png",
    fert: "/assets/garden/garden-item-yield.webp",
    fighters: "/assets/ui/hud/hud-battle-swords.png",
  };
  function bazaarTabButton([id, title, art = BAZAAR_TAB_ART[id]], active = id === bazaarTab) {
    let icon = "";
    if (art) icon = '<img src="' + art + '" alt="">';
    return '<button type="button" data-do="btab" data-arg="' + id + '" aria-pressed="' + active + '">' + icon + title + '</button>';
  }
  function bazaarDeal(action, id, price, label, accessibleLabel) {
    return `<div class="bazaar-buy">${inlinePrice(price)}
      <button type="button" class="buy bazaar-buy-button" data-do="${action}" data-arg="${id}" aria-label="${accessibleLabel}">${label}</button></div>`;
  }
  function bazaarOffer(art, name, description, action, fighter = "") {
    const copy = `<span class="bazaar-copy"><b>${name}</b><small>${description}</small></span>`;
    let product = art + copy;
    if (fighter) {
      product = `<button class="garden-key bazaar-fighter-link" type="button" data-do="bazaar-fighter" data-arg="${fighter}"
        aria-label="Подробнее: ${CROPS[fighter].name}" aria-haspopup="dialog">${product}</button>`;
    }
    return `<article class="bazaar-offer">${product}${action}</article>`;
  }
  function bazaarSeedRow(id) {
    const crop = CROPS[id];
    let label = "Семена";
    if (crop.tree) label = "Саженец";
    const name = label + ' ' + BAZAAR_SEED_NAMES[id];
    const owned = state.seeds[id] || 0;
    let stock = "";
    if (owned) stock = '<span class="bazaar-stock"> · ' + seedsWord(owned, !!crop.tree) + '</span>';
    const art = '<span class="bazaar-sack"><img src="/assets/garden/bazaar-seed-sack.webp" alt="">' + faceImg(id) + '</span>';
    const description = 'Вырастит бойца<br><strong>' + crop.name + '</strong>' + stock;
    if (!opened(id)) return bazaarOffer(art, name, cropWay(id).text, '<span class="bazaar-locked">Закрыто</span>');
    return bazaarOffer(art, name, description, bazaarQuantityOffer("seed", id));
  }
  function bazaarFertilizerRow([kind, item]) {
    const count = state.items[kind] || 0;
    let apply = "";
    if (count > 0) apply = '<button type="button" class="bazaar-use" data-do="usefert" data-arg="' + kind + '">Применить</button>';
    const art = `<img class="bazaar-product-art" src="${fertilizerArt(item)}" alt="">`;
    return bazaarOffer(art, item.name, fertilizerEffect(item) + ' · у вас ' + count, bazaarQuantityOffer("fert", kind, apply));
  }
  function bazaarFighterRow(id) {
    const crop = CROPS[id];
    return bazaarOffer(faceImg(id), crop.name, crop.words + ' · в Сборном пункте ' + (state.barn[id] || 0),
      bazaarQuantityOffer("buyf", id), id);
  }
  function bazaarSellRow(id) {
    return bazaarOffer(faceImg(id), CROPS[id].name, `Доступно: ${state.barn[id]}`, bazaarQuantityOffer("sellb", id), id);
  }
  const BAZAAR_QUANTITY_ACTIONS = {
    seed: { price: (id) => CROPS[id].seed, stock: "seeds", label: "Купить" },
    fert: { price: (id) => FERTS[id].price, stock: "items", label: "Купить" },
    buyf: { price: buyFighterPrice, stock: "barn", label: "Купить" },
    sellb: { price: sellFighterPrice, label: "Продать", bulk: "Продать всех" },
    list: { price: listPrice, label: "Выставить", bulk: "Выставить всех" },
  };
  function bazaarQuantityLimit(trade, id) {
    if (trade.stock) return Math.max(0, Math.floor(state.gold / trade.price(id)));
    return state.barn[id] || 0;
  }
  function bazaarTradeQuantity(trade, id, value) {
    const available = bazaarQuantityLimit(trade, id);
    if (value === "all") return available;
    const quantity = Number(value);
    if (Number.isSafeInteger(quantity) && quantity > 0 && quantity <= available) return quantity;
    return 0;
  }
  function bazaarOrderPrice(value, amount) {
    if (Number.isSafeInteger(value) && value > 0 && Number.isSafeInteger(value * amount)) return value;
    return 0;
  }
  function bazaarStepper(id, field, label, value, max, attributes = {}) {
    const { disabled = "", decreaseDisabled = "", increaseDisabled = "" } = attributes;
    const inputId = `bazaar-${field}-${id}`;
    return `<div class="bazaar-sell-quantity">
      <label for="${inputId}">${label}</label>
      <div class="bazaar-quantity-stepper">
        <button class="garden-key" type="button" data-bazaar-step="-1" data-bazaar-field="${field}" aria-label="Уменьшить: ${label}" ${decreaseDisabled}><span aria-hidden="true">−</span></button>
        <input id="${inputId}" name="${field}" type="number" inputmode="numeric" min="1" max="${max}" step="1" value="${value}" ${disabled}>
        <button class="garden-key" type="button" data-bazaar-step="1" data-bazaar-field="${field}" aria-label="Увеличить: ${label}" ${increaseDisabled}><span aria-hidden="true">+</span></button>
      </div>
    </div>`;
  }
  function bazaarQuantityOffer(action, id, extra = "") {
    const trade = BAZAAR_QUANTITY_ACTIONS[action];
    const available = bazaarQuantityLimit(trade, id);
    const price = trade.price(id);
    let amount = Math.min(1, available);
    if (!trade.stock) amount = Math.max(1, available - 1);
    let disabled = "";
    let decreaseDisabled = "";
    let increaseDisabled = "";
    if (!available) disabled = "disabled";
    if (amount <= 1) decreaseDisabled = "disabled";
    if (amount === available) increaseDisabled = "disabled";
    let unit = `<div class="bazaar-sell-unit">Цена за 1 ${inlinePrice(price)}</div>`;
    let priceField = "";
    let bulk = "";
    if (action === "sellb") bulk = `<button class="garden-key bazaar-sell-all" type="button" ${disabled} data-do="${action}" data-arg="${id}:all">${trade.bulk}</button>`;
    if (action === "list") {
      unit = "";
      priceField = bazaarStepper(id, "price", "Цена за бойца", price, Number.MAX_SAFE_INTEGER);
      bulk = `<button class="garden-key bazaar-sell-all" type="submit" value="all" formnovalidate>${trade.bulk}</button>`;
    }
    return `${unit}
      <form class="bazaar-sell-form" data-bazaar-quantity="${id}" data-bazaar-action="${action}">
        <div class="bazaar-sell-values">
          ${bazaarStepper(id, "quantity", "Количество", amount, available, { disabled, decreaseDisabled, increaseDisabled })}
          ${priceField}
          <span class="bazaar-sell-total">Итого <output aria-label="Итог за выбранное количество">${inlinePrice(amount * price)}</output></span>
        </div>
        <div class="bazaar-sell-actions">
          <button class="buy bazaar-buy-button" type="submit" ${disabled}>${trade.label}</button>
          ${bulk}
        </div>
        ${extra}
      </form>`;
  }
  function bazaarListedFighter(listing, index) {
    const name = CROPS[listing.crop].name + " ×" + listing.n;
    let status = "Игра не выкупает ордера по этой цене";
    if (listing.price <= sellFighterPrice(listing.crop) * 1.5) {
      const remaining = Math.max(0, listing.at + LIST_MIN * MINUTE - state.time);
      status = "Купят примерно через " + clock(remaining);
    }
    return bazaarOffer(faceImg(listing.crop), name, "Цена за бойца · " + status,
      bazaarDeal("unlist", index, listing.price, "Снять", "Снять ордер: " + name), listing.crop);
  }
  function bazaarFighterToList(id) {
    const name = CROPS[id].name;
    const have = state.barn[id];
    const description = `Доступно: ${have}`;
    return bazaarOffer(faceImg(id), name, description, bazaarQuantityOffer("list", id), id);
  }
  function bazaarCard(tab) {
    const active = document.activeElement;
    const restoreFocus = bazaarShelf.contains(active) && active !== bazaarShelf;
    if (tab && B_TABS.some(([id]) => id === tab) && tab !== bazaarTab) {
      bazaarTab = tab;
      if (tab !== "offers" && tab !== "players" && tab !== "sell") bazaarGameTab = tab;
      confirmMerchantSale = "";
      bazaarShelf.scrollTop = 0;
    }
    let items;
    switch (bazaarTab) {
      case "seed": {
        const featured = ["tomato", "carrot", "corn"];
        const ids = [...featured, ...Object.keys(CROPS).filter((id) => !featured.includes(id))];
        const open = ids.filter(opened);
        const locked = ids.filter((id) => !opened(id));
        items = open.map(bazaarSeedRow).join("");
        if (locked.length) {
          items += '<h4>Пока закрыты</h4>' + locked.map(bazaarSeedRow).join("");
          if (TEST) items += '<button class="tobazaar" data-do="testunlock">Открыть все культуры (тест)</button>';
        }
        break;
      }
      case "fert":
        items = Object.entries(FERTS).map(bazaarFertilizerRow).join("");
        break;
      case "fighters":
        items = '<p>Купленные бойцы поступают в Сборный пункт.</p>' + Object.keys(CROPS).map(bazaarFighterRow).join("");
        break;
      case "sell":
        items = '<p>Скупщик сразу выкупает бойцов по указанной цене.</p>';
        items += Object.keys(CROPS).filter((id) => state.barn[id] > 0).map(bazaarSellRow).join("") ||
          '<p class="soon">В Сборном пункте нет бойцов.</p>';
        break;
      case "offers":
        items = '<p>Биржа игроков пока недоступна.</p>';
        break;
      case "gnome":
        items = '<p>Гном работает в огороде сам и остаётся навсегда.</p>' +
          Object.values(GNOMES).map((gn) => '<div class="row"><i class="emo">' + gn.emoji + '</i><div class="what"><b>' + gn.name + '</b></div></div>').join("");
        break;
      default:
        items = listingsTab();
    }
    $("#bazaarGold").textContent = state.gold.toLocaleString("ru");
    const playerMarket = bazaarTab === "offers" || bazaarTab === "players";
    const merchant = bazaarTab === "sell";
    const buying = !playerMarket && !merchant;
    let section = "Купить у игры";
    if (merchant) section = "Скупка бойцов";
    if (playerMarket) section = "Биржа игроков";
    $("#bazaarSection").textContent = section;
    $("#bazaarSources").innerHTML = bazaarTabButton([bazaarGameTab, "Купить", "/assets/garden/garden-reward-gold.png"], buying) +
      bazaarTabButton(["sell", "Скупка", "/assets/garden/bazaar-seed-sack.webp"], merchant) +
      bazaarTabButton(["offers", "Биржа", "/assets/garden/obj/order-board.png"], playerMarket);
    $("#bazaarTabs").hidden = !buying;
    $("#bazaarTabs").innerHTML = B_TABS.slice(0, 3).map((tab) => bazaarTabButton(tab)).join("");
    $("#bazaarTrade").hidden = !playerMarket;
    $("#bazaarTrade").innerHTML = B_TABS.slice(4).map((tab) => bazaarTabButton(tab)).join("");
    const scrollTop = bazaarShelf.scrollTop;
    bazaarShelf.innerHTML = items;
    bazaarShelf.scrollTop = scrollTop;
    if (restoreFocus) {
      const sameAction = [...bazaarShelf.querySelectorAll("[data-do]:enabled")].find((button) =>
        button.dataset.do === active.dataset.do && button.dataset.arg === active.dataset.arg);
      (sameAction || bazaarShelf).focus({ preventScroll: true });
    }
  }
  // ---------- The gardener's glory ----------
  // Points of the harvest (decided 14.11.2026; numbers for the test): each fighter gathered × the crop's weight
  // (√(grow / 10 min): long crops weigh more), +20 for a crop gathered for the first time this week, +30 an order,
  // a streak of days in a row up to ×1.15; above 300 a day only a fifth counts. Decor gives none. Titles and the
  // dwelling follow the total; seasonal tables need the server.
  const G_TITLES = [
    [0, "Росток"],
    [800, "Грядочник"],
    [2000, "Огородник"],
    [3500, "Садовод"],
    [5000, "Агроном"],
    [6500, "Мастер урожая"],
  ];
  const DAY = 86400000;
  {
    const gl = (state.glory ||= { total: 0, day: 0, today: 0, streak: 0, week: 0, crops: [] }),
      day = Math.floor(Date.now() / DAY);
    if (gl.day !== day) {
      gl.streak = gl.day === day - 1 ? gl.streak + 1 : Math.max(0, gl.streak - 1);
      gl.day = day;
      gl.today = 0;
    }
    const week = Math.floor(Date.now() / (7 * DAY));
    if (gl.week !== week) (gl.week = week), (gl.crops = []);
  }
  function addGlory(points) {
    const gl = state.glory,
      p = points * Math.min(1.15, 1 + 0.02 * gl.streak),
      full = Math.max(0, Math.min(p, 300 - gl.today)),
      counted = full + (p - full) * 0.2;
    gl.today += p;
    gl.total += counted;
  }
  function gloryHarvest(id, n) {
    addGlory(n * Math.sqrt(CROPS[id].grow / 10));
    if (!state.glory.crops.includes(id)) state.glory.crops.push(id), addGlory(20);
  }
  // Dwellings: the one the glory allows (1..5 by the titles from «Грядочник»), the one standing (0: a meadow).
  const homeAllowed = () => Math.min(5, G_TITLES.filter(([at]) => state.glory.total >= at).length - 1);
  const homeStanding = () => Math.max(0, ...state.objects.map((o) => KINDS[o.kind].dwelling || 0));

  function gardenFeedCard(art, copy, action) {
    return `<li class="bazaar-offer garden-feed-entry"><div class="garden-feed-art">${art}</div>
      <div class="bazaar-copy">${copy}</div><div class="bazaar-buy">${action}</div></li>`;
  }
  function levelTaskArt(task, goal) {
    const building = KINDS[task.kind];
    if (building?.pic) return objectPicture(building.pic);
    if (goal.crop) return faceImg(goal.crop);
    if (goal.buy || goal.sell) return objectPicture("bazaar-stall");
    let source = "/assets/garden/icon-plant.png";
    if (goal.harvest) source = "/assets/garden/garden-army-helmet.webp";
    else if (goal.battles) source = "/assets/ui/hud/hud-battle-swords.png";
    else if (goal.wins) source = "/assets/ui/hud/hud-trophy.png";
    else if (goal.fert) source = "/assets/garden/garden-tab-yield.webp";
    else if (goal.pests) return objectPicture("scarecrow");
    return `<img src="${source}" alt="">`;
  }
  function levelTaskBoard() {
    const tasks = levelTasks();
    const list = tasks.map((task, index) => {
      const current = task.current ?? Number(task.done);
      const total = task.total ?? 1;
      const progress = `${current} из ${total}`;
      let count = `<span class="level-task-count" aria-hidden="true">${progress}</span>`;
      let status = "";
      if (task.done) {
        count = "";
        status = '<span class="level-task-done"><span aria-hidden="true">✓</span> Выполнено</span>';
      }
      let action = "";
      if (!task.done && task.go) action = `<button class="gb-primary garden-feed-action" type="button" data-do="${task.go}">На рынок</button>`;
      else if (!task.done && task.kind) action = `<button class="gb-primary garden-feed-action" type="button" data-do="where" data-arg="${task.kind}">${catalogWhereLabel(task.kind)}</button>`;
      return `<li class="bazaar-offer garden-feed-entry level-task">
        <div class="garden-feed-art">${levelTaskArt(task, LEVEL_TASKS[state.level][index])}</div>
        <div class="level-task-body">
          <div class="level-task-heading"><h5>${task.text}</h5>${count}</div>
          <progress class="level-task-meter" value="${current}" max="${total}" aria-label="Прогресс задачи" aria-valuetext="${progress}"></progress>
          ${status}${action}
        </div>
      </li>`;
    }).join("");
    let unlock = `Для перехода на ${state.level + 1} уровень выполните эти задачи.`;
    if (state.xp >= needFor(state.level)) unlock += " Опыт уже набран.";
    const completed = tasks.filter((task) => task.done).length;
    showObjectCard("Доска задач", objectPicture("order-board"), `Уровень ${state.level} · ${completed}/${tasks.length}`,
      `<section class="task-board-section" aria-labelledby="levelTasksTitle"><h4 id="levelTasksTitle">Задачи уровня</h4><p>${unlock}</p>
        <ul class="garden-feed-list">${list}</ul></section>`, "task-board-card");
  }

  // ---------- The laboratory ----------
  // Study a new crop (gold and time; one study at a time); a studied crop's seeds are then made here (three at a time,
  // for half their price each, in 10 minutes). Prices are for the test: the n-th study costs 2000 + 1000·n gold and
  // takes 1 + n hours.
  // Pit crops are opened by the fruit nursery's steps (Vlad, 27.11.2026): a step → the crops it opens (more to come).
  const NURSERY_CROPS = { "fruit-nursery": ["peach", "cherry", "banana", "walnut"], "fruit-garden": ["pineapple", "grape"] };
  const nurseryFor = (id) => Object.keys(NURSERY_CROPS).find((k) => NURSERY_CROPS[k].includes(id));
  const opened = (id) => TEST || state.lab.opened.includes(id) || (state.level >= cropLevel(id) && (!nurseryFor(id) || hasBuilt(nurseryFor(id), true)));
  // The way to a crop not open yet (Vlad, 27.11.2026: the whole range is in sight from the start).
  function cropWay(id) {
    const c = CROPS[id],
      lab = state.objects.some((o) => o.kind === "laboratory" && !building(o)),
      labLvl = KINDS.laboratory.level;
    const need = nurseryFor(id);
    if (need && !hasBuilt(need, true))
      return need === "fruit-nursery"
        ? { text: `Постройте Плодовый питомник${state.level < KINDS[need].level ? ` (с ${KINDS[need].level} уровня)` : ""}`, where: need }
        : { text: `Улучшите питомник до 2 ступени${state.level < KINDS[need].level ? ` (с ${KINDS[need].level} уровня)` : ""}`, where: need };
    if (state.level < cropLevel(id)) return { text: `С ${cropLevel(id)} уровня` };
    return { text: "" };
    if (state.lab.research?.id === id) return { text: `Изучается: ещё ${clock(state.lab.research.until - state.time)}` };
    if (state.level < labLvl) return { text: `Изучить в Лаборатории (с ${labLvl} уровня)` };
    if (!lab) return { text: "Постройте Лабораторию и изучите", where: "laboratory" };
    return { text: `Изучить в Лаборатории · ${studyCost()} 🪙 · ${clock(studyTime())}`, lab: true };
  }
  const studyCost = () => 2000 + 1000 * state.lab.opened.length,
    studyTime = () => (1 + state.lab.opened.length) * 60 * MINUTE,
    MAKE_N = 3,
    makeCost = (id) => Math.round((CROPS[id].seed * MAKE_N) / 2),
    MAKE_TIME = 10 * MINUTE;
  function stepLab() {
    const L = state.lab;
    let finished = false;
    if (L.research && state.time >= L.research.until) {
      L.opened.push(L.research.id);
      bump("study");
      say(`Лаборатория: изучена новая культура — ${CROPS[L.research.id].name}! Её семена делаются здесь же.`);
      L.research = null;
      finished = true;
      save();
    }
    if (L.make && state.time >= L.make.until) {
      state.seeds[L.make.id] = (state.seeds[L.make.id] || 0) + L.make.n;
      say(`Лаборатория: готово ${L.make.n} семени — ${CROPS[L.make.id].name.toLowerCase()}.`);
      L.make = null;
      finished = true;
      save();
    }
    if (panel !== labCard) return;
    if (finished) labCard();
    for (const timer of $("#sheet").querySelectorAll("[data-lab-until]")) {
      const text = clock(Number(timer.dataset.labUntil) - state.time);
      if (timer.textContent !== text) timer.textContent = text;
    }
  }
  function labCard() {
    const L = state.lab;
    let research = "<p>Все 19 культур открываются уровнями огорода. Новые культуры для изучения появятся здесь позже.</p>";
    if (L.research) {
      const { id, until } = L.research;
      const row = gardenFeedCard(faceImg(id), `<b>${CROPS[id].name}</b><small>изучается · осталось <span data-lab-until="${until}">${clock(until - state.time)}</span></small>`, "");
      research = `<ul class="garden-feed-list">${row}</ul>`;
    }
    const later = Object.keys(CROPS).filter((id) => !opened(id) && L.research?.id !== id);
    let future = "";
    if (later.length) {
      const rows = later.map((id) => gardenFeedCard(faceImg(id),
        `<b>${CROPS[id].name}</b><small>${cropWay(id).text}</small>`, "")).join("");
      future = `<section><h3>Позже</h3><ul class="garden-feed-list">${rows}</ul></section>`;
    }
    let seeds = '<p>Пока нечего делать: сначала изучите культуру.</p>';
    if (L.opened.length) {
      let rows;
      if (L.make) {
        const { id, n, until } = L.make;
        rows = gardenFeedCard(faceImg(id),
          `<b>${CROPS[id].name}: ${n} семени</b><small>делается · осталось <span data-lab-until="${until}">${clock(until - state.time)}</span></small>`, "");
      } else {
        rows = L.opened.map((id) => {
          const cost = makeCost(id);
          let disabled = "";
          if (state.gold < cost) disabled = "disabled";
          return gardenFeedCard(faceImg(id),
            `<b>${CROPS[id].name}: ${MAKE_N} семени</b><small>${clock(MAKE_TIME)} · у вас ${state.seeds[id] || 0}</small>`,
            `${priceTag(cost)}<button class="gb-primary garden-feed-action" type="button" data-do="make" data-arg="${id}" ${disabled}>Сделать</button>`);
        }).join("");
      }
      seeds = `<ul class="garden-feed-list">${rows}</ul>`;
    }
    show(`<header class="bazaar-layout barracks-header">
      <div class="barracks-heading">${objectPicture(KINDS.laboratory.pic)}<h2 id="gardenObjectTitle" tabindex="-1">Лаборатория</h2></div>
      </header>
      <div class="bazaar-layout lab-scroll">
        <p>Изучите новую культуру — после этого её семена можно делать здесь. Новые культуры не сильнее старых, зато дают новые бонусы групп и тактики.</p>
        <section><h3>Исследование</h3>${research}</section>
        <section><h3>Свои семена</h3>${seeds}</section>
        ${future}
      </div>
      <footer class="bazaar-layout barracks-footer"><button class="barracks-wood-button" type="button" data-do="close">
        <span class="garden-chevron" aria-hidden="true"></span>Назад
      </button></footer>`, "gardenObjectTitle", "barracks-screen lab-screen");
  }
  let confirmSellf = false;
  let confirmMerchantSale = "";
  let fertilizerPurchasedAt = -Infinity;
  function act(what, arg) {
    if (what === "close") {
      if (suspendedSheet) return continueAfterReward();
      if (panel === barracksFighterCard) return returnToBarracks();
      if (panel === gardenResourceCard) return returnToGardenResources();
      return close();
    }
    if (what.startsWith("bed-")) return actOnBed(what, arg);
    if (what === "where") {
      // The building shop, scrolled to the building (or to its chain's first step when that one is not open yet).
      close();
      toggleDrawer(true, "build");
      setTimeout(() => {
        const low = Object.keys(ABOUT).find((k) => ABOUT[k][2] && ABOUT[k][2] === ABOUT[arg]?.[2] && ABOUT[k][3] === 1);
        const el = $(`#drawerList [data-kind="${arg}"]`) || (low && $(`#drawerList [data-kind="${low}"]`));
        el?.scrollIntoView({ block: "center" });
        el?.classList.add("catalog-highlight");
        setTimeout(() => el?.classList.remove("catalog-highlight"), 2500);
      }, 120);
      return;
    }
    if (what === "study") {
      if (state.lab.research) return say("В лаборатории уже идёт исследование.");
      const cost = studyCost();
      if (state.gold < cost) return say("Не хватает золота.");
      state.gold -= cost;
      state.lab.research = { id: arg, until: state.time + studyTime() };
      save();
      return show_(labCard);
    }
    if (what === "make") {
      if (state.lab.make) return say("Семена уже делаются.");
      const cost = makeCost(arg);
      if (state.gold < cost) return say("Не хватает золота.");
      state.gold -= cost;
      state.lab.make = { id: arg, n: MAKE_N, until: state.time + MAKE_TIME };
      save();
      return show_(labCard);
    }
    if (what === "btab") return bazaarCard(arg);
    if (what === "testunlock") {
      for (const id of Object.keys(CROPS)) if (!opened(id)) state.lab.opened.push(id);
      save();
      renderDrawer();
      say("Все культуры открыты (тест): их семена и саженцы теперь на рынке.");
      return show_(bazaarCard);
    }
    if (what === "gseeds") return goToBazaar();
    if (what === "gslot" && panel === greenhouseCard) {
      selectedGreenhouseSlot = Number(arg);
      return greenhouseCard();
    }
    if (what === "gsow" && greenObj) {
      if (!state.objects.includes(greenObj) || building(greenObj)) return greenhouseCard();
      const [i, id] = arg.split(":");
      const slots = slotsOf(greenObj);
      if (sowSlot(greenObj, slots[+i], id)) {
        const firstFree = slots.findIndex((slot) => !slot.crop);
        if (firstFree >= 0) selectedGreenhouseSlot = firstFree;
        save();
      }
      return show_(greenhouseCard);
    }
    if ((what === "gget" || what === "gall") && greenObj) {
      if (!state.objects.includes(greenObj) || building(greenObj)) return greenhouseCard();
      const ss = slotsOf(greenObj);
      let n = 0;
      for (const sl of what === "gall" ? ss : [ss[+arg]]) if (sl && gather(sl, false)) n++;
      if (n) save();
      return show_(greenhouseCard);
    }
    if (what === "barracks-fighter" && panel === barracksCard && Object.hasOwn(CROPS, arg)) {
      barracksFighter = arg;
      barracksScroll = $(".barracks-roster").scrollTop;
      return open(barracksFighterCard);
    }
    if (what === "tofight") return close(), $("#fight").click();
    if (what === "buyf" || what === "fert" || what === "seed") {
      const [id, requested] = arg.split(":");
      const trade = BAZAAR_QUANTITY_ACTIONS[what];
      if (what === "seed" && (!Object.hasOwn(CROPS, id) || !opened(id))) return;
      if (what === "buyf" && !Object.hasOwn(CROPS, id)) return;
      if (what === "fert" && (!Object.hasOwn(FERTS, id) || performance.now() - fertilizerPurchasedAt < 400)) return;
      const quantity = bazaarTradeQuantity(trade, id, requested);
      if (!quantity) return;
      if (what === "fert") fertilizerPurchasedAt = performance.now();
      state.gold -= trade.price(id) * quantity;
      const stock = state[trade.stock];
      stock[id] = (stock[id] || 0) + quantity;
      bump("buy", quantity);
      if (what === "buyf") say(`Куплено: ${CROPS[id].name.toLowerCase()} ×${quantity} · в Сборном пункте.`);
      save();
      return show_(bazaarCard);
    }
    if (what === "upmove") {
      // Carry the upgraded building elsewhere: placed as an upgrade (its price and build time), the old one goes.
      const o = upMove,
        up = o && nextStep(o.kind);
      if (!up) return;
      close();
      const probe = { kind: up };
      let best = null;
      for (let r = 0; r < 2000 && !best; r += 40)
        for (let a = 0; a < 16 && !best; a++) {
          const x = Math.round((o.x + Math.cos((a * Math.PI) / 8) * r) / 10) * 10,
            y = Math.round((o.y + Math.sin((a * Math.PI) / 8) * r) / 10) * 10;
          if (fits(probe, x, y)) best = { x, y };
        }
      ghost = { kind: up, upgradeOf: o, ...(best || { x: o.x, y: o.y }) };
      return startPlacing();
    }
    if (what === "upgrade") {
      const o = infoObj,
        up = o && nextStep(o.kind);
      if (!up || building(o)) return;
      const cost = upgradeCost(o.kind, up);
      if (!TEST && KINDS[up].level > state.level) return say(`${KINDS[up].name} — с ${KINDS[up].level} уровня.`);
      if (state.gold < cost) return say("Не хватает золота.");
      const was = o.kind,
        x0 = o.x,
        y0 = o.y;
      o.kind = up;
      const [hw, d] = KINDS[up].foot,
        spot = [[0, 0], ...[-1, 1].flatMap((sx) => [[sx * 0.25, 0], [sx * 0.5, 0], [0, sx * 0.3], [sx * 0.25, sx * 0.3], [sx * 0.5, -sx * 0.3]])]
          .map(([kx, ky]) => [Math.round((x0 + kx * hw) / 10) * 10, Math.round((y0 + ky * d) / 10) * 10])
          .find(([x, y]) => fits(o, x, y));
      if (!spot) {
        o.kind = was;
        const box = footOf({ kind: up, x: x0, y: y0 }, GAP / 2),
          over = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3],
          blockers = state.objects.filter((q) => q !== o && over(box, footOf(q, GAP / 2))).map((q) => KINDS[q.kind].name.toLowerCase());
        upMove = o;
        say(`Не хватает места для «${KINDS[up].name}»${blockers.length ? `: мешает ${[...new Set(blockers)].join(", ")}` : ""}.`);
        return show_(infoCard);
      }
      [o.x, o.y] = spot;
      state.gold -= cost;
      o.buildUntil = state.time + buildMin(up) * MINUTE;
      o.buildFrom = state.time;
      o.upgradingFrom = was;
      o.buildBoosted = false;
      save();
      say(`Стройка: ${KINDS[was].name.toLowerCase()} → ${KINDS[up].name.toLowerCase()}.`);
      return show_(infoCard);
    }
    if (what === "sellf") {
      if (!(state.barn[arg] > 0)) return;
      if (Object.values(state.barn).reduce((a, b) => a + b, 0) <= 6 && !confirmSellf) {
        confirmSellf = true;
        return say("После продажи в отряде будет меньше шести. Нажмите ещё раз, чтобы продать.");
      }
      confirmSellf = false;
      state.barn[arg]--;
      state.gold += sellFighterPrice(arg);
      bump("sell");
      say(`Продан боец: ${CROPS[arg].name.toLowerCase()} · +${sellFighterPrice(arg)}`);
      save();
      return show_(bazaarCard);
    }
    if (what === "tosell") return goToBazaar("sell");
    if (what === "list") {
      const [id, requested, unitPrice] = arg.split(":");
      const n = bazaarTradeQuantity(BAZAAR_QUANTITY_ACTIONS.list, id, requested);
      const price = bazaarOrderPrice(Number(unitPrice), n);
      if (!n || !price) return;
      state.barn[id] -= n;
      (state.listings ||= []).push({ crop: id, n, price, at: state.time });
      save();
      say(`Выставлено: ${CROPS[id].name.toLowerCase()} ×${n} по ${price}.`);
      return show_(bazaarCard);
    }
    if (what === "unlist") {
      const l = state.listings?.[+arg];
      if (!l) return;
      state.listings.splice(+arg, 1);
      state.barn[l.crop] = (state.barn[l.crop] || 0) + l.n;
      save();
      return show_(bazaarCard);
    }
    if (what === "sellb") {
      const [id, count] = arg.split(":");
      const m = bazaarTradeQuantity(BAZAAR_QUANTITY_ACTIONS.sellb, id, count);
      if (!m) return;
      const army = Object.values(state.barn).reduce((a, b) => a + b, 0);
      const sale = `${id}:${m}`;
      if (army - m < 6 && confirmMerchantSale !== sale) {
        confirmMerchantSale = sale;
        return say("После продажи в отряде будет меньше шести. Нажмите ещё раз, чтобы продать.");
      }
      confirmMerchantSale = "";
      state.barn[id] -= m;
      state.gold += m * sellFighterPrice(id);
      bump("sell", m);
      say(`Продано: ${CROPS[id].name.toLowerCase()} ×${m} · +${m * sellFighterPrice(id)}`);
      save();
      return show_(bazaarCard);
    }
    if (what === "usefert") {
      if (performance.now() - fertilizerPurchasedAt < 400) return;
      if (!FERTS[arg] || !(state.items[arg] > 0)) return;
      return returnToGarden(arg);
    }
    if (what === "buy") {
      close();
      // The new object starts in the middle of the screen, or on the nearest free ground.
      const [cx, cy] = toWorld(W / 2, H / 2),
        probe = { kind: arg };
      let best = null;
      for (let r = 0; r < 1500 && !best; r += 40)
        for (let a = 0; a < 16 && !best; a++) {
          const x = Math.round((cx + Math.cos((a * Math.PI) / 8) * r) / 10) * 10,
            y = Math.round((cy + Math.sin((a * Math.PI) / 8) * r) / 10) * 10;
          if (fits(probe, x, y)) best = { x, y };
        }
      ghost = { kind: arg, ...(best || { x: Math.round(cx), y: Math.round(cy) }) };
      startPlacing();
    }
  }

  // ---------- The planting and building catalogs ----------
  const TEST_KINDS = ["well", "well-pump", "water-tower", "drip-irrigation", "greenhouse", "greenhouse-heated", "orangery", "compost-pit", "compost-yard", "fertilizer-shop", "agro-workshop", "beehive", "apiary", "apiary-large", "scarecrow", "wind-rattle", "falcon-yard", "chicken-coop", "poultry-house", "poultry-farm", "duck-pond", "duck-farm", "dog-kennel", "kennel-yard", "dog-training", "laboratory", "breeding-station", "genetic-lab", "fruit-nursery", "tool-shed", "workshop", "machine-station", "gardener-hut", "gnome-house", "gnome-village", "windmill", "solar-station", "biogas", "site-small", "site-medium", "site-large", "order-board"];
  const BUILD_CATALOG = [
    "home-1", "home-2", "home-3", "home-4", "home-5",
    "laboratory",
    ...["Вода", "Теплицы", "Удобрения", "Опыление", "Защита от птиц", "Защита от жуков", "Защита от слизней", "Защита от кротов", "Семена", "Плодовые", "Инструменты и техника", "Помощники", "Энергия"].flatMap((chain) =>
      Object.keys(ABOUT).filter((kind) => ABOUT[kind][2] === chain && KINDS[kind] && kind !== "laboratory"),
    ),
  ];
  const DECOR_CATALOG = [
    "palisade", "palisade-corner", "gate", "banner-stand", "banner", "spear-rack", "shield-rack",
    "crates-barrels", "barrels", "hay-sacks", "rocks-big", "rocks-small", "rock-moss", "bush", "bush-berries", "bush-white", "bush-yellow", "fern", "fern2", "stump", "logs",
  ];
  const BUILD_CATALOG_BY_LEVEL = new Map();
  for (const kind of BUILD_CATALOG) {
    if (KINDS[kind].tree || !KINDS[kind].pic) continue;
    const level = KINDS[kind].level ?? 1;
    if (!BUILD_CATALOG_BY_LEVEL.has(level)) BUILD_CATALOG_BY_LEVEL.set(level, []);
    BUILD_CATALOG_BY_LEVEL.get(level).push(kind);
  }
  const BUILD_CATALOG_LEVELS = [...BUILD_CATALOG_BY_LEVEL.keys()].sort((a, b) => a - b);
  const BUSHES = ["grape", "pineapple"];
  // Why a building cannot be bought now (null — it can; the gold is checked when it is put down).
  function buildBlock(kind) {
    const k = KINDS[kind];
    if (!TEST && k.level > state.level) return `с ${k.level} уровня`;
    if (k.unique && state.objects.some((o) => o.kind === kind)) return "уже стоит";
    // TEST: any building straight away — the upgrade-only ones, past the count limit, any house.
    if (TEST) return null;
    if (UPGRADE_SOURCE.has(kind)) return "только улучшение";
    if (k.unique && state.objects.some((o) => o.kind === kind)) return "уже стоит";
    if (k.max && state.objects.filter((o) => o.kind === kind).length >= k.max) return `не больше ${k.max}`;
    if (k.dwelling && k.dwelling > homeAllowed()) return `Слава садовника: ${Math.floor(state.glory.total)}/${G_TITLES[k.dwelling][0]}`;
    if (k.dwelling && k.dwelling <= homeStanding()) return "у вас дом не хуже";
    return null;
  }
  // One seed bought for a planting (from the game's shop, as on the Bazaar; counts as a purchase), and given back.
  function buySeed(id) {
    if (state.gold < CROPS[id].seed) return say("Не хватает золота."), false;
    state.gold -= CROPS[id].seed;
    state.seeds[id] = (state.seeds[id] || 0) + 1;
    bump("buy");
    return true;
  }
  function unbuySeed(id) {
    state.gold += CROPS[id].seed;
    state.seeds[id] = Math.max(0, (state.seeds[id] || 0) - 1);
    lvl().buy = Math.max(0, lvl().buy - 1);
  }
  // «1 семя», «2 семени», «5 семян» (a tree: «1 саженец», «2 саженца», «5 саженцев»).
  function seedsWord(n, tree) {
    const f = n % 10 === 1 && n % 100 !== 11 ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 1 : 2;
    return `${n} ${(tree ? ["саженец", "саженца", "саженцев"] : ["семя", "семени", "семян"])[f]}`;
  }
  function catalogGroup(title, cards) {
    if (!cards.length) return "";
    return `<section class="catalog-group"><h3>${title}</h3><div class="catalog-cards">${cards.join("")}</div></section>`;
  }
  function catalogWhereLabel(kind) {
    if (UPGRADE_SOURCE.has(kind)) return "Где улучшить";
    return "Где построить";
  }
  function cropBattleDetails(id) {
    if (typeof TFT_SPECS === "undefined" || !TFT_SPECS[id]) return "";
    const stats = TFT_SPECS[id];
    return `<p><b>${stats.role}</b> · ${stats.max} здоровья · ${stats.armor} брони</p>
      <p>Урон ${stats.ad} · дальность ${stats.range} кл. · ${stats.attackSpeed} уд./с · шаг ${stats.step} с</p>
      <p>Мана ${stats.manaStart}/${stats.mana} · <b>Умение</b> ${TFT_ABILITIES[id]}</p>
      ${roleCounterNote(id)}${heroMatchupNotes(id)}`;
  }
  function catalogMinutes(minutes) {
    if (minutes < 60) return `${minutes} мин`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (rest) return `${hours} ч ${rest} мин`;
    return `${hours} ч`;
  }
  function cropPlotKind(id) {
    if (CROPS[id].tree) return "pit";
    return "bed";
  }
  function cropPlantingCost(id, plotPrice) {
    if (state.seeds[id] > 0) return plotPrice;
    return plotPrice + CROPS[id].seed;
  }
  function cropCatalogPrices(id) {
    const newPlot = cropPlantingCost(id, priceOf(cropPlotKind(id)));
    const existingPlot = cropPlantingCost(id, 0);
    let minimum = newPlot;
    if (state.gold < newPlot && state.objects.some((object) => {
      if (object.kind === "bed") return !object.crop && !!object.pit === !!CROPS[id].tree;
      return !CROPS[id].tree && !building(object) && hasFreeGreenhouseSlot(object);
    })) {
      minimum = existingPlot;
    }
    return { newPlot, existingPlot, minimum };
  }
  function catalogPriceRow(label, amount) {
    return `<div class="catalog-price-row"><span>${label}</span>${inlinePrice(amount)}</div>`;
  }
  function cropCard(id) {
    const crop = CROPS[id];
    const cropOpen = opened(id);
    const have = state.seeds[id] || 0;
    const duration = catalogMinutes(crop.grow);
    let detail = `Рост ${duration} · урожай ${crop.yield} · с удобрением +${crop.boost}`;
    if (crop.tree) detail = `Плоды каждые ${duration} · 1–4 бойца за сбор · живёт ${catalogMinutes(crop.grow * 10)}`;
    let status = priceTag(crop.seed);
    if (have > 0) status = `У вас ${seedsWord(have, crop.tree)}`;
    const prices = cropCatalogPrices(id);
    let existingLabel = "На грядку";
    let newLabel = "С грядкой";
    if (crop.tree) {
      existingLabel = "В лунку";
      newLabel = "С лункой";
    }
    const priceRows = `<div class="catalog-prices">
      ${catalogPriceRow(existingLabel, prices.existingPlot)}
      ${catalogPriceRow(newLabel, prices.newPlot)}
    </div>`;
    let availability = "";
    let panelAction = "";
    let locked = "";
    if (!cropOpen) {
      const way = cropWay(id);
      status = way.text;
      availability = `<small class="plant-catalog-availability">${way.text}</small>`;
      if (way.where) panelAction = `<button type="button" class="gb-primary" data-towhere="${way.where}">${catalogWhereLabel(way.where)}</button>`;
      if (way.lab) panelAction = '<button type="button" class="gb-primary" data-tolab>В лабораторию</button>';
      if (panelAction) panelAction = `<div class="object-card-actions">${panelAction}</div>`;
    } else if (state.gold < prices.minimum) {
      availability = '<small class="plant-catalog-availability short">Не хватает золота</small>';
    } else if (state.gold < prices.newPlot) {
      availability = '<small class="plant-catalog-availability">Только на готовое место</small>';
    }
    if (!cropOpen || state.gold < prices.minimum) locked = "data-catalog-locked";
    const portrait = faceImg(id);
    const details = `${fighterCardDetails(id)}<p>${detail}</p>`;
    let detailAvailability = "";
    if (cropOpen) detailAvailability = availability;
    return `<article class="item crop-card plant-catalog-card" tabindex="0" role="button" aria-haspopup="dialog"
      aria-label="${crop.name}: ${existingLabel.toLowerCase()} ${prices.existingPlot}, ${newLabel.toLowerCase()} ${prices.newPlot}" data-kind="crop:${id}" data-select-kind="crop:${id}" data-action-label="Посадить" ${locked}>
      <div class="catalog-art">${portrait}</div>
      <h4>${crop.name}</h4>
      ${priceRows}${availability}
      <template>
        <div data-detail-art>${portrait}</div>
        <div data-detail-status>${status}</div>
        <div data-detail-body>${details}${priceRows}${detailAvailability}${panelAction}</div>
      </template>
    </article>`;
  }
  function buildingCard(kind) {
    const building = KINDS[kind];
    const source = UPGRADE_SOURCE.get(kind);
    const effects = EFFECTS[kind] || {};
    const picture = `<img loading="lazy" src="/assets/garden/obj/${building.pic}.png" alt="">`;
    let detail = ABOUT[kind]?.[0] || "Украшает огород.";
    if (!ABOUT[kind] && building.dwelling) detail = "Жилище огородника. Заменяет предыдущий дом.";
    const facts = buildingDetails(kind, effects);
    if (builtSlowly(kind)) facts.push(`Строится ${catalogMinutes(buildMin(kind))}`);
    else facts.push("Ставится сразу");
    if (building.level) facts.push(`С ${building.level} уровня`);
    if (building.max) facts.push(`Можно построить до ${building.max}`);
    if (building.unique) facts.push("Одна на огород");
    const next = nextStep(kind);
    if (next) facts.push(`Дальше можно улучшить до «${KINDS[next].name}»`);
    let status = "";
    let priceLabel = "Постройка";
    let price;
    let style = "";
    let handle = "";
    let action = "";
    let cardControl = 'tabindex="0" role="button" aria-haspopup="dialog"';
    if (source) {
      priceLabel = "Улучшение";
      price = upgradeCost(source, kind);
      const ready = readyUpgradeSource(kind);
      status = `Улучшите «${KINDS[source].name}»`;
      let disabled = "";
      if (!ready) {
        style = " poor";
        disabled = "disabled";
      }
      action = `<div class="object-card-actions"><button class="gb-primary" type="button" data-upgrade-kind="${kind}" ${disabled}>К улучшению</button></div>`;
    } else {
      price = priceOf(kind);
      const why = buildBlock(kind);
      const unaffordable = state.gold < price;
      if (why) {
        style = " poor";
        status = why;
      } else if (unaffordable) {
        style = " poor catalog-unaffordable";
        status = "Не хватает золота";
      }
      cardControl += ` data-select-kind="${kind}" data-action-label="Построить"`;
      if (why || unaffordable) cardControl += " data-catalog-locked";
      else handle = '<span class="catalog-handle" aria-hidden="true">⠿</span>';
    }
    const details = `<p>${detail}</p><p>${facts.join(" · ")}</p>`;
    const prices = `<div class="catalog-prices">${catalogPriceRow(priceLabel, price)}</div>`;
    return catalogCard(kind, building.name, picture, status, details, handle, action, style, { cardControl, prices });
  }
  function catalogCard(kind, name, picture, status, details, handle, action, style, { cardControl = "", prices = "" } = {}) {
    let detailsButton = "";
    if (!cardControl) detailsButton = `<button class="garden-key catalog-details-button" type="button" data-catalog-details aria-haspopup="dialog" aria-label="Подробнее: ${name}">Подробнее ›</button>`;
    return `<article class="item${style}" data-kind="${kind}" ${cardControl}>
      <div class="catalog-card-main">
        ${handle}<div class="catalog-art">${picture}</div>
        <div class="item-info"><h4>${name}</h4><b class="stock">${status}</b></div>
      </div>
      ${prices}${detailsButton}
      <template>
        <div data-detail-art>${picture}</div>
        <div data-detail-status>${status}</div>
        <div data-detail-body>${details}${prices}${action}</div>
      </template>
    </article>`;
  }
  function readyUpgradeSource(kind) {
    const source = UPGRADE_SOURCE.get(kind);
    if (!source || (!TEST && KINDS[kind].level > state.level)) return null;
    return state.objects.find((o) => o.kind === source && !building(o));
  }
  function renderDrawer(position) {
    if (catalog.hidden) return;
    position ??= readCatalogPosition();
    if (drawerMode === "plant") {
      const all = Object.keys(CROPS);
      const ids = [...all.filter(opened), ...all.filter((id) => !opened(id))];
      catalogList.innerHTML = [
        catalogGroup("Овощи", ids.filter((id) => !CROPS[id].tree).map(cropCard)),
        catalogGroup("Кусты и лозы", ids.filter((id) => BUSHES.includes(id)).map(cropCard)),
        catalogGroup("Деревья", ids.filter((id) => CROPS[id].tree && !BUSHES.includes(id)).map(cropCard)),
      ].join("");
      restoreCatalogPosition(position);
      return;
    }
    const available = [];
    const locked = [];
    for (const level of BUILD_CATALOG_LEVELS) {
      const group = BUILD_CATALOG_BY_LEVEL.get(level);
      const canUse = (kind) => {
        if (UPGRADE_SOURCE.has(kind)) return !!readyUpgradeSource(kind);
        return !buildBlock(kind);
      };
      const open = group.filter(canUse);
      const closed = group.filter((kind) => !canUse(kind));
      if (open.length) available.push(catalogGroup(`Уровень ${level}`, open.map(buildingCard)));
      if (closed.length) locked.push(catalogGroup(`Уровень ${level} · закрыто`, closed.map(buildingCard)));
    }
    const decor = DECOR_CATALOG.filter((kind) => KINDS[kind].pic).map(buildingCard);
    catalogList.innerHTML = [...available, ...locked, catalogGroup("Декор", decor)].join("");
    restoreCatalogPosition(position);
  }
  let drawerMode = "build";
  let catalogOpener = null;
  const catalog = $("#drawer");
  const catalogList = $("#drawerList");
  const catalogBackdrop = $("#catalogBackdrop");
  const catalogDetails = $("#catalogDetails");
  const catalogDetailsAction = $("#catalogDetailsAction");
  function readCatalogPosition() {
    const top = catalogList.scrollTop;
    if (top <= 0) return { top: 0 };
    const listTop = catalogList.getBoundingClientRect().top;
    for (const card of catalogList.querySelectorAll(".item[data-kind]")) {
      const rect = card.getBoundingClientRect();
      if (rect.bottom > listTop) return { top, kind: card.dataset.kind, offset: rect.top - listTop };
    }
    return { top };
  }
  function restoreCatalogPosition(position) {
    let top = 0;
    if (Number.isFinite(position.top)) top = position.top;
    if (typeof position.kind === "string" && Number.isFinite(position.offset)) {
      const card = catalogList.querySelector(`.item[data-kind="${CSS.escape(position.kind)}"]`);
      if (card) top = catalogList.scrollTop + card.getBoundingClientRect().top - catalogList.getBoundingClientRect().top - position.offset;
    }
    catalogList.scrollTop = top;
  }
  function rememberCatalogPosition() {
    if (catalog.hidden) return;
    state.catalogPositions = { ...state.catalogPositions, [drawerMode]: readCatalogPosition() };
  }
  function showDetails(title, picture, status, body, opener) {
    $("#catalogDetailsHeader").innerHTML = objectCardHeader("catalogDetailsTitle", title, picture, status);
    $("#catalogDetailsBody").innerHTML = body;
    opener.focus({ preventScroll: true });
    $("#catalogDetails .object-card-status").classList.toggle("short", status.startsWith("Не хватает золота"));
    catalogDetails.showModal();
    catalogDetails.querySelector(".object-card-scroll").scrollTop = 0;
    $("#catalogDetailsTitle").focus({ preventScroll: true });
  }
  function fighterCardDetails(id) {
    return `<p>${CROPS[id].words}</p>${cropBattleDetails(id)}`;
  }
  function showBazaarFighter(id, opener) {
    const crop = CROPS[id];
    catalogDetailsAction.parentElement.hidden = true;
    showDetails(crop.name, faceImg(id), `В Сборном пункте: ${state.barn[id] || 0}`, fighterCardDetails(id), opener);
  }
  function catalogActionControl(card) {
    if (card.matches("[data-select-kind],[data-fertilizer]")) return card;
    return null;
  }
  catalog.parentElement.addEventListener("keydown", (event) => {
    if (!event.target.matches(".garden-catalog .item[role=button]")) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (!event.repeat) event.target.click();
  });
  catalog.parentElement.addEventListener("click", (event) => {
    const card = event.target.closest(".garden-catalog .item");
    if (!card || (event.detail && performance.now() - catalogDragEndedAt < 150)) return;
    const template = card.querySelector("template").content;
    const handle = catalogActionControl(card);
    const alternative = template.querySelector("[data-towhere], [data-tolab]");
    catalogDetailsAction.parentElement.hidden = !handle || Boolean(alternative);
    if (handle) {
      const { actionLabel, selectKind, fertilizer } = handle.dataset;
      catalogDetailsAction.disabled = handle.matches(":disabled,[data-catalog-locked]");
      catalogDetailsAction.textContent = actionLabel;
      if (fertilizer) catalogDetailsAction.textContent = "Применить";
      catalogDetailsAction.onclick = () => {
        catalogDetails.close();
        if (fertilizer) prepareFertilizer(fertilizer, true);
        else chooseFromCatalog(selectKind);
      };
    }
    const opener = event.target.closest("button") || card.querySelector("[data-catalog-details]") || card;
    showDetails(card.querySelector("h4").textContent, template.querySelector("[data-detail-art]").innerHTML,
      template.querySelector("[data-detail-status]").innerHTML, template.querySelector("[data-detail-body]").innerHTML, opener);
  });
  const gardenDock = $("#bottom");
  const catalogDropControls = gardenDock.querySelectorAll(".garden-key, .garden-fight, .garden-status-line");
  let catalogDrag = null;
  let catalogDragEndedAt = -Infinity;
  function syncCatalogOverlay() {
    const open = !catalog.hidden || !$("#gardenFertPicker").hidden;
    catalogBackdrop.hidden = !open;
    gardenDock.inert = open;
    $("#gardenSigns").inert = open;
  }
  function toggleDrawer(open, mode = drawerMode, opener = null) {
    if (!catalog.hidden) {
      rememberCatalogPosition();
      save();
    }
    drawerMode = mode;
    catalog.dataset.mode = mode;
    catalog.hidden = !open;
    syncCatalogOverlay();
    $("#plantTab").setAttribute("aria-expanded", String(open && mode === "plant"));
    $("#drawerTab").setAttribute("aria-expanded", String(open && mode === "build"));
    if (open) {
      catalogOpener = opener;
      selectFertilizer(null);
      closeFertilizerPicker();
      setResourcesOpen();
      hideMenu();
      $("#drawerTitle").textContent = "Постройки";
      if (mode === "plant") $("#drawerTitle").textContent = "Посадки";
      renderDrawer(state.catalogPositions?.[mode] || { top: 0 });
      $("#drawerTitle").focus({ preventScroll: true });
    } else {
      clearCatalogDrag();
      catalogOpener?.focus({ preventScroll: true });
      catalogOpener = null;
    }
  }
  $("#drawerTab").onclick = (event) => toggleDrawer(true, "build", event.currentTarget);
  $("#plantTab").onclick = (event) => {
    finishGardenTour("plant");
    toggleDrawer(true, "plant", event.currentTarget);
  };
  catalogBackdrop.onclick = () => {
    if (performance.now() - catalogDragEndedAt < 150) return;
    if (catalog.hidden) closeFertilizerPicker(true);
    else toggleDrawer(false);
  };
  function hasGardenBackLayer() {
    return catalogDetails.open || inBazaar || panel || ghost || catalogDrag || fertilizerDrag || selectedFertilizer ||
      !catalog.hidden || !fertilizerPicker.hidden || !menu.hidden || !resourceDetails.hidden || !$("#place").hidden;
  }
  function gardenBack() {
    if (catalogDetails.open) catalogDetails.close();
    else if (inBazaar) returnToGarden();
    else if (panel) act("close");
    else if (catalogDrag?.moved) clearCatalogDrag();
    else if (ghost?.catalog) cancelCatalogPlacement();
    else if (!catalog.hidden) toggleDrawer(false);
    else if (fertilizerDrag) stopFertilizerDrag();
    else if (!fertilizerPicker.hidden) closeFertilizerPicker(true);
    else if (selectedFertilizer) cancelFertilizerSelection();
    else if (!menu.hidden) hideMenu();
    else if (ghost || !$("#place").hidden) endPlacing();
    else if (!resourceDetails.hidden) {
      resourceToggle.focus({ preventScroll: true });
      setResourcesOpen();
    }
  }
  document.addEventListener("keydown", (event) => {
    if (catalogDetails.open) return;
    if (event.key === "Escape" && hasGardenBackLayer()) {
      event.preventDefault();
      gardenBack();
    }
    if (event.key !== "Tab" || !panel) return;
    const sheet = $("#sheet");
    const controls = [...sheet.querySelectorAll("button:not(:disabled), a[href], [tabindex='0']")]
      .filter((control) => control.getClientRects().length);
    const active = document.activeElement;
    let edge = controls.at(-1);
    if (event.shiftKey) edge = controls[0];
    if (controls.includes(active) && active !== edge) return;
    event.preventDefault();
    let next = controls[0];
    if (event.shiftKey) next = controls.at(-1);
    (next || sheet.querySelector("#gardenObjectTitle"))?.focus();
  });
  function aimCatalogPlacement(sx, sy, dx = 0, dy = 0) {
    const [x, y] = toWorld(sx, sy);
    ghost.x = Math.round((x + dx) / 10) * 10;
    ghost.y = Math.round((y + dy) / 10) * 10;
    if (!ghost.crop) return;
    const object = objectAt(sx + dx * cam.zoom, sy + dy * cam.zoom);
    ghost.onGreenhouse = null;
    ghost.onBed = null;
    if (object && KINDS[object.kind].slots) {
      ghost.onGreenhouse = object;
      return;
    }
    ghost.onBed = emptyBedAt(ghost.x, ghost.y);
    if (ghost.onBed) {
      ghost.x = ghost.onBed.x;
      ghost.y = ghost.onBed.y;
    }
  }
  function catalogPlacement(choice) {
    if (choice.startsWith("crop:")) {
      const crop = choice.slice(5);
      if (!opened(crop)) return null;
      if (state.gold < cropCatalogPrices(crop).minimum) return null;
      return { kind: cropPlotKind(crop), crop, catalog: true };
    }
    if (buildBlock(choice) || state.gold < priceOf(choice)) return null;
    return { kind: choice, catalog: true };
  }
  function chooseFromCatalog(choice) {
    const placement = catalogPlacement(choice);
    if (!placement) return;
    catalogOpener = null;
    tool = null;
    toggleDrawer(false);
    ghost = placement;
    ghost.catalogChoice = choice;
    gardenDock.inert = true;
    $("#gardenSigns").inert = true;
    startCatalogPreview();
    $("#place").hidden = true;
    setResourcesOpen();
    showPlacementChecks();
  }

  function catalogMapPoint(event) {
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    if (hit !== catalogBackdrop) return null;
    const point = local(event);
    if (point.x < SAFE.l || point.x >= W - SAFE.r || point.y < SAFE.t || point.y >= H - SAFE.b) return null;
    const onControl = Array.from(catalogDropControls).some((element) => {
      const rect = element.getBoundingClientRect();
      return event.clientX >= rect.left && event.clientX < rect.right && event.clientY >= rect.top && event.clientY < rect.bottom;
    });
    if (onControl) return null;
    return point;
  }
  function clearCatalogDrag() {
    if (!catalogDrag) return;
    const { id, moved, preview, source, panel, fertilizer } = catalogDrag;
    catalogDrag = null;
    panel.classList.remove("is-dragged-out");
    if (preview && ghost === preview) ghost = null;
    if (moved) {
      catalogDragEndedAt = performance.now();
      if (fertilizer) clearCatalogFertilizerPreview();
    }
    if (source.hasPointerCapture(id)) source.releasePointerCapture(id);
  }
  function startCatalogDrag(event) {
    if (!event.isPrimary || catalogDrag || event.button !== 0) return;
    if (event.target.closest("[data-catalog-details]")) return;
    const card = event.target.closest(".item");
    if (!card) return;
    const control = catalogActionControl(card);
    if (!control || control.matches(":disabled,[data-catalog-locked]")) return;
    const { selectKind, fertilizer } = control.dataset;
    let preview = null;
    if (fertilizer) {
      if (!canSpendFertilizer(fertilizer)) return;
    } else {
      preview = catalogPlacement(selectKind);
      if (!preview) return;
    }
    // A vertical swipe is the list's own scroll (the cards are touch-action: pan-y): the browser takes it, with its
    // fling, and cancels this pointer. Scrolling it here by hand had no fling and was slow on a phone.
    catalogDrag = {
      id: event.pointerId, preview, fertilizer, source: event.currentTarget,
      panel: card.closest(".garden-catalog"), panelHidden: false,
      x: event.clientX, y: event.clientY, moved: false,
    };
  }
  catalogList.addEventListener("pointerdown", startCatalogDrag);
  catalog.parentElement.addEventListener("dragstart", (event) => {
    if (event.target.closest(".catalog-card-main,.plant-catalog-card")) event.preventDefault();
  });
  window.addEventListener("pointermove", (event) => {
    if (event.pointerId !== catalogDrag?.id) return;
    const { clientX, clientY } = event;
    const dx = clientX - catalogDrag.x;
    const dy = clientY - catalogDrag.y;
    if (!catalogDrag.moved) {
      if (Math.hypot(dx, dy) < 8) return;
      catalogDrag.moved = true;
      catalogDrag.source.setPointerCapture(event.pointerId);
    }
    catalogDrag.position = { clientX, clientY };
    if (!catalogDrag.panelHidden) {
      const bounds = catalogDrag.panel.getBoundingClientRect();
      if (clientX < bounds.left || clientX >= bounds.right || clientY < bounds.top || clientY >= bounds.bottom) {
        catalogDrag.panelHidden = true;
        catalogDrag.panel.classList.add("is-dragged-out");
      }
    }
    updateCatalogDragPreview();
  });
  function updateCatalogDragPreview() {
    const { position, fertilizer, preview } = catalogDrag;
    const point = catalogMapPoint(position);
    if (fertilizer) {
      drawCatalogFertilizerPreview(fertilizer, position, point);
    } else if (point) {
      ghost = preview;
      aimCatalogPlacement(point.x, point.y);
    } else if (ghost === preview) ghost = null;
  }
  function edgePanAxis(position, start, end, margin) {
    const towardStart = Math.min(1, Math.max(0, (start + margin - position) / margin));
    const towardEnd = Math.min(1, Math.max(0, (position - end + margin) / margin));
    return towardEnd - towardStart;
  }
  function panMapAtEdge(point, elapsed, edgePoint = point) {
    const { x, y } = point;
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const margin = Math.min(72, Math.min(W, H) * 0.14);
    const dx = edgePanAxis(edgePoint.x, SAFE.l, W - SAFE.r, margin);
    const dy = edgePanAxis(edgePoint.y, SAFE.t, H - SAFE.b, margin);
    if (!dx && !dy) return;
    const speed = 620;
    const distance = speed * Math.min(elapsed, 50) / (1000 * cam.zoom);
    const previousX = cam.x;
    const previousY = cam.y;
    cam.x += dx * distance;
    cam.y += dy * distance;
    clampCam();
    return cam.x !== previousX || cam.y !== previousY;
  }
  function panDuringItemDrag(elapsed) {
    if (ghost?.catalog && drag?.kind === "catalog") {
      const point = pointers.get(drag.id);
      if (!point || Math.hypot(point.x - point.x0, point.y - point.y0) < 10) return;
      const [left, top, width, height] = drawBox(ghost);
      const [x0, y0] = toScreen(left, top);
      const [x1, y1] = toScreen(left + width, top + height);
      const edge = { x: point.x, y: point.y };
      if (drag.edgeX < 0) edge.x = Math.min(edge.x, x0);
      if (drag.edgeX > 0) edge.x = Math.max(edge.x, x1);
      if (drag.edgeY < 0) edge.y = Math.min(edge.y, y0);
      if (drag.edgeY > 0) edge.y = Math.max(edge.y, y1);
      if (panMapAtEdge(point, elapsed, edge)) aimCatalogPlacement(point.x, point.y, drag.dx, drag.dy);
    } else if (catalogDrag?.panelHidden && panMapAtEdge(local(catalogDrag.position), elapsed)) {
      updateCatalogDragPreview();
    } else if (fertilizerDrag?.moving && panMapAtEdge(local(fertilizerDrag), elapsed)) {
      updateFertilizerPreview();
    }
  }
  window.addEventListener("pointerup", (event) => {
    if (event.pointerId !== catalogDrag?.id) return;
    const { moved, preview, fertilizer } = catalogDrag;
    const point = moved && catalogMapPoint(event);
    clearCatalogDrag();
    if (!point) return;
    if (fertilizer) {
      if (applyGardenFertilizer(fertilizerTarget(fertilizer, point.x, point.y), fertilizer)) closeFertilizerPicker(true);
      return;
    }
    ghost = preview;
    aimCatalogPlacement(point.x, point.y);
    const issue = catalogPlacementIssue();
    if (issue) {
      ghost = null;
      say(issue);
      return;
    }
    toggleDrawer(false);
    placeAct("ok");
  });
  function cancelCatalogPointer(event) {
    if (event.pointerId !== catalogDrag?.id) return;
    // Touch first captures on the card itself. Moving capture to the list must not cancel the drag.
    if (event.type === "lostpointercapture" && event.target !== catalogDrag.source) return;
    clearCatalogDrag();
  }
  window.addEventListener("pointercancel", cancelCatalogPointer);
  window.addEventListener("blur", clearCatalogDrag);
  catalogDetails.addEventListener("close", showNextLevelReward);
  catalogList.addEventListener("lostpointercapture", cancelCatalogPointer);
  function startCatalogPreview() {
    // Prefer the visible centre. If that spot is occupied, try nearby positions within the screen.
    const offsets = [
      [0, 0], [0, 1], [1, 0], [-1, 0], [0, -1],
      [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2],
      [2, 0], [-2, 0], [2, 1], [-2, 1], [0, -2],
    ];
    const yCenter = (H + SAFE.t - SAFE.b) / 2;
    const xCenter = (W + SAFE.l - SAFE.r) / 2;
    for (const [dx, dy] of offsets) {
      aimCatalogPlacement(xCenter + dx * W * 0.15, yCenter + dy * H * 0.14);
      if (catalogPlacementFits()) return;
    }
    aimCatalogPlacement(xCenter, yCenter);
  }
  function cropPlacementIssue() {
    const { crop, kind, onBed, onGreenhouse } = ghost;
    if (onGreenhouse) {
      if (!state.objects.includes(onGreenhouse) || building(onGreenhouse)) return "Дождитесь завершения строительства или улучшения.";
      if (CROPS[crop].tree) return "Саженец нужно посадить в лунку на огороде.";
      if (!hasFreeGreenhouseSlot(onGreenhouse)) return "В этой постройке нет свободных грядок.";
    }
    if (onBed && (onBed.crop || !state.objects.includes(onBed))) {
      return "Выберите свободное место или пустую грядку.";
    }
    if (onBed && !!CROPS[crop].tree !== !!onBed.pit) {
      if (CROPS[crop].tree) return "Для саженца нужна пустая лунка или свободный участок.";
      return "Для семян нужна пустая грядка или свободный участок.";
    }
    if (onBed && placementHidesPlot(onBed, onBed.x, onBed.y)) return hiddenPlantingMessage;
    let plotPrice = 0;
    if (!onBed && !onGreenhouse) plotPrice = priceOf(kind);
    const cost = cropPlantingCost(crop, plotPrice);
    if (state.gold >= cost) return "";
    if (!plotPrice) return `Не хватает золота на посадку. Нужно ${cost}.`;
    let plotLabel = "Новая грядка";
    if (kind === "pit") plotLabel = "Новая лунка";
    if (cost === plotPrice) return `Не хватает золота. ${plotLabel} стоит ${plotPrice}.`;
    return `${plotLabel} стоит ${plotPrice} золота. На посадку нужно ${cost}.`;
  }
  function catalogPlacementIssue() {
    if (!ghost.crop) {
      const blocked = buildBlock(ghost.kind);
      if (blocked) return `Постройка недоступна: ${blocked}.`;
      if (state.gold < priceOf(ghost.kind)) return "Не хватает золота на постройку.";
    } else {
      const issue = cropPlacementIssue();
      if (issue) return issue;
      if (ghost.onBed || ghost.onGreenhouse) return "";
    }
    if (!fits(ghost, ghost.x, ghost.y)) {
      if (placementHidesPlot(ghost, ghost.x, ghost.y)) {
        if (ghost.crop) return hiddenPlantingMessage;
        return "Здесь постройка закроет грядку или лунку.";
      }
      return "Здесь мало места. Выберите свободный участок.";
    }
    return "";
  }
  function catalogPlacementFits() {
    return !catalogPlacementIssue();
  }
  function catalogPlacementInView() {
    const [x, y] = toScreen(ghost.x, ghost.y);
    return x >= SAFE.l && x <= W - SAFE.r && y >= SAFE.t && y <= H - SAFE.b;
  }
  function positionPlacementChecks(valid) {
    const [x, y] = toScreen(ghost.x, ghost.y);
    const leftEdge = SAFE.l + 28;
    const rightEdge = W - SAFE.r - 28;
    const center = Math.max(leftEdge + 36, Math.min(rightEdge - 36, x));
    const halfWidth = KINDS[ghost.kind].foot[0] * cam.zoom;
    const spread = Math.min(105, Math.max(36, halfWidth + 24));
    const notice = $("#hint").getBoundingClientRect();
    const bottom = H - SAFE.b - 30;
    const top = Math.min(bottom, Math.max(SAFE.t + 92, notice.bottom + 26, y - 14));
    const cancel = $("#placementCancel");
    const okay = $("#placementOkay");
    cancel.style.left = Math.max(leftEdge, center - spread) + "px";
    okay.style.left = Math.min(rightEdge, center + spread) + "px";
    cancel.style.top = okay.style.top = top + "px";
    okay.disabled = !valid || !catalogPlacementInView();
  }
  function showPlacementChecks() {
    positionPlacementChecks(catalogPlacementFits());
    $("#placementChecks").hidden = false;
    const control = $("#placementOkay:enabled") || $("#placementCancel");
    control.focus({ preventScroll: true });
  }
  function cancelCatalogPlacement() {
    if (!ghost?.catalog) return;
    const choice = ghost.catalogChoice;
    let opener = $("#drawerTab");
    if (ghost.crop) opener = $("#plantTab");
    endPlacing();
    toggleDrawer(true, drawerMode, opener);
    if (choice) catalogList.querySelector(`[data-kind="${CSS.escape(choice)}"]`)?.focus({ preventScroll: true });
  }
  $("#placementCancel").onclick = cancelCatalogPlacement;
  $("#placementOkay").onclick = () => {
    if (ghost?.catalog && catalogPlacementInView() && catalogPlacementFits()) placeAct("ok");
  };
  function placeCatalogCrop() {
    const { crop, onBed, onGreenhouse } = ghost;
    const issue = catalogPlacementIssue();
    if (issue) return say(issue);
    const needsSeed = !(state.seeds[crop] > 0);
    const newBed = !onBed && !onGreenhouse;
    if (needsSeed && !buySeed(crop)) return;
    const freeBeds = state.freeBeds;
    const bedsBought = state.bedsBought;
    let bed = onBed;
    let bedPrice = 0;
    if (newBed) {
      bedPrice = priceOf(ghost.kind);
      bed = { kind: "bed", pit: !!CROPS[crop].tree, x: ghost.x, y: ghost.y, crop: null, at: 0 };
      state.gold -= bedPrice;
      paidFor(ghost.kind);
      state.objects.push(bed);
    }
    let planted;
    if (onGreenhouse) planted = sowSlot(onGreenhouse, slotsOf(onGreenhouse).find((slot) => !slot.crop), crop);
    else planted = sow(bed, crop);
    if (!planted) {
      if (newBed) {
        state.objects.splice(state.objects.indexOf(bed), 1);
        state.freeBeds = freeBeds;
        state.bedsBought = bedsBought;
        state.gold += bedPrice;
      }
      if (needsSeed) unbuySeed(crop);
      return say("Не удалось посадить. Выберите другое место.");
    }
    save();
    endPlacing();
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");
    say(`Посажено: ${CROPS[crop].name.toLowerCase()}.`);
  }
  catalogDetails.addEventListener("click", (event) => {
    if (event.target === catalogDetails) {
      const { left, right, top, bottom } = catalogDetails.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) catalogDetails.close();
      return;
    }
    const upgrade = event.target.closest("[data-upgrade-kind]:enabled");
    if (upgrade) {
      const source = readyUpgradeSource(upgrade.dataset.upgradeKind);
      if (!source) return;
      catalogDetails.close();
      toggleDrawer(false);
      infoObj = source;
      return open(infoCard);
    }
    const where = event.target.closest("[data-towhere]")?.dataset.towhere;
    if (where) {
      catalogDetails.close();
      return act("where", where);
    }
    if (event.target.closest("[data-tolab]")) {
      catalogDetails.close();
      toggleDrawer(false);
      open(labCard);
    }
  });

  // ---------- Placing and moving ----------
  // The bar at the bottom says plainly what each button does, for the one object in hand:
  //   new  — a bought object not yet placed: "Не покупать" / "Купить и поставить · N";
  //   move — an object picked up: "Вернуть на место" / "Продать за N" / "Поставить сюда";
  //   more — just placed a bought one: "Готово" / "Ещё одну · N" (the next appears beside it).
  let lastPlaced = null,
    razing = null; // a bed or building offered for razing (they are not moved)
  function placementIssue() {
    if (!fits(ghost.moving || ghost, ghost.x, ghost.y, ghost.upgradeOf)) return "Здесь тесно: вокруг нужен проход.";
    if (ghost.moving) return "";
    let cost = priceOf(ghost.kind);
    if (ghost.upgradeOf) cost = upgradeCost(ghost.upgradeOf.kind, ghost.kind);
    if (state.gold < cost) return "Не хватает золота.";
    return "";
  }
  function placeBar(mode) {
    const box = $("#place");
    const btn = (id, cls, label) => `<button type="button" class="${cls}" data-p="${id}">${label}</button>`;
    const priced = (label, cost) => {
      if (cost) return `${label} ${priceTag(cost)}`;
      return `${label} · даром`;
    };
    let actions;
    if (mode === "raze") {
      actions = btn("keep", "no", "Оставить") + btn("raze", "del", `Снести · вернётся ${priceTag(backPrice(razing))}`);
    } else if (mode === "new") {
      if (ghost.upgradeOf) {
        const cost = upgradeCost(ghost.upgradeOf.kind, ghost.kind);
        actions = btn("cancel", "no", "✕ Отмена") + btn("ok", "ok", priced("✓ Улучшить здесь", cost));
      } else {
        actions = btn("cancel", "no", "✕ Не покупать") + btn("ok", "ok", priced("✓ Купить и поставить", priceOf(ghost.kind)));
      }
    } else if (mode === "hold" || mode === "move") {
      const object = ghost.moving;
      actions = btn("cancel", "no", "↩ Вернуть на место");
      if (mode === "move") {
        if (!KINDS[object.kind].unique && !CORE.includes(object.kind) && !(object.kind === "bed" && object.crop)) {
          actions += btn("sell", "del", `Продать за ${priceTag(backPrice(object))}`);
        }
        actions += btn("ok", "ok", "✓ Поставить сюда");
      }
    } else {
      actions = btn("done", "no", "Готово") + btn("more", "ok", priced("+ Ещё одну", priceOf(lastPlaced.kind)));
    }
    box.innerHTML = actions;
    box.querySelectorAll("[data-p]").forEach((button) => {
      button.onclick = () => {
        if (button.classList.contains("del") && !button.classList.contains("sure")) {
          button.classList.add("sure");
          button.prepend("Точно? ");
          return;
        }
        placeAct(button.dataset.p);
      };
    });
    if (mode === "more") box.querySelector('[data-p="more"]').disabled = state.gold < priceOf(lastPlaced.kind);
    setResourcesOpen();
    $("#bottom").hidden = true;
    box.hidden = false;
  }
  function startPlacing() {
    hideMenu();
    lastPlaced = null;
    // The object in hand is always in sight: the view moves to it if it is off the screen.
    const [sx, sy] = toScreen(ghost.x, ghost.y - 80);
    if (sx < 40 || sx > W - 40 || sy < 60 || sy > H - 40) ([cam.x, cam.y] = [ghost.x, ghost.y - 80]), clampCam();
    if (ghost.moving) placeBar("move");
    else placeBar("new");
  }
  // The free spot nearest to an object (beside it first), for the next one of its kind.
  function spotBeside(o) {
    const [hw, d] = KINDS[o.kind].foot;
    for (const [dx, dy] of [[2 * hw + GAP, 0], [0, d + GAP], [-(2 * hw + GAP), 0], [0, -(d + GAP)], [2 * hw + GAP, d + GAP], [-(2 * hw + GAP), d + GAP]]) {
      const c = { x: o.x + dx, y: o.y + dy };
      if (fits({ kind: o.kind }, c.x, c.y)) return c;
    }
    return null;
  }
  function placeAct(what) {
    if (what === "cancel" || what === "done" || what === "keep") return endPlacing();
    if (what === "raze") {
      const o = razing;
      if (!o) return endPlacing();
      // Razed: gone, half its price back. A new one is bought and placed from the drawer.
      state.objects.splice(state.objects.indexOf(o), 1);
      state.gold += Math.floor((KINDS[o.kind].price || 0) / 2);
      for (const w of walkers) (w.jobs = w.jobs.filter((j) => j !== o)), w.doing === o && (w.doing = null), (w.aim = null);
      save();
      say(`Снесено: ${KINDS[o.kind].name.toLowerCase()} · +${Math.floor((KINDS[o.kind].price || 0) / 2)}`);
      renderDrawer();
      return endPlacing();
    }
    if (what === "more") {
      const c = lastPlaced && spotBeside(lastPlaced);
      if (!c) return say("Рядом нет места — откройте лавку и поставьте в другом месте.");
      ghost = { kind: lastPlaced.kind, ...c };
      return startPlacing();
    }
    if (what === "sell") {
      const o = ghost?.moving;
      if (!o) return;
      // Sold back for half its price.
      state.objects.splice(state.objects.indexOf(o), 1);
      state.gold += Math.floor((KINDS[o.kind].price || 0) / 2);
      for (const w of walkers) (w.jobs = w.jobs.filter((j) => j !== o)), w.doing === o && (w.doing = null), (w.aim = null);
      save();
      return endPlacing();
    }
    // ok
    if (!ghost) return;
    if (ghost.crop) return placeCatalogCrop();
    if (ghost.moving) {
      if (!fits(ghost.moving, ghost.x, ghost.y)) return say("Здесь тесно: вокруг нужен проход.");
      Object.assign(ghost.moving, { x: ghost.x, y: ghost.y });
      save();
      return endPlacing();
    }
    const k = KINDS[ghost.kind];
    if (ghost.upgradeOf) {
      const old = ghost.upgradeOf,
        cost = upgradeCost(old.kind, ghost.kind);
      if (state.gold < cost) return say("Не хватает золота.");
      state.objects.splice(state.objects.indexOf(old), 1);
      if (!fits(ghost, ghost.x, ghost.y)) return state.objects.push(old), say("Здесь тесно: вокруг нужен проход.");
      state.gold -= cost;
      Object.assign(old, { upgradingFrom: old.kind, kind: ghost.kind, x: ghost.x, y: ghost.y, buildFrom: state.time, buildUntil: state.time + buildMin(ghost.kind) * MINUTE, buildBoosted: false });
      state.objects.push(old);
      upMove = null;
      save();
      say(`Стройка: ${k.name.toLowerCase()} на новом месте.`);
      return endPlacing();
    }
    const blocked = buildBlock(ghost.kind);
    if (blocked) return say(`${k.name}: ${blocked}.`);
    if (state.gold < priceOf(ghost.kind)) return say("Не хватает золота.");
    if (!fits(ghost, ghost.x, ghost.y)) return say("Здесь тесно: вокруг нужен проход.");
    state.gold -= priceOf(ghost.kind);
    paidFor(ghost.kind);
    const o = { kind: ghost.kind, x: ghost.x, y: ghost.y };
    if (o.kind === "bed") Object.assign(o, { crop: null, at: 0 });
    // A pit set out is a bed for saplings.
    if (o.kind === "pit") Object.assign(o, { kind: "bed", pit: true, crop: null, at: 0 });
    // A building goes up as a construction site first.
    if (builtSlowly(o.kind)) Object.assign(o, { buildFrom: state.time, buildUntil: state.time + buildMin(o.kind) * MINUTE });
    if (k.dwelling) state.objects = state.objects.filter((q) => !KINDS[q.kind].dwelling);
    state.objects.push(o);
    save();
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");
    let notice = `Поставлено: ${k.name.toLowerCase()}.`;
    if (o.buildUntil) notice = `Стройка: ${k.name.toLowerCase()} — ${buildMin(o.kind)} мин.`;
    if (ghost.catalog) {
      endPlacing();
      say(notice);
      return;
    }
    // For placement opened outside the catalog, the bar can offer another copy.
    ghost = null;
    lastPlaced = o;
    say(notice);
    placeBar("more");
  }
  function endPlacing() {
    const active = document.activeElement;
    let restoreFocus = null;
    if (ghost?.catalog && $("#placementChecks").contains(active)) {
      restoreFocus = $("#drawerTab");
      if (ghost.crop) restoreFocus = $("#plantTab");
    }
    ghost = null;
    if (drag?.kind === "catalog") drag = null;
    razing = null;
    lastPlaced = null;
    $("#bottom").hidden = false;
    $("#bottom").inert = false;
    $("#gardenSigns").inert = false;
    $("#placementChecks").hidden = true;
    $("#place").hidden = true;
    restoreFocus?.focus({ preventScroll: true });
  }

  let selectedFertilizer = null;
  const fertilizerPicker = $("#gardenFertPicker");
  const fertilizerList = $("#gardenFertItems");
  const fertilizerTabs = $("#ferts").querySelectorAll("[data-category]");
  let fertilizerOpener = null;
  let fertilizerDrag = null;
  const fertilizerToken = $("#gardenFertToken");
  const fertilizerTokenArt = $("#gardenFertTokenArt");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const noFertilizerTarget = "Нет подходящих грядок. Нажмите на иконку предмета, чтобы убрать её.";
  const noBuildBoostTarget = "Нет строек или улучшений, которые можно ускорить.";
  let fertilizerTargetHint = false;

  function selectFertilizer(kind) {
    stopFertilizerDrag();
    selectedFertilizer = kind;
    fertilizerTargetHint = false;
    fertilizerToken.hidden = !kind;
    if (kind) {
      const item = FERTS[kind];
      fertilizerTokenArt.src = fertilizerArt(item);
      updateFertilizerPreview();
    }
    for (const tab of fertilizerTabs) tab.classList.toggle("is-selected", FERTS[kind]?.category === tab.dataset.category);
  }
  function closeFertilizerPicker(restoreFocus = false) {
    if (!fertilizerOpener) return;
    clearCatalogDrag();
    fertilizerPicker.hidden = true;
    syncCatalogOverlay();
    fertilizerOpener.setAttribute("aria-expanded", "false");
    if (restoreFocus) fertilizerOpener.focus({ preventScroll: true });
    fertilizerOpener = null;
  }
  function openFertilizerPicker(tab) {
    if (fertilizerOpener === tab) return closeFertilizerPicker(true);
    closeFertilizerPicker();
    selectFertilizer(null);
    hideMenu();
    setResourcesOpen();
    fertilizerOpener = tab;
    $("#gardenFertTitle").textContent = tab.title;
    let help = "Перетащите карточку на растущую грядку.";
    if (tab.dataset.category === "grow") help = "Перетащите ускоритель на растущую грядку или стройку.";
    $(".garden-fert-help").textContent = help;
    const cards = [];
    for (const [kind, item] of Object.entries(FERTS)) {
      if (item.category !== tab.dataset.category) continue;
      const count = state.items[kind] || 0;
      const picture = `<img src="${fertilizerArt(item)}" alt="">`;
      const details = `<p>${fertilizerEffect(item)}</p>`;
      let status = "";
      let prices = "";
      let style = "";
      let handle = '<span class="catalog-handle" aria-hidden="true">⠿</span>';
      let cardControl = `tabindex="0" role="button" aria-haspopup="dialog" data-fertilizer="${kind}"`;
      if (count > 0) status = `У вас ${count}`;
      else prices = `<div class="catalog-prices">${catalogPriceRow("Цена", item.price)}</div>`;
      if (!canSpendFertilizer(kind)) {
        status = "Не хватает золота";
        style = " poor catalog-unaffordable";
        handle = "";
        cardControl += " data-catalog-locked";
      }
      cards.push(catalogCard(`fertilizer:${kind}`, item.name, picture, status, details, handle, "", style, { cardControl, prices }));
    }
    fertilizerList.innerHTML = cards.join("");
    fertilizerPicker.querySelector(".drawer-list").scrollTop = 0;
    fertilizerPicker.hidden = false;
    syncCatalogOverlay();
    tab.setAttribute("aria-expanded", "true");
    $("#gardenFertTitle").focus({ preventScroll: true });
  }
  fertilizerList.addEventListener("pointerdown", startCatalogDrag);
  fertilizerList.addEventListener("lostpointercapture", cancelCatalogPointer);
  function drawCatalogFertilizerPreview(kind, event, point) {
    if (fertilizerToken.hidden) {
      fertilizerTokenArt.src = fertilizerArt(FERTS[kind]);
      fertilizerToken.classList.add("is-dragging");
      fertilizerToken.hidden = false;
    }
    fertilizerToken.style.left = event.clientX + "px";
    fertilizerToken.style.top = event.clientY + "px";
    fertilizerToken.classList.toggle("is-valid", !!point && canSpendFertilizer(kind) && canFert(fertilizerTarget(kind, point.x, point.y), kind));
  }
  function clearCatalogFertilizerPreview() {
    fertilizerToken.hidden = true;
    fertilizerToken.classList.remove("is-dragging", "is-valid");
    fertilizerToken.style.removeProperty("left");
    fertilizerToken.style.removeProperty("top");
  }
  for (const tab of fertilizerTabs) tab.onclick = () => openFertilizerPicker(tab);
  fertilizerToken.addEventListener("pointerdown", (event) => {
    if (!selectedFertilizer || !event.isPrimary || event.button !== 0 || fertilizerDrag) return;
    fertilizerDrag = { id: event.pointerId, clientX: event.clientX, clientY: event.clientY, moving: false };
    fertilizerToken.setPointerCapture(event.pointerId);
  });
  fertilizerToken.addEventListener("click", (event) => {
    if (event.detail === 0) cancelFertilizerSelection();
  });
  function cancelFertilizerSelection() {
    if (!selectedFertilizer) return;
    const restoreFocus = document.activeElement === fertilizerToken;
    const { category } = FERTS[selectedFertilizer];
    selectFertilizer(null);
    if (restoreFocus) $(`#ferts [data-category="${category}"]`).focus({ preventScroll: true });
  }
  function returnFertilizer(x, y) {
    const { category } = FERTS[selectedFertilizer];
    const tab = $(`#ferts [data-category="${category}"]`);
    cancelFertilizerSelection();
    if (reduceMotion.matches || !tab.getClientRects().length) return;

    const bounds = tab.getBoundingClientRect();
    const art = fertilizerTokenArt.cloneNode();
    art.removeAttribute("id");
    art.setAttribute("aria-hidden", "true");
    art.className = "garden-fert-return";
    fertilizerToken.after(art);
    const animation = art.animate([
      { transform: `translate(${x - 24}px, ${y - 48}px)` },
      { transform: `translate(${bounds.left + bounds.width / 2 - 24}px, ${bounds.top + bounds.height / 2 - 24}px) scale(.4)`, opacity: 0 },
    ], { duration: 230, easing: "ease-out" });
    animation.finished.then(() => art.remove(), () => art.remove());
  }
  function prepareFertilizer(kind, focusToken = false) {
    if (!canSpendFertilizer(kind)) return;
    closeFertilizerPicker();
    hideMenu();
    selectFertilizer(kind);
    if (focusToken) fertilizerToken.focus({ preventScroll: true });
    showFertilizerTargetHint(kind);
  }
  function showFertilizerTargetHint(kind) {
    fertilizerTargetHint = !state.objects.some((target) => canFert(target, kind));
  }
  function fertilizerTarget(kind, x, y) {
    if (FERTS[kind]?.buildFactor) return objectAt(x, y);
    const bed = bedUnder(x, y) || badgeUnder(x, y);
    if (bed) return bed;
    const object = objectAt(x, y);
    if (object?.kind === "bed") return object;
    return null;
  }
  function fertilizerDropTarget(clientX, clientY) {
    if (document.elementFromPoint(clientX, clientY) !== canvas) return null;
    const { x, y } = local({ clientX, clientY });
    return fertilizerTarget(selectedFertilizer, x, y);
  }
  function updateFertilizerPreview() {
    const position = fertilizerDrag;
    let x = W / 2;
    let y = H / 2;
    if (position?.moving) {
      x = position.clientX;
      y = position.clientY;
      fertilizerToken.style.left = x + "px";
      fertilizerToken.style.top = y + "px";
    } else {
      const bounds = canvas.getBoundingClientRect();
      x += bounds.left;
      y += bounds.top;
    }
    const bed = fertilizerDropTarget(x, y);
    fertilizerToken.classList.toggle("is-valid", canSpendFertilizer(selectedFertilizer) && canFert(bed, selectedFertilizer));
  }
  function stopFertilizerDrag() {
    if (!fertilizerDrag) return;
    const { id } = fertilizerDrag;
    fertilizerDrag = null;
    fertilizerToken.classList.remove("is-dragging");
    fertilizerToken.style.removeProperty("left");
    fertilizerToken.style.removeProperty("top");
    if (fertilizerToken.hasPointerCapture(id)) fertilizerToken.releasePointerCapture(id);
    if (selectedFertilizer) updateFertilizerPreview();
  }
  addEventListener("pointermove", (event) => {
    const drag = fertilizerDrag;
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.moving && Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) < 9) return;
    drag.moving = true;
    fertilizerToken.classList.add("is-dragging");
    drag.clientX = event.clientX;
    drag.clientY = event.clientY;
    updateFertilizerPreview();
  });
  addEventListener("pointerup", (event) => {
    const drag = fertilizerDrag;
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.moving) {
      if (Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) < 9) cancelFertilizerSelection();
      else returnFertilizer(event.clientX, event.clientY);
      return;
    }
    const target = fertilizerDropTarget(event.clientX, event.clientY);
    if (canFert(target, selectedFertilizer) && applyGardenFertilizer(target, selectedFertilizer)) selectFertilizer(null);
    else returnFertilizer(event.clientX, event.clientY);
  });
  fertilizerToken.addEventListener("lostpointercapture", (event) => {
    const drag = fertilizerDrag;
    if (!drag || drag.id !== event.pointerId) return;
    if (drag.moving) returnFertilizer(drag.clientX, drag.clientY);
    else stopFertilizerDrag();
  });
  function applyGardenFertilizer(bed, kind) {
    const item = FERTS[kind];
    if (item.buildFactor) {
      if (!bed || !building(bed)) {
        say("Ускоритель можно применить к строящейся или улучшаемой постройке.");
        return false;
      }
      if (bed.buildBoosted) {
        say("Этот этап стройки уже ускорен.");
        return false;
      }
    } else if (bed?.crop && ripe(bed)) {
      say("Эта грядка уже созрела. Выберите растущую.");
      return false;
    } else if (!bed?.crop || withered(bed)) {
      say("Расходник можно применить только к растущей грядке.");
      return false;
    } else if (!canFert(bed, kind)) {
      say("На этой грядке уже применён предмет этого типа.");
      return false;
    }
    if (!fertilize(bed, kind)) {
      say("Не хватает золота.");
      return false;
    }
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.("medium");
    floaters.push({ b: bed, text: item.emoji, t0: performance.now() });
    save();
    if (item.buildFactor) say("Оставшееся время стройки сокращено вдвое.");
    else if (item.category === "yield") say(`Удобрено: урожай +${bed.boost}.`);
    else say(`Ускорение роста ×${item.growthFactor}.`);
    return true;
  }

  // ---------- Garden controls ----------
  const resourceToggle = $("#dockToggle");
  const resourceDetails = $("#dockDetails");
  function setResourcesOpen(open = false) {
    resourceDetails.hidden = !open;
    resourceToggle.setAttribute("aria-expanded", String(open));
    if (open) updateGardenResources();
  }
  resourceToggle.onclick = () => setResourcesOpen(resourceDetails.hidden);
  // The phone's dead zones and Telegram's buttons, as the site's page measured them (it keeps no frame padding for
  // the garden): the controls stand inside them, the field goes under them.
  function safeZones() {
    let t = 0, r = 0, b = 0, l = 0;
    try {
      const pd = window.parent.document,
        probe = pd.createElement("div");
      probe.style.cssText = "position:fixed;visibility:hidden;top:0;left:0;width:var(--safe-left,0px);height:var(--safe-top,0px);padding:0 var(--safe-right,0px) var(--safe-bottom,0px) 0;box-sizing:content-box";
      pd.body.appendChild(probe);
      const cs = getComputedStyle(probe);
      (t = probe.offsetHeight - parseFloat(cs.paddingBottom)), (l = parseFloat(cs.width)), (r = parseFloat(cs.paddingRight)), (b = parseFloat(cs.paddingBottom));
      probe.remove();
    } catch {}
    const root = document.documentElement.style;
    root.setProperty("--st", t + "px");
    root.setProperty("--sr", r + "px");
    root.setProperty("--sb", b + "px");
    root.setProperty("--sl", l + "px");
    SAFE = { t, r, b, l };
  }
  safeZones();
  addEventListener("resize", () => setTimeout(safeZones, 50));
  if (window.parent !== window) {
    try {
      new MutationObserver(safeZones).observe(window.parent.document.documentElement, { attributes: true, attributeFilter: ["style"] });
    } catch {}
  }
  $("#gardenTestTools").hidden = !TEST;
  $("#speed").onclick = () => {
    tick();
    state.speed = state.speed === 1 ? 60 : 1;
    save();
  };
  $("#reset").onclick = () => {
    if (!confirm("Начать огород заново? Всё будет удалено.")) return;
    state = fresh();
    mend();
    selectFertilizer(null);
    closeFertilizerPicker();
    placeOrderBoard();
    placeBazaar();
    spaceGardenLandmarks();
    for (const w of walkers) Object.assign(w, { x: w.home[0], y: w.home[1], jobs: [], doing: null, aim: null, path: [], rest: 0 });
    tool = null;
    save();
    close();
    endPlacing();
    hideMenu();
    renderDrawer();
    fit();
    tutorialNextAt = 0;
  };
  let sayUntil = 0,
    sayText = "";
  function say(text) {
    sayText = text;
    // Long enough to be read: about 60 ms a letter, never under 2.5 s.
    sayUntil = performance.now() + Math.max(2500, text.length * 60);
  }
  let activeNotice = null;
  function showGardenNotices(text) {
    let surface = $("#hint");
    if (catalogDetails.open) surface = $("#detailNotices");
    else if (panel) surface = sheetNotice;
    else if (inBazaar) surface = $("#bazaarNotices");
    else if (!catalog.hidden && !catalog.classList.contains("is-dragged-out")) surface = $("#catalogNotices");
    else if (!fertilizerPicker.hidden && !fertilizerPicker.classList.contains("is-dragged-out")) surface = $("#fertilizerNotices");
    if (activeNotice !== surface) {
      activeNotice?.querySelectorAll("[role]").forEach((node) => { node.textContent = ""; });
      activeNotice = surface;
    }
    const alert = surface.querySelector('[role="alert"]');
    const status = surface.querySelector('[role="status"]');
    if (alert.textContent !== recoveryNotice) alert.textContent = recoveryNotice;
    if (status.textContent !== text) status.textContent = text;
  }
  let telegramBackButton;
  let telegramBackVisible = false;
  let telegramHost = window;
  try {
    if (window.parent.document) telegramHost = window.parent;
  } catch {}
  function syncTelegramBackButton() {
    if (!telegramBackButton) telegramBackButton = telegramHost.Telegram?.WebApp?.BackButton || window.Telegram?.WebApp?.BackButton;
    if (!telegramBackButton) return;
    const visible = Boolean(hasGardenBackLayer());
    if (telegramBackVisible === visible) return;
    telegramBackVisible = visible;
    if (visible) {
      telegramBackButton.onClick(gardenBack);
      telegramBackButton.show();
    } else {
      telegramBackButton.offClick(gardenBack);
      telegramBackButton.hide();
    }
  }
  addEventListener("pagehide", () => {
    if (!telegramBackVisible) return;
    telegramBackButton.offClick(gardenBack);
    telegramBackButton.hide();
    telegramBackVisible = false;
  });
  // ---------- Contextual recommendations for a new garden ----------
  const gardenTour = $("#gardenTour");
  const gardenTourTitle = $("#gardenTourTitle");
  const gardenTourText = $("#gardenTourText");
  const TUTORIAL_BEDS = 6;
  let tutorialTarget = null;
  let tutorialNextAt = 0;

  function tutorialProgress() {
    state.gardenTutorial ??= { prepare: !!state.gardenTourSeen, plant: state.tut === 5, battle: false, ripeBeds: [] };
    return state.gardenTutorial;
  }
  function recordTutorialBed(bed) {
    if (!state.tut || bed.kind !== "bed" || bed.pit) return false;
    const progress = tutorialProgress();
    if (progress.battle || progress.ripeBeds.length >= TUTORIAL_BEDS) return false;
    const key = bedKey(bed);
    if (progress.ripeBeds.includes(key)) return false;
    progress.ripeBeds.push(key);
    return true;
  }
  function tutorialAnchor() {
    if (tutorialTarget.control) {
      const box = tutorialTarget.control.getBoundingClientRect();
      const area = tutorialTarget.area.getBoundingClientRect();
      return { x: box.left + box.width / 2, left: area.left, right: area.right, top: area.top, bottom: area.bottom };
    }
    const object = tutorialTarget.object;
    const [left, top, width, height] = drawBox(object);
    const [screenLeft, screenTop] = toScreen(left, top);
    const [right, bottom] = toScreen(left + width, top + height);
    return { x: toScreen(object.x, object.y)[0], left: screenLeft, right, top: screenTop, bottom };
  }
  function positionGardenTour() {
    if (gardenTour.hidden) return;
    const anchor = tutorialAnchor();
    const { width, height } = gardenTour.getBoundingClientRect();
    const inset = 12;
    const minLeft = SAFE.l + inset;
    const maxLeft = W - SAFE.r - width - inset;
    const minTop = SAFE.t + inset;
    const maxTop = H - SAFE.b - height - inset;
    const center = Math.max(minLeft, Math.min(maxLeft, anchor.x - width / 2));
    const middle = Math.max(minTop, Math.min(maxTop, (anchor.top + anchor.bottom - height) / 2));
    const notice = $("#hint").getBoundingClientRect();
    const candidates = [[center, anchor.top - height - inset], [center, anchor.bottom + inset],
      [anchor.left - width - inset, middle], [anchor.right + inset, middle]];
    for (const [left, top] of candidates) {
      if (left < minLeft || left > maxLeft || top < minTop || top > maxTop) continue;
      if (notice.height && left < notice.right && left + width > notice.left &&
          top < notice.bottom && top + height > notice.top) continue;
      gardenTour.style.left = left + "px";
      gardenTour.style.top = top + "px";
      return;
    }
    gardenTour.hidden = true;
  }
  function showTutorialTip(step, target, title, text, art) {
    tutorialTarget = target;
    gardenTour.dataset.step = step;
    gardenTourTitle.textContent = title;
    gardenTourText.textContent = text;
    $("#gardenTourArt").src = art;
    if (target.object && !gardenViewRestored) {
      const anchor = tutorialAnchor();
      if (anchor.x < SAFE.l + 80 || anchor.x > W - SAFE.r - 80 || anchor.top < SAFE.t + 150 || anchor.bottom > H - SAFE.b - 30) {
        const { x, y } = target.object;
        const [, screenY] = toScreen(x, y);
        cam.x = x;
        cam.y += (screenY - H * .68) / cam.zoom;
        clampCam();
      }
    }
    gardenTour.hidden = false;
    positionGardenTour();
  }
  function finishGardenTour(step = gardenTour.dataset.step) {
    if (!tutorialTarget || step !== gardenTour.dataset.step) return;
    tutorialProgress()[step] = true;
    gardenTour.hidden = true;
    tutorialTarget = null;
    tutorialNextAt = performance.now() + 650;
    save();
  }
  $("#gardenTourSkip").onclick = () => finishGardenTour();
  function battleTutorialText(fight) {
    if (fight.classList.contains("ready")) return "Отряд готов. Нажмите «В бой», чтобы начать сражение.";
    return "Созрели шесть грядок. Соберите урожай и нажмите «В бой», когда в отряде будет шесть бойцов.";
  }
  function stepTut(now) {
    if (!state.tut) return;
    const progress = tutorialProgress();
    if (progress.battle && progress.plant && progress.prepare) return;
    const plots = beds().filter((bed) => !bed.pit && bed.crop);
    let changed = false;
    for (const bed of plots) {
      if (ripe(bed) && recordTutorialBed(bed)) changed = true;
    }
    if (changed) save();
    const controlsBlocked = pointers.size || ghost || tool || !menu.hidden || !catalog.hidden || !fertilizerPicker.hidden ||
      !resourceDetails.hidden || selectedFertilizer ||
      !$("#sheet").hidden || catalogDetails.open || $("#bottom").hidden;
    if (tutorialTarget) {
      const anchor = tutorialAnchor();
      const offscreen = anchor.x < SAFE.l || anchor.x > W - SAFE.r || anchor.bottom < SAFE.t || anchor.top > H - SAFE.b;
      gardenTour.hidden = Boolean(controlsBlocked || offscreen);
      if (!gardenTour.hidden && gardenTour.dataset.step === "battle") {
        const text = battleTutorialText(tutorialTarget.control);
        if (gardenTourText.textContent !== text) gardenTourText.textContent = text;
      }
      positionGardenTour();
      return;
    }
    if (controlsBlocked || pointers.size || now < tutorialNextAt) return;
    if (!progress.prepare) {
      const decor = state.objects.find((object) => ["crates-barrels", "hay-sacks"].includes(object.kind));
      if (decor && !plots.length) {
        showTutorialTip("prepare", { object: decor }, "Освободите место",
          "Нажмите на ящики или сено с мешками и удерживайте палец или кнопку мыши. В меню выберите «Передвинуть» или «Продать».",
          "/assets/garden/obj/" + KINDS[decor.kind].pic + ".png");
        return;
      }
      progress.prepare = true;
    }
    if (!progress.plant) {
      const started = new Set([...progress.ripeBeds, ...plots.map(bedKey)]);
      if (started.size < TUTORIAL_BEDS) {
        const plantTab = $("#plantTab");
        showTutorialTip("plant", { control: plantTab, area: plantTab.parentElement }, "Посадите 6 грядок",
          "Нажмите кнопку с ростком «Посадить», выберите семена и укажите место на карте. Засейте минимум шесть грядок.",
          "/assets/garden/bazaar-seed-sack.webp");
        return;
      }
      progress.plant = true;
    }
    if (!progress.battle && (progress.ripeBeds.length >= TUTORIAL_BEDS || state.tut === 5)) {
      const fight = $("#fight");
      showTutorialTip("battle", { control: fight, area: fight.parentElement }, "Первый бой", battleTutorialText(fight),
        "/assets/ui/hud/hud-battle-swords.png");
    }
  }

  function hint() {
    if (ghost?.catalog && ghost.crop) {
      const issue = catalogPlacementIssue();
      if (issue) return issue;
    }
    if (performance.now() < sayUntil) return sayText;
    if (fertilizerTargetHint) {
      if (FERTS[selectedFertilizer]?.buildFactor) return noBuildBoostTarget;
      return noFertilizerTarget;
    }
    if (ghost?.catalog) {
      if (!$("#placementChecks").hidden) {
        if (!catalogPlacementInView()) return "Коснитесь карты, чтобы выбрать новое место.";
        if (!$("#placementOkay").disabled) {
          if (ghost.crop && !ghost.onBed && !ghost.onGreenhouse) {
            const price = priceOf(ghost.kind);
            if (price > 0) return `Новое место для посадки: ${price} золота. Подтвердите или передвиньте.`;
          }
          return "Подтвердите место или передвиньте объект. Потяните за фон, чтобы сдвинуть карту.";
        }
        return catalogPlacementIssue();
      }
      return "Перетащите объект или сдвиньте карту.";
    }
    if (ghost) {
      if (ghost.back) return "";
      const issue = placementIssue();
      if (issue && !ghost.hold) return issue;
      const name = KINDS[ghost.kind].name.toLowerCase();
      if (ghost.hold) return `Перетащите: ${name}. Отпустите — встанет на место.`;
      if (ghost.moving) return `Перетащите: ${name}`;
      let cost = priceOf(ghost.kind);
      if (ghost.upgradeOf) cost = upgradeCost(ghost.upgradeOf.kind, ghost.kind);
      return `Поставьте: ${name} · ${cost || "даром"}`;
    }
    return "";
  }

  // ---------- The loop ----------
  // For testing (a hidden tab gets no animation frames): ?loop=timer runs the loop on a timer.
  const nextFrame = /[?&]loop=timer/.test(location.search) ? (cb) => setTimeout(() => cb(performance.now()), 16) : requestAnimationFrame;
  let saved = 0,
    // How long a frame takes to draw (smoothed), for checking by hand.
    drawMs = 0;
  let lastFrame = performance.now();
  // HUD text is written only when it changes.
  const shown = {};
  const RESOURCE_INFO = {
    water: {
      name: "Вода",
      icon: "💧",
      effect: `Вода нужна для полива и для построек с животными. Полив ускоряет оставшийся рост в ${WET.toLocaleString("ru-RU")} раза.`,
      shortage: "Если воды мало, часть грядок остаётся без полива и растёт с обычной скоростью.",
    },
    fert: {
      name: "Плодородие",
      icon: "🌿",
      effect: "Плодородие расходуется на засеянные грядки и посадки в теплицах.",
      shortage: "При нехватке урожай даёт на 1 бойца меньше. С каждой посадки всё равно можно собрать хотя бы одного бойца.",
    },
    energy: {
      name: "Энергия",
      icon: "⚡",
      effect: "Энергия питает насосы, мастерские, отапливаемые теплицы и другие постройки.",
      shortage: "При нехватке энергии все постройки, которые её потребляют, перестают работать.",
    },
    pollen: {
      name: "Опыление",
      icon: "🐝",
      effect: "При полном опылении сбор урожая даёт одного дополнительного бойца.",
      shortage: "Если опыления мало, бонус срабатывает лишь при части сборов. Без опыления бонуса нет.",
    },
  };
  const resourceTotals = $("#resourceTotals");
  resourceTotals.innerHTML = Object.entries(RESOURCE_INFO).map(([key, { name, icon }]) =>
    `<li><button class="garden-key garden-resource-row" type="button" data-resource="${key}" aria-haspopup="dialog">
      <span class="garden-resource-name"><span aria-hidden="true">${icon}</span><span>${name}</span></span><b class="garden-resource-balance"></b>
      <span class="garden-chevron" aria-hidden="true"></span>
    </button></li>`
  ).join("");
  const resourceRows = resourceTotals.querySelectorAll("[data-resource]");
  let selectedResource = "";
  resourceTotals.addEventListener("click", (event) => {
    const row = event.target.closest("[data-resource]");
    if (!row) return;
    selectedResource = row.dataset.resource;
    open(gardenResourceCard);
  });
  function gardenResourceCard() {
    const { name, effect, shortage } = RESOURCE_INFO[selectedResource];
    const { made, used } = resources()[selectedResource];
    const picture = objectPicture(KINDS[RES_FROM[selectedResource]].pic);
    const sources = Object.entries(EFFECTS)
      .filter(([, output]) => output[selectedResource] > 0)
      .map(([kind, output]) => `<li>${KINDS[kind].name} · +${output[selectedResource]}</li>`)
      .join("");
    let status = `Есть: ${made} · Нужно: ${used}`;
    if (made < used) status += ` · Не хватает: ${used - made}`;
    showObjectCard(name, picture, status,
      `<p>${effect}</p><p>${shortage}</p><p><b>Источники</b></p><ul class="object-card-facts">${sources}</ul>`, "garden-resource-card");
    $("#sheet .object-card-status").classList.toggle("short", made < used);
  }
  function returnToGardenResources() {
    close();
    setResourcesOpen(true);
    resourceTotals.querySelector(`[data-resource="${selectedResource}"]`)?.focus({ preventScroll: true });
  }
  function updateGardenResources() {
    const res = resources();
    const shortages = [];
    if (res.energy.made < res.energy.used) shortages.push("энергии");
    if (res.water.made < res.water.used) shortages.push("воды");
    if (res.fert.made < res.fert.used) shortages.push("плодородия");
    if (res.pollen.made < res.pollen.used) shortages.push("опыления");

    resourceToggle.classList.toggle("is-short", shortages.length > 0);
    let label = "Ресурсы";
    if (shortages.length) label += `. Не хватает ${shortages.join(" и ")}`;
    if (resourceToggle.getAttribute("aria-label") !== label) {
      resourceToggle.setAttribute("aria-label", label);
      resourceToggle.title = label;
    }
    if (resourceDetails.hidden) return;

    for (const row of resourceRows) {
      const { made, used } = res[row.dataset.resource];
      const balance = row.querySelector(".garden-resource-balance");
      let text = `${made}/${used}`;
      if (made < used) text = `Не хватает: ${used - made}`;
      if (balance.textContent !== text) balance.textContent = text;
      row.classList.toggle("short", made < used);
    }
  }
  addEventListener("pointerdown", (event) => {
    if (!resourceDetails.hidden && !resourceToggle.contains(event.target) && !resourceDetails.contains(event.target)) setResourcesOpen();
  });
  function showTop(el, value) {
    if (shown[el] === value) return;
    shown[el] = value;
    $(el).textContent = value;
  }
  const gardenSignLayer = $("#gardenSigns");
  const gardenSigns = gardenSignLayer.querySelectorAll("[data-landmark]");
  // The mounting points on the front of each sprite, as fractions of its width and height.
  const gardenSignMounts = {
    armory: [0.54, 0.45],
    "order-board": [0.50, 0.115],
    "market-tent": [0.52, 0.40],
  };
  let gardenSignZoom;
  for (const sign of gardenSigns) {
    sign.onclick = () => {
      const kind = sign.dataset.landmark;
      if (kind === "armory") open(barracksCard);
      else if (kind === "order-board") open(levelTaskBoard);
      else goToBazaar();
    };
  }
  function positionGardenSigns() {
    const hidden = $("#bottom").hidden || !$("#drawer").hidden || !$("#sheet").hidden;
    if (cam.zoom !== gardenSignZoom) {
      gardenSignZoom = cam.zoom;
      gardenSignLayer.style.setProperty("--garden-sign-scale", String(cam.zoom / 0.52));
    }
    for (const sign of gardenSigns) {
      const kind = sign.dataset.landmark;
      const building = state.objects.find((object) => object.kind === kind);
      if (hidden || !building || !pic[picOf(building)]?.naturalWidth) {
        if (!sign.hidden) sign.hidden = true;
        continue;
      }
      const [left, top, width, height] = drawBox(building);
      const [mountX, mountY] = gardenSignMounts[kind];
      const [x, y] = toScreen(left + width * mountX, top + height * mountY);
      const outside = x < SAFE.l || x > W - SAFE.r || y < SAFE.t || y > H - SAFE.b;
      if (sign.hidden !== outside) sign.hidden = outside;
      if (outside) continue;

      const anchorX = `${x}px`;
      const anchorY = `${y}px`;
      if (sign.style.left !== anchorX) sign.style.left = anchorX;
      if (sign.style.top !== anchorY) sign.style.top = anchorY;
    }
  }
  function frame(now) {
    // Asked for first, so one error in a frame does not stop the game for good.
    nextFrame(frame);
    syncTelegramBackButton();
    tick();
    stepPests(now);
    autoWater(now);
    stepLab();
    if (now >= nextGnomeSync) {
      syncGnomes();
      nextGnomeSync = now + 1000;
    }
    // A building put down, moved or taken away: every way is found again (an old one may lead through the new building).
    const lk = layoutKey();
    if (lk !== walkLayout) {
      walkLayout = lk;
      for (const w of walkers) w.aim = undefined;
    }
    for (const w of walkers) step(w, Math.min(1, (now - lastFrame) / 1000));
    panDuringItemDrag(now - lastFrame);
    lastFrame = now;
    if (now - saved > 5000) (saved = now), save();
    if (inBazaar) {
      showTop("#bazaarGold", state.gold.toLocaleString("ru"));
      let status = "";
      if (now < sayUntil) status = sayText;
      showGardenNotices(status);
      return;
    }
    const gold = state.gold;
    let goldText = String(gold);
    if (gold >= 1e6) {
      goldText = `${String(Math.floor(gold / 1e5) / 10).replace(".", ",")}м`;
    } else if (gold >= 10000) {
      goldText = `${String(Math.floor(gold / 100) / 10).replace(".", ",")}к`;
    }
    showTop("#gold", goldText);
    renderArmy();
    let speedText = "×1";
    if (state.speed !== 1) speedText = "×60";
    showTop("#speed", speedText);
    // The garden's four resources: given / needed (each shown once anything gives or needs it; red when short).
    if (now - (frame.resAt || 0) > 500) {
      frame.resAt = now;
      showTop("#ripeHarvest", String(readyHarvests()));
      updateGardenResources();
    }
    $("#speed").classList.toggle("on", state.speed !== 1);
    showGardenNotices(hint());
    const t0 = performance.now();
    draw(now);
    positionGardenSigns();
    drawMs = drawMs * 0.9 + (performance.now() - t0) * 0.1;
    drawBadges(now);
    stepTut(now);
    drawFloaters(now);
    drawFlyers(now);
  }
  // For checking by hand from the console: the camera, the people, the state and where a world point is on screen.
  window.garden = {
    cam,
    fits,
    step,
    walkers,
    get drawMs() {
      return drawMs;
    },
    get state() {
      return state;
    },
    screenOf: (x, y) => toScreen(x, y),
    // For tests from the console.
    debug: { get ghost() { return ghost; }, draw, walkers, animalGrid, drawBox, swarms, pic, fits, dogs, hens, ducks, falcons, clearAt, spawnPest, water, hitPest, pestOn, beds, fertilize, labCard: () => open(labCard) },
  };
  addEventListener("resize", () => {
    resize();
    positionGardenTour();
  });
  // The system's own long-press menus (Copy / Paste, the picture menu) would come up over the game's.
  document.addEventListener("contextmenu", (e) => e.preventDefault());
  document.addEventListener("selectstart", (e) => e.preventDefault());
  addEventListener("pagehide", () => {
    rememberGardenView();
    rememberCatalogPosition();
    save();
  });
  addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    canSave = false;
    location.reload();
  });
  // In Telegram on Android the page is often only hidden, never unloaded: save then too.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    rememberGardenView();
    rememberCatalogPosition();
    save();
  });
  // Restore the Сборный пункт and order board in older gardens.
  // Wide paths between beds both ways (26.11.2026, the beds' footprint grew with the new picture): in an older save
  // the beds are moved apart — one crowding a bed to its left in the same row goes right just enough, one crowding a
  // bed above goes down just enough (the rows below with it) — so they keep their order. Once.
  if (!state.bedsSpread2) {
    const [hw, d] = KINDS.bed.foot,
      bs = state.objects.filter((o) => o.kind === "bed").sort((a, b) => a.y - b.y || a.x - b.x);
    for (let i = 0; i < bs.length; i++)
      for (let j = 0; j < i; j++) {
        const q = bs[j],
          b = bs[i];
        if (Math.abs(q.x - b.x) >= 2 * hw + GAP || b.y - q.y >= d + GAP) continue;
        // In the same row: a little to the right; lower: down.
        if (b.y - q.y < 40) b.x = Math.ceil((q.x + 2 * hw + GAP) / 10) * 10;
        else b.y = Math.ceil((q.y + d + GAP) / 10) * 10;
      }
    state.bedsSpread2 = true;
    save();
  }
  if (!state.objects.some((o) => o.kind === "armory")) {
    const anchor = state.objects.find((o) => o.kind === "order-board") || { x: -1500, y: -1560 };
    const spots = [[0, 0], [600, 0], [900, 0], [-600, 0], [-300, 300], [600, 280], [300, 300], [0, 330], [1200, 300], [-300, 600], [600, 600], [0, 650]];
    for (const [dx, dy] of spots) {
      const armory = { kind: "armory", x: anchor.x + dx, y: anchor.y + dy };
      if (fits(armory, armory.x, armory.y)) {
        state.objects.push(armory);
        save();
        break;
      }
    }
  }
  const boardPlaced = placeOrderBoard();
  const marketPlaced = placeBazaar();
  const rowSpaced = spaceGardenLandmarks();
  if (boardPlaced || marketPlaced || rowSpaced || migratedGnomeBag || awaySummary?.gold) save();
  tick();
  fit(readGardenView());
  clampCam();
  function awayCard() {
    const a = awaySummary;
    const elapsed = catalogMinutes(Math.round(a.away));
    const events = [];
    if (a.water) events.push(`Водонос полил грядок: ${a.water}`);
    if (a.pest) events.push(`Сторож прогнал вредителей: ${a.pest}`);
    if (a.pestsLeft) events.push(`На грядках вредители: ${a.pestsLeft} — прогоните (или поставьте чучело, курятник, будку, пруд)`);
    if (a.gold) events.push(`Зачислено золота: ${a.gold}`);
    showObjectCard("Пока вас не было", '<img src="/assets/garden/icon-basket.png" alt="">', `Прошло ${elapsed}`,
      `<ul class="object-card-facts">${events.map((event) => `<li>${event}</li>`).join("")}</ul>
      <div class="object-card-actions"><button class="gb-primary" type="button" data-do="close">Продолжить</button></div>`, "away-card");
  }
  if (inBazaar) {
    document.title = "Рынок";
    $("#gardenPage").hidden = true;
    bazaarPage.hidden = false;
    function updateBazaarQuantity(form) {
      confirmMerchantSale = "";
      const id = form.dataset.bazaarQuantity;
      const trade = BAZAAR_QUANTITY_ACTIONS[form.dataset.bazaarAction];
      const quantity = bazaarTradeQuantity(trade, id, form.elements.quantity.valueAsNumber);
      const available = bazaarQuantityLimit(trade, id);
      let price = trade.price(id);
      if (form.elements.price) {
        const value = form.elements.price.valueAsNumber;
        price = bazaarOrderPrice(value, quantity);
        form.querySelector('[value="all"]').disabled = !available || !bazaarOrderPrice(value, available);
        form.querySelector('[data-bazaar-field="price"][data-bazaar-step="-1"]').disabled = value === 1;
      }
      form.querySelector("output").innerHTML = inlinePrice(quantity * price);
      form.querySelector('[type="submit"]').disabled = !quantity || !price;
      form.querySelector('[data-bazaar-field="quantity"][data-bazaar-step="-1"]').disabled = quantity === 1;
      form.querySelector('[data-bazaar-field="quantity"][data-bazaar-step="1"]').disabled = quantity === available;
    }
    bazaarShelf.addEventListener("input", (event) => {
      const form = event.target.closest("[data-bazaar-quantity]");
      if (form) updateBazaarQuantity(form);
    });
    bazaarShelf.addEventListener("click", (event) => {
      const button = event.target.closest("[data-bazaar-step]");
      if (!button) return;
      const form = button.form;
      const id = form.dataset.bazaarQuantity;
      const trade = BAZAAR_QUANTITY_ACTIONS[form.dataset.bazaarAction];
      const available = bazaarQuantityLimit(trade, id);
      if (!available) return;
      const field = button.dataset.bazaarField;
      const input = form.elements[field];
      const step = Number(button.dataset.bazaarStep);
      if (field === "price") {
        const current = bazaarOrderPrice(input.valueAsNumber, 1);
        input.value = Math.max(1, Math.min(Number.MAX_SAFE_INTEGER, current + step));
      } else {
        const quantity = bazaarTradeQuantity(trade, id, input.valueAsNumber);
        input.value = Math.max(1, Math.min(available, quantity + step));
      }
      updateBazaarQuantity(form);
    });
    bazaarShelf.addEventListener("submit", (event) => {
      const form = event.target.closest("[data-bazaar-quantity]");
      if (!form) return;
      event.preventDefault();
      const id = form.dataset.bazaarQuantity;
      const action = form.dataset.bazaarAction;
      if (action === "list") {
        let requested = form.elements.quantity.valueAsNumber;
        if (event.submitter?.value === "all") requested = "all";
        act("list", `${id}:${requested}:${form.elements.price.valueAsNumber}`);
        return;
      }
      const quantity = bazaarTradeQuantity(BAZAAR_QUANTITY_ACTIONS[action], id, form.elements.quantity.valueAsNumber);
      if (quantity) act(action, `${id}:${quantity}`);
    });
    bazaarPage.addEventListener("click", (event) => {
      const button = event.target.closest("[data-do]");
      if (!button) return;
      const { do: action, arg } = button.dataset;
      if (action === "backgarden") return returnToGarden();
      if (action === "bazaar-fighter") return showBazaarFighter(arg, button);
      const nav = button.closest("nav");
      act(action, arg);
      if (action === "btab") (nav || bazaarPage).querySelector('[data-do="btab"][aria-pressed="true"]')?.focus({ preventScroll: true });
    });
    bazaarCard(gardenQuery.get("tab"));
    showGardenNotices("");
    nextFrame(frame);
    return;
  }
  const lastBattle = state.lastBattle;
  if (lastBattle) {
    delete state.lastBattle;
    save();
  }
  const fertilizer = gardenQuery.get("fertilizer");
  if (FERTS[fertilizer] && state.items[fertilizer] > 0) prepareFertilizer(fertilizer);
  if (!recoveryNotice) {
    if (lastBattle) say(`Итог боя: +${lastBattle.gold} золота, +${lastBattle.glory} славы.`);
    else if (awaySummary) open(awayCard);
  }
  showGardenNotices(hint());
  nextFrame(frame);
})();
