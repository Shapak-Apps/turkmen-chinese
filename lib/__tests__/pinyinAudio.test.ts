import { expect, it } from "@jest/globals";
import * as pronunciation from "@/assets/data/pronunciation_data";
import { PINYIN_AUDIO } from "@/assets/audio/pinyin";

// The source repo has no recording for these, so the screen speaks them with text-to-speech.
const NO_RECORDING = ["eng1", "o1"];

function collectAudioNames(value: unknown, out: Set<string>): Set<string> {
  if (Array.isArray(value)) {
    value.forEach((v) => collectAudioNames(v, out));
  } else if (value && typeof value === "object") {
    for (const [key, v] of Object.entries(value)) {
      if (key === "audio" && typeof v === "string") out.add(v);
      else collectAudioNames(v, out);
    }
  }
  return out;
}

const used = [...collectAudioNames(pronunciation, new Set())].sort();

it("every pinyin on the pronunciation screen has a recording in the app", () => {
  const missing = used.filter((name) => !(name in PINYIN_AUDIO));
  expect(missing).toEqual(NO_RECORDING);
});

it("the app ships no recording that the screen does not use", () => {
  const unused = Object.keys(PINYIN_AUDIO).filter((name) => !used.includes(name));
  expect(unused).toEqual([]);
});
