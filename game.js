"use strict";

const machines = [
  { icon: "⌁", name: "Sonde de terrain", cost: 10, rate: 0.5 },
  { icon: "▣", name: "Microserveur", cost: 50, rate: 3 },
  { icon: "▤", name: "Baie de calcul", cost: 260, rate: 15 },
  { icon: "✧", name: "Grille neuronale", cost: 1250, rate: 75 },
];
const upgrades = [
  { icon: "↟", name: "Signal amplifié", cost: 25, effect: "Collecte manuelle ×2", click: 2, production: 1 },
  { icon: "⚙", name: "Horloge optimisée", cost: 90, effect: "Production passive ×2", click: 1, production: 2 },
  { icon: "ϟ", name: "Collecte parallèle", cost: 180, effect: "Collecte manuelle ×3", click: 3, production: 1 },
  { icon: "✺", name: "Réseau synchronisé", cost: 600, effect: "Production passive ×2", click: 1, production: 2 },
];
const goals = [
  { label: "Installer une sonde", reached: () => state.owned[0] > 0, progress: () => state.balance / machineCost(0) },
  { label: "Installer un microserveur", reached: () => state.owned[1] > 0, progress: () => state.balance / machineCost(1) },
  { label: "Installer une baie de calcul", reached: () => state.owned[2] > 0, progress: () => state.balance / machineCost(2) },
  { label: "Installer une grille neuronale", reached: () => state.owned[3] > 0, progress: () => state.balance / machineCost(3) },
  { label: "Acquérir toutes les améliorations", reached: () => state.upgraded.every(Boolean), progress: () => state.upgraded.filter(Boolean).length / upgrades.length },
];
const key = "idle-data-lab-v1";
const offlineLimit = 8 * 60 * 60;
const get = (id) => document.getElementById(id);
const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const compact = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });
const format = (value) => (value < 10000 ? number : compact).format(value);

function freshState() {
  return {
    balance: 0,
    total: 0,
    owned: machines.map(() => 0),
    upgraded: upgrades.map(() => false),
    updated: Date.now(),
  };
}

function load() {
  const clean = freshState();
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (!saved) return clean;
    return {
      balance: Number.isFinite(saved.balance) && saved.balance >= 0 ? saved.balance : 0,
      total: Number.isFinite(saved.total) && saved.total >= 0 ? saved.total : 0,
      owned: machines.map((_, i) => {
        const count = saved.owned?.[i];
        return Number.isInteger(count) && count >= 0 && count <= 2000 ? count : 0;
      }),
      upgraded: upgrades.map((_, i) => saved.upgraded?.[i] === true),
      updated: Number.isFinite(saved.updated) ? saved.updated : clean.updated,
    };
  } catch {
    return clean;
  }
}

let state = load();
let active = "machines";
let rows = [];
let animation;

function multiplier(type) {
  return upgrades.reduce((result, upgrade, i) => state.upgraded[i] ? result * upgrade[type] : result, 1);
}

function rate() {
  return machines.reduce((result, machine, i) => result + machine.rate * state.owned[i], 0) * multiplier("production");
}

function machineCost(i) {
  return Math.ceil(machines[i].cost * 1.17 ** state.owned[i]);
}

function earn(amount) {
  state.balance += amount;
  state.total += amount;
}

function advance() {
  const now = Date.now();
  const elapsed = Math.min(offlineLimit, Math.max(0, (now - state.updated) / 1000));
  const earned = elapsed * rate();
  earn(earned);
  state.updated = now;
  return earned;
}

function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
    get("save-status").textContent = "Sauvegarde locale";
  } catch {
    get("save-status").textContent = "Sauvegarde indisponible";
  }
}

function announce(message) {
  get("announcement").textContent = message;
}

function buy(i) {
  advance();
  const isMachine = active === "machines";
  const item = (isMachine ? machines : upgrades)[i];
  const cost = isMachine ? machineCost(i) : item.cost;
  if (state.balance < cost || (!isMachine && state.upgraded[i])) {
    render();
    return;
  }
  state.balance -= cost;
  if (isMachine) state.owned[i]++;
  else state.upgraded[i] = true;
  announce(item.name + " · achat effectué");
  save();
  render();
}

function mountCatalog(category) {
  active = category;
  const isMachine = category === "machines";
  get("machines").setAttribute("aria-pressed", isMachine);
  get("upgrades").setAttribute("aria-pressed", !isMachine);
  get("shop-description").textContent = isMachine
    ? "Installe des machines pour produire des données en continu."
    : "Renforce la collecte manuelle ou la production de toutes tes machines.";
  rows = (isMachine ? machines : upgrades).map((item, i) => {
    const row = document.createElement("article");
    row.className = "item";
    // Catalog entries come from the fixed definitions above.
    row.innerHTML = `<span class="item-icon" aria-hidden="true">${item.icon}</span>
      <div><h3>${item.name}</h3><p></p></div><button class="buy" type="button"></button>`;
    const detail = row.querySelector("p");
    const button = row.querySelector("button");
    button.addEventListener("click", () => buy(i));
    return { row, detail, button, item };
  });
  get("catalog").replaceChildren(...rows.map(({ row }) => row));
  render();
}

function render() {
  get("balance").textContent = format(Math.floor(state.balance));
  get("rate").textContent = format(rate());
  get("power").textContent = format(multiplier("click"));
  get("total").textContent = format(Math.floor(state.total)) + " données produites au total";

  const isMachine = active === "machines";
  rows.forEach(({ detail, button, item }, i) => {
    const acquired = !isMachine && state.upgraded[i];
    const cost = isMachine ? machineCost(i) : item.cost;
    const label = acquired ? "Acquis" : format(cost);
    detail.textContent = isMachine
      ? "+" + format(item.rate * multiplier("production")) + " / s par machine · En service " + state.owned[i]
      : item.effect;
    button.textContent = label;
    button.setAttribute("aria-disabled", acquired || state.balance < cost);
    button.setAttribute("aria-label", item.name + " · " + (acquired ? label : label + " unités"));
  });

  const goal = goals.find((entry) => !entry.reached());
  get("goal-value").textContent = goal?.label ?? "Tous les objectifs sont atteints";
  get("goal-progress").value = goal ? Math.min(1, goal.progress()) : 1;
}

get("collect").addEventListener("click", () => {
  advance();
  const amount = multiplier("click");
  earn(amount);
  const gain = get("gain");
  gain.textContent = "+" + format(amount);
  animation?.cancel();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    animation = gain.animate(
      [{ opacity: 1, transform: "translateY(8px)" }, { opacity: 0, transform: "translateY(-28px)" }],
      { duration: 460 },
    );
  }
  render();
});

get("machines").addEventListener("click", () => mountCatalog("machines"));
get("upgrades").addEventListener("click", () => mountCatalog("upgrades"));
get("reset").addEventListener("click", () => {
  if (confirm("Effacer la partie et recommencer à zéro ?")) {
    state = freshState();
    save();
    mountCatalog("machines");
    announce("Partie réinitialisée.");
  }
});

const offlineEarned = advance();
mountCatalog("machines");
if (offlineEarned >= 1) announce(format(Math.floor(offlineEarned)) + " données produites en ton absence.");
save();
setInterval(() => {
  advance();
  render();
}, 200);
setInterval(save, 2000);
function saveProgress() {
  advance();
  save();
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") saveProgress();
});
window.addEventListener("pagehide", saveProgress);
