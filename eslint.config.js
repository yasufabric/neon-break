import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

// src/game is the deep module: boss, fight, collisions, rank. Vitest drives it
// with no browser. Adapters sit outside and call in.
//
//   src/main.ts  DOM, pointer input, and the frame clock
//   src/render   pixels, via three
//   src/audio    Web Audio
//   src/persist  localStorage
//   src/game     other files in src/game only
//
// no-restricted-imports matches the import specifier (gitignore globs).
// Type-only imports stay banned: a type import is still a dependency.
// `three` is a regex so the glob `three` cannot also match `@types/three`.
// That rule only visits static import and export declarations in ESLint 10.
// import() is covered with no-restricted-syntax. require() is already an
// error repo-wide via @typescript-eslint/no-require-imports.

function forbidGlobal(name, where) {
  return {
    name,
    message: `src/game is the pure rules layer and runs under Vitest with no browser. ${where}`,
  }
}

export default defineConfig(
  {
    ignores: ['dist/**', 'eslint.config.js'],
  },
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      eqeqeq: ['error', 'always'],
      // Missing attack, phase, and mode cases are real fight bugs. The preset
      // allows a default on an already-exhaustive switch, which is how this
      // codebase proves exhaustiveness with `never`.
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/no-unnecessary-condition': 'error',
    },
  },
  {
    files: ['src/game/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/render', '**/render/**', '**/render.ts', '**/render.js'],
              message:
                'Drawing stays in src/render. Return fight state and let that module draw it.',
            },
            {
              regex: '^three(?:/|$)',
              message:
                'The WebGL library stays in src/render. src/game returns fight state; GameView owns the renderer.',
            },
            {
              group: ['**/main', '**/main.ts', '**/main.js'],
              message:
                'The app entry stays in src/main.ts, which owns the DOM, pointer input, and the frame loop.',
            },
            {
              group: ['**/audio', '**/audio/**', '**/audio.ts', '**/audio.js'],
              message:
                'Sound stays in src/audio, which reads fight state and plays it.',
            },
            {
              group: ['**/persist', '**/persist.ts', '**/persist.js'],
              message:
                'Saving stays in src/persist.ts, which src/main.ts calls.',
            },
          ],
        },
      ],
      // checkGlobalObject also flags window.document, self.localStorage, and
      // globalThis.performance. Member access is how a bare-name ban gets dodged.
      'no-restricted-globals': [
        'error',
        {
          checkGlobalObject: true,
          globals: [
            forbidGlobal(
              'document',
              'The DOM stays in src/main.ts. Read a FrameInput and return the next fight state.',
            ),
            forbidGlobal(
              'window',
              'The window stays in src/main.ts. Pass width, height, and input into createFight and stepFight.',
            ),
            forbidGlobal(
              'self',
              'self is the browser window. Pass width, height, and input in from src/main.ts.',
            ),
            forbidGlobal(
              'requestAnimationFrame',
              'The frame loop stays in src/main.ts. stepFight advances only when the caller passes dt.',
            ),
            forbidGlobal(
              'cancelAnimationFrame',
              'The frame loop stays in src/main.ts. stepFight advances only when the caller passes dt.',
            ),
            forbidGlobal(
              'requestIdleCallback',
              'Scheduling stays in src/main.ts. stepFight advances only when the caller passes dt.',
            ),
            forbidGlobal(
              'cancelIdleCallback',
              'Scheduling stays in src/main.ts. stepFight advances only when the caller passes dt.',
            ),
            forbidGlobal(
              'performance',
              'The clock stays in src/main.ts. stepFight advances only when the caller passes dt.',
            ),
            forbidGlobal(
              'localStorage',
              'Saving stays in src/persist.ts, which src/main.ts calls.',
            ),
            forbidGlobal(
              'sessionStorage',
              'Saving stays in src/persist.ts, which src/main.ts calls.',
            ),
            forbidGlobal(
              'indexedDB',
              'Saving stays in src/persist.ts, which src/main.ts calls.',
            ),
            forbidGlobal(
              'navigator',
              'Browser environment stays in src/main.ts. Pass any device fact in as an argument.',
            ),
            forbidGlobal('location', 'The page URL stays in src/main.ts.'),
            forbidGlobal('history', 'Session history stays in src/main.ts.'),
            forbidGlobal(
              'screen',
              'The display stays in src/main.ts. Pass width and height into createFight.',
            ),
            forbidGlobal(
              'matchMedia',
              'Viewport queries stay in src/main.ts or src/render.',
            ),
            forbidGlobal(
              'alert',
              'Browser dialogs stay in src/main.ts. The sim returns a result and the shell presents it.',
            ),
            forbidGlobal(
              'confirm',
              'Browser dialogs stay in src/main.ts. The sim returns a result and the shell presents it.',
            ),
            forbidGlobal(
              'prompt',
              'Browser dialogs stay in src/main.ts. The sim returns a result and the shell presents it.',
            ),
            forbidGlobal(
              'AudioContext',
              'Sound stays in src/audio, which reads fight state.',
            ),
            forbidGlobal(
              'webkitAudioContext',
              'Sound stays in src/audio, which reads fight state.',
            ),
            forbidGlobal(
              'fetch',
              'Network I/O stays outside src/game. The sim is a function of state and dt.',
            ),
            forbidGlobal(
              'XMLHttpRequest',
              'Network I/O stays outside src/game. The sim is a function of state and dt.',
            ),
            forbidGlobal(
              'WebSocket',
              'Network I/O stays outside src/game. The sim is a function of state and dt.',
            ),
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ImportExpression',
          message:
            'Dynamic import() stays out of src/game. no-restricted-imports only sees static import and export declarations in ESLint 10, and this selector covers import(). Import a sibling under src/game with a static import.',
        },
      ],
    },
  },
)
