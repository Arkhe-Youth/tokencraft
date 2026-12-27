import { SLOT_IDS } from './data.js';
import { TIERS } from './kernel-core.js';
import { FORGE_SLOTS } from './kernel-forge.js';

export { TIERS, ISLANDS, mulberry32, createHistoryStore, tokenizeText, computeIsland1Causal } from './kernel-core.js';
export { computeIsland2Lab, computeIsland3Lab, computeIsland4Lab, computeIsland5Lab, computeIsland6Lab } from './kernel-labs.js';
export {
  CLINIC_FIX_ACTIONS, getClinicCases, evaluateClinicAttempt,
  FORGE_SLOTS, FORGE_PRESETS, DEFAULT_CUSTOM_RAG_RULES, trainForgeCorpus, runForgeAgent,
} from './kernel-forge.js';

const hashPrefix = '#challenge=';
const maxHashLength = 16384;
const owns = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const isRecord = value => Boolean(value) && typeof value === 'object' &&
  [null, Object.prototype].includes(Object.getPrototypeOf(value));
const text = max => value => typeof value === 'string' && value.length <= max;
const number = (min, max) => value => Number.isFinite(value) && value >= min && value <= max;
const integer = (min, max) => value => Number.isInteger(value) && value >= min && value <= max;
const flag = value => typeof value === 'boolean';
const oneOf = values => value => values.includes(value);
const scenario = integer(0, 2);

function pickFields(input, schema) {
  if (!isRecord(input)) throw new TypeError('Expected a challenge object');
  const out = {};
  for (const [key, isValid] of Object.entries(schema)) {
    if (!owns(input, key)) continue;
    const value = input[key];
    if (!isValid(value)) throw new TypeError('Invalid challenge field: ' + key);
    out[key] = value;
  }
  return out;
}

const routes = new Map([
  ['forge', 'forge'], ['clinic', 'clinic'], ['island', 'island'],
  ['island1', 1], ['puzzle', 1], ['island-1', 1],
  ['island-2', 2], ['island-3', 3], ['island-4', 4], ['island-5', 5], ['island-6', 6],
]);
const routeName = value => routes.has(value);
const commonFields = {
  v: oneOf([4]), type: routeName, kind: routeName, mode: routeName,
  tier: oneOf(TIERS), island: integer(1, 6),
};
const labFields = {
  2: { beta: number(0.05, 1), includeFlatteryPoison: flag, promptIdx: scenario },
  3: { kvCacheOn: flag, manualAttached: flag, contextStuffAll: flag, topK: integer(1, 3), queryIdx: scenario },
  4: { thinkSteps: integer(0, 6), rlvrTrained: flag, stepConsistencyCheck: flag, testRewardHack: flag, problemIdx: scenario },
  5: { arch: oneOf(['solo', 'single', 'multi']), mcpConnected: flag, authGranted: flag, evidenceComplete: flag, caseIdx: scenario },
  6: { topK: oneOf([1, 2, 4, 8]), loadBalanceOn: flag, distillTemp: number(1, 6), distillEnabled: flag, sampleIdx: scenario },
};
const island1Fields = {
  actIdx: scenario, customSentence: text(48), temperature: number(0.1, 1.8), topP: number(0.01, 1),
  posScrambled: flag, causalMask: flag, residualOn: flag,
  selectedSlots: slots => Array.isArray(slots) && slots.length <= SLOT_IDS.length &&
    Array.from(slots).every(slot => SLOT_IDS.includes(slot) || Number.isInteger(slot) && slot >= 0 && slot < SLOT_IDS.length),
};
const forgeFields = {
  presetId: value => typeof value === 'string' && /^[a-z0-9_-]{1,40}$/i.test(value),
  config: isRecord, customRules: rules => Array.isArray(rules) && rules.length <= 8,
  userQuery: text(320),
};

function copyRules(rules) {
  return Array.from(rules, rule => {
    if (text(280)(rule)) return rule;
    const clean = pickFields(rule, { code: text(24), text: value => text(280)(value) || isRecord(value) });
    if (!('code' in clean) || !('text' in clean)) throw new TypeError('Incomplete custom rule');
    if (isRecord(clean.text)) {
      clean.text = pickFields(clean.text, { 'zh-CN': text(280), en: text(280) });
      if (!Object.keys(clean.text).length) throw new TypeError('Missing custom rule text');
    }
    return clean;
  });
}

function cleanChallenge(input) {
  const common = pickFields(input, commonFields);
  const aliases = [common.mode, common.type, common.kind].filter(Boolean).map(name => routes.get(name));
  const choices = aliases.filter(route => route !== 'island');
  if (common.island !== undefined) choices.push(common.island);
  const route = choices[0];
  if (!route || choices.some(value => value !== route) || (aliases.includes('island') && typeof route !== 'number')) {
    throw new TypeError('Invalid challenge route');
  }
  if (aliases[0] === 'island' && common.island === undefined) common.island = route;
  if (route === 'forge') {
    const forge = pickFields(input, forgeFields);
    if (forge.config) {
      const schema = Object.fromEntries(FORGE_SLOTS.map(({ key, options }) => [key, oneOf(options)]));
      forge.config = pickFields(forge.config, schema);
    }
    if (forge.customRules) forge.customRules = copyRules(forge.customRules);
    return { ...common, ...forge };
  }
  if (route === 'clinic') return { ...common, ...pickFields(input, { caseIdx: integer(0, 4) }) };
  if (route === 1) return { ...common, ...pickFields(input, island1Fields) };
  if (!owns(input, 'params')) return common;
  return { ...common, params: pickFields(input.params, labFields[route]) };
}

function base64Url(binary) {
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function encodeChallengeHash(payload) {
  try {
    const bytes = new TextEncoder().encode(JSON.stringify(cleanChallenge(payload)));
    if (bytes.length > maxHashLength * 0.75) return '';
    const hash = hashPrefix + base64Url(String.fromCharCode(...bytes));
    return hash.length <= maxHashLength ? hash : '';
  } catch {
    return '';
  }
}

export function decodeChallengeHash(hashStr) {
  if (typeof hashStr !== 'string' || hashStr.length > maxHashLength || !hashStr.startsWith(hashPrefix)) return null;
  const encoded = hashStr.slice(hashPrefix.length);
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  try {
    const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
    if (base64Url(binary) !== encoded) return null;
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    return cleanChallenge(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
  } catch {
    return null;
  }
}
