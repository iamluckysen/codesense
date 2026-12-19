import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import css from "highlight.js/lib/languages/css";
import diff from "highlight.js/lib/languages/diff";
import go from "highlight.js/lib/languages/go";
import gradle from "highlight.js/lib/languages/gradle";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import kotlin from "highlight.js/lib/languages/kotlin";
import markdown from "highlight.js/lib/languages/markdown";
import properties from "highlight.js/lib/languages/properties";
import python from "highlight.js/lib/languages/python";
import sql from "highlight.js/lib/languages/sql";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";
import type { LanguageFn } from "highlight.js";

/**
 * Explicit highlight.js registration for the languages CodeSense's indexer
 * understands, plus a few common extras for answers. This keeps the bundle
 * small (vs. `highlight.js/lib/common`) and covers Java/Kotlin/Gradle, which
 * the common bundle does not include.
 */
const LANGUAGES: Record<string, LanguageFn> = {
  bash, // aliases: sh, zsh
  c,
  cpp,
  css,
  diff,
  go,
  gradle,
  java,
  javascript, // aliases: js, jsx, mjs, cjs
  json,
  kotlin, // aliases: kt, kts
  markdown, // aliases: md, mkd, mkdown
  properties, // aliases: ini, toml
  python, // aliases: py, gyp, ipython
  sql,
  typescript, // aliases: ts, tsx, mts, cts
  xml, // aliases: html, xhtml, svg, …
  yaml, // alias: yml
};

for (const [name, language] of Object.entries(LANGUAGES)) {
  hljs.registerLanguage(name, language);
}

export default hljs;
