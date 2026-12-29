# EasyPrint

## Project structure
- `index.html` — page structure
- `style.css` — all application styling
- `js/app.js` — application logic (orders, dashboard, pricing, navigation, receipts, and CSV export)
- `js/utils.js` — shared configuration, state, and helper functions

## Run locally
Because the app uses JavaScript modules, run it through a local static server if opening `index.html` directly is blocked by your browser. For example, run `python -m http.server 8000` in this folder and visit `http://localhost:8000`.

Existing browser data key `easyprint_orders_v1` is preserved.
