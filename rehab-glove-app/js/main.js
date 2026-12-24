// Entry point: builds the object graph and starts the app.
import { App } from './App.js';
import { ProgressService } from './analytics/ProgressService.js';
import { SafeStorage } from './core/SafeStorage.js';
import { generateExampleSessions } from './data/exampleSessions.js';
import { LEARN_CARDS } from './data/learnCards.js';
import { ProfileRepository, SessionRepository, SettingsRepository } from './data/repositories.js';
import { BleGlove } from './glove/BleGlove.js';
import { SimulatedGlove } from './glove/SimulatedGlove.js';
import { BarsView } from './ui/BarsView.js';
import { ExerciseView } from './ui/ExerciseView.js';
import { GloveView } from './ui/GloveView.js';
import { HandView } from './ui/HandView.js';
import { LearnView } from './ui/LearnView.js';
import { ProgressView } from './ui/ProgressView.js';
import { StatusBar } from './ui/StatusBar.js';
import { TabsView } from './ui/TabsView.js';
import { Toast } from './ui/Toast.js';

const storage = new SafeStorage();
const repos = {
  sessions: new SessionRepository(storage),
  profile: new ProfileRepository(storage),
  settings: new SettingsRepository(storage),
};

const progressService = new ProgressService({
  sessionRepository: repos.sessions,
  exampleSessions: generateExampleSessions(),
  settings: repos.settings,
});

new LearnView(LEARN_CARDS);

const app = new App({
  gloves: { demo: () => new SimulatedGlove(), ble: () => new BleGlove() },
  repos,
  views: {
    tabs: new TabsView(),
    status: new StatusBar(),
    hand: new HandView(),
    bars: new BarsView(),
    exercise: new ExerciseView(),
    progress: new ProgressView(progressService),
    glove: new GloveView(),
    toast: new Toast(),
  },
});

app.start();

// Handy for debugging in the browser console.
globalThis.rehabGlove = app;
