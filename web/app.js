import {
  formatPercent,
  getCalculatorConstants,
  simulateComboProbability
} from "/src/calculator.js";

const constants = getCalculatorConstants();
const CONDITION_GROUPS = [
  {
    name: "条件1",
    prefix: "g1",
    gridId: "condition-one-grid"
  },
  {
    name: "条件2",
    prefix: "g2",
    gridId: "condition-two-grid",
    enabledInputId: "enable-condition-two",
    onlyClass: "condition-two-only",
    toggleLabel: "启用条件2"
  },
  {
    name: "条件3",
    prefix: "g3",
    gridId: "condition-three-grid",
    enabledInputId: "enable-condition-three",
    onlyClass: "condition-three-only",
    toggleLabel: "启用条件3"
  },
  {
    name: "条件4",
    prefix: "g4",
    gridId: "condition-four-grid",
    enabledInputId: "enable-condition-four",
    onlyClass: "condition-four-only",
    toggleLabel: "启用条件4"
  }
];

const form = document.querySelector("#calculator-form");
const turnDrawsInput = document.querySelector("#turn-draws");
const trialsInput = document.querySelector("#trials");
const resetButton = document.querySelector("#reset-button");
const errorMessage = document.querySelector("#error-message");
const offlineDownloadLink = document.querySelector(".hero-download");

const resultValue = document.querySelector("#result-value");
const resultDetail = document.querySelector("#result-detail");
const hitStat = document.querySelector("#stat-hit");
const missStat = document.querySelector("#stat-miss");
const successesStat = document.querySelector("#stat-successes");
const requiredStat = document.querySelector("#stat-required");
const sampleOpening = document.querySelector("#sample-opening");
const sampleSecurity = document.querySelector("#sample-security");
const sampleDraws = document.querySelector("#sample-draws");
const sampleOwned = document.querySelector("#sample-owned");

function optionRange(max) {
  return Array.from({ length: max + 1 }, (_, value) => `<option value="${value}">${value}</option>`).join("");
}

function buildScenarioRows(prefix, grid) {
  grid.innerHTML = "";

  for (const cardName of constants.CARD_NAMES) {
    const row = document.createElement("div");
    row.className = "scenario-row";
    row.innerHTML = `
      <span class="slot-tag">${cardName}</span>
      <input id="${prefix}-label-${cardName}" type="text" value="${cardName}" maxlength="24" />
      <select id="${prefix}-copies-${cardName}">${optionRange(constants.MAX_CARD_COPIES)}</select>
      <select id="${prefix}-hand-${cardName}">${optionRange(constants.MAX_REQUIRED_COPIES)}</select>
      <select id="${prefix}-security-${cardName}">${optionRange(constants.MAX_SECURITY_REQUIRED_COPIES)}</select>
    `;
    grid.appendChild(row);
  }
}

function buildRows() {
  for (const group of CONDITION_GROUPS) {
    buildScenarioRows(group.prefix, document.querySelector(`#${group.gridId}`));
  }
}

function hideRedundantDownloadLink() {
  if (window.location.protocol === "file:" && offlineDownloadLink) {
    offlineDownloadLink.hidden = true;
  }
}

function readSelectNumber(id) {
  return Number.parseInt(document.querySelector(`#${id}`).value, 10);
}

function clampSelect(id, maxValue) {
  const select = document.querySelector(`#${id}`);
  const currentValue = Number.parseInt(select.value, 10);
  if (currentValue > maxValue) {
    select.value = String(maxValue);
  }
  return Number.parseInt(select.value, 10);
}

function readScenario(prefix, name) {
  const labels = {};
  const cardCopies = {};
  const requiredCopies = {};
  const securityRequiredCopies = {};

  for (const cardName of constants.CARD_NAMES) {
    const labelValue = document.querySelector(`#${prefix}-label-${cardName}`).value.trim();
    const copies = readSelectNumber(`${prefix}-copies-${cardName}`);
    labels[cardName] = labelValue || cardName;
    cardCopies[cardName] = copies;
    requiredCopies[cardName] = clampSelect(`${prefix}-hand-${cardName}`, Math.min(copies, constants.MAX_REQUIRED_COPIES));
    securityRequiredCopies[cardName] = clampSelect(`${prefix}-security-${cardName}`, Math.min(copies, constants.MAX_SECURITY_REQUIRED_COPIES));
  }

  return {
    name,
    labels,
    cardCopies,
    requiredCopies,
    securityRequiredCopies
  };
}

function getScenarioConfigs() {
  return CONDITION_GROUPS
    .filter((group) => !group.enabledInputId || document.querySelector(`#${group.enabledInputId}`).checked)
    .map((group) => readScenario(group.prefix, group.name));
}

function setConditionGroupEnabled(group, enabled) {
  if (!group.enabledInputId) {
    return;
  }

  document.querySelectorAll(`#${group.gridId} input, #${group.gridId} select`).forEach((field) => {
    field.disabled = !enabled;
  });
  document.querySelectorAll(`.${group.onlyClass}`).forEach((element) => {
    element.classList.toggle("is-disabled", !enabled);
  });
}

function setOptionalConditionStates() {
  for (const group of CONDITION_GROUPS) {
    if (group.enabledInputId) {
      setConditionGroupEnabled(group, document.querySelector(`#${group.enabledInputId}`).checked);
    }
  }
}

function bindScrollForwarding() {
  document.querySelectorAll(".panel").forEach((scrollPanel) => {
    scrollPanel.addEventListener("wheel", (event) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || event.deltaY === 0) {
        return;
      }

      const panel = event.target instanceof Element ? event.target.closest(".panel") : scrollPanel;
      if (!panel || panel.scrollHeight <= panel.clientHeight) {
        return;
      }

      const maxScrollTop = panel.scrollHeight - panel.clientHeight;
      const canScrollDown = event.deltaY > 0 && panel.scrollTop < maxScrollTop - 1;
      const canScrollUp = event.deltaY < 0 && panel.scrollTop > 1;
      if (canScrollDown || canScrollUp) {
        event.preventDefault();
        panel.scrollBy({ top: event.deltaY, behavior: "auto" });
        return;
      }

      const pageShell = document.querySelector(".page-shell");
      if (!pageShell || pageShell.scrollHeight <= pageShell.clientHeight) {
        return;
      }

      const pageMaxScrollTop = pageShell.scrollHeight - pageShell.clientHeight;
      const canPageScrollDown = event.deltaY > 0 && pageShell.scrollTop < pageMaxScrollTop - 1;
      const canPageScrollUp = event.deltaY < 0 && pageShell.scrollTop > 1;
      if (canPageScrollDown || canPageScrollUp) {
        event.preventDefault();
        pageShell.scrollBy({ top: event.deltaY, behavior: "auto" });
      }
    }, { capture: true, passive: false });
  });
}

function formatCardList(cards, labels) {
  return cards.map((card) => (card === "OTHER" ? "OTHER" : labels[card])).join(", ") || "无";
}

function formatGroupRequirement(group, labels) {
  const handText = constants.CARD_NAMES
    .filter((cardName) => group.requiredCopies[cardName] > 0)
    .map((cardName) => `${labels[cardName]}手牌>=${group.requiredCopies[cardName]}`);
  const securityText = constants.CARD_NAMES
    .filter((cardName) => group.securityRequiredCopies[cardName] > 0)
    .map((cardName) => `${labels[cardName]}安防>=${group.securityRequiredCopies[cardName]}`);
  const parts = [...handText, ...securityText];
  return parts.length ? `${group.name}: ${parts.join("、")}` : "";
}

function getReferencedCards(group) {
  return constants.CARD_NAMES.filter((cardName) =>
    group.requiredCopies[cardName] > 0 || group.securityRequiredCopies[cardName] > 0
  );
}

function labelsForIndex(scenarioConfigs, index) {
  return scenarioConfigs[index]?.labels ?? Object.fromEntries(constants.CARD_NAMES.map((cardName) => [cardName, cardName]));
}

function renderSummary(result, scenarioConfigs) {
  const groups = result.scenarioGroups ?? result.conditionGroups;
  const groupText = groups
    .map((group, index) => formatGroupRequirement(group, labelsForIndex(scenarioConfigs, index)))
    .filter(Boolean);

  resultValue.textContent = formatPercent(result.probability);
  resultDetail.textContent = `固定 ${result.setup.deckSize} 张牌组，起手 ${result.setup.openingHandSize} 张，安防 ${result.setup.securitySize} 张，后续抽牌序列为 ${result.turnDraws.join(" / ") || "0"}。`;
  hitStat.textContent = formatPercent(result.probability);
  missStat.textContent = formatPercent(1 - result.probability);
  successesStat.textContent = `${result.successes} / ${result.trials}`;
  requiredStat.textContent = groupText.join(" 或 ") || "无";

  const sampleGroups = result.sampleResult.groupResults ?? [];
  const sampleGroup = (group, index) => {
    const labels = labelsForIndex(scenarioConfigs, index);
    const referencedCards = getReferencedCards(group);
    const ownedCounts = group.ownedCounts ?? result.sampleResult.ownedCounts;
    const securityCounts = group.securityCounts ?? result.sampleResult.securityCounts;
    const countText = referencedCards.length
      ? referencedCards.map((cardName) => `${labels[cardName]}手牌:${ownedCounts[cardName]} 安防:${securityCounts[cardName]}`).join("，")
      : "无要求组件";
    return `${group.name}:${group.success ? "达成" : "未达成"}（${countText}）`;
  };

  const openingLines = sampleGroups.length
    ? sampleGroups.map((group, index) => `${group.name}: ${formatCardList(group.openingHand ?? result.sampleResult.openingHand, labelsForIndex(scenarioConfigs, index))}`).join(" | ")
    : `条件1: ${formatCardList(result.sampleResult.openingHand, labelsForIndex(scenarioConfigs, 0))}`;
  const securityLines = sampleGroups.length
    ? sampleGroups.map((group, index) => `${group.name}: ${formatCardList(group.security ?? result.sampleResult.security, labelsForIndex(scenarioConfigs, index))}`).join(" | ")
    : `条件1: ${formatCardList(result.sampleResult.security, labelsForIndex(scenarioConfigs, 0))}`;
  const drawLines = sampleGroups.length
    ? sampleGroups.map((group, index) => {
      const labels = labelsForIndex(scenarioConfigs, index);
      const drawsByTurn = group.drawsByTurn ?? result.sampleResult.drawsByTurn;
      const turns = drawsByTurn.length
        ? drawsByTurn.map((cards, turnIndex) => `T${turnIndex + 1}: ${formatCardList(cards, labels)}`).join(" / ")
        : "无额外抽牌";
      return `${group.name}: ${turns}`;
    }).join(" | ")
    : "无额外抽牌";
  const ownedLines = sampleGroups.length
    ? sampleGroups.map(sampleGroup).join(" | ")
    : "无要求组件";

  sampleOpening.textContent = `起手：${openingLines}`;
  sampleSecurity.textContent = `安防：${securityLines}`;
  sampleDraws.textContent = `回合抽牌：${drawLines}`;
  sampleOwned.textContent = `最终计数：${ownedLines}`;
}

function runSimulation() {
  try {
    errorMessage.classList.add("hidden");
    const scenarioConfigs = getScenarioConfigs();
    const scenarioGroups = scenarioConfigs.map(({ labels, ...scenario }) => scenario);
    const result = simulateComboProbability({
      scenarioGroups,
      turnDraws: turnDrawsInput.value,
      trials: Number.parseInt(trialsInput.value, 10)
    });
    renderSummary(result, scenarioConfigs);
  } catch (error) {
    errorMessage.textContent = error.message;
    errorMessage.classList.remove("hidden");
  }
}

function resetForm() {
  for (const { prefix } of CONDITION_GROUPS) {
    for (const cardName of constants.CARD_NAMES) {
      document.querySelector(`#${prefix}-label-${cardName}`).value = cardName;
      document.querySelector(`#${prefix}-copies-${cardName}`).value = "0";
      document.querySelector(`#${prefix}-hand-${cardName}`).value = "0";
      document.querySelector(`#${prefix}-security-${cardName}`).value = "0";
    }
  }
  for (const group of CONDITION_GROUPS) {
    if (group.enabledInputId) {
      document.querySelector(`#${group.enabledInputId}`).checked = false;
    }
  }
  setOptionalConditionStates();
  turnDrawsInput.value = "1,1,1";
  trialsInput.value = "20000";
  runSimulation();
}

buildRows();
hideRedundantDownloadLink();
setOptionalConditionStates();
bindScrollForwarding();

form.addEventListener("submit", (event) => {
  event.preventDefault();
  runSimulation();
});

document.querySelectorAll("select,input").forEach((input) => {
  const eventName = input.tagName === "SELECT" || input.type === "checkbox" ? "change" : "input";
  input.addEventListener(eventName, () => {
    if (CONDITION_GROUPS.some((group) => group.enabledInputId === input.id)) {
      setOptionalConditionStates();
    }
    runSimulation();
  });
});

resetButton.addEventListener("click", resetForm);

runSimulation();
