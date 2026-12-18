# NetSim · Live Network Switch Simulator

An interactive, browser-based network simulator. Eight devices are plugged into one 8-port switch, every cable and link is visible and up, and you can watch frames travel in real time.

**What you can see**

- Animated cables with link LEDs (all 8 links come up at boot)
- ARP requests (broadcast) and replies (unicast)
- The switch learning MAC addresses into a live MAC table
- Known destination: frame forwarded to exactly one port
- Unknown destination or broadcast: frame flooded, only the owner accepts it
- Ping, broadcast messages, auto traffic, speed control, pause
- Live event log, per-port RX/TX counters and switch statistics

Created and Designed By Abhrajyoti Dutta

## Files

```
index.html   page structure
style.css    visual design
script.js    simulator logic
README.md    this file
```

No build step, no dependencies (only Google Fonts, optional).

## Deploy on GitHub Pages

1. Create a new repository on GitHub (for example `network-simulator`).
2. Upload these four files to the root of the repository (or push them with git).
3. Go to **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, then **Save**.
5. After a minute your site is live at `https://<your-username>.github.io/network-simulator/`.

Using git from a terminal:

```bash
git init
git add .
git commit -m "Add network simulator"
git branch -M main
git remote add origin https://github.com/<your-username>/network-simulator.git
git push -u origin main
```

## Run locally

Just open `index.html` in a browser.
