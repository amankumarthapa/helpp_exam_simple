# Exam Cheat

A simple, server-free web app: upload an image and pick an answer (1–4).

Built as a **pure static page** — no backend, no dependencies, no `node_modules`.
It runs anywhere static files are served (e.g. GitHub Pages).

## How it works
- Choose an image → it's shown locally in the browser (using `FileReader`).
- Click an answer button (1–4) → the selection is saved in browser `localStorage`.

## Run locally
Just open `index.html` in a browser, or serve the folder with any static server.
