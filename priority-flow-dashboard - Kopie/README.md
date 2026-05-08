# Priority Flow Dashboard

A technical dashboard for monitoring data points with arrival times and temporal relevance, automatically sorted by priority.

## Features

- **Live Priority Sorting:** Items are dynamically re-ordered based on remaining production time and derivative analysis.
- **PWA Ready:** Installable on mobile and desktop as a standalone web app.
- **Mobile Optimized:** Fully responsive layout with horizontal scrollable tables for small screens.
- **Local Persistence:** Data is stored in the browser's LocalStorage, so it stays across sessions.
- **Dark Mode Selection:** Dropdown menus are styled with a dark theme for high clarity and contrast.

## Tech Stack

- **Frontend:** React 19 + TypeScript
- **Styling:** Tailwind CSS
- **Animations:** Motion (Framer Motion)
- **UI Components:** Shadcn UI + Base UI
- **Build Tool:** Vite

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the development server:
   ```bash
   npm run dev
   ```

3. Build for production:
   ```bash
   npm run build
   ```
