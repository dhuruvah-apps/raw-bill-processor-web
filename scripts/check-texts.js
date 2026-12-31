// Checks the English texts: the file must be valid JSON, and every text asked for by its full key in a template
// (t('some.key')) or in code (translate('some.key')) must exist. Keys built with + are not checked.
// A broken or incomplete texts file fails only in the browser, so this runs as part of `pnpm lint`.
const { readdirSync, readFileSync, statSync } = require('node:fs');
const { join } = require('node:path');

const SOURCE = 'src/app';
const TEXTS = 'public/i18n/en.json';

function filesUnder(folder) {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

function hasText(texts, key) {
  let node = texts;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null || !(part in node)) {
      return false;
    }
    node = node[part];
  }
  return typeof node === 'string';
}

let texts;
try {
  texts = JSON.parse(readFileSync(TEXTS, 'utf8'));
} catch (error) {
  console.error(`${TEXTS} is not valid JSON: ${error.message}`);
  process.exit(1);
}

const missing = [];
for (const path of filesUnder(SOURCE).filter((file) => /\.(html|ts)$/.test(file) && !file.endsWith('.spec.ts'))) {
  const source = readFileSync(path, 'utf8');
  for (const match of source.matchAll(/(?:\bt|\btranslate)\('([A-Za-z0-9_.-]+)'\s*[,)]/g)) {
    if (!hasText(texts, match[1])) {
      missing.push(`${path}: ${match[1]}`);
    }
  }
}

if (missing.length > 0) {
  console.error(`Texts missing from ${TEXTS}:\n${missing.join('\n')}`);
  process.exit(1);
}
console.log(`${TEXTS}: valid, and every text used by its full key exists.`);
