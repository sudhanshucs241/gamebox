import '../../shell/styles.css';
import { runGame } from '../../shell/Shell';
import { HEIGHT, WIDTH } from './config';
import { DIFFICULTY_LABELS, manifest, PONG_DIFFICULTIES, PONG_THEME_MODES, PONG_WIN_SCORES, THEME_MODE_LABELS, type PongDifficulty, type PongThemeMode } from './manifest';
import { PongGame } from './PongGame';

runGame({
  title: manifest.title,
  width: WIDTH,
  height: HEIGHT,
  actionLabels: { up: 'Paddle up', down: 'Paddle down', pause: 'Pause' },
  options: [
    { id: 'difficulty', label: 'Difficulty', values: PONG_DIFFICULTIES, format: (value) => DIFFICULTY_LABELS[value as PongDifficulty] },
    { id: 'winScore', label: 'First to', values: PONG_WIN_SCORES },
    { id: 'theme', label: 'Theme', values: PONG_THEME_MODES, format: (value) => THEME_MODE_LABELS[value as PongThemeMode] },
  ],
  create: () => new PongGame(),
});
