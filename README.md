# Mix & Match

A Progressive Web App matching game, a sibling of Back Track and I Love the 80's: match each artist to the song or album they had a hit with.

**Use it:** https://brian-borup.github.io/mix-and-match/

On an iPhone, open that link in Safari, tap **Share → Add to Home Screen**. It then runs full-screen and works offline. Games are saved only on the device.

## Playing

- Each board has artists down the left and their hits down the right, shuffled. Tap an artist, then the song or album that goes with it (or the other way round). A right match turns both cards the same colour and slides them side by side, showing the year.
- Each right match scores 10 points and each wrong guess costs 5. Clear a board without a wrong guess for a 20 point bonus.
- A right match plays a ding, a wrong guess a low bwomp, and clearing a board a little fanfare (with extra sparkle for a perfect board). The sounds are made in the app with Web Audio, so there are no sound files and they work offline. Tap 🔊 at the top of a board to turn them off; the setting is remembered. On an iPhone they follow the silent switch.
- Play solo, or add players to take turns: everyone plays their own board, and most points after the last board wins.
- Choose songs, albums or both, which decades to play from (70s to today), 4, 6 or 8 pairs per board, and 1, 3 or 5 boards.

No board ever has two cards by the same artist (including duets, so Elton John and Elton John & Kiki Dee never meet) or two titles that look the same, so every artist has exactly one right answer.

## Cards

The cards live in `data.js` as `[year, title, artist]`: `SONGS` are Billboard Hot 100 hits and `ALBUMS` are Billboard 200 hit albums, from 1970 on. Credit the lead artist only (no "feat."), spell each artist the same way every time, and leave out self-titled albums since they'd give the match away. After editing, run:

```
node tools/check-data.js
```

It counts the cards per decade and lists duplicates, odd years and artists spelled more than one way.

## Icons

The icons are drawn by `tools/make-icons.ps1` (Windows):

```
pwsh tools/make-icons.ps1
```

## Developing

Plain HTML, CSS and JavaScript, no build step.

```
node serve.js
```

then open http://localhost:8084. When you change any app file, bump `CACHE` in `sw.js` so installed copies pick up the update.
