import {
  formatPercent,
  getCalculatorConstants,
  simulateComboProbability
} from "./calculator.js";

const { DECK_SIZE, OPENING_HAND_SIZE, SECURITY_SIZE, MAX_TRIALS, CARD_NAMES } = getCalculatorConstants();

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key?.startsWith("--")) {
      throw new Error(`Unexpected argument: ${key}`);
    }
    if (value === undefined) {
      throw new Error(`Missing value for ${key}`);
    }
    options[key.slice(2)] = value;
  }
  return options;
}

function printUsage() {
  console.log(`Usage:
  node src/cli.js --A 4 --B 4 --C 3 --D 3 --reqA 1 --reqB 1 --reqC 1 --reqD 1 --turnDraws 2,3,7 --trials 20000

Rules:
  deck size: ${DECK_SIZE}
  opening hand: ${OPENING_HAND_SIZE}
  security: ${SECURITY_SIZE}
  max copies per named card: 12
  max trials: ${MAX_TRIALS}`);
}

function buildCardCopies(options) {
  return Object.fromEntries(CARD_NAMES.map((cardName) => [cardName, Number.parseInt(options[cardName] ?? "0", 10)]));
}

function buildRequiredCopies(options, cardCopies) {
  return Object.fromEntries(
    CARD_NAMES.map((cardName) => {
      const provided = options[`req${cardName}`];
      if (provided !== undefined) {
        return [cardName, Number.parseInt(provided, 10)];
      }
      return [cardName, cardCopies[cardName] > 0 ? 1 : 0];
    })
  );
}

function buildSecurityRequiredCopies(options) {
  return Object.fromEntries(
    CARD_NAMES.map((cardName) => [cardName, Number.parseInt(options[`sec${cardName}`] ?? "0", 10)])
  );
}

function run() {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (process.argv.includes("--help") || process.argv.includes("help")) {
      printUsage();
      return;
    }

    const cardCopies = buildCardCopies(options);
    const requiredCopies = buildRequiredCopies(options, cardCopies);
    const securityRequiredCopies = buildSecurityRequiredCopies(options);
    const result = simulateComboProbability({
      cardCopies,
      requiredCopies,
      securityRequiredCopies,
      turnDraws: options.turnDraws ?? "",
      trials: Number.parseInt(options.trials ?? "20000", 10)
    });

    console.log(`Combo success rate: ${formatPercent(result.probability)}`);
    console.log(`Successes: ${result.successes}/${result.trials}`);
    console.log(`Requirements: ${CARD_NAMES.filter((cardName) => result.requiredCopies[cardName] > 0).map((cardName) => `${cardName}>=${result.requiredCopies[cardName]}`).join(', ') || 'none'}`);
    console.log(`Security requirements: ${CARD_NAMES.filter((cardName) => result.securityRequiredCopies[cardName] > 0).map((cardName) => `${cardName}>=${result.securityRequiredCopies[cardName]}`).join(', ') || 'none'}`);
    console.log(`Turn draws: ${result.turnDraws.join(", ") || "none"}`);
    console.log(`Sample opening hand: ${result.sampleResult.openingHand.join(", ") || "none"}`);
    console.log(`Sample security: ${result.sampleResult.security.join(", ") || "none"}`);
  } catch (error) {
    console.error(error.message);
    printUsage();
    process.exitCode = 1;
  }
}

run();
