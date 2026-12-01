// Checks tools/song-list.js and albums.js for mistakes: duplicates, odd
// years, self-titled albums, and artists spelled two ways.
// Run:  node tools/check-data.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SONGS = require('./song-list');
const source = fs.readFileSync(path.join(__dirname, '..', 'albums.js'), 'utf8');
const { ALBUMS } = vm.runInNewContext(`${source}; ({ ALBUMS })`);

const thisYear = new Date().getFullYear();
let problems = 0;
const warn = (msg) => { problems++; console.log(`  ${msg}`); };

for (const [label, list] of [['Songs', SONGS], ['Albums', ALBUMS]]) {
  console.log(`${label}: ${list.length}`);
  const seen = new Set();
  for (const entry of list) {
    const [year, title, artist] = entry;
    // A song may name a fourth field, the artist as Apple Music credits them.
    const fields = label === 'Songs' ? [3, 4] : [3];
    if (!fields.includes(entry.length) || !title || !artist) warn(`Bad entry: ${JSON.stringify(entry)}`);
    if (!(year >= 1970 && year <= thisYear)) warn(`Odd year: ${year} ${title}`);
    if (/\bfeat\.|\bft\./i.test(artist)) warn(`Credit the lead artist only: ${artist}`);
    const key = `${title} — ${artist}`.toLowerCase();
    if (seen.has(key)) warn(`Duplicate: ${title} — ${artist}`);
    seen.add(key);
    if (label === 'Albums' && title.toLowerCase() === artist.toLowerCase()) warn(`Self-titled: ${title}`);
  }
  const decades = {};
  for (const [year] of list) decades[`${Math.floor(year / 10) * 10}s`] = (decades[`${Math.floor(year / 10) * 10}s`] || 0) + 1;
  console.log(`  ${Object.entries(decades).map(([d, n]) => `${d}: ${n}`).join(', ')}`);
}

// The same artist spelled two ways, e.g. "Huey Lewis & The News" and "Huey Lewis & the News".
const spellings = new Map();
for (const [, , artist] of [...SONGS, ...ALBUMS]) {
  const key = artist.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!spellings.has(key)) spellings.set(key, new Set());
  spellings.get(key).add(artist);
}
for (const names of spellings.values()) {
  if (names.size > 1) warn(`Spelled more than one way: ${[...names].join(' / ')}`);
}

console.log(problems ? `${problems} problem(s) found.` : 'No problems found.');
process.exitCode = problems ? 1 : 0;
