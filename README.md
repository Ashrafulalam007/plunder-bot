# Plunder Bot

Chrome extension that claims every **FREE** Fortnite Item Shop item row by row — for Pirate Shop Access. One click, never spends V-Bucks.

![Plunder Bot](screenshot.png)

## Install

1. Download `plunder-bot-v5.5.zip` from the **Releases** page and unzip it.
2. Open Chrome and go to `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the unzipped `plunder-bot` folder (the one containing `manifest.json`).
5. Open https://www.fortnite.com/item-shop, sign in, and click **Claim All Free**.

> If Chrome says "Manifest file is missing", you picked the wrong folder — pick the inner folder that directly contains `manifest.json`.

## How it works

- Claims only items that show **FREE** on your account (you need active Pirate Shop Access).
- Goes row by row, top to bottom, finishing each row before scrolling.
- Re-checks the purchase panel before confirming — if any V-Bucks price appears, it aborts that item.
- **Fast** mode is on by default; **Safe** mode is slower with human-like breaks.
- **Stop** stops immediately. **Minimize** shrinks the panel to an icon.
- Runs only in your own logged-in browser. No password, no account token, nothing is sent anywhere.

## Note

This is a personal automation tool. Epic's terms prohibit automation, so use it at your own risk — no bot is 100% ban-proof.

⭐ If this saved you time, consider starring the repo!
