# Mivang

A simulated planet with 10,000 years of history, in a world where scent is the most precious thing there is. Open it on a phone.

- **Planet**: drifting plates, erosion, winds, rain, 1,757 drawn rivers.
- **History**: 45 languages with regular sound change, 661 wars, 333 realms, 16 faiths, and legends that wear down as they are retold.
- **Living age**: eight peoples keep going after year 10,000. They evolve programs by trial and error, learn whom to trust, build a shared radio language, and transmit pictures. You can answer.

## Run it

```
cd site && python3 -m http.server
```

There is nothing to build and there are no dependencies.

## Put it on the web

1. In **Settings → Pages**, set the source to **GitHub Actions**.
2. Run the workflow *Keep the world going* once.

After that the world lives eight years every night. New signals go out at `signals/feed.xml` (any feed reader can listen) and `signals/signals.json`, which holds the raw pulses for anyone who wants to decode them.

## Write to them

On the Signals page, teach a word, write or draw something, then choose *Send it to the shared world too*. That opens a GitHub issue titled "To Mivang". The workflow hands it to the simulation, somebody who lives there answers in a comment, and the issue is closed. Taught words and letters really do change the shared world. Without that step, what you send stays in your own browser.

In any inhabited place, *Go in and meet people* puts you in the street, where people talk to each other and to you. Their answers are read out of the record for that place and year.

## Rebuild the planet

Python 3 with `numba scipy numpy pillow`, Node, and `espeak-ng` plus `ffmpeg` for the voices. Intermediate files go to `/tmp`.

```
cd sim
python3 planet.py 3 && python3 bake.py
node history.js 11 && node export.js 11
node voices.js && node prelive.js 2
```

The page loads two fonts from Google Fonts. The code in `site/` is plain JavaScript and WebGL 2.

## What is simplified

Climate has two seasons and no ocean currents. Inventions arrive on a paced curve; who makes them, and what follows, is not planned. Event sentences are assembled from templates that describe what the simulation did, and the legend retellings draw on hand-written lines.
