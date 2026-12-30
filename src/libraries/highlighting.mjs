import {createHighlighterCore} from "@shikijs/core";
import {createJavaScriptRegexEngine} from "@shikijs/engine-javascript";
import light from "@shikijs/themes/vitesse-light";
import dark from "@shikijs/themes/vitesse-dark";

export function createEngine() {
  return createHighlighterCore({
    themes: [light, dark],
    langs: [],
    engine: createJavaScriptRegexEngine(),
  });
}
