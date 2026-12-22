<div align="center">

# Gomitolo

<p align="center">
  <b>A Modular 3D Browser Game Built with Vanilla JavaScript and Bundled Three.js</b>
</p>

<p align="center">
  <a href="https://nowii-core.github.io/gomitolo/">
    <img src="https://img.shields.io/badge/Live_Demo-Play_Now-2ea44f?style=for-the-badge&logo=githubpages&logoColor=white" alt="Live Demo">
  </a>
  <a href="https://github.com/nowii-core/gomitolo/blob/main/LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-007ec6?style=for-the-badge" alt="License">
  </a>
  <img src="https://img.shields.io/badge/JavaScript-ES6%2B-f7df1e?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript">
  <img src="https://img.shields.io/badge/Three.js-Bundled-000000?style=for-the-badge&logo=threedotjs&logoColor=white" alt="Three.js">
  <img src="https://img.shields.io/badge/Build_Step-None-success?style=for-the-badge" alt="Zero Build Step">
</p>

<p align="center">
  <a href="https://nowii-core.github.io/gomitolo/">Live Demo</a> |
  <a href="#overview">Overview</a> |
  <a href="#preview">Preview</a> |
  <a href="#key-features">Features</a> |
  <a href="#tech-stack">Tech Stack</a> |
  <a href="#project-architecture">Architecture</a> |
  <a href="#quick-start">Quick Start</a> |
  <a href="#contact--support">Contact</a>
</p>

---

</div>

## Overview

**Gomitolo** is a modular 3D browser game built with vanilla **HTML5**, **CSS3**, **JavaScript**, and **Three.js**. Designed with a clean separation of concerns, every subsystem—world generation, physics, levels, procedural textures, sculpting utilities, and audio—lives in its own focused module under `js/`.

Because `three.min.js` is bundled locally inside the repository, **Gomitolo** runs directly from static files with **zero build steps** and no external CDN dependencies at runtime.

---

## Preview

<a href="https://nowii-core.github.io/gomitolo/"><img src="game-1.png" width="85%" alt="Gomitolo Gameplay Preview" /></a>

> **Live Demo:** [**nowii-core.github.io/gomitolo/**](https://nowii-core.github.io/gomitolo/)

---

## Key Features

- **Modular 3D Architecture:** Cleanly separated ES modules/scripts for game loop, world, levels, environment, physics, player state, sculpting, textures, and audio.
- **Bundled Three.js Runtime:** Includes `three.min.js` locally (with its license), ensuring reliable offline loading and zero external CDN reliance.
- **Procedural Textures & Sculpting:** Dedicated utilities (`textures.js` and `sculpt.js`) for crafting custom 3D geometry and materials dynamically.
- **Integrated Physics & Audio:** Dedicated modules handle collisions/movement physics (`physics.js`) and sound effects (`audio.js`).
- **Zero Build Step:** Pure vanilla JavaScript, HTML5, and CSS3—no bundler, no `npm install`, just open and play live on [GitHub Pages](https://nowii-core.github.io/gomitolo/).

---

## Tech Stack

### Frontend & 3D Rendering
- **HTML5 & CSS3:** Canvas host, HUD, typography, and responsive layout styles.
- **JavaScript (ES6+):** Core game loop, level progression, physics, player controls, procedural textures, and audio management.
- **Three.js:** Locally bundled WebGL rendering library (`js/three.min.js`).

---

## Project Architecture

```text
gomitolo/
├── index.html          # Main entry point and 3D canvas container
├── game-1.png          # Gameplay preview image
├── css/
│   └── style.css       # HUD, typography, and responsive layout styles
├── js/
│   ├── main.js         # Core game loop & entry point
│   ├── world.js        # World generation & scene management
│   ├── levels.js       # Level definitions & progression
│   ├── env.js          # Environment & lighting setup
│   ├── player.js       # Player controls & state management
│   ├── physics.js      # Physics & collision handling
│   ├── sculpt.js       # Geometry & sculpting utilities
│   ├── textures.js     # Procedural textures & materials
│   ├── audio.js        # Sound effects & audio management
│   ├── three.min.js    # Locally bundled Three.js library
│   └── three.LICENSE.txt
└── README.md           # Project documentation
```

---

## Quick Start

### Play Online
Open the **[Live Demo](https://nowii-core.github.io/gomitolo/)** directly in your browser.

### Run Locally
Clone the repository and open `index.html` in a modern browser, or start a lightweight local static server:

```bash
git clone https://github.com/nowii-core/gomitolo.git
cd gomitolo
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

---

## License

This project is distributed under the **MIT** license. See the [`LICENSE`](./LICENSE) file for more information. Third-party licensing for Three.js is located in [`js/three.LICENSE.txt`](./js/three.LICENSE.txt).

---

## Contact & Support

- **Maintainer:** [@nowii-core](https://github.com/nowii-core)
- **Bug Reports & Feature Requests:** If you encounter an issue or would like to suggest an improvement, open an [Issue](https://github.com/nowii-core/gomitolo/issues) or submit a [Pull Request](https://github.com/nowii-core/gomitolo/pulls).

---

<div align="center">
  <sub>Developed by <b>nowii-core</b></sub>
</div>
