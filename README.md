# Magic Mirror Photo Booth

[Try the live demo](https://harry220323.github.io/magic-mirror-photo-booth/)

Magic Mirror is a browser-based photo booth that turns a webcam portrait into a personalized character card. Choose a character, try on their costume in the live preview, and save the finished card as a PNG.

**Enter your name → Choose a theme and character → Try on the costume → Take a photo → Reveal and save your card**

## Features

- Choose from 11 characters across four themes: Magic Kingdom, Ninja World, Unknown Space, and Dream Door.
- Track faces and upper-body poses with MediaPipe to position costumes and props in real time. Some characters respond to raised hands or mouth movements.
- Separate the subject from the photo background and compose an SVG card with the visitor’s name, stats, and skills. Flip the card to reveal its details, then export it as a PNG.

## Tech stack

React · TypeScript · Vite · MediaPipe Tasks Vision · Canvas · SVG

| Path | What it contains |
| --- | --- |
| `src/App.tsx` | Theme and character selection, capture, and card reveal |
| `src/tracking/` | MediaPipe face and upper-body tracking |
| `src/camera/` | Camera permissions, mirrored preview, and photo compositing |
| `src/characters/` | Character data, background segmentation, SVG card rendering, and PNG export |
| `public/assets/` | Costumes, theme illustrations, videos, and fonts |
| `scripts/` | Model downloads, theme video compositing, and local HTTPS setup |

## Run locally

Use Node.js 22.12 or later and the pnpm version specified in `package.json`.

```sh
pnpm install --frozen-lockfile
node scripts/download-models.mjs
pnpm dev
```

Open the `localhost` URL printed by Vite and allow camera access. To use the camera from another device, serve the app over HTTPS with a certificate trusted by that device’s browser. Run `pnpm build` to generate the production files in `dist/`.

## Privacy and credits

The app processes the visitor’s name, webcam frames, and generated card in the browser. It does not upload them to a server. The browser loads the MediaPipe WebAssembly runtime from a CDN, and the setup script downloads the required models from Google.

- Tracking and segmentation use [Google MediaPipe](https://github.com/google-ai-edge/mediapipe).
- This project uses the MapleStory typeface provided by NEXON. See the [official font terms](https://maplestory.nexon.com/Media/Font) and the [included copyright notice](public/assets/fonts/LICENSE.txt).
