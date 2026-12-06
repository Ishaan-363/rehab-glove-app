# Rehab Glove Companion App

Companion app for the stroke rehabilitation glove (Adafruit Feather ESP32-C6, five tendon servos, five flex sensors). It guides exercises, shows finger movement live, saves sessions, charts recovery and estimates time to a goal.

## Run it

ES modules and Web Bluetooth both need the app to be served, not opened as a file:

```bash
cd rehab-glove-app
python3 -m http.server 8000      # Windows: py -m http.server 8000
```

Open `http://localhost:8000` in **Chrome or Edge**. To use it on an Android phone, host the folder over `https://` (for example with GitHub Pages). iPhone browsers don't support Web Bluetooth, but the Bluefy browser app does.

## Test it

```bash
npm test        # Node 18+, no packages to install
```

## Structure

```
index.html                  UI markup only. No inline scripts or styles.
css/styles.css              All styling, light and dark themes.
js/main.js                  Entry point: builds the objects and starts the app.
js/App.js                   Controller: connects glove, exercise, storage and views.

js/core/
  config.js                 Every constant: fingers, Bluetooth IDs, modes, phases, safety limit, timings.
  EventEmitter.js           Base class for on/emit events.
  SafeStorage.js            localStorage wrapper that never throws.
  util.js                   Small pure helpers.

js/glove/                   Where finger readings come from.
  GloveSource.js            Base class: reading, status, connect/disconnect, semantic commands.
  SimulatedGlove.js         Demo patient (no hardware needed).
  BleGlove.js               Real glove over Web Bluetooth.
  protocol.js               Packet decoding and command text, shared with RehabGlove.ino.

js/exercise/
  exercises.js              Exercise catalogue: targets, targeted fingers, prompts.
  ExerciseSession.js        One run: phases, targets, per-rep peak recording.

js/analytics/
  SessionSummarizer.js      Session -> active range, glove help %, finger independence.
  RecoveryModel.js          Curve fit range(t) = A - (A - B)e^(-kt) and time-to-goal projection.
  ProgressService.js        Everything the Progress tab shows.

js/data/
  repositories.js           Saved sessions, patient profile, settings.
  exampleSessions.js        Labelled demo history.
  learnCards.js             Education content.

js/ui/                      One class per part of the screen. Views render and emit events; they hold no app logic.
  TabsView, StatusBar, HandView, BarsView, ExerciseView, ProgressView, GloveView, LearnView, Toast, charts.js, dom.js

tests/logic.test.js         Unit tests for the logic modules (Node's built-in test runner).
```

## How the pieces talk

```
GloveSource (demo or BLE) --reading/status/fault--> App <--events-- Views
ExerciseSession --phase/rep/complete--> App --> SessionSummarizer --> SessionRepository
ProgressService (sessions + RecoveryModel) --> ProgressView
```

Each app tick (50 ms): the session advances and sets targets, the glove updates its reading, the session records peaks, and the visible views redraw. Safety limits, stall detection, the e-stop and the link watchdog run on the glove itself (`RehabGlove.ino`), so a lost Bluetooth link can't leave a finger being pulled.

## Common changes

| To change | Edit |
|---|---|
| Rep timing, safety limit, Bluetooth IDs, goal range | `js/core/config.js` |
| Add or edit an exercise | `js/exercise/exercises.js` |
| How the recovery estimate works | `js/analytics/RecoveryModel.js` |
| Education text | `js/data/learnCards.js` |
| Support new glove hardware | a new subclass of `GloveSource`, registered in `js/main.js` |
