# BlueShell E-commerce — Frontend

BlueShell is an independently developed e-commerce application with a responsive React storefront and an Express/MongoDB backend.

## Technology
- React 19
- Vite
- JavaScript
- CSS
- Fetch API

## Features
- Responsive storefront and product catalog
- Product search and category filtering
- Product cards with pricing and availability
- Customer registration and login
- Authenticated shopping cart
- Cart quantity updates and item removal
- API-driven product and account data

## Requirements
- Node.js compatible with the installed Vite version
- npm
- BlueShell backend running locally for API-dependent features

## Getting started

Install dependencies with `npm install`.

Start the development server with `npm run dev`.

The development server normally runs at `http://localhost:5173`.

## Backend connection

During local development, Vite proxies `/api` requests to `http://127.0.0.1:5000`.

Start the backend separately and configure its environment using the backend project's instructions. Never commit `.env` files or credentials.

## Quality checks
- `npm run lint` — run the linter
- `npm run build` — create a production build
- `npm run preview` — preview the build locally

## Project structure
- `public/` — public static assets
- `src/assets/` — application assets
- `src/App.jsx` — main storefront application
- `src/App.css` — storefront styles
- `src/index.css` — global styles
- `src/main.jsx` — application entry point
- `vite.config.js` — Vite configuration

## Important notes
- Product and account data are retrieved from the backend API.
- Checkout is not currently available through the frontend.
- Keep secrets and local environment files out of source control.
- Local development backups are excluded from Git.
