const STORAGE_KEY = "ascenda-rpg-save";

const ATTRIBUTES = {
  strength: {
    name: "Forca",
    description: "Treino fisico, potencia e disciplina corporal.",
  },
  dexterity: {
    name: "Destreza",
    description: "Agilidade, coordenacao, precisao e execucao refinada.",
  },
  constitution: {
    name: "Constituicao",
    description: "Saude, energia, recuperacao e resistencia.",
  },
  intelligence: {
    name: "Inteligencia",
    description: "Estudo, analise, aprendizado e repertorio.",
  },
  wisdom: {
    name: "Sabedoria",
    description: "Reflexao, equilibrio mental e autoconhecimento.",
  },
  charisma: {
    name: "Carisma",
    description: "Comunicacao, presenca social e influencia.",
  },
};

const CLASS_RULES = [
  { name: "Guerreiro", keys: ["strength", "constitution"] },
  { name: "Ladino", keys: ["dexterity", "charisma"] },
  { name: "Mago", keys: ["intelligence", "wisdom"] },
  { name: "Monge", keys: ["wisdom", "constitution"] },
  { name: "Bardo", keys: ["charisma", "wisdom"] },
  { name: "Paladino", keys: ["constitution", "charisma"] },
];

const TITLE_RULES = [
  { name: "Iniciante Desperto", check: (s) => s.level >= 2 },
  { name: "Guardiao do Ritmo", check: (s) => s.streak >= 3 },
  { name: "Corpo em Forja", check: (s) => s.attributes.strength >= 8 },
  { name: "Mente Afiada", check: (s) => s.attributes.intelligence >= 8 },
  { name: "Voz de Impacto", check: (s) => s.attributes.charisma >= 8 },
  { name: "Renascido das Cinzas", check: (s) => s.condition === "Recuperando" },
];

const SKILL_RULES = [
  { name: "Segundo Folego", check: (s) => s.streak >= 5 },
  { name: "Foco Profundo", check: (s) => s.attributes.intelligence >= 10 },
  { name: "Regeneracao", check: (s) => s.attributes.constitution >= 10 },
  { name: "Presenca Magnetica", check: (s) => s.attributes.charisma >= 10 },
];

const MISSION_BANK = {
  strength: [
    "Treine 20 minutos com intensidade real.",
    "Complete uma sessao de exercicios de membros inferiores.",
    "Faca um bloco curto de treino mesmo sem motivacao.",
  ],
  dexterity: [
    "Pratique algo que exija coordenacao por 15 minutos.",
    "Treine mobilidade e controle corporal.",
    "Execute uma tarefa tecnica com foco total.",
  ],
  constitution: [
    "Bata sua meta de agua hoje.",
    "Durma no horario planejado.",
    "Faca uma caminhada de recuperacao e cuide da energia.",
  ],
  intelligence: [
    "Estude sem distrações por 25 minutos.",
    "Leia e resuma um conteudo relevante.",
    "Resolva um problema que voce esta evitando.",
  ],
  wisdom: [
    "Escreva um diario curto e honesto.",
    "Medite por 10 minutos.",
    "Revise seus padroes e escolha um ajuste consciente.",
  ],
  charisma: [
    "Inicie uma conversa importante hoje.",
    "Envie uma mensagem que fortaleça uma relacao.",
    "Pratique comunicacao com presenca e clareza.",
  ],
};

function createInitialState() {
  return {
    characterName: "",
    profileComplete: false,
    appearance: {
      sex: "neutral",
      build: "balanced",
      skinTone: "tan",
      hairStyle: "short",
    },
    level: 1,
    xp: 0,
    streak: 0,
    className: "Indefinida",
    condition: "Vigoroso",
    lastActionDate: null,
    titles: ["Viajante do Inicio"],
    skills: [],
    history: [],
    attributes: {
      strength: 1,
      dexterity: 1,
      constitution: 1,
      intelligence: 1,
      wisdom: 1,
      charisma: 1,
    },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    return { ...createInitialState(), ...JSON.parse(raw) };
  } catch {
    return createInitialState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function xpNeededForNextLevel(level) {
  return Math.round(100 + (level - 1) * 55 + Math.pow(level - 1, 1.45) * 18);
}

function totalAttributeCap(level) {
  return 6 + (level - 1) * 4;
}

function totalAttributePoints() {
  return Object.values(state.attributes).reduce((sum, value) => sum + value, 0);
}

function availableAttributePoints() {
  return Math.max(0, totalAttributeCap(state.level) - totalAttributePoints());
}

function averageAttributeValue() {
  return totalAttributePoints() / Object.keys(ATTRIBUTES).length;
}

function daysBetween(dateA, dateB) {
  const utcA = Date.UTC(dateA.getFullYear(), dateA.getMonth(), dateA.getDate());
  const utcB = Date.UTC(dateB.getFullYear(), dateB.getMonth(), dateB.getDate());
  return Math.floor((utcB - utcA) / 86400000);
}

function sameLocalDay(dateA, dateB) {
  return (
    dateA.getFullYear() === dateB.getFullYear() &&
    dateA.getMonth() === dateB.getMonth() &&
    dateA.getDate() === dateB.getDate()
  );
}

function applyDecay() {
  if (!state.lastActionDate) return;
  const lastDate = new Date(state.lastActionDate);
  const today = new Date();
  const gap = daysBetween(lastDate, today);

  if (gap <= 1) {
    state.condition = "Vigoroso";
    return;
  }

  if (gap === 2) {
    state.condition = "Fadiga";
    state.streak = Math.max(0, state.streak - 1);
    return;
  }

  if (gap <= 4) {
    state.condition = "Enfraquecido";
    state.streak = 0;
    return;
  }

  state.condition = "Recuperando";
  state.streak = 0;
  const key = strongestAttributeKey();
  state.attributes[key] = Math.max(1, state.attributes[key] - 1);
}

function strongestAttributeKey() {
  return Object.keys(state.attributes).sort(
    (a, b) => state.attributes[b] - state.attributes[a]
  )[0];
}

function inferClass() {
  const winner = CLASS_RULES.map((rule) => ({
    name: rule.name,
    score: state.attributes[rule.keys[0]] + state.attributes[rule.keys[1]],
  })).sort((a, b) => b.score - a.score)[0];

  state.className = winner && winner.score >= 6 ? winner.name : "Indefinida";
}

function refreshRewards() {
  state.titles = Array.from(
    new Set([
      "Viajante do Inicio",
      ...TITLE_RULES.filter((rule) => rule.check(state)).map((rule) => rule.name),
    ])
  );

  state.skills = Array.from(
    new Set(SKILL_RULES.filter((rule) => rule.check(state)).map((rule) => rule.name))
  );
}

function calculateActionRewards({ difficulty, duration, missionType }) {
  const difficultyFactor = Number(difficulty);
  const durationFactor = Math.min(3, Math.max(1, Math.floor(Number(duration) / 20)));
  const typeBonus = {
    daily: 0,
    weekly: 12,
    challenge: 24,
    recovery: 8,
  }[missionType];

  let xpGain = difficultyFactor * 14 + durationFactor * 8 + typeBonus;

  if (state.streak > 0) {
    xpGain += Math.min(20, state.streak * 2);
  }

  return xpGain;
}

function gainLevelIfNeeded() {
  let needed = xpNeededForNextLevel(state.level);
  while (state.xp >= needed) {
    state.xp -= needed;
    state.level += 1;
    needed = xpNeededForNextLevel(state.level);
  }
}

function registerAction(payload) {
  applyDecay();

  const xpGain = calculateActionRewards(payload);
  const availablePoints = availableAttributePoints();
  const attrGain = Math.min(availablePoints, Math.min(2, payload.difficulty));

  state.xp += xpGain;
  state.attributes[payload.primaryAttribute] += attrGain;

  const now = new Date();
  if (!state.lastActionDate) {
    state.streak = 1;
  } else {
    const lastAction = new Date(state.lastActionDate);
    const gap = daysBetween(lastAction, now);

    if (sameLocalDay(lastAction, now)) {
      state.streak = Math.max(1, state.streak);
    } else if (gap === 1) {
      state.streak += 1;
    } else {
      state.streak = 1;
    }
  }

  state.lastActionDate = now.toISOString();
  state.condition = payload.missionType === "recovery" ? "Recuperando" : "Vigoroso";

  state.history.unshift({
    name: payload.actionName,
    text: `+${xpGain} XP em ${ATTRIBUTES[payload.primaryAttribute].name} | ${payload.notes || "Sem observacoes"}`,
    date: now.toLocaleDateString("pt-BR"),
  });

  state.history = state.history.slice(0, 8);

  gainLevelIfNeeded();
  inferClass();
  refreshRewards();
  saveState();
  render();
}

function generateMissions() {
  const entries = Object.keys(ATTRIBUTES);
  const levelBand = state.level <= 5 ? "Base" : state.level <= 15 ? "Intermediaria" : "Avancada";

  return entries.slice(0, 6).map((key, index) => {
    const missionText = MISSION_BANK[key][(state.level + index) % MISSION_BANK[key].length];
    return {
      title: `${levelBand}: ${ATTRIBUTES[key].name}`,
      description: missionText,
      type: state.level <= 5 ? "Diaria" : state.level <= 15 ? "Semanal" : "Desafio",
    };
  });
}

function renderAttributes() {
  const container = document.getElementById("attributesList");
  const template = document.getElementById("attributeTemplate");
  container.innerHTML = "";
  const totalCap = totalAttributeCap(state.level);
  const totalPoints = totalAttributePoints();
  const freePoints = availableAttributePoints();
  document.getElementById("attrCapText").textContent = `Limite total de status: ${totalPoints} / ${totalCap}`;
  document.getElementById("statusPointValue").textContent = `${freePoints} livres`;
  document.getElementById("radarRankValue").textContent = buildRankLabel();

  Object.entries(ATTRIBUTES).forEach(([key, config]) => {
    const node = template.content.firstElementChild.cloneNode(true);
    node.querySelector("h3").textContent = config.name;
    node.querySelector("p").textContent = config.description;
    node.querySelector(".attribute-value").textContent = state.attributes[key];
    node.querySelector(".attribute-progress").textContent = `${buildAttributeTier(state.attributes[key])}`;
    container.appendChild(node);
  });

  renderRadar();
}

function renderMissions() {
  const container = document.getElementById("missionsList");
  const template = document.getElementById("missionTemplate");
  container.innerHTML = "";

  generateMissions().forEach((mission) => {
    const node = template.content.firstElementChild.cloneNode(true);
    node.querySelector("h3").textContent = mission.title;
    node.querySelector("p").textContent = mission.description;
    node.querySelector(".mission-tag").textContent = mission.type;
    container.appendChild(node);
  });
}

function renderRewards() {
  const titlesList = document.getElementById("titlesList");
  const skillsList = document.getElementById("skillsList");
  titlesList.innerHTML = "";
  skillsList.innerHTML = "";

  state.titles.forEach((title) => {
    const item = document.createElement("li");
    item.textContent = title;
    titlesList.appendChild(item);
  });

  if (state.skills.length === 0) {
    const item = document.createElement("li");
    item.textContent = "Nenhuma ainda";
    skillsList.appendChild(item);
  } else {
    state.skills.forEach((skill) => {
      const item = document.createElement("li");
      item.textContent = skill;
      skillsList.appendChild(item);
    });
  }
}

function renderHistory() {
  const container = document.getElementById("historyList");
  const template = document.getElementById("historyTemplate");
  container.innerHTML = "";

  if (state.history.length === 0) {
    const empty = document.createElement("article");
    empty.className = "history-card";
    empty.textContent = "Nenhuma acao registrada ainda.";
    container.appendChild(empty);
    return;
  }

  state.history.forEach((entry) => {
    const node = template.content.firstElementChild.cloneNode(true);
    node.querySelector("strong").textContent = entry.name;
    node.querySelector("span").textContent = entry.date;
    node.querySelector("p").textContent = entry.text;
    container.appendChild(node);
  });
}

function renderOverview() {
  const needed = xpNeededForNextLevel(state.level);
  const fill = Math.min(100, (state.xp / needed) * 100);
  const displayName = state.characterName || "Heroi sem nome";

  document.getElementById("levelValue").textContent = state.level;
  document.getElementById("classValue").textContent = state.className;
  document.getElementById("xpText").textContent = `${state.xp} / ${needed}`;
  document.getElementById("xpFill").style.width = `${fill}%`;
  document.getElementById("conditionValue").textContent = state.condition;
  document.getElementById("streakValue").textContent = `${state.streak} dias`;
  document.getElementById("lastActionValue").textContent = state.lastActionDate
    ? new Date(state.lastActionDate).toLocaleDateString("pt-BR")
    : "Nenhuma";
  document.getElementById("characterNameValue").textContent = displayName;
  document.getElementById("characterNameTop").textContent = displayName;
  document.getElementById("characterNameInput").value = state.characterName;
  document.getElementById("characterSummary").textContent = buildCharacterSummary();
  renderAvatar();
  renderOnboardingVisibility();
}

function render() {
  renderOverview();
  renderAttributes();
  renderMissions();
  renderRewards();
  renderHistory();
}

function buildCharacterSummary() {
  const bestKey = strongestAttributeKey();
  const bestName = ATTRIBUTES[bestKey].name;
  const summaries = {
    strength: "Postura mais imponente e presenca fisica em crescimento.",
    dexterity: "Movimentos mais leves, precisos e ageis.",
    constitution: "Corpo mais resistente e energia mais estavel.",
    intelligence: "Olhar mais atento e aura de foco mental.",
    wisdom: "Expressao mais calma e presenca equilibrada.",
    charisma: "Presenca social mais forte e magnetica.",
  };

  return `${summaries[bestKey]} Seu atributo dominante e ${bestName}.`;
}

function buildAttributeTier(value) {
  if (value >= 18) return "Lendario";
  if (value >= 14) return "Elite";
  if (value >= 10) return "Avancado";
  if (value >= 7) return "Treinado";
  if (value >= 4) return "Base forte";
  return "Inicial";
}

function buildRankLabel() {
  const avg = averageAttributeValue();
  if (avg >= 16) return "Rank mestre";
  if (avg >= 12) return "Rank veterano";
  if (avg >= 8) return "Rank avancado";
  if (avg >= 5) return "Rank treinado";
  return "Rank inicial";
}

function renderRadar() {
  const shape = document.getElementById("radarShape");
  const values = [
    state.attributes.strength,
    state.attributes.charisma,
    state.attributes.wisdom,
    state.attributes.intelligence,
    state.attributes.constitution,
    state.attributes.dexterity,
  ];
  const maxValue = Math.max(10, totalAttributeCap(state.level));
  const centerX = 150;
  const centerY = 150;
  const radius = 114;
  const angles = [-90, -30, 30, 90, 150, 210];

  const points = values.map((value, index) => {
    const ratio = Math.min(value / maxValue, 1);
    const radians = (angles[index] * Math.PI) / 180;
    const x = centerX + Math.cos(radians) * radius * ratio;
    const y = centerY + Math.sin(radians) * radius * ratio;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  shape.setAttribute("points", points.join(" "));
}

function renderAvatar() {
  const avatar = document.getElementById("characterAvatar");
  const hair = document.getElementById("avatarHair");
  const hat = document.getElementById("avatarHat");
  const goggles = document.getElementById("avatarGoggles");
  const {
    strength,
    dexterity,
    constitution,
    intelligence,
    wisdom,
    charisma,
  } = state.attributes;

  const torsoWidth = 40 + Math.min(strength * 2, 28);
  const armWidth = 10 + Math.min(strength, 10);
  const legHeight = 58 + Math.min(dexterity * 2, 22);
  const legWidth = 12 + Math.min(constitution, 8);
  const headSize = 40 + Math.min(intelligence, 10);
  const eyeSize = 4 + Math.min(wisdom, 4);
  const auraSize = 80 + Math.min(charisma * 6, 80);
  const auraOpacity = Math.min(0.35 + charisma * 0.04, 0.9);
  const { sex, build, skinTone, hairStyle } = state.appearance;

  let torsoColor = "#4a83ff";
  let torsoColorDark = "#274a96";
  let skinTop = "#ddb185";
  let skinBottom = "#b9784f";
  let hairColor = "#231714";
  let hairWidth = 42;
  let hairHeight = 18;
  let hatWidth = 62;
  let hatHeight = 24;
  let hatColor = "#382720";
  let coatColor = "#6f4c39";
  let coatColorDark = "#33231b";

  if (skinTone === "light") {
    skinTop = "#f1d2b1";
    skinBottom = "#d29a74";
  } else if (skinTone === "brown") {
    skinTop = "#ba825c";
    skinBottom = "#87553b";
  } else if (skinTone === "dark") {
    skinTop = "#82553f";
    skinBottom = "#543226";
  }

  if (hairStyle === "long") {
    hairWidth = 48;
    hairHeight = 30;
  } else if (hairStyle === "ponytail") {
    hairWidth = 44;
    hairHeight = 26;
  } else if (hairStyle === "shaved") {
    hairWidth = 30;
    hairHeight = 8;
    hairColor = "#4b342d";
  }

  if (sex === "female") {
    hairColor = hairStyle === "shaved" ? hairColor : "#432a24";
  } else if (sex === "neutral") {
    hairColor = hairStyle === "shaved" ? hairColor : "#2c2430";
  }

  if (state.className === "Guerreiro") {
    torsoColor = "#d96b4f";
    torsoColorDark = "#873525";
    coatColor = "#7e4a34";
    coatColorDark = "#3d2219";
  } else if (state.className === "Mago") {
    torsoColor = "#7d73ff";
    torsoColorDark = "#4335a8";
    coatColor = "#5e4f8d";
    coatColorDark = "#2c254c";
  } else if (state.className === "Monge") {
    torsoColor = "#69b78f";
    torsoColorDark = "#2d7454";
    coatColor = "#54735f";
    coatColorDark = "#23372b";
  } else if (state.className === "Bardo") {
    torsoColor = "#d46eb9";
    torsoColorDark = "#7d2f69";
    coatColor = "#7c4f68";
    coatColorDark = "#3d2230";
  } else if (state.className === "Paladino") {
    torsoColor = "#d2b561";
    torsoColorDark = "#8d742e";
    coatColor = "#806939";
    coatColorDark = "#403217";
  }

  let torsoBase = torsoWidth;
  let armBase = armWidth;
  let legBase = legWidth;

  if (build === "athletic") {
    torsoBase += 8;
    armBase += 2;
  } else if (build === "lean") {
    torsoBase -= 4;
    legBase -= 1;
  } else if (build === "arcane") {
    torsoBase -= 2;
    hairHeight += 4;
  }

  if (sex === "female") {
    torsoBase = Math.max(36, torsoBase - 2);
    hairHeight += 6;
    hatWidth -= 2;
  } else if (sex === "male") {
    armBase += 1;
    hatWidth += 2;
  }

  if (build === "arcane") {
    hatHeight += 8;
    coatColor = "#4c3b34";
    coatColorDark = "#241a17";
  }

  if (build === "lean") {
    hatWidth -= 4;
  }

  avatar.style.setProperty("--torso-width", `${torsoBase}px`);
  avatar.style.setProperty("--arm-width", `${armBase}px`);
  avatar.style.setProperty("--leg-height", `${legHeight}px`);
  avatar.style.setProperty("--leg-width", `${legBase}px`);
  avatar.style.setProperty("--head-size", `${headSize}px`);
  avatar.style.setProperty("--eye-size", `${eyeSize}px`);
  avatar.style.setProperty("--aura-size", `${auraSize}px`);
  avatar.style.setProperty("--aura-opacity", `${auraOpacity}`);
  avatar.style.setProperty("--torso-color", torsoColor);
  avatar.style.setProperty("--torso-color-dark", torsoColorDark);
  avatar.style.setProperty("--skin-top", skinTop);
  avatar.style.setProperty("--skin-bottom", skinBottom);
  avatar.style.setProperty(
    "--aura-color",
    `rgba(${Math.min(255, 80 + charisma * 12)}, ${Math.min(220, 110 + wisdom * 7)}, ${Math.min(255, 140 + intelligence * 8)}, 0.42)`
  );
  avatar.style.setProperty("--hair-width", `${hairWidth}px`);
  avatar.style.setProperty("--hair-height", `${hairHeight}px`);
  avatar.style.setProperty("--hair-color", hairColor);
  avatar.style.setProperty("--hat-width", `${hatWidth}px`);
  avatar.style.setProperty("--hat-height", `${hatHeight}px`);
  avatar.style.setProperty("--hat-color", hatColor);
  avatar.style.setProperty("--coat-color", coatColor);
  avatar.style.setProperty("--coat-color-dark", coatColorDark);
  hair.dataset.style = hairStyle;
  hat.dataset.sex = sex;
  goggles.style.opacity = hairStyle === "shaved" ? "0.85" : "1";
}

function renderOnboardingVisibility() {
  const overlay = document.getElementById("onboardingOverlay");
  overlay.classList.toggle("visible", !state.profileComplete);
}

function openCharacterEditor() {
  document.getElementById("setupCharacterName").value = state.characterName;
  document.getElementById("setupSex").value = state.appearance.sex;
  document.getElementById("setupBuild").value = state.appearance.build;
  document.getElementById("setupSkinTone").value = state.appearance.skinTone;
  document.getElementById("setupHairStyle").value = state.appearance.hairStyle;
  document.getElementById("onboardingOverlay").classList.add("visible");
}

function populateAttributeSelect() {
  const select = document.getElementById("primaryAttribute");
  Object.entries(ATTRIBUTES).forEach(([key, config]) => {
    const option = document.createElement("option");
    option.value = key;
    option.textContent = config.name;
    select.appendChild(option);
  });
}

function bindEvents() {
  document.getElementById("onboardingForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    state.characterName = formData.get("characterName").toString().trim();
    state.appearance.sex = formData.get("sex").toString();
    state.appearance.build = formData.get("build").toString();
    state.appearance.skinTone = formData.get("skinTone").toString();
    state.appearance.hairStyle = formData.get("hairStyle").toString();
    state.profileComplete = true;
    saveState();
    render();
  });

  document.getElementById("identityForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = document.getElementById("characterNameInput");
    state.characterName = input.value.trim();
    saveState();
    render();
  });

  document.getElementById("editCharacterButton").addEventListener("click", openCharacterEditor);

  document.getElementById("actionForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    registerAction({
      actionName: formData.get("actionName").toString().trim(),
      primaryAttribute: formData.get("primaryAttribute").toString(),
      difficulty: Number(formData.get("difficulty")),
      missionType: formData.get("missionType").toString(),
      duration: Number(formData.get("duration")),
      notes: formData.get("notes").toString().trim(),
    });
    event.currentTarget.reset();
    document.getElementById("duration").value = 25;
  });

  document.getElementById("refreshMissionsButton").addEventListener("click", renderMissions);
  document.getElementById("resetButton").addEventListener("click", () => {
    state = createInitialState();
    saveState();
    render();
  });
}

let state = loadState();
applyDecay();
inferClass();
refreshRewards();
saveState();
populateAttributeSelect();
bindEvents();
render();
