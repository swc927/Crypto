# Glowgrid Crypto by SWC

A single page crypto dashboard with a glow aesthetic. It streams live prices through Binance public websocket and aggregates daily crypto headlines from trusted publishers through a simple CORS bridge. Drag cards to arrange your personal layout. No frameworks. No build step.

## Features
- Live prices for popular pairs from Binance websocket
- Minimal chart with SMA 20 EMA 12 RSI 14
- Crypto news from CoinDesk Cointelegraph CryptoSlate Cryptonews
- Drag and drop layout with local storage persistence
- Tracker scrubber removes common link tracking parameters

## Quick start
1. Open `index.html` in a browser.
2. Add symbols like `BTCUSDT` or `ETHUSDT` in the box then press Add.
3. Drag cards to arrange your layout.
4. Click Refresh News to fetch latest headlines.

## Deploy on GitHub Pages
1. Create a new GitHub repo, for example `glowgrid-crypto-swc`.
2. Upload these files or push via git.
3. In repo Settings, Pages, set Source to `main` and folder to `/root` then save.
4. Your site will be available at `https://<your-username>.github.io/glowgrid-crypto-swc/`.

## Notes
- Prices come from Binance Spot websocket. No key required. See docs.
- News is read from RSS via https://api.allorigins.win/raw which sets permissive CORS. Replace with your own proxy or a serverless function for production use.
- Exchange rates for USD to SGD use `open.er-api.com` which is free and updated daily.
- This project is for information only and not financial advice.

## Customisation
- To change default symbols edit the array at the top of `app.js`.
- To add or remove news feeds edit `RSS_SOURCES` in `app.js`.
- All styles live in `style.css`.

## License
MIT

## Tool update

Prevent duplicate reconnect loops when adding symbols and cancel stale retries.
