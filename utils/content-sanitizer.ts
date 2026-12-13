/**
 * Global content sanitizer for the frontend.
 *
 * Uses `leo-profanity` (English + French + Russian dictionaries with obfuscation
 * handling) plus a custom South-Asian / Arabic word list.
 *
 * Usage:
 *   import { checkContent, isClean, sanitizeText } from '@/utils/content-sanitizer';
 *   if (!isClean(text)) { show error }
 */
import * as leoProfanity from 'leo-profanity';

// ── Hardcoded English fallback (used when leo-profanity fails to load) ──

const ENGLISH_FALLBACK = new Set([
  'fuck', 'fucked', 'fucking', 'fuckin', 'shit', 'shitty', 'ass', 'asshole',
  'bitch', 'bitches', 'bastard', 'damn', 'dick', 'dicks',
  'cunt', 'cunts', 'piss', 'pissed', 'whore', 'slut', 'nigger', 'nigga',
  'faggot', 'fag', 'retard', 'retarded', 'boob', 'boobs', 'penis', 'vagina',
  'anus', 'blowjob', 'dildo', 'porn', 'pussy', 'rape', 'wanker', 'twat',
]);

// ── Initialise leo-profanity with custom words ─────────────────────

/** The module namespace, which may wrap the real export under `default` (CJS interop) */
type LeoProfanity = typeof leoProfanity;
const leoModule: LeoProfanity & { default?: LeoProfanity } = leoProfanity;

let _initialised = false;
let _leoAvailable = false;

function ensureInit() {
  if (_initialised) return;
  _initialised = true;

  try {
    // Resolve the actual export — handle CJS default export wrapping
    const lib = leoModule.default || leoModule;
    if (typeof lib.loadDictionary === 'function') {
      lib.loadDictionary('en');
      lib.add(SOUTH_ASIAN_PROFANITY);
      lib.remove(TRADE_WORDS);
      _leoAvailable = lib.list().length > 0;
    }
    if (!_leoAvailable) {
      console.error('[content-sanitizer] leo-profanity dictionary is empty after init');
    }
  } catch (err) {
    console.error('[content-sanitizer] Failed to initialise leo-profanity:', err);
    _leoAvailable = false;
  }
}

/** Get the resolved leo-profanity instance */
function leo(): typeof leoProfanity {
  return leoModule.default || leoModule;
}

// ── Exported API ────────────────────────────────────────────────────

export interface ContentCheckResult {
  clean: boolean;
  flagged: boolean;
  flaggedWords: string[];
}

/**
 * Check text for profanity.  Returns detailed result.
 */
export function checkContent(text: string): ContentCheckResult {
  if (!text || !text.trim()) {
    return { clean: true, flagged: false, flaggedWords: [] };
  }

  ensureInit();

  const flaggedWords: string[] = [];

  // 1. leo-profanity (handles English + obfuscation + custom words)
  if (_leoAvailable) {
    try {
      const lib = leo();
      if (lib.check(text)) {
        const words = text.split(/\s+/);
        for (const w of words) {
          if (lib.check(w) && !flaggedWords.includes(w.toLowerCase())) {
            flaggedWords.push(w.toLowerCase());
          }
        }
        if (flaggedWords.length === 0) flaggedWords.push('[profanity detected]');
      }
    } catch (err) {
      console.error('[content-sanitizer] leo-profanity.check() error:', err);
    }
  } else {
    // Fallback: check against hardcoded English words
    const tokens = text.toLowerCase().replace(/[.,!?;:'"()\[\]{}<>]/g, '').split(/\s+/);
    for (const token of tokens) {
      if (token && ENGLISH_FALLBACK.has(token) && !flaggedWords.includes(token)) {
        flaggedWords.push(token);
      }
    }
  }

  // 2. Custom exact-match lookup (fast O(1) for South-Asian languages)
  const normalized = text.toLowerCase().replace(/[.,!?;:'"()\[\]{}<>]/g, '');
  for (const token of normalized.split(/\s+/)) {
    if (token && CUSTOM_SET.has(token) && !flaggedWords.includes(token)) {
      flaggedWords.push(token);
    }
  }

  // 3. Multi-word phrase check
  const lowerText = text.toLowerCase();
  for (const phrase of MULTI_WORD_PHRASES) {
    if (lowerText.includes(phrase) && !flaggedWords.includes(phrase)) {
      flaggedWords.push(phrase);
    }
  }

  const unique = [...new Set(flaggedWords)];

  return {
    clean: unique.length === 0,
    flagged: unique.length > 0,
    flaggedWords: unique,
  };
}

/**
 * Quick check: returns true if the text is clean.
 */
export function isClean(text: string): boolean {
  return checkContent(text).clean;
}

/**
 * Sanitize text by replacing profane words with asterisks.
 */
export function sanitizeText(text: string): string {
  if (!text) return text;
  ensureInit();
  try {
    if (_leoAvailable) return leo().clean(text);
    // Fallback: replace known bad words with asterisks
    return text.replace(/\b\w+\b/g, (word) => {
      const lower = word.toLowerCase();
      if (ENGLISH_FALLBACK.has(lower) || CUSTOM_SET.has(lower)) {
        return '*'.repeat(word.length);
      }
      return word;
    });
  } catch {
    return text;
  }
}

// ─── Ordinary trade words the English dictionary would block ───────
// Shops list these every day: "bib cock" and "pillar cock" taps, butt hinges,
// nude lipstick, feeding-bottle nipples, concrete vibrators, XXX sizes.
// Keep this list, and the two below, identical to the server's
// (bdial-service/src/common/content-sanitizer/content-sanitizer.service.ts):
// a word only the server blocks lets photos upload and then fails the save.

const TRADE_WORDS = [
  'cock', 'cocks', 'butt', 'nude', 'panty', 'panties', 'sexy', 'hardcore',
  'nipple', 'nipples', 'vibrator', 'escort', 'xx', 'xxx', 'twinkie', 'shrimping',
];

// ─── Multi-word phrases ─────────────────────────────────────────────

const MULTI_WORD_PHRASES = [
  'teri maa ki', 'teri maa', 'bhen ke lode', 'maa ki chut',
  'ibn el sharmouta', 'ibn sharmouta', 'ibn el kalb', 'bint el kalb',
  'ibn el hmar', 'kos omak', 'ayreh feek', 'telhas teezi',
  'khotay ki aulad', 'khotey da puttar', 'suwar ki aulad',
  'aaichya gaand', 'aaichya gavat', 'aichya gavat',
];

// ─── South Asian + Arabic words ─────────────────────────────────────

const SOUTH_ASIAN_PROFANITY: string[] = [
  // Hindi / Hindustani
  'madarchod', 'maderchod', 'behenchod', 'bhenchod', 'bhosdike', 'bhosdiwale',
  'chutiya', 'chutiye', 'chutiyapa', 'chut', 'gaand', 'gand', 'gaandu', 'gandu',
  'lund', 'lauda', 'laude', 'lavde', 'lavda', 'loda', 'lode',
  'randi', 'randwa', 'randikhana', 'randibaz',
  'harami', 'haramkhor', 'haraamzaada', 'haramzada', 'haramzade', 'haraamzaadi',
  'kutte', 'kutta', 'kutiya', 'kuttiya',
  'saala', 'saali',
  'tatti', 'tatte', 'tattiyan',
  'jhant', 'jhantu', 'jhandu',
  'bokachoda',
  'kamina', 'kamine', 'kameena', 'kameene',
  'bhosda', 'bhosdi', 'bhosdiwala',
  'dalla',
  'chodna', 'chod', 'chodh', 'chodu', 'chodhu',
  'phuddi', 'phudi', 'lodu',
  'chhakka',
  'suar', 'suwar', 'suwwar',
  'gandmasti', 'gandphad',
  'besharam', 'nalayak', 'namard',

  // Urdu
  'kanjar', 'kanjari', 'badtameez', 'badzaat',
  'gaashti', 'laanat', 'lanati',
  'tharki', 'gandagi', 'ghatiya',
  'badmash', 'luchar', 'luchcha',
  'kameeni', 'kameena',
  'halaaku', 'bewakoof', 'jaahil', 'jahil',
  'haraami', 'haraamkhor',

  // Arabic (Romanized)
  'kosomak', 'kuss', 'sharmouta', 'sharmuta', 'sharmout',
  'ahbal', 'ahbil', 'manyak', 'manyake',
  'khawal', 'khaneeth', 'luti',
  'kalb', 'hmar', 'zift', 'zibbeh', 'zib',
  'ibn el sharmouta', 'ibn sharmouta',
  'ibn el kalb', 'bint el kalb', 'ibn el hmar',
  'ayreh feek', 'kos omak', 'telhas teezi',
  'sharmoot', 'motakhalef', 'khanzeera', 'khanzeer',
  'teezak', 'ibnharam',

  // Gujarati
  'ghelo', 'ghelchodi', 'gando', 'gandi',
  'bhosdo', 'chodyu', 'lodo', 'lodho',
  'chootiya', 'chootya',
  'gadhedo', 'gadhedi',
  'rakhdi', 'raand',
  'fattu', 'fuddi', 'fuddu', 'chinal', 'randio',
  'chodlo', 'ghelchodyo', 'bhondhu', 'bhadvo', 'bhadvi',

  // Marathi
  'zavnya', 'zavnya', 'zhavnya', 'zhavalya', 'zavlya',
  'chiknya', 'madharchod', 'aichya gavat',
  'bhikarchot', 'bolkya', 'gandya', 'bhadvya', 'bhadvyaa',
  'raandecha', 'randecha', 'chhinaal', 'chinaal', 'chhinal',
  'halkat', 'halkya',
  'khandya', 'lundya', 'pucchya',
  'thobad', 'thobadya', 'bokya',
  'gandhya', 'gandul', 'gandu',
  'aaichya gaand', 'aaichya gavat',
  'maderchod', 'bhosadchya', 'bhosadya',
  'lavdya', 'goticha', 'jhavnya',

  // Bengali
  'banchod', 'magir', 'khankir chele', 'khankir',
  'shalir', 'nongra',
  'chodamari', 'gudemara', 'gudemaran', 'gudemarani',
  'nangi', 'beshya', 'beshsha',

  // Tamil (Romanized)
  'thevdiya', 'thevdiya paiyan', 'otha', 'oombu',
  'soothu', 'koothi', 'myiru',
  'baadu', 'loosu',
  'punda', 'pundai', 'pundamavan',

  // Punjabi
  'kuttiya', 'pencho', 'penchod',
  'bhaind', 'tatta', 'tattiyan',
  'lulli', 'phuddu', 'gandh',
];

const CUSTOM_SET = new Set(SOUTH_ASIAN_PROFANITY.map((w) => w.toLowerCase()));
