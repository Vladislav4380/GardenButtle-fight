function objectCardHeader(titleId, title, picture, status) {
  let statusBadge = "";
  if (status) statusBadge = `<p class="object-card-status">${status}</p>`;
  return `<header class="object-card-header"><div class="object-card-art">${picture}</div>
    <div><h3 id="${titleId}" tabindex="-1">${title}</h3>${statusBadge}</div></header>`;
}

function fillObjectCard(dialog, title, picture, status, body) {
  const titleId = dialog.getAttribute("aria-labelledby");
  dialog.querySelector("[data-object-card-header]").innerHTML = objectCardHeader(titleId, title, picture, status);
  dialog.querySelector("[data-object-card-body]").innerHTML = body;
}

const fighterTagLabels = {
  guard: "страж", shooter: "стрелок", fighter: "боец", fruit: "плод",
  root: "корнеплод", grain: "зерно", greens: "зелень",
};

function fighterKind(hero) {
  return fighterTagLabels[HERO_TAGS[hero]?.[1]] || "";
}

function fighterRoleAndKind(hero) {
  return (HERO_TAGS[hero] || []).map((tag) => fighterTagLabels[tag]).join(" · ");
}

const fighterStatIcons = {
  health: `<path fill="#d73234" d="M12 21 3.8 13.1a5.5 5.5 0 0 1 7.8-7.8l.4.4.4-.4a5.5 5.5 0 0 1 7.8 7.8Z"/>
    <path fill="#ef5b4f" stroke="none" d="M12 18.6 5 11.8a3.8 3.8 0 0 1 5.4-5.3l1.6 1.6 1.6-1.6a3.8 3.8 0 0 1 5.3 5.5Z"/><path stroke="#ffd4a9" d="M6 9.6a2 2 0 0 1 2.2-2.2"/>`,
  armor: `<path fill="#dc9a3e" d="M12 1.8 21 5v7c0 4.5-3.8 8-9 10.2C6.8 20 3 16.5 3 12V5Z"/>
    <path fill="#397a97" d="m12 5 6 2v5c0 3-2.2 5.4-6 7.2C8.2 17.4 6 15 6 12V7Z"/><path fill="#8dd0de" stroke="none" d="m12 6.2 4.8 1.7V12c0 2.5-1.8 4.7-4.8 6.2Z"/>`,
  damage: `<path fill="#a4c4ca" d="m7.3 13.8 1.8 3.4L21 7l.9-4.8-4.8.9Z"/>
    <path stroke="#f5f3d1" d="m10 13.1 8.7-8.2"/><path fill="#ab673c" d="m7.9 15.3 1.8 1.8-4.3 4.3-1.8-1.8Z"/><path fill="#e8a641" d="M5.1 11.8 12.2 19l-1.5 1.5-7.1-7.1Z"/><circle fill="#ecc76b" cx="3.9" cy="20.2" r="1.6"/>`,
  range: `<circle fill="#d28a41" cx="11" cy="13" r="9"/><circle fill="#f3dc9d" cx="11" cy="13" r="6.5"/>
    <circle fill="#ca5042" cx="11" cy="13" r="3.5"/><path stroke="#453725" d="m11 13 9-9"/><path fill="#8eba52" d="m17 7 1-4 3-1v4l-4 1Z"/>`,
  tempo: `<path fill="#cf9138" d="M9 2h6v4H9Z"/><circle fill="#ae8dba" cx="12" cy="13.4" r="8.7"/>
    <circle fill="#e5cce0" cx="12" cy="13.4" r="6.5"/><path stroke="#54345d" d="M12 9.4v4l2.8 1.6"/><circle fill="#54345d" stroke="none" cx="12" cy="13.4" r="1"/>`,
  movement: `<path fill="#739640" d="M8 3.2h7.2V12l2 2.4h3.2a2 2 0 0 1 2 2v3.5H2.3v-3.4l4.3-4.9Z"/>
    <path fill="#a9bd5e" stroke="none" d="M8.8 5.2H14v5.4H7.8Z"/><path fill="#b47141" d="M2.3 18h20.1v2.8H2.3Z"/><path stroke="#edd58b" d="M9 8h3m-4 3h3"/>`,
};
const fighterStatNumber = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });

function fighterCardDetails(hero) {
  const stats = TFT_SPECS[hero];
  if (!stats) return "";
  const format = (value) => fighterStatNumber.format(value);
  let rangeUnit = "клетки";
  if (stats.range === 1) rangeUnit = "клетка";
  if (stats.range >= 5) rangeUnit = "клеток";
  const facts = [
    ["health", "Здоровье", format(stats.max)],
    ["armor", "Броня", format(stats.armor)],
    ["damage", "Урон за удар", format(stats.ad)],
    ["range", "Дальность", `${stats.range} ${rangeUnit}`],
    ["tempo", "Темп атаки", `Раз в ${format(1 / stats.attackSpeed)} с`],
    ["movement", "Движение", `${format(stats.step)} с на клетку`],
  ];
  const labels = facts.map(([icon, label, value]) => `<div class="fighter-stat">
    <svg viewBox="0 0 24 24" fill="none" stroke="#573319" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${fighterStatIcons[icon]}</svg>
    <dt>${label}</dt><dd>${value}</dd>
  </div>`).join("");
  return `<p>${fighterRoleAndKind(hero)}</p>
    <p><b>${stats.role}</b></p>
    <dl class="fighter-stats" aria-label="Характеристики бойца">${labels}</dl>
    <div class="fighter-mana">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="#4c9bc9" stroke="#234863" stroke-width="1.3" d="M12 2.4c2.3 4.9 7 8.2 7 12.3a7 7 0 0 1-14 0c0-4.1 4.7-7.4 7-12.3Z"/><path d="M8 14.2a4 4 0 0 0 1.7 3.1" fill="none" stroke="#b7e6ef" stroke-width="1.6" stroke-linecap="round"/></svg>
      <div><b>Мана</b> <span>На старте ${stats.manaStart} · Для умения ${stats.mana}</span></div>
    </div>
    <p><b>Умение</b> ${TFT_ABILITIES[hero]}</p>
    ${roleCounterNote(hero)}${heroMatchupNotes(hero)}`;
}

globalThis.gardenFighterCards = {
  names: TFT_NAMES,
  details: fighterCardDetails,
  fill: fillObjectCard,
};
