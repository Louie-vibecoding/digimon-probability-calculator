import test from "node:test";
import assert from "node:assert/strict";

import {
  buildDeck,
  formatPercent,
  getCalculatorConstants,
  normalizeCardCopies,
  normalizeRequiredCopies,
  normalizeSecurityRequiredCopies,
  parseTurnDraws,
  simulateComboProbability,
  simulateComboTrial
} from "../src/calculator.js";

const constants = getCalculatorConstants();

test("constants match the Digimon calculator rules", () => {
  assert.equal(constants.DECK_SIZE, 50);
  assert.equal(constants.OPENING_HAND_SIZE, 5);
  assert.equal(constants.SECURITY_SIZE, 5);
  assert.equal(constants.MAX_CARD_COPIES, 12);
  assert.equal(constants.MAX_REQUIRED_COPIES, 4);
  assert.equal(constants.MAX_SECURITY_REQUIRED_COPIES, 5);
  assert.equal(constants.MAX_TRIALS, 100000);
  assert.deepEqual(constants.CARD_NAMES, ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"]);
});

test("parseTurnDraws supports comma-separated turn lists", () => {
  assert.deepEqual(parseTurnDraws("2,3,7"), [2, 3, 7]);
  assert.deepEqual(parseTurnDraws(""), []);
  assert.deepEqual(parseTurnDraws([1, 0, 4]), [1, 0, 4]);
});

test("normalizeCardCopies enforces 0-12 copies and leaves filler cards", () => {
  const normalized = normalizeCardCopies({ A: 4, B: 3, C: 2, D: 1, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 });
  assert.equal(normalized.totalCopies, 10);
  assert.equal(normalized.fillerCopies, 40);
  assert.equal(normalized.cardCopies.A, 4);
  assert.throws(() => normalizeCardCopies({ A: 13 }), /A copies must be at most 12/);
});

test("normalizeRequiredCopies rejects requirements above deck copies", () => {
  const required = normalizeRequiredCopies({ A: 2, B: 1 }, { A: 4, B: 1, C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 });
  assert.equal(required.A, 2);
  assert.throws(() => normalizeRequiredCopies({ A: 3 }, { A: 2, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 }), /A required cannot exceed A copies in deck/);
});

test("normalizeSecurityRequiredCopies rejects requirements above deck copies", () => {
  const required = normalizeSecurityRequiredCopies({ A: 1, B: 0 }, { A: 4, B: 1, C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 });
  assert.equal(required.A, 1);
  assert.throws(() => normalizeSecurityRequiredCopies({ A: 5 }, { A: 4, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 }), /A security required cannot exceed A copies in deck/);
});

test("buildDeck always creates a 50-card deck", () => {
  const deck = buildDeck({ A: 4, B: 4, C: 3, D: 3, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 });
  assert.equal(deck.length, 50);
  assert.equal(deck.filter((card) => card === "A").length, 4);
  assert.equal(deck.filter((card) => card === "OTHER").length, 36);
});

test("simulateComboTrial is deterministic when the same seeded rng is used", () => {
  let state = 123456789;
  const rng = () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };

  const result = simulateComboTrial({
    cardCopies: { A: 4, B: 4, C: 3, D: 3, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
    requiredCopies: { A: 1, B: 1, C: 1, D: 1, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
    securityRequiredCopies: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
    turnDraws: "2,3,3",
    rng
  });

  assert.equal(result.success, true);
  assert.deepEqual(result.openingHand, ["A", "OTHER", "OTHER", "C", "A"]);
  assert.deepEqual(result.security, ["OTHER", "OTHER", "OTHER", "A", "OTHER"]);
  assert.deepEqual(result.drawsByTurn, [["OTHER", "D"], ["OTHER", "OTHER", "OTHER"], ["OTHER", "B", "OTHER"]]);
});

test("simulateComboProbability returns a stable result for one-of-each requirements", () => {
  const result = simulateComboProbability({
    cardCopies: { A: 4, B: 4, C: 3, D: 3, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
    requiredCopies: { A: 1, B: 1, C: 1, D: 1, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
    securityRequiredCopies: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
    turnDraws: "2,3,3",
    trials: 1000
  });

  assert.equal(result.successes, 141);
  assert.equal(result.failures, 859);
  assert.equal(result.probability, 0.141);
});

test("simulateComboProbability handles stricter per-card minimums", () => {
  const result = simulateComboProbability({
    cardCopies: { A: 4, B: 4, C: 2, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
    requiredCopies: { A: 2, B: 1, C: 1, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
    securityRequiredCopies: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
    turnDraws: "2,3,3",
    trials: 2000
  });

  assert.equal(result.successes, 160);
  assert.equal(result.probability, 0.08);
});

test("simulateComboProbability can require cards in security", () => {
  const result = simulateComboProbability({
    cardCopies: { A: 4, B: 4, C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
    requiredCopies: { A: 1, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
    securityRequiredCopies: { A: 0, B: 1, C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
    turnDraws: "1,1,1",
    trials: 2000
  });

  assert.equal(result.successes, 373);
  assert.equal(result.probability, 0.1865);
});

test("simulateComboProbability succeeds when any condition group succeeds", () => {
  const result = simulateComboProbability({
    cardCopies: { A: 4, B: 12, C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
    conditionGroups: [
      {
        name: "条件1",
        requiredCopies: { A: 1 },
        securityRequiredCopies: { B: 1 }
      },
      {
        name: "条件2",
        requiredCopies: { A: 1, B: 1 },
        securityRequiredCopies: {}
      }
    ],
    turnDraws: "1,1,1",
    trials: 2000
  });

  assert.equal(result.successes, 997);
  assert.equal(result.probability, 0.4985);
  assert.equal(result.sampleResult.groupResults.length, 2);
  assert.equal(result.sampleResult.success, true);
});

test("simulateComboTrial lets each OR scenario use its own deck copies", () => {
  const result = simulateComboTrial({
    scenarioGroups: [
      {
        name: "条件1",
        cardCopies: { A: 1, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
        requiredCopies: { A: 1 },
        securityRequiredCopies: {}
      },
      {
        name: "条件2",
        cardCopies: { A: 12, B: 0, C: 0, D: 0, E: 0, F: 0, G: 0, H: 0, I: 0, J: 0 },
        requiredCopies: { A: 1 },
        securityRequiredCopies: {}
      }
    ],
    turnDraws: "",
    rng: () => 0
  });

  assert.equal(result.success, true);
  assert.equal(result.groupResults.length, 2);
  assert.equal(result.groupResults[0].success, false);
  assert.equal(result.groupResults[1].success, true);
  assert.equal(result.groupResults[0].cardCopies.A, 1);
  assert.equal(result.groupResults[1].cardCopies.A, 12);
});

test("simulateComboProbability rejects illegal draw counts and trials", () => {
  assert.throws(
    () => simulateComboProbability({
      cardCopies: { A: 4 },
      requiredCopies: { A: 1 },
      securityRequiredCopies: { A: 0 },
      turnDraws: "20,20,20",
      trials: 1000
    }),
    /cannot exceed 50 cards/
  );

  assert.throws(
    () => simulateComboProbability({
      cardCopies: { A: 4 },
      requiredCopies: { A: 1 },
      securityRequiredCopies: { A: 0 },
      turnDraws: "1",
      trials: 100001
    }),
    /trials must be at most 100000/
  );
});

test("formatPercent keeps two decimal places", () => {
  assert.equal(formatPercent(0.141), "14.10%");
});
