# Harnesslink race map kit

Barrier speeds in, race map out. Plain JavaScript and CSS, no dependencies.

| File | What it is |
|---|---|
| `race-map.js` | The logic and the drawing (horses, sulkies, silks, track) |
| `race-map.css` | The styles, all inside `.hl-rmp` |
| `img/` | The Harnesslink logo, horse mark and wordmark |
| `demo.html` | A working example: open it and change a barrier speed |

The drawing and styles are the ones on harnesslink.com. The step from barrier
speed to position is **new**. It is a set of rules, not a trained model, and has
not been tested against real results. Check it on past races before publishing from it.

## Plugging it in

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Barlow:wght@400;600;700&display=swap">
<link rel="stylesheet" href="/race-map/race-map.css">
<div id="race-map"></div>
<script src="/race-map/race-map.js"></script>
```

Call this each time barrier speeds are saved:

```js
const map = RaceMap.render(
  document.getElementById("race-map"),
  { race, runners },
  { assets: "/race-map/img/", speedIs: "higher" }
);
// null until every running horse has a barrier speed, then the map is drawn.
if (map) saveRaceMap(map.runners); // your own save: each runner now has lane and position
```

In React, call it in `useEffect` on a `ref`, or use `RaceMap.settle()` then `RaceMap.html()`.

## The data

```js
race = {
  no: 5, name: "Community Pace", venue: "Menangle",
  date: "Tue 24 Nov 2026", time: "3:51pm",     // shown as written
  distance: 1609, start: "Mobile",             // "Standing" switches to standing-start rules
  stakes: 9996, className: "NR up to 59"
}

runner = {
  no: 7,                // required
  horse: "Cyamate",     // required
  speed: 88,            // required: the barrier speed
  barrier: 7,           // 7, "Fr7" (front row 7) or "Sr2" (second row 2); the number is used if empty
  handicap: 0,          // metres, standing starts
  scratched: false, emergency: false,
  colours: "BLACK, ORANGE STRIPES",  // silks, drawn from the words
  silkUrl: "https://…",              // or a picture of the silks (falls back to colours)
  coat: "bay"           // bay, chestnut, baybrown, brown, black or grey
}
```

`speedIs`: use `"higher"` if a bigger figure is faster (a rating), `"lower"` if it is a time in seconds.

## How positions are worked out (`RaceMap.settle`)

1. Barrier speeds are scaled across the field: slowest 0, fastest 1.
2. Each horse loses a little for every gate further out, more for the second row, and for any handicap.
3. The best figure on the front row **leads**.
4. Horses drawn inside the leader, and those following them out from the second row, go on the **pegs**. The draw counts double there, so the pole horse tends to hold the trail.
5. The lines are evened up: if the pegs hold under half the field, the next draws out drop in; if they are over-full, the widest of them move out.
6. Everyone else is **one-wide**, quickest first. If the first is close to the leader it sits in the death seat; if not, that spot is left empty.

It also returns `contested` (two horses close for the lead), `rival` (the next best
leader) and `missing` (runners with no figure). For an alternative map, settle
again with `{ leader: map.rival }`.

All the weights are in `DEFAULTS` at the top of `race-map.js` and can be passed as
options, for example `{ gateCost: 0.04, frontRow: 8 }`.

## An analyst's changes

```js
runners = RaceMap.move(map.runners, 7, "outside", 1); // 7 to the death seat; swaps if taken
RaceMap.render(el, { race, runners }, options);       // a saved map is drawn as it is
RaceMap.render(el, { race, runners }, { ...options, resettle: true }); // work it out again
```

`lane` is `"rail"`, `"outside"` or `"off"`; `position` counts from the front. These
are the same two fields a Harnesslink race map uses in Strapi.

## Good to know

- Where the map is narrower than 760px, name tags show numbers only, so list the names below it.
- Sizes are in `rem`, based on a 16px page font.
- Text is escaped before it is drawn, so names can come straight from a feed.
