# TWstock

Taiwan stock research site on GitHub Pages: https://si70531.github.io/TWstock/

The interface is in Traditional Chinese. For research and learning only; nothing here is investment advice, and no orders are placed.

## Features

- **Overview**: indices, market strip, movers, institutional streaks, attention and disposition stocks, world markets, futures positions, margin and short gauge.
- **Chips / Industries / Review / Market calendar**: institutional flows, sector views, daily review, ex-dividend dates and meetings.
- **Stocks**: list with watchlists, screener (fundamental and technical), revenue ranking, concept groups and ex-dividend list.
- **Stock Analysis**: K-line with indicators, fundamentals, flows, news, dividends and fill-gap history, plus an AI analyst team and Q&A.
- **Analysis**: AI close summary, pre-market and midday notes, weekly review and hit-rate tracking.
- **My holdings**: profit and loss, position sizing, paper trading, backup and Telegram alert switches.

## Data

- **Browser, no backend**: TWSE and TPEx open data (closing prices, institutions, valuation, revenue), cached in the browser.
- **Worker (`twstock-ai`, `tools/twstock-worker.js`)**: intraday quotes, TAIEX futures, charts, news, AI analysis, scheduled notes and Telegram alerts, and cross-device sync.
- Unreadable data is shown as unreadable; there are no sample or stale numbers. Intraday sources are unofficial and may change.

## Files

- `index.html`, `help.html`, `sw.js`, `manifest.webmanifest`: page shell, help, offline and install.
- `assets/*.css|js`: source modules (design tokens, main app, research tools, extras, UI layer, effects, opening animation). `python3 tools/build.py` bundles them into `assets/app.js` and `app.css`.
- `tools/`: the Worker, its `wrangler.toml`, the bundler and `otc_list.py` (TPEx list published to the `data` branch).
- `tests/smoke.py`: smoke test.

## Deploying the Worker

The **Deploy Worker** workflow publishes it on every push that changes it. It needs the secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and `TELEGRAM_BOT_TOKEN`; `GEMINI_KEY` is kept in Cloudflare.

## Notes

There is no sign-in. Holdings, trades, alerts and watchlists sync across devices through an unauthenticated Worker endpoint, so anyone using the site can read and change that shared data. The AI works only from page figures and news headlines and can be wrong.
