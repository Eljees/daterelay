# Contributing to DateRelay

Start with one date, two cities, and the value your app displays. Use invented data and remove any account details, database contents or private URLs before posting.

A good regression test shows how a change fails and includes a control that still passes. If it depends on a particular browser or time zone database, include the versions you tried. Explain why the field should represent a calendar date across cities.

## Run the checks

Use Node 22 or newer. The Node suite has no external dependencies.

```sh
npm test
npm run build
git diff --exit-code -- index.html
```

Edit `lab.html`, `style.css`, `simulate.js` and `playground.js` to change the lab. The build embeds them with `core.js` into one offline page. Commit the rebuilt `index.html`.

```sh
npm install
npx playwright install chromium
npm run test:browser
```

To run a different engine, install it and set `ENGINE` to `firefox` or `webkit`. Keep browser examples self-contained. The tests should never submit anything to a live service.

Please keep a pull request focused on a single behavior and tell reviewers which checks you ran. Contributions use the repository's MIT license.
