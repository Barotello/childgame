import * as Speech from 'expo-speech';
import { LOCALE_SPEECH, type Locale } from '@/constants/translations';
import { syllablesFor } from '@/constants/syllables';

let muted = false;

export function setSpeechMuted(value: boolean) {
  muted = value;
}

export function stopSpeech() {
  try {
    Speech.stop();
  } catch {
    // ignore
  }
}

export function speakText(text: string, locale: Locale) {
  if (muted || !text.trim()) return;
  try {
    Speech.stop();
    Speech.speak(text, {
      language: LOCALE_SPEECH[locale],
      rate: 0.9,
      pitch: 1,
    });
  } catch {
    // Speech unavailable (e.g. restricted web environments)
  }
}

/** Resolves only after narration ends, with a timeout fallback for web engines. */
export function speakTextAndWait(text: string, locale: Locale): Promise<void> {
  if (muted || !text.trim()) return Promise.resolve();

  return new Promise((resolve) => {
    let finished = false;
    const estimatedMs = Math.min(12000, Math.max(1800, text.length * 85));
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      resolve();
    };
    const timeout = setTimeout(finish, estimatedMs);

    try {
      Speech.stop();
      Speech.speak(text, {
        language: LOCALE_SPEECH[locale],
        rate: 0.9,
        pitch: 1,
        onDone: finish,
        onStopped: finish,
        onError: finish,
      });
    } catch {
      finish();
    }
  });
}

export function speakLetter(letter: string, locale: Locale) {
  // Lowercase so engines read the letter itself rather than e.g. "capital A".
  speakText(letter.toLocaleLowerCase(locale), locale);
}

/** Reads a finished word slowly by syllable (where supported), then whole. */
export async function speakSyllablesThenWord(word: string, locale: Locale) {
  const syllables = syllablesFor(word, locale);
  if (syllables) await speakTextAndWait(syllables.join(', '), locale);
  await speakTextAndWait(word, locale);
}

const INSTRUCTION_REPEATS = 3;
const instructionCounts = new Map<string, number>();

/**
 * Spoken instructions are repeated for the first few rounds of each activity
 * per session; after that only the word is read so play stays snappy.
 */
export function shouldSpeakInstruction(activity: string) {
  const count = instructionCounts.get(activity) ?? 0;
  instructionCounts.set(activity, count + 1);
  return count < INSTRUCTION_REPEATS;
}

export function speakWord(word: string, locale: Locale) {
  speakText(word, locale);
}

export function speakWordAndWait(word: string, locale: Locale) {
  return speakTextAndWait(word, locale);
}

/**
 * Whether the device has a TTS voice for the locale. Resolves to `true` when
 * the platform can't list voices, so we only warn when we know it's missing.
 */
export async function hasVoiceFor(locale: Locale): Promise<boolean> {
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    if (voices.length === 0) return true;
    const language = LOCALE_SPEECH[locale].split('-')[0].toLowerCase();
    return voices.some((voice) => voice.language.toLowerCase().replace('_', '-').split('-')[0] === language);
  } catch {
    return true;
  }
}
