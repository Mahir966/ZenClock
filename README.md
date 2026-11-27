# ⏱️ ZenClock — The Ultra-Modern Single-Page Focus Suite

<p align="center">
  <img src="assets/zenclock-banner.svg" alt="ZenClock Banner" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/mahir966/ZenClock/blob/main/LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-emerald?style=for-the-badge&logo=opensourceinitiative&logoColor=white" alt="MIT License" />
  </a>
  <a href="https://nextjs.org/">
    <img src="https://img.shields.io/badge/Next.js-15.1-black?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
  </a>
  <a href="https://www.typescriptlang.org/">
    <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  </a>
  <a href="https://tailwindcss.com/">
    <img src="https://img.shields.io/badge/Tailwind-3.4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
  </a>
  <a href="https://threejs.org/">
    <img src="https://img.shields.io/badge/Three.js-r173-black?style=for-the-badge&logo=three.js&logoColor=white" alt="Three.js" />
  </a>
  <a href="https://mahir966.github.io/ZenClock/">
    <img src="https://img.shields.io/badge/Deployment-GitHub%20Pages%20Live-purple?style=for-the-badge&logo=githubpages&logoColor=white" alt="GitHub Pages" />
  </a>
</p>

<p align="center">
  <strong>ZenClock</strong> is a production-grade, zero-scroll productivity and focus suite engineered for peak cognitive performance. Designed with Apple-inspired <em>Fluid Liquid Glass</em> aesthetics, real-time millisecond accuracy, subtle 3D Three.js particle halos, cultural calendar telemetry, and IP-based local weather integration.
</p>

<p align="center">
  <a href="https://mahir966.github.io/ZenClock/"><strong>Explore Live Application »</strong></a>
  &nbsp;•&nbsp;
  <a href="#-quick-start"><strong>Quick Start</strong></a>
  &nbsp;•&nbsp;
  <a href="#-feature-matrix"><strong>Features</strong></a>
  &nbsp;•&nbsp;
  <a href="#-author--copyright"><strong>Author</strong></a>
</p>

---

## 🌟 Executive Summary

ZenClock solves the common flaws of online timers: tab-throttling timing drift, cluttered scrolling pages, intrusive ads, and dependency on external servers. 

Built entirely client-side with zero backend dependencies, **ZenClock** delivers:
- **Zero-Scroll Unified Layout:** Everything fits precisely on a single, non-scrolling dashboard viewport for desktop, tablet, and mobile.
- **Fluid Liquid Glass Aesthetics:** Specular refraction highlight strips, chromatic edge glow, and deep 44px backdrop blur inspired by Apple visionOS.
- **Background-Tab Timing Accuracy:** Employs absolute `Date.now()` timestamp delta calculation to eliminate browser tab-throttling drift.
- **Cultural & Environmental Telemetry:** Real-time IP-based live weather (`°C`), Bangladeshi National Solar Calendar (`2 Ograhayon 1433`), and Umm al-Qura Hijri Lunar Date (`Jumada al-Thani 1448 AH`).
- **Dual Runtime Distribution:** Ships both as a modern static **Next.js 15 SPA** and as an instant standalone **zero-dependency `index.html`** that runs by double-clicking in any operating system file explorer.

---

## 🏛️ Architecture Overview

<p align="center">
  <img src="assets/features-overview.svg" alt="ZenClock Features Overview" width="100%" />
</p>

ZenClock is structured into cohesive, concurrently active modules:

| Module | Core Capabilities | Highlights |
| :--- | :--- | :--- |
| **⏳ Master Focus Suite** | Custom countdown, Pomodoro (25m), Deep Work (50m), Short Break (5m), Long Break (15m) | 4 switchable layouts (Zen, Studio, Cyber, Spatial), 7 quick add presets, 4-stage cycle dots |
| **🐠 LED Pixel Aquarium & Wisdom Feed** | Pure 2D ASCII LED-matrix aquarium by default with flip toggle to 100 book-inspired wisdom entries | Monospace character-grid small fish (clownfish, tang, moonfish, neon minnows), slow calm territorial drifting, click/tap-to-feed ripples, optional water audio, prev/next/random/60s wisdom controls |
| **📊 Real Focus Analytics** | Tracks genuinely completed focus sessions, daily/7-day totals, streaks, and session history | Zero fabricated data, clean empty state for new users, `localStorage` persistence (`zenclock_analytics_v1`) |
| **🕰️ Live Observatory** | Synchronized analog timepiece with continuous SVG clockface | Smooth continuous sweep second hand, 12H/24H toggle, date window, IANA timezone |
| **⏱️ Chronograph & Laps** | Millisecond-precision split stopwatch | Infinite lap list, fastest (green) / slowest (red) split tagging, 1-click clipboard copy |
| **🌦️ Environmental HUD** | Real-time weather and cultural calendar tracking | IP-based client geolocation with 3-tier fallback + click-to-refresh (`°C`), WMO icons, dual calendars |

---

## 🎨 18 Professionally Designed Dark & Light Palettes

ZenClock features a complete design-token architecture with **18 coordinated Dark & Light palettes**, each adapting UI surfaces, borders, text, buttons, Three.js background particles, and the 2D LED-matrix aquarium palette:

### Core Neutral Palettes
1. **Midnight (Default):** Deep Obsidian Black (`#060709`), rich graphite panels, hairline slate borders, and luminescent platinum text.
2. **Silver:** Luminous cool grey (`#0a0c10`) with frosted glass, polished platinum accents, and graphite typography.
3. **Carbon:** Matte charcoal (`#09090b`) textures with brushed steel borders and sharp titanium highlights.
4. **Warm Sand:** Warm stone (`#0c0b09`), desert dune undertones, soft linen borders, and gentle incandescent amber glow.
5. **Sage:** Earthy slate grey (`#080c0a`) infused with whisper-quiet eucalyptus and matcha green accents.
6. **Arctic:** Glacial frost white (`#06090e`) with sub-zero steel grey sheens and crisp diamond highlights.

### Retro Display, Neon & Botanical Palettes
7. **OLED Black:** True zero-emission `#000000` black with high-contrast LED phosphor accents.
8. **Monochrome:** Crisp e-ink grayscale & pure high-contrast monochrome LEDs.
9. **Terminal Green:** Classic VT-100 phosphor green CRT display (`#22ff66`) & botanical mint Light mode.
10. **Amber CRT:** Vintage P3 amber terminal phosphor (`#ffb000`) & warm parchment Light mode.
11. **Retro Arcade:** Classic 8-bit cabinet dark navy with vibrant magenta & cyan LEDs.
12. **Cyber Cyan:** Electric cybernetic cyan (`#22d3ee`) Matrix glass & crisp ice-blue Light mode.
13. **Ocean Teal:** Deep abyssal teal & aqua bioluminescence.
14. **Sunset:** Warm twilight coral, dusk plum & golden horizon LEDs.
15. **Cherry:** Rich burgundy velvet & sakura blossom accents.
16. **Forest:** Deep evergreen canopy with mossy emerald LED lighting.
17. **Lavender:** Twilight violet & amethyst glow.
18. **Solarized:** Precision Solarized Base03 Dark & Base3 Light contrast palette.

> [!TIP]
> Switch palettes on the fly via the **Palette dropdown** (with live UI + LED swatch previews) or in **Theme & Preferences**. Selections persist in `localStorage` and update both Dark and Light tokens, Three.js ambient geometry, and the ASCII LED Aquarium in real time.

---

## 🎨 4 Switchable UI Layouts

ZenClock allows switching timer visualization modes on the fly:

1. **Zen Minimalist (Default):** Fluid breathing circular arc with soft chromatic glow and glassmorphic typography.
2. **Modern Studio:** Bauhaus-inspired radial dial with 48 segmented tick marks and completed percentage readout.
3. **Cyberpunk Neon:** High-contrast HUD container with vibrant cyan and violet neon border glows and pulse meters.
4. **Spatial 3D:** Interactive Three.js particle halo with gyroscopic orbital orientation responding to timer states.

---

## 🔔 Sound System & Android Classic Alarm Tones

ZenClock features an audio pipeline combining **HTML5 local audio playback** and an automated **Web Audio API polyphonic synthesizer fallback** ensuring audio triggers under all circumstances.

### 12 Locally Stored High-Fidelity Tones
1. **Alarm 1 (Melody):** High-clarity acoustic melody alert.
2. **Alarm 2 (Pulse):** Rhythmic dual-tempo pulsing alert.
3. **Alarm 3 (Crystal Bell):** Crystalline harmonic bell chime.
4. **Alarm 4 (Deep Chime):** Rich resonance acoustic chime.
5. **Alarm 5 (Serene Wave):** Ambient restorative frequency chime.
6. **Oxygen:** Classic Android-inspired warm marimba chime.
7. **Argon:** Upbeat electronic alert.
8. **Cesium:** Cascading harp chime sequence.
9. **Digital Beep:** Industrial twin-frequency piezo alert.
10. **Zen Bowl:** Resonant Tibetan singing bowl.
11. **Gentle Chime:** Crystalline wind chime.
12. **Morning Breeze:** Acoustic sunrise chime.

> [!IMPORTANT]
> **Continuous Visual Blinking Alert:** When a countdown finishes, ZenClock triggers a continuous red-to-white visual flash across the entire screen. In compliance with accessibility requirements, muting audio **never** suppresses this visual alert.

---

## ⚡ Quick Start & Installation

### Option A: Standalone Execution (No Node.js Required)
Double-click `index.html` in your file explorer. It runs immediately in any modern browser (Chrome, Edge, Firefox, Safari) using embedded scripts and local audio.

### Option B: Next.js Development Server

```bash
# 1. Clone the repository
git clone https://github.com/mahir966/ZenClock.git
cd ZenClock

# 2. Install dependencies
npm install

# 3. Launch local development server
npm run dev
```

Visit `http://localhost:3000` to interact with ZenClock locally.

---

## 🛠️ Production Build & Export

```bash
# Build static production export
npm run build
```

This generates an optimized static distribution in the `./out` directory, ready to be hosted on any static provider (GitHub Pages, Vercel, Netlify, Cloudflare Pages, S3).

---

## 🚀 GitHub Pages Deployment

ZenClock is pre-configured with a GitHub Actions workflow in `.github/workflows/deploy.yml`:

1. Push your repository to GitHub:
   ```bash
   git remote add origin https://github.com/mahir966/ZenClock.git
   git branch -M main
   git push -u origin main
   ```
2. In your GitHub repository settings:
   - Navigate to **Settings** → **Pages**.
   - Under **Build and deployment** → **Source**, select **GitHub Actions**.
3. Every push to the `main` branch automatically builds and publishes the production site at:
   `https://<username>.github.io/ZenClock/`

---

## 📂 Repository File Structure

```
ZenClock/
├── .github/
│   └── workflows/
│       └── deploy.yml          # Automated GitHub Pages CI/CD workflow
├── assets/
│   ├── zenclock-banner.svg     # Official vector banner
│   └── features-overview.svg   # Architectural module diagram
├── public/
│   ├── logo.png                # Brand hourglass icon
│   └── sounds/                 # 12 locally stored alarm files
├── src/
│   ├── app/
│   │   ├── globals.css         # Liquid Glass CSS, design tokens & animations
│   │   ├── layout.tsx          # Root HTML metadata
│   │   └── page.tsx            # Full Next.js single-page application
│   ├── components/
│   │   ├── DigitalAquarium.tsx # Pure 2D ASCII LED-matrix aquarium with calm fish & tap-to-feed
│   │   ├── FocusAnalyticsCard.tsx # Real telemetry charts & session history modal
│   │   └── WisdomAquariumCard.tsx # Aquarium / 100-entry Wisdom Feed flip card
│   └── lib/
│       ├── analytics.ts        # LocalStorage session persistence & telemetry computation
│       ├── audio.ts            # Web Audio + HTML5 audio engine + ambient water audio
│       ├── constants.ts        # Presets, design styles, and 12 sound definitions
│       ├── palettes.ts         # 18 Dark + Light palettes, LED aquarium tokens & Three.js configs
│       ├── types.ts            # TypeScript interfaces
│       ├── utils.ts            # Bangla/Hijri algorithms & formatters
│       └── wisdom.ts           # 100 original book-inspired wisdom entries
├── index.html                  # 100% standalone offline single-file app
├── LICENSE                     # MIT Open Source License
├── next.config.mjs             # Next.js static export configuration
├── package.json                # Project dependencies & metadata
├── tailwind.config.ts          # Tailwind styling tokens
└── tsconfig.json               # TypeScript strict configuration
```

---

## ⌨️ Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `[Space]` | Start / Pause Timer (or dismiss active alarm alert) |
| `[ESC]` | Dismiss active alarm alert / Exit Fullscreen |
| `[M]` | Toggle Master Audio Mute (visual alert remains active) |

---

## 👤 Author & Copyright

**ZenClock** is designed and engineered by **Mahir Ahmed**.

- **Portfolio:** [https://mahir966.github.io/ME/](https://mahir966.github.io/ME/)
- **GitHub:** [@mahir966](https://github.com/mahir966)
- **Project Repository:** [https://github.com/mahir966/ZenClock](https://github.com/mahir966/ZenClock)
- **Live Demo:** [https://mahir966.github.io/ZenClock/](https://mahir966.github.io/ZenClock/)

### License
This project is open-source software licensed under the [MIT License](LICENSE).  
Copyright © 2026 **Mahir Ahmed**. All rights reserved.
