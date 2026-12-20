# Exam Cheat

A simple app that lets you POST an image through an API endpoint and shows that image on the home page. It also keeps the old 1–4 answer picker (saved in `localStorage`).

## Important: this needs a server

This version uses a **backend API**, so it is **no longer a pure static site** and **cannot run on GitHub Pages**. GitHub Pages only serves static files and cannot run the Node/Express server. To use it you must deploy it to a Node-capable host (Render, Railway, Glitch, Fly.io, etc.) or run it locally.

## API endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/upload` | Upload an image. Multipart form field name: `image`. Returns `{ message, filename, url }` |
| GET | `/image` | Returns the most recently uploaded image URL: `{ url }` (or `{ url: null }` if none). |

Example upload (curl):

```bash
curl -F "image=@photo.png" https://your-host.com/upload
```

## Run locally

```bash
npm install
npm start
```

Then open http://localhost:3000 — the home page shows the most recently posted image.

The frontend (`index.html`) posts the chosen image to `/upload` and displays the returned image on the page; it also fetches `/image` on load to show whatever is already posted.
