/* NetSim - Live Network Switch Simulator + High-Graphics Landing Interface
 * Created and Designed By Abhrajyoti Dutta
 *
 * Shows a high-graphics landing interface on load with an animated canvas
 * mesh. Clicking any "Simulator" button opens the complete 8-port Gigabit
 * switch simulator and triggers its live boot sequence.
 */
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);

  /* =========================================================
     1. LANDING CANVAS (INTERACTIVE PARTICLE NETWORK MESH)
     ========================================================= */
  const landingView = $('#landingView');
  const simulatorView = $('#simulatorView');
  const canvas = $('#heroCanvas');
  const ctx = canvas ? canvas.getContext('2d') : null;

  let meshRunning = true;
  let meshRaf = null;
  let nodes = [];
  let pulses = [];
  const mouse = { x: -9999, y: -9999 };
  const PALETTE = ['#22d3ee', '#34d399', '#a78bfa', '#fbbf24', '#f472b6'];

  function resizeCanvas() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.min(62, Math.max(24, Math.floor((window.innerWidth * window.innerHeight) / 22000)));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45,
      r: 1.8 + Math.random() * 1.8,
      color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
    }));
  }

  function drawMesh() {
    if (!meshRunning || !ctx) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    // Move & draw nodes
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      a.x += a.vx;
      a.y += a.vy;
      if (a.x < 0 || a.x > w) a.vx *= -1;
      if (a.y < 0 || a.y > h) a.vy *= -1;

      // Connect nearby nodes
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 155) {
          const alpha = (1 - dist / 155) * 0.22;
          ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();

          // Occasionally spawn a glowing packet pulse along an active link
          if (pulses.length < 18 && Math.random() < 0.0012) {
            pulses.push({ a, b, t: 0, speed: 0.012 + Math.random() * 0.015, color: a.color });
          }
        }
      }

      // Subtle link to cursor
      const md = Math.hypot(a.x - mouse.x, a.y - mouse.y);
      if (md < 170) {
        ctx.strokeStyle = `rgba(167, 139, 250, ${((1 - md / 170) * 0.35).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(mouse.x, mouse.y);
        ctx.stroke();
      }

      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Update & render moving packets on edges
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      p.t += p.speed;
      if (p.t >= 1) {
        pulses.splice(i, 1);
        continue;
      }
      const px = p.a.x + (p.b.x - p.a.x) * p.t;
      const py = p.a.y + (p.b.y - p.a.y) * p.t;
      ctx.save();
      ctx.shadowBlur = 12;
      ctx.shadowColor = p.color;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(px, py, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    meshRaf = requestAnimationFrame(drawMesh);
  }

  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  window.addEventListener('mouseleave', () => {
    mouse.x = -9999;
    mouse.y = -9999;
  });

  if (canvas) {
    resizeCanvas();
    drawMesh();
  }

  /* =========================================================
     2. VIEW SWITCHER (LANDING <-> FULL SIMULATOR)
     ========================================================= */
  let simInitialized = false;

  function openSimulator() {
    meshRunning = false;
    if (meshRaf) cancelAnimationFrame(meshRaf);

    landingView.classList.add('is-hidden');
    simulatorView.classList.remove('is-hidden');
    window.scrollTo({ top: 0, behavior: 'instant' });

    if (!simInitialized) {
      simInitialized = true;
      initSimulator();
    }
  }

  function backToHome() {
    simulatorView.classList.add('is-hidden');
    landingView.classList.remove('is-hidden');
    window.scrollTo({ top: 0, behavior: 'instant' });

    if (canvas && !meshRunning) {
      meshRunning = true;
      resizeCanvas();
      drawMesh();
    }
  }

  $$('[data-open-sim]').forEach((btn) => btn.addEventListener('click', openSimulator));
  $('#backHomeBtn').addEventListener('click', backToHome);

  /* =========================================================
     3. FULL NETSIM SWITCH SIMULATOR ENGINE
     ========================================================= */
  const NS = '[http://www.w3.org/2000/svg](http://www.w3.org/2000/svg)';
  const el = (name, attrs = {}, parent) => {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pad = (n) => String(n).padStart(2, '0');
  const timeStr = () => {
    const d = new Date();
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };
  const pulse = (node, cls = 'act', ms = 380) => {
    if (!node) return;
    node.classList.add(cls);
    clearTimeout(node['_t' + cls]);
    node['_t' + cls] = setTimeout(() => node.classList.remove(cls), ms);
  };

  /* ---------- constants ---------- */
  const BCAST = 'FF:FF:FF:FF:FF:FF';
  const SW = { x: 270, y: 325, w: 460, h: 90 };
  const PORT_X = [335, 445, 555, 665];
  const BASE_MS = 1100;

  const COLORS = { ARP: '#fbbf24', DATA: '#22d3ee', ACK: '#34d399', ICMP: '#a78bfa', BCAST: '#f472b6' };
  const KIND = { ARP_REQ: 'ARP', ARP_REP: 'ARP', DATA: 'DATA', ACK: 'ACK', ICMP_REQ: 'ICMP', ICMP_REP: 'ICMP', BCAST: 'BCAST' };
  const LABEL = { ARP_REQ: 'ARP?', ARP_REP: 'ARP!', DATA: 'DATA', ACK: 'ACK', ICMP_REQ: 'PING', ICMP_REP: 'PONG', BCAST: 'BCAST' };

  const DEVICES = [
    { name: 'PC-Alpha',       type: 'pc',      ip: '192.168.1.11', x: 175, y: 135, top: true },
    { name: 'PC-Beta',        type: 'pc',      ip: '192.168.1.12', x: 400, y: 135, top: true },
    { name: 'Laptop-Gamma',   type: 'laptop',  ip: '192.168.1.13', x: 600, y: 135, top: true },
    { name: 'Phone-Delta',    type: 'phone',   ip: '192.168.1.14', x: 825, y: 135, top: true },
    { name: 'File-Server',    type: 'server',  ip: '192.168.1.20', x: 175, y: 605, top: false },
    { name: 'Printer-HP',     type: 'printer', ip: '192.168.1.30', x: 400, y: 605, top: false },
    { name: 'CCTV-Camera',    type: 'camera',  ip: '192.168.1.40', x: 600, y: 605, top: false },
    { name: 'Gateway-Router', type: 'router',  ip: '192.168.1.1',  x: 825, y: 605, top: false },
  ];
  DEVICES.forEach((d, i) => {
    d.id = i + 1;
    d.port = i + 1;
    d.mac = `AA:BB:CC:00:00:${pad((i + 1).toString(16).toUpperCase())}`;
    d.arp = {};
    d.up = false;
    d.rx = 0;
    d.tx = 0;
  });
  const byPort = (p) => DEVICES[p - 1];
  const byId = (id) => DEVICES.find((d) => d.id === Number(id));
  const byMac = (m) => DEVICES.find((d) => d.mac === m);

  const state = {
    from: 1,
    to: 5,
    speed: 1,
    paused: false,
    auto: false,
    autoTimer: null,
    ready: false,
    seq: 0,
  };
  const macTable = new Map();
  const stats = { frames: 0, unicast: 0, flood: 0, bcast: 0, drop: 0 };

  const ICONS = {
    pc: `<rect class="ico" x="-22" y="-22" width="44" height="29" rx="4"/><path class="ico" d="M-5 7h10v8h-10zM-14 15h28v4h-28z"/><circle class="ico-solid" cx="0" cy="-8" r="2.5"/>`,
    laptop: `<rect class="ico" x="-19" y="-20" width="38" height="26" rx="3"/><path class="ico" d="M-26 10h52l-6 8h-40z"/><circle class="ico-solid" cx="0" cy="-7" r="2.5"/>`,
    phone: `<rect class="ico" x="-13" y="-23" width="26" height="46" rx="6"/><path class="ico" d="M-5 -17h10"/><circle class="ico-solid" cx="0" cy="16" r="2.5"/>`,
    server: `<rect class="ico" x="-22" y="-23" width="44" height="13" rx="3"/><rect class="ico" x="-22" y="-6" width="44" height="13" rx="3"/><rect class="ico" x="-22" y="11" width="44" height="13" rx="3"/><circle class="ico-solid" cx="-14" cy="-16.5" r="2"/><circle class="ico-solid" cx="-14" cy="0.5" r="2"/><circle class="ico-solid" cx="-14" cy="17.5" r="2"/><path class="ico" d="M2 -16.5h14M2 0.5h14M2 17.5h14"/>`,
    printer: `<rect class="ico" x="-12" y="-22" width="24" height="14" rx="2"/><rect class="ico" x="-24" y="-8" width="48" height="22" rx="5"/><rect class="ico" x="-12" y="6" width="24" height="16" rx="2" style="fill:rgba(255,255,255,.2)"/><circle class="ico-solid" cx="17" cy="-1" r="2"/>`,
    camera: `<rect class="ico" x="-24" y="-14" width="36" height="26" rx="5"/><path class="ico" d="M12 -4l14 -8v28l-14 -8z"/><circle class="ico" cx="-6" cy="-1" r="8"/><circle class="ico-solid" cx="-6" cy="-1" r="3"/>`,
    router: `<rect class="ico" x="-26" y="2" width="52" height="16" rx="5"/><path class="ico" d="M-17 2l-5 -20M17 2l5 -20M0 2v-14"/><circle class="ico-solid" cx="-14" cy="10" r="2"/><circle class="ico-solid" cx="-6" cy="10" r="2"/><circle class="ico-solid" cx="2" cy="10" r="2"/>`,
  };

  const gCables = $('#layerCables');
  const gSwitch = $('#layerSwitch');
  const gDevices = $('#layerDevices');
  const gPackets = $('#layerPackets');
  const gToasts = $('#layerToasts');
  const gCloud = $('#layerCloud');
  const logBox = $('#log');
  const portLeds = {};
  let swHalo;

  function buildSwitch() {
    swHalo = el('rect', { x: SW.x - 7, y: SW.y - 7, width: SW.w + 14, height: SW.h + 14, rx: 22, class: 'sw-halo' }, gSwitch);
    el('rect', { x: SW.x, y: SW.y, width: SW.w, height: SW.h, rx: 16, fill: 'url(#gSwitch)', class: 'sw-body' }, gSwitch);
    el('text', { x: SW.x + SW.w / 2, y: SW.y + 51, class: 'sw-title' }, gSwitch).textContent = 'NETSIM SW-8';
    el('text', { x: SW.x + SW.w / 2, y: SW.y + 64, class: 'sw-sub' }, gSwitch).textContent = '8 x GIGABIT';

    el('circle', { cx: SW.x + 26, cy: SW.y + 38, r: 3.5, class: 'led up' }, gSwitch);
    el('text', { x: SW.x + 36, y: SW.y + 41, class: 'sw-led-lbl' }, gSwitch).textContent = 'PWR';
    el('circle', { cx: SW.x + 26, cy: SW.y + 54, r: 3.5, class: 'led up' }, gSwitch);
    el('text', { x: SW.x + 36, y: SW.y + 57, class: 'sw-led-lbl' }, gSwitch).textContent = 'SYS';

    DEVICES.forEach((d, i) => {
      const top = i < 4;
      const px = PORT_X[i % 4];
      const sy = top ? SW.y + 7 : SW.y + SW.h - 21;
      el('rect', { x: px - 12, y: sy, width: 24, height: 14, rx: 3, class: 'socket' }, gSwitch);
      portLeds[d.port] = el('circle', { cx: px + 19, cy: sy + 7, r: 3.5, class: 'led' }, gSwitch);
      el('text', { x: px, y: top ? SW.y + 34 : SW.y + SW.h - 27, class: 'sw-port-num' }, gSwitch).textContent = String(d.port);
    });
  }

  function buildDevices() {
    DEVICES.forEach((d, i) => {
      d.px = PORT_X[i % 4];
      d.py = d.top ? SW.y : SW.y + SW.h;
      const startY = d.top ? d.y + 44 : d.y - 44;
      const midY = (startY + d.py) / 2;
      const dPath = `M${d.x},${startY} C${d.x},${midY} ${d.px},${midY} ${d.px},${d.py}`;

      const cg = el('g', {}, gCables);
      d.cable = el('path', { d: dPath, class: 'cable' }, cg);
      el('path', { d: dPath, class: 'cable-core' }, cg);
      d.flow = el('path', { d: dPath, class: 'cable-flow' }, cg);
      const len = d.cable.getTotalLength();
      const mid = d.cable.getPointAtLength(len * 0.5);
      const pill = el('g', { class: 'speed-pill', transform: `translate(${mid.x},${mid.y})` }, cg);
      el('rect', { x: -17, y: -8, width: 34, height: 16, rx: 8 }, pill);
      const pt = el('text', { y: 3 }, pill);
      pt.textContent = '1 Gbps';
      pt.setAttribute('font-size', '8');

      const g = el('g', { class: 'device', transform: `translate(${d.x},${d.y})`, tabindex: '0' }, gDevices);
      el('rect', { x: -50, y: -50, width: 100, height: 100, rx: 22, class: 'ring' }, g);
      el('rect', { x: -43, y: -43, width: 86, height: 86, rx: 18, class: 'card-bg' }, g);
      const ic = el('g', { transform: 'translate(0,-1)' }, g);
      ic.innerHTML = ICONS[d.type];
      d.nic = el('circle', { cx: 32, cy: -32, r: 4, class: 'led' }, g);
      const ny = d.top ? -66 : 66;
      const iy = d.top ? -51 : 81;
      el('text', { y: ny, class: 'dev-name' }, g).textContent = d.name;
      el('text', { y: iy, class: 'dev-ip' }, g).textContent = d.ip;
      g.addEventListener('click', () => setFrom(d.id));
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFrom(d.id); } });
      d.g = g;
    });

    const r = byPort(8);
    el('path', { d: `M${r.x + 44},${r.y} L928,${r.y}`, class: 'uplink' }, gCloud);
    const cl = el('g', { transform: `translate(950,${r.y - 4}) scale(.85)` }, gCloud);
    el('path', { d: 'M-28,12 H26 a14,14 0 0 0 2,-28 a20,20 0 0 0 -38,-6 a16,16 0 0 0 -18,12 a11,11 0 0 0 4,22 z', class: 'cloud' }, cl);
    el('text', { x: 950, y: r.y + 30, class: 'cloud-lbl' }, gCloud).textContent = 'INTERNET';
  }

  /* ---------- packet animation ---------- */
  const active = new Set();
  let lastT = performance.now();
  function tick(now) {
    const dt = state.paused ? 0 : Math.min(now - lastT, 60);
    lastT = now;
    for (const p of [...active]) if (p.step(dt)) active.delete(p);
    requestAnimationFrame(tick);
  }

  function movePacket(dev, dir, color, label) {
    return new Promise((resolve) => {
      const path = dev.cable;
      const len = path.getTotalLength();
      const g = el('g', {}, gPackets);
      const trail = [];
      for (let k = 3; k >= 1; k--) trail.push(el('circle', { r: 7 - k * 1.4, fill: color, opacity: 0.55 - k * 0.13 }, g));
      const head = el('circle', { r: 7.5, fill: color, filter: 'url(#glow)' }, g);
      const txt = el('text', { class: 'pkt-label' }, g);
      txt.textContent = label;
      let t = 0;
      const at = (u) => {
        const c = Math.max(0, Math.min(1, u));
        return path.getPointAtLength(len * (dir === 'up' ? c : 1 - c));
      };
      const obj = {
        step(dt) {
          t += (dt * state.speed) / BASE_MS;
          if (t >= 1) { g.remove(); resolve(); return true; }
          const p = at(t);
          head.setAttribute('cx', p.x); head.setAttribute('cy', p.y);
          trail.forEach((c, i) => {
            const q = at(t - (trail.length - i) * 0.028);
            c.setAttribute('cx', q.x); c.setAttribute('cy', q.y);
          });
          txt.setAttribute('x', p.x); txt.setAttribute('y', p.y - 12);
          return false;
        },
      };
      obj.step(0);
      active.add(obj);
    });
  }

  /* ---------- UI: logging, tables, stats ---------- */
  function log(msg, kind = 'info') {
    const row = document.createElement('div');
    row.className = kind;
    const t = document.createElement('span');
    t.className = 't';
    t.textContent = timeStr();
    const m = document.createElement('span');
    m.textContent = msg;
    row.append(t, m);
    logBox.appendChild(row);
    while (logBox.children.length > 250) logBox.removeChild(logBox.firstChild);
    logBox.scrollTop = logBox.scrollHeight;
  }

  function renderMac(flashMac) {
    const rows = [...macTable.entries()].sort((a, b) => a[1].port - b[1].port);
    $('#macBody').innerHTML = rows.length
      ? rows.map(([mac, e]) => `<tr class="${mac === flashMac ? 'flash' : ''}"><td>${e.port}</td><td class="mono">${mac}</td><td>${byMac(mac).name}</td><td class="mono">${e.hits}</td></tr>`).join('')
      : '<tr><td colspan="4" class="empty">Table is empty. Send a message and watch the switch learn!</td></tr>';
    $('#stMac').textContent = macTable.size;
  }

  function renderLinks() {
    const up = DEVICES.filter((d) => d.up).length;
    $('#linkBody').innerHTML = DEVICES.map((d) =>
      `<tr><td>${d.port}</td><td>${d.name}</td><td class="mono">${d.ip}</td><td><span class="dot ${d.up ? 'ok' : 'neg'}"></span>${d.up ? 'UP &middot; 1 Gbps FD' : 'Negotiating...'}</td><td class="mono">${d.rx}/${d.tx}</td></tr>`
    ).join('');
    $('#linkCount').textContent = `${up}/8`;
    $('#linkPill .dot').className = 'dot ' + (up === 8 ? 'ok' : 'neg');
  }

  function renderStats() {
    $('#stFrames').textContent = stats.frames;
    $('#stUnicast').textContent = stats.unicast;
    $('#stFlood').textContent = stats.flood;
    $('#stBcast').textContent = stats.bcast;
    $('#stDrop').textContent = stats.drop;
    $('#stMac').textContent = macTable.size;
  }

  function toast(dev, text, color = '#34d399') {
    const shown = text.length > 30 ? text.slice(0, 29) + '...' : text;
    const w = shown.length * 6.4 + 26;
    const cy = dev.top ? dev.y - 100 : dev.y + 118;
    const g = el('g', { class: 'toast', transform: `translate(${dev.x},${cy})` }, gToasts);
    el('rect', { x: -w / 2, y: -13, width: w, height: 26, rx: 13, fill: 'rgba(8,14,28,.95)', stroke: color, 'stroke-width': 1.5 }, g);
    el('text', { y: 4 }, g).textContent = shown;
    setTimeout(() => g.remove(), 2700);
  }

  function flashDev(dev, cls, ms = 700) {
    pulse(dev.g, cls, ms);
  }

  /* ---------- switch & device logic ---------- */
  async function transmit(dev, frame) {
    state.seq += 1;
    pulse(dev.nic);
    dev.tx += 1;
    renderLinks();
    await movePacket(dev, 'up', COLORS[KIND[frame.type]], LABEL[frame.type]);
    await switchProcess(dev, frame);
  }

  async function switchProcess(srcDev, frame) {
    const inPort = srcDev.port;
    pulse(portLeds[inPort]);
    pulse(swHalo, 'busy', 500);
    stats.frames += 1;

    const known = macTable.get(frame.src);
    if (!known) {
      macTable.set(frame.src, { port: inPort, hits: 1 });
      log(`LEARN: ${frame.src} is on Port ${inPort} (${srcDev.name})`, 'learn');
      renderMac(frame.src);
    } else {
      known.hits += 1;
      renderMac();
    }

    const others = DEVICES.filter((d) => d.port !== inPort).map((d) => d.port);
    let targets;
    if (frame.dst === BCAST) {
      stats.bcast += 1;
      targets = others;
      log(`BROADCAST from Port ${inPort}: flooding to all other ports`, 'flood');
    } else {
      const entry = macTable.get(frame.dst);
      if (entry && entry.port !== inPort) {
        stats.unicast += 1;
        targets = [entry.port];
        log(`FORWARD: ${frame.dst} is on Port ${entry.port}, sent only there`, 'fwd');
      } else {
        stats.flood += 1;
        targets = others;
        log(`FLOOD: ${frame.dst} is unknown, copying to ${others.length} ports (only its owner will accept)`, 'flood');
      }
    }
    renderStats();
    await Promise.all(targets.map((p) => deliver(byPort(p), frame)));
  }

  async function deliver(dev, frame) {
    pulse(portLeds[dev.port]);
    await movePacket(dev, 'down', COLORS[KIND[frame.type]], LABEL[frame.type]);
    pulse(dev.nic);
    dev.rx += 1;
    renderLinks();
    if (frame.dst !== BCAST && frame.dst !== dev.mac) {
      stats.drop += 1;
      renderStats();
      flashDev(dev, 'drop');
      return;
    }
    await receive(dev, frame);
  }

  async function receive(dev, frame) {
    const p = frame.payload || {};
    switch (frame.type) {
      case 'ARP_REQ': {
        if (p.tip === dev.ip) {
          dev.arp[p.sip] = frame.src;
          flashDev(dev, 'hit', 900);
          toast(dev, "That's me! Replying...", COLORS.ARP);
          log(`${dev.name}: "${p.tip} is me", sending ARP reply (unicast)`, 'arp');
          await transmit(dev, { type: 'ARP_REP', src: dev.mac, dst: frame.src, payload: { sip: dev.ip } });
        } else {
          flashDev(dev, 'ignore');
        }
        break;
      }
      case 'ARP_REP': {
        dev.arp[p.sip] = frame.src;
        flashDev(dev, 'hit', 900);
        toast(dev, `${p.sip} = ${frame.src.slice(-5)}`, COLORS.ARP);
        log(`${dev.name}: ARP resolved ${p.sip} -> ${frame.src}`, 'arp');
        break;
      }
      case 'DATA': {
        flashDev(dev, 'hit', 900);
        toast(dev, `Msg: ${p.text}`, COLORS.DATA);
        log(`${dev.name} received "${p.text}" from ${byMac(frame.src).name}`, 'ok');
        await transmit(dev, { type: 'ACK', src: dev.mac, dst: frame.src, payload: {} });
        break;
      }
      case 'BCAST': {
        flashDev(dev, 'hit', 900);
        toast(dev, `Broadcast: ${p.text}`, COLORS.BCAST);
        break;
      }
      case 'ACK': {
        flashDev(dev, 'hit', 900);
        toast(dev, 'Delivered \u2713', COLORS.ACK);
        log(`${dev.name}: delivery confirmed by ${byMac(frame.src).name}`, 'ok');
        break;
      }
      case 'ICMP_REQ': {
        flashDev(dev, 'hit', 700);
        await transmit(dev, { type: 'ICMP_REP', src: dev.mac, dst: frame.src, payload: { n: p.n } });
        break;
      }
      case 'ICMP_REP': {
        flashDev(dev, 'hit', 700);
        const ms = (0.3 + Math.random() * 0.9).toFixed(2);
        const target = byMac(frame.src);
        toast(dev, `Reply ${ms} ms`, COLORS.ICMP);
        log(`Reply from ${target.ip}: bytes=32 time=${ms}ms TTL=64 (seq ${p.n})`, 'ping');
        break;
      }
      default:
    }
  }

  /* ---------- user actions ---------- */
  async function resolve(from, to) {
    if (from.arp[to.ip]) {
      log(`${from.name}: ARP cache hit for ${to.ip}, skipping ARP`, 'info');
      return;
    }
    log(`${from.name}: who has ${to.ip}? (ARP request, broadcast)`, 'arp');
    await transmit(from, { type: 'ARP_REQ', src: from.mac, dst: BCAST, payload: { sip: from.ip, tip: to.ip } });
  }

  async function sendMessage(from, to, text) {
    log(`${from.name} -> ${to.name}: "${text}"`, 'info');
    await resolve(from, to);
    await transmit(from, { type: 'DATA', src: from.mac, dst: from.arp[to.ip], payload: { text } });
  }

  async function broadcastMessage(from, text) {
    log(`${from.name} -> EVERYONE: "${text}"`, 'info');
    await transmit(from, { type: 'BCAST', src: from.mac, dst: BCAST, payload: { text } });
  }

  async function ping(from, to) {
    log(`PING ${to.ip} from ${from.name} (${from.ip})`, 'ping');
    await resolve(from, to);
    for (let n = 1; n <= 3; n++) {
      await transmit(from, { type: 'ICMP_REQ', src: from.mac, dst: from.arp[to.ip], payload: { n } });
      await sleep(250 / state.speed);
    }
  }

  function guard() {
    if (!state.ready) {
      log('Switch is still booting, please wait a moment...', 'warn');
      return false;
    }
    return true;
  }

  function onSend() {
    if (!guard()) return;
    const from = byId(state.from);
    const text = $('#msg').value.trim() || 'Hello!';
    if ($('#to').value === 'all') return broadcastMessage(from, text);
    const to = byId($('#to').value);
    if (to.id === from.id) return log('Pick a different destination device.', 'warn');
    return sendMessage(from, to, text);
  }

  function onPing() {
    if (!guard()) return;
    const from = byId(state.from);
    if ($('#to').value === 'all') return log('Ping needs one destination device, not broadcast.', 'warn');
    const to = byId($('#to').value);
    if (to.id === from.id) return log('Pick a different destination device.', 'warn');
    return ping(from, to);
  }

  /* ---------- selects & rings ---------- */
  function refreshRings() {
    DEVICES.forEach((d) => {
      d.g.classList.toggle('sel-from', d.id === state.from);
      d.g.classList.toggle('sel-to', String(d.id) === String(state.to));
    });
  }
  function setFrom(id) {
    state.from = id;
    $('#from').value = id;
    if (String($('#to').value) === String(id)) {
      const next = DEVICES.find((d) => d.id !== id);
      $('#to').value = next.id;
      state.to = next.id;
    }
    refreshRings();
  }
  function populateSelects() {
    const f = $('#from');
    const t = $('#to');
    f.innerHTML = DEVICES.map((d) => `<option value="${d.id}">${d.name}</option>`).join('');
    t.innerHTML = DEVICES.map((d) => `<option value="${d.id}">${d.name}</option>`).join('') + '<option value="all">Everyone (broadcast)</option>';
    f.value = state.from;
    t.value = state.to;
    f.addEventListener('change', () => setFrom(Number(f.value)));
    t.addEventListener('change', () => {
      state.to = t.value;
      if (t.value !== 'all' && Number(t.value) === state.from) {
        const next = DEVICES.find((d) => d.id !== state.from);
        state.from = next.id;
        f.value = next.id;
      }
      refreshRings();
    });
  }

  /* ---------- auto traffic ---------- */
  const PHRASES = ['Hi there!', 'Meeting at 5?', 'Print this please', 'Backup done', 'Ping check', 'Status OK', 'New file ready', 'Hello, network!', 'Sync complete', 'Good morning'];
  function autoLoop() {
    if (!state.auto) return;
    if (state.ready && !state.paused) {
      const a = DEVICES[Math.floor(Math.random() * DEVICES.length)];
      let b = a;
      while (b === a) b = DEVICES[Math.floor(Math.random() * DEVICES.length)];
      const text = PHRASES[Math.floor(Math.random() * PHRASES.length)];
      const r = Math.random();
      if (r < 0.12) broadcastMessage(a, text);
      else if (r < 0.28) ping(a, b);
      else sendMessage(a, b, text);
    }
    state.autoTimer = setTimeout(autoLoop, (3200 + Math.random() * 1500) / state.speed);
  }

  /* ---------- controls ---------- */
  function wireControls() {
    $('#sendBtn').addEventListener('click', onSend);
    $('#pingBtn').addEventListener('click', onPing);
    $('#msg').addEventListener('keydown', (e) => { if (e.key === 'Enter') onSend(); });

    $('#speed').addEventListener('input', (e) => {
      state.speed = Number(e.target.value);
      $('#speedVal').textContent = state.speed.toFixed(1) + 'x';
    });

    $('#autoBtn').addEventListener('click', (e) => {
      state.auto = !state.auto;
      e.currentTarget.textContent = 'Auto traffic: ' +