# Thriftly launch film

"The Last Trip", 60 seconds, 1920x1080 and 4K. Someone has one free afternoon and googles for a thrift store. They waste three trips, then use Thriftly for the last one.

The film is a web page (`piece.html`, `film.js`) drawn only from the clock, so any frame can be drawn on its own. The beat list is at the top of `piece.html`. `trans.js` carries the eye across each cut and `micro.js` holds the small motion inside beats. Both run after `film.js`, in that order, so `micro.js` wins on any shared property.

## Make it again

Needs Node 22 or newer, ffmpeg, Python with numpy, and the video skill's kit folder (`KIT`).

```bash
bash data.sh
python3 effects.py
mkdir -p music build   # put disco.mp3 in music/, or make a new track with: python3 music.py disco
python3 beds.py && python3 mix.py disco
KIT={kit folder} node render.mjs --scale 2 --fps 60 --crf 16 --sound build/bed-disco.wav --out out/thriftly-launch-4k.mp4
```

Use `--scale 1` for a 1080p draft. `bash sheet.sh {kit folder} NAME 1 5.5 30` makes a sheet of stills.

## Before changing it

- The music is 120 BPM: a beat is half a second. Cut on beats.
- `T` is film time. `was(T)` turns it into the older cut's time `t`, which many beats still use.
- Numbers on screen are typed into `film.js` and `piece.html` or come from `data.sh`. Check them against the live site: 117 stores, the filter counts, the 93 and its nine parts.
- The site shows Google reviews only. The Yelp figures come from `data/examples/enriched-stores.json`.

## Taste notes

- A launch film, not an explainer. Few words, and plain ones.
- Googling is the old way, and it should be obvious.
- Start local: nobody chooses between every store in the country.
- Give each search time to be read.
- Show the score as the site's own bar chart, close on reviews first, then all nine parts.
- Map dots never cross the real outline.
- Music is hype but fun, never heavy. No tagline on the last frame.
