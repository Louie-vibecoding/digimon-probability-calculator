const DECK_SIZE = 50;
const OPENING_HAND_SIZE = 5;
const SECURITY_SIZE = 5;
const MAX_CARD_COPIES = 12;
const MAX_REQUIRED_COPIES = 4;
const MAX_SECURITY_REQUIRED_COPIES = 5;
const MAX_TRIALS = 100000;
const CARD_NAMES = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];

function validateInteger(name, value, { min = 0, max } = {}) {
  if (!Number.isInteger(value)) {
    throw new Error(`${name} must be an integer.`);
  }
  if (value < min) {
    throw new Error(`${name} must be at least ${min}.`);
  }
  if (max !== undefined && value > max) {
    throw new Error(`${name} must be at most ${max}.`);
  }
}

function createSeededRng(seed = 123456789) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function shuffle(array, rng) {
  const deck = [...array];
  for (let index = deck.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1));
    [deck[index], deck[swapIndex]] = [deck[swapIndex], deck[index]];
  }
  return deck;
}

export function parseTurnDraws(input) {
  if (Array.isArray(input)) {
    const draws = input.map((value, index) => {
      const parsed = Number(value);
      validateInteger(`turnDraws[${index}]`, parsed);
      return parsed;
    });
    return draws;
  }

  if (typeof input !== "string") {
    throw new Error("turnDraws must be a comma-separated string or an array.");
  }

  const trimmed = input.trim();
  if (trimmed === "") {
    return [];
  }

  return trimmed.split(",").map((value, index) => {
    const parsed = Number.parseInt(value.trim(), 10);
    validateInteger(`turnDraws[${index}]`, parsed);
    return parsed;
  });
}

export function normalizeCardCopies(cardCopies) {
  const normalized = {};
  let totalCopies = 0;

  for (const cardName of CARD_NAMES) {
    const value = Number(cardCopies?.[cardName] ?? 0);
    validateInteger(`${cardName} copies`, value, { min: 0, max: MAX_CARD_COPIES });
    normalized[cardName] = value;
    totalCopies += value;
  }

  if (totalCopies > DECK_SIZE) {
    throw new Error(`Total named card copies cannot exceed ${DECK_SIZE}.`);
  }

  return {
    cardCopies: normalized,
    totalCopies,
    fillerCopies: DECK_SIZE - totalCopies
  };
}

export function normalizeRequiredCopies(requiredCopies, cardCopies) {
  const normalizedCopies = normalizeCardCopies(cardCopies).cardCopies;
  const normalized = {};

  for (const cardName of CARD_NAMES) {
    const value = Number(requiredCopies?.[cardName] ?? 0);
    validateInteger(`${cardName} required`, value, { min: 0, max: MAX_REQUIRED_COPIES });
    if (value > normalizedCopies[cardName]) {
      throw new Error(`${cardName} required cannot exceed ${cardName} copies in deck.`);
    }
    normalized[cardName] = value;
  }

  return normalized;
}

export function normalizeSecurityRequiredCopies(securityRequiredCopies, cardCopies) {
  const normalizedCopies = normalizeCardCopies(cardCopies).cardCopies;
  const normalized = {};

  for (const cardName of CARD_NAMES) {
    const value = Number(securityRequiredCopies?.[cardName] ?? 0);
    validateInteger(`${cardName} security required`, value, { min: 0, max: MAX_SECURITY_REQUIRED_COPIES });
    if (value > normalizedCopies[cardName]) {
      throw new Error(`${cardName} security required cannot exceed ${cardName} copies in deck.`);
    }
    normalized[cardName] = value;
  }

  return normalized;
}

export function buildDeck(cardCopies) {
  const { cardCopies: normalized, fillerCopies } = normalizeCardCopies(cardCopies);
  const deck = [];

  for (const cardName of CARD_NAMES) {
    for (let count = 0; count < normalized[cardName]; count += 1) {
      deck.push(cardName);
    }
  }

  for (let count = 0; count < fillerCopies; count += 1) {
    deck.push("OTHER");
  }

  return deck;
}

function countNamedCards(cards) {
  const counts = Object.fromEntries(CARD_NAMES.map((cardName) => [cardName, 0]));
  for (const card of cards) {
    if (counts[card] !== undefined) {
      counts[card] += 1;
    }
  }
  return counts;
}

export function getRequiredCards(requiredCopies) {
  return CARD_NAMES.filter((cardName) => (requiredCopies?.[cardName] ?? 0) > 0);
}

function normalizeScenarioGroups({ scenarioGroups, conditionGroups, requiredCopies, securityRequiredCopies, cardCopies }) {
  const sourceGroups = Array.isArray(scenarioGroups) && scenarioGroups.length > 0
    ? scenarioGroups
    : Array.isArray(conditionGroups) && conditionGroups.length > 0
      ? conditionGroups.map((group) => ({ ...group, cardCopies }))
      : [{ name: "条件1", cardCopies, requiredCopies, securityRequiredCopies }];

  return sourceGroups.map((group, index) => {
    const normalizedCopies = normalizeCardCopies(group.cardCopies).cardCopies;
    return {
      name: group.name || `条件${index + 1}`,
      cardCopies: normalizedCopies,
      requiredCopies: normalizeRequiredCopies(group.requiredCopies, normalizedCopies),
      securityRequiredCopies: normalizeSecurityRequiredCopies(group.securityRequiredCopies, normalizedCopies)
    };
  });
}

function evaluateConditionGroup({ group, ownedCounts, securityCounts }) {
  const requiredCards = getRequiredCards(group.requiredCopies);
  const securityRequiredCards = getRequiredCards(group.securityRequiredCopies);
  const handSuccess = requiredCards.every((cardName) => ownedCounts[cardName] >= group.requiredCopies[cardName]);
  const securitySuccess = securityRequiredCards.every((cardName) => securityCounts[cardName] >= group.securityRequiredCopies[cardName]);

  return {
    name: group.name,
    success: handSuccess && securitySuccess,
    requiredCards,
    securityRequiredCards,
    cardCopies: group.cardCopies,
    requiredCopies: group.requiredCopies,
    securityRequiredCopies: group.securityRequiredCopies
  };
}

function validateDrawWindow(parsedTurnDraws) {
  const totalTurnDraws = parsedTurnDraws.reduce((sum, drawCount) => sum + drawCount, 0);
  const cardsSeen = OPENING_HAND_SIZE + SECURITY_SIZE + totalTurnDraws;
  if (cardsSeen > DECK_SIZE) {
    throw new Error(`Opening hand, security, and turn draws cannot exceed ${DECK_SIZE} cards in total.`);
  }

  return totalTurnDraws;
}

function drawScenarioCards(cardCopies, parsedTurnDraws, rng) {
  const deck = shuffle(buildDeck(cardCopies), rng);
  const openingHand = deck.slice(0, OPENING_HAND_SIZE);
  const security = deck.slice(OPENING_HAND_SIZE, OPENING_HAND_SIZE + SECURITY_SIZE);
  const drawsByTurn = [];

  let cursor = OPENING_HAND_SIZE + SECURITY_SIZE;
  for (const drawCount of parsedTurnDraws) {
    const turnCards = deck.slice(cursor, cursor + drawCount);
    drawsByTurn.push(turnCards);
    cursor += drawCount;
  }

  return {
    openingHand,
    security,
    drawsByTurn,
    cursor
  };
}

function simulateScenarioGroupTrial({ group, parsedTurnDraws, rng }) {
  const { openingHand, security, drawsByTurn, cursor } = drawScenarioCards(group.cardCopies, parsedTurnDraws, rng);
  const ownedCards = [...openingHand, ...drawsByTurn.flat()];
  const ownedCounts = countNamedCards(ownedCards);
  const securityCounts = countNamedCards(security);
  const groupResult = evaluateConditionGroup({ group, ownedCounts, securityCounts });

  return {
    ...groupResult,
    openingHand,
    security,
    drawsByTurn,
    ownedCounts,
    securityCounts,
    totalDrawnAfterSetup: parsedTurnDraws.reduce((sum, drawCount) => sum + drawCount, 0),
    remainingDeckSize: DECK_SIZE - cursor
  };
}

function hasIndependentScenarioGroups(scenarioGroups) {
  return Array.isArray(scenarioGroups) && scenarioGroups.length > 0;
}

export function simulateComboTrial({ cardCopies, requiredCopies, securityRequiredCopies, conditionGroups, scenarioGroups, turnDraws, rng = Math.random }) {
  const usesIndependentScenarios = hasIndependentScenarioGroups(scenarioGroups);
  const normalizedGroups = normalizeScenarioGroups({
    scenarioGroups,
    conditionGroups,
    requiredCopies,
    securityRequiredCopies,
    cardCopies
  });
  const parsedTurnDraws = parseTurnDraws(turnDraws);
  const totalTurnDraws = validateDrawWindow(parsedTurnDraws);
  const groupResults = usesIndependentScenarios
    ? normalizedGroups.map((group) => simulateScenarioGroupTrial({ group, parsedTurnDraws, rng }))
    : null;

  if (!usesIndependentScenarios) {
    const primaryGroup = normalizedGroups[0];
    const { openingHand, security, drawsByTurn, cursor } = drawScenarioCards(primaryGroup.cardCopies, parsedTurnDraws, rng);
    const ownedCards = [...openingHand, ...drawsByTurn.flat()];
    const ownedCounts = countNamedCards(ownedCards);
    const securityCounts = countNamedCards(security);
    const sharedGroupResults = normalizedGroups.map((group) => evaluateConditionGroup({ group, ownedCounts, securityCounts }));
    const success = sharedGroupResults.some((group) => group.success);
    const primaryGroupResult = sharedGroupResults[0];

    return {
      success,
      openingHand,
      security,
      drawsByTurn,
      ownedCounts,
      securityCounts,
      requiredCards: primaryGroupResult.requiredCards,
      securityRequiredCards: primaryGroupResult.securityRequiredCards,
      cardCopies: primaryGroup.cardCopies,
      requiredCopies: primaryGroup.requiredCopies,
      securityRequiredCopies: primaryGroup.securityRequiredCopies,
      conditionGroups: normalizedGroups,
      scenarioGroups: normalizedGroups,
      groupResults: sharedGroupResults,
      totalDrawnAfterSetup: totalTurnDraws,
      remainingDeckSize: DECK_SIZE - cursor
    };
  }

  const success = groupResults.some((group) => group.success);
  const primaryGroup = normalizedGroups[0];
  const primaryGroupResult = groupResults[0];

  return {
    success,
    openingHand: primaryGroupResult.openingHand,
    security: primaryGroupResult.security,
    drawsByTurn: primaryGroupResult.drawsByTurn,
    ownedCounts: primaryGroupResult.ownedCounts,
    securityCounts: primaryGroupResult.securityCounts,
    requiredCards: primaryGroupResult.requiredCards,
    securityRequiredCards: primaryGroupResult.securityRequiredCards,
    cardCopies: primaryGroup.cardCopies,
    requiredCopies: primaryGroup.requiredCopies,
    securityRequiredCopies: primaryGroup.securityRequiredCopies,
    conditionGroups: normalizedGroups,
    scenarioGroups: normalizedGroups,
    groupResults,
    totalDrawnAfterSetup: totalTurnDraws,
    remainingDeckSize: primaryGroupResult.remainingDeckSize
  };
}

export function simulateComboProbability({ cardCopies, requiredCopies, securityRequiredCopies, conditionGroups, scenarioGroups, turnDraws, trials, seed = 123456789 }) {
  validateInteger("trials", trials, { min: 1, max: MAX_TRIALS });
  const rng = createSeededRng(seed);
  const usesIndependentScenarios = hasIndependentScenarioGroups(scenarioGroups);
  const normalizedGroups = normalizeScenarioGroups({
    scenarioGroups,
    conditionGroups,
    requiredCopies,
    securityRequiredCopies,
    cardCopies
  });
  const parsedTurnDraws = parseTurnDraws(turnDraws);
  validateDrawWindow(parsedTurnDraws);

  let successes = 0;
  let sampleResult = null;

  for (let trial = 0; trial < trials; trial += 1) {
    const result = simulateComboTrial({
      cardCopies: normalizedGroups[0].cardCopies,
      conditionGroups: usesIndependentScenarios ? undefined : normalizedGroups,
      scenarioGroups: usesIndependentScenarios ? normalizedGroups : undefined,
      turnDraws: parsedTurnDraws,
      rng
    });
    if (trial === 0) {
      sampleResult = result;
    }
    if (result.success) {
      successes += 1;
    }
  }

  return {
    probability: successes / trials,
    successes,
    failures: trials - successes,
    trials,
    cardCopies: normalizedGroups[0].cardCopies,
    requiredCopies: normalizedGroups[0].requiredCopies,
    securityRequiredCopies: normalizedGroups[0].securityRequiredCopies,
    conditionGroups: normalizedGroups,
    scenarioGroups: normalizedGroups,
    turnDraws: parsedTurnDraws,
    setup: {
      deckSize: DECK_SIZE,
      openingHandSize: OPENING_HAND_SIZE,
      securitySize: SECURITY_SIZE
    },
    sampleResult
  };
}

export function formatPercent(probability) {
  return `${(probability * 100).toFixed(2)}%`;
}

export function getCalculatorConstants() {
  return {
    DECK_SIZE,
    OPENING_HAND_SIZE,
    SECURITY_SIZE,
    MAX_CARD_COPIES,
    MAX_REQUIRED_COPIES,
    MAX_SECURITY_REQUIRED_COPIES,
    MAX_TRIALS,
    CARD_NAMES: [...CARD_NAMES]
  };
}
