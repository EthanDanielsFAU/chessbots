# Chessbots

A responsive, dependency-free website for designing chess bot characters and collecting them into themed packs.

## Run locally

Open `index.html` from a local web server. For example:

```sh
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Features

- Create an account and sign back in on the same browser.
- Create, edit, and delete bots with an Elo rating, any typed emoji or an uploaded PNG, JPEG, GIF, or WebP avatar (up to 1 MB), and up to 12 dialogue lines.
- Play a local chess demo against a bot's random legal moves; its dialogue is matched locally to captures, checks, and checkmate using keywords in each line.
- Create themed bot packs, add your bots to them, and browse the starter collections.
- Search bots, filter packed bots, and view bot dialogue and pack contents.
- Changes are saved in browser `localStorage`.

## Authentication and storage note

This is a front-end prototype: accounts and bot data live only in the current browser and are not synced across devices. Passwords are hashed with PBKDF2 before being stored locally, but client-side authentication is not a substitute for a server-backed authentication system. Do not use real or reused passwords; a production deployment should connect to a trusted authentication provider and database.

The chess demo and dialogue matching run entirely in the browser. Dialogue matching uses simple keyword rules, not a hosted AI model; include words such as “capture,” “check,” or “checkmate” to associate a line with an event.
