# Stade Taïeb Mhiri 3D — Club Sportif Sfaxien (CSS) Stadium & Ticket Booking

An interactive 3D digital twin, real-photo explorer, and matchday ticket booking web application for **Stade Taïeb Mhiri** in Sfax, Tunisia — home of **Club Sportif Sfaxien (النادي الرياضي الصفاقسي)**.

- **Live Demo (Netlify)**: https://css-stade-taieb-mhiri-3d-376.netlify.app
- **GitHub Repository**: https://github.com/mechtirazi/css-stadium-booking

---

## Features

- **Interactive 3D Stadium Digital Twin (`Three.js` + `ACESFilmicToneMapping` + `UnrealBloomPass`)**
  - **2-Step Stand → Chair Sightline Preview**: Hover over any stand (`Tribune d'Honneur VIP`, `Gradins Pelouse`, `Virage Nord`, `Virage Sud`) for a soft champagne-gold highlight, click to zoom in with isolated stand lighting, then hover any individual 3D molded bucket chair (pop-up animation with spinning gold halo) and click to lock into eye-level Seat POV (`×` to exit).
  - **Champions League Spiral Drone Shot**: Smooth 360° spiral descent from high above Sfax down to pitch level.
  - **3 Lighting Modes**: `Day`, `Sunset`, and `Night` (1,200-Lux floodlights).
  - **Authentic Stadium & Sfax Details**: `C S S` black-and-white seating, `بلدية صفاقس • ملعب الطيب المهيري` facade, hollow ribbed player tunnel, CSS & Visitor substitution benches (`CSSMOBILE` / `على جالها تلمّ رجالها`), live `CSS` logo scoreboard with steel back frame, Tunisian sponsor boards, feathered palm trees, 3D-balconied Sfax buildings, and the parked **CSS MAN Alpha Bus (`ألفاباص` • `184 تونس 8918`)**.
- **Real-Photo Explorer & 360° Photo Dome**: Pan, zoom, and switch between real photographs of Stade Taïeb Mhiri or upload your own photo.
- **Interactive Vector Stadium Map**: Architectural SVG plan synced with stand inspection and booking.
- **Live CS Sfaxien Fixtures API (`TheSportsDB`)**: Fetches upcoming CSS matches and latest results (`Team #139866`) with automatic fallback.
- **4-Step Ticket Booking & Digital QR Pass**: Match & stand selection, interactive seat map, supporter details, and printable QR E-Ticket.
- **CSS Anthem Player**: Built-in collapsible YouTube IFrame Player (`wOjTte0Dv4c`) with navbar toggle.

---

## Tech Stack

- **Frontend**: React 19, Vite 6
- **3D Engine**: Three.js (`OrbitControls`, `RoomEnvironment`, `EffectComposer`, `UnrealBloomPass`)
- **Icons**: Lucide React
- **Fixtures API**: TheSportsDB (`eventsnext.php` / `eventslast.php`)
- **Hosting**: Netlify

---

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```
