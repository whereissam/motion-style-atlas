/* ARC League: the match-end VICTORY screen, first version, in the Constructivism style.
   A red wedge strikes, K.O. (or WIN) and VICTORY slam onto a steep diagonal, the grade lands in a halftone
   sun, then the camera whips down the poster as each stat of the match slams in, the RP stamp
   hits, and the camera pulls back to reveal the whole result poster on black.
   Made for the ARC game system (robot-combat broadcast and the ARC site profile). */
(function () {
  'use strict';
  const { TAU, clamp, lerp, seg, E, kf, rng, vnoise, midi, offscreen, grain, vignette } = MG;
  MG.useFonts('https://fonts.googleapis.com/css2?family=Anton&family=Oswald:wght@500;700&family=Rubik+Mono+One&display=block');

  const css = (a, al = 1) => `rgba(${a[0] | 0},${a[1] | 0},${a[2] | 0},${al})`;
  const decay = (t, at, k) => (t >= at ? Math.exp(-(t - at) * k) : 0);
  const setLS = (c, v) => { if ('letterSpacing' in c) c.letterSpacing = v + 'px'; };
  const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };

  const P = { pap: [234, 222, 194], red: [204, 34, 28], blk: [22, 19, 18], wht: [243, 235, 214], ink: [10, 9, 9] };
  const ANTON = 'Anton, Oswald, "Arial Narrow", sans-serif';
  const OSW = 'Oswald, "Arial Narrow", sans-serif';
  const RMO = '"Rubik Mono One", sans-serif';
  
  // The match this first version shows (mock data; the live screen reads the confirmed result).
  const M = {
    name: 'RILEY-07', vs: 'CASEY', cls: 'G1', arena: 'NYC-01', season: 'NYC SEED SEASON', no: 'MATCH 012',
    grade: 'S', score: 88, ko: true, rp: 50, tier: 'SILVER', div: 'II',
    stats: [
      { k: 'HITS LANDED', v: 16, f: n => String(Math.round(n)) },
      { k: 'HITS / MIN', v: 8.0, f: n => n.toFixed(1) },
      { k: 'DAMAGE', v: 150, f: n => `${Math.round(n)} : 50` },
      { k: 'BEST STREAK', v: 3, f: n => `×${Math.round(n)}` },
      { k: 'FIGHT SCORE', v: 88, f: n => String(Math.round(n)) },
    ],
  };

  // World: a 1920 × 1800 poster. The camera starts on the top 1080 and ends pulled back on all of it.
  const WW = 1920, WH = 1860;
  const SUN = [1440, 470], SUN_R = 235;
  const W_TIP = [1250, 500], W_BASE = [-200, 980], W_HALF = 170;
  const T_STRIKE = 0.5, T_SHO = 0.78, T_RI = 0.98, T_VIC = 1.25, T_HEAD = 1.5, T_GRADE = 2.05;
  const T_WHIP = 2.6, T_STAT0 = 3.0, T_STAT_GAP = 0.5, T_RP = 5.65, T_PULL = 6.4, T_TITLE = 7.15;
  const statT = i => T_STAT0 + i * T_STAT_GAP;
  const IMPACTS = [[T_STRIKE, 26], [T_SHO, 18], [T_RI, 18], [T_VIC, 12], [T_GRADE, 20], ...M.stats.map((_, i) => [statT(i), 9]), [T_RP, 22], [T_TITLE, 16]];

  // Camera: world point at screen centre, scale, roll. Whips are short with exponential ease.
  const CAM = [
    [0.0, 960, 560, 1.06, -0.02],
    [0.5, 960, 560, 1.0, 0.0, E.outQt],
    [2.55, 980, 590, 1.02, 0.015, E.ioS],
    [2.9, 960, 1420, 1.22, -0.07, E.ioX],
    [6.35, 1000, 1440, 1.16, -0.05, E.ioS],
    [7.1, 960, 930, 0.565, 0.0, E.ioX],
    [10.0, 960, 930, 0.595, 0.0, E.ioS],
  ];
  function cam(t) {
    let i = 1;
    while (i < CAM.length - 1 && t > CAM[i][0]) i++;
    const a = CAM[i - 1], b = CAM[i], k = (b[5] || E.ioC)(seg(t, a[0], b[0]));
    return { x: lerp(a[1], b[1], k), y: lerp(a[2], b[2], k), s: lerp(a[3], b[3], k), r: lerp(a[4], b[4], k) };
  }
  // camera speed in screen px per frame, for whip speed lines
  function whip(t) {
    const a = cam(t), b = cam(t + 1 / 30);
    return Math.hypot((b.x - a.x) * a.s, (b.y - a.y) * a.s) + Math.abs(b.s - a.s) * 2000;
  }
  function shake(t) {
    let x = 0, y = 0, r = 0;
    IMPACTS.forEach(([ti, amp], i) => {
      const d = decay(t, ti, 11) * amp;
      if (d < 0.05) return;
      x += d * (vnoise(t * 47, 10 + i) - 0.5) * 2;
      y += d * (vnoise(t * 43, 30 + i) - 0.5) * 2;
      r += d * 0.0009 * (vnoise(t * 39, 50 + i) - 0.5);
    });
    return { x, y, r };
  }
  // slam: big and fast to size with overshoot; returns scale, or 0 before it lands
  const slam = (t, t0, from = 2.6, dur = 0.16) => (t < t0 - dur ? 0 : t < t0 ? lerp(from, 1, E.inQ(seg(t, t0 - dur, t0))) : 1 - 0.09 * decay(t, t0, 14) * Math.cos((t - t0) * 40));
  const slideIn = (t, t0, dur = 0.18) => E.outQt(seg(t, t0 - dur, t0));

  function setup() {
    // printed paper: mottled blotches, fibres and worn edges
    const pap = offscreen(WW, WH), g = pap.getContext('2d'), r = rng(7);
    g.fillStyle = css(P.pap); g.fillRect(0, 0, WW, WH);
    for (let i = 0; i < 900; i++) {
      const x = r() * WW, y = r() * WH, rad = 20 + r() * 160;
      g.fillStyle = css(r() < 0.5 ? [180, 160, 120] : [255, 248, 230], 0.035 + r() * 0.03);
      g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
    }
    g.strokeStyle = 'rgba(120,100,70,0.08)'; g.lineWidth = 1;
    for (let i = 0; i < 1400; i++) { const x = r() * WW, y = r() * WH, a = r() * TAU, l = 6 + r() * 26; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    // halftone disc for the sun: dots grow toward the rim
    const D = SUN_R * 2, ht = offscreen(D, D), h = ht.getContext('2d');
    h.fillStyle = css(P.wht); h.beginPath(); h.arc(SUN_R, SUN_R, SUN_R, 0, TAU); h.fill();
    h.fillStyle = css(P.blk);
    const step = 13;
    for (let y = step / 2; y < D; y += step) for (let x = step / 2; x < D; x += step) {
      const dx = x - SUN_R, dy = y - SUN_R, q = Math.hypot(dx, dy) / SUN_R;
      if (q > 0.97) continue;
      const tone = 0.08 + 0.55 * Math.pow(q, 2.2) + 0.12 * Math.sin(Math.atan2(dy, dx) * 3 + q * 7) * q;
      const rad = (step / 2) * Math.sqrt(clamp(tone));
      if (rad < 0.6) continue;
      h.beginPath(); h.arc(x, y, rad, 0, TAU); h.fill();
    }
    return { pap, ht };
  }

  function wedge(c, t) {
    const k = E.inC(seg(t, 0.12, T_STRIKE));
    const ux = W_TIP[0] - W_BASE[0], uy = W_TIP[1] - W_BASE[1], L = Math.hypot(ux, uy), nx = -uy / L, ny = ux / L;
    const back = (1 - k) * L * 1.1;
    const tip = [W_TIP[0] - (ux / L) * back, W_TIP[1] - (uy / L) * back];
    const b0 = [W_BASE[0] - (ux / L) * back + nx * W_HALF, W_BASE[1] - (uy / L) * back + ny * W_HALF];
    const b1 = [W_BASE[0] - (ux / L) * back - nx * W_HALF, W_BASE[1] - (uy / L) * back - ny * W_HALF];
    c.fillStyle = css(P.red); poly(c, [tip, b0, [b0[0] - 900, b0[1] + 500], [b1[0] - 900, b1[1] + 500], b1]); c.fill();
  }

  function sun(c, t, st) {
    const rays = clamp(seg(t, T_GRADE - 0.45, T_GRADE + 0.3));
    if (rays > 0) {
      const n = 28, spin = t * 0.12;
      for (let i = 0; i < n; i++) {
        const a = spin + (i / n) * TAU, w = i % 2 ? 0.035 : 0.06, len = (SUN_R + 40 + (i % 3) * 160 + 520) * E.outQt(rays);
        c.fillStyle = css(i % 4 === 0 ? P.red : P.blk, i % 4 === 0 ? 0.9 : 0.85);
        c.beginPath(); c.moveTo(SUN[0], SUN[1]);
        c.lineTo(SUN[0] + Math.cos(a - w) * len, SUN[1] + Math.sin(a - w) * len);
        c.lineTo(SUN[0] + Math.cos(a + w) * len, SUN[1] + Math.sin(a + w) * len);
        c.closePath(); c.fill();
      }
    }
    const s = slam(t, T_GRADE - 0.25, 0.2, 0.25);
    if (s <= 0) return;
    c.save(); c.translate(SUN[0], SUN[1]); c.scale(s, s);
    c.drawImage(st.ht, -SUN_R, -SUN_R);
    c.strokeStyle = css(P.red); c.lineWidth = 18; c.beginPath(); c.arc(0, 0, SUN_R + 4, 0, TAU); c.stroke();
    c.restore();
    // the grade letter
    const g = slam(t, T_GRADE, 3.4, 0.14);
    if (g > 0) {
      c.save(); c.translate(SUN[0] + 8, SUN[1] + 10); c.rotate(-0.12); c.scale(g, g);
      c.font = `400 330px ${ANTON}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = css(P.blk); c.fillText(M.grade, 12, 14);
      c.fillStyle = css(P.red); c.fillText(M.grade, 0, 0);
      c.restore();
      // GRADE tag on a bar
      const tg = slideIn(t, T_GRADE + 0.25);
      if (tg > 0) {
        c.save(); c.translate(SUN[0] + 120 + (1 - tg) * 500, SUN[1] - SUN_R - 30); c.rotate(-0.12);
        c.fillStyle = css(P.blk); c.fillRect(-170, -42, 380, 84);
        c.font = `400 44px ${RMO}`; setLS(c, 6); c.fillStyle = css(P.wht); c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('GRADE', 20, 2); setLS(c, 0);
        c.restore();
      }
    }
  }

  function hero(c, t) {
    // K.O. (or WIN): two slams on a steep diagonal, cream with a black offset
    (M.ko ? [['K', T_SHO, 400, 470], ['O!', T_RI, 760, 400]] : [['WI', T_SHO, 420, 465], ['N', T_RI, 800, 390]]).forEach(([ch, t0, x, y]) => {
      const s = slam(t, t0, 3.0, 0.15);
      if (s <= 0) return;
      c.save(); c.translate(x, y); c.rotate(-0.2); c.scale(s, s);
      c.font = `400 440px ${ANTON}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = css(P.blk); c.fillText(ch, 16, 18);
      c.fillStyle = css(P.wht); c.fillText(ch, 0, 0);
      c.restore();
    });
    // VICTORY on a black bar, whipped in from the right
    const v = slideIn(t, T_VIC, 0.2);
    if (v > 0) {
      c.save(); c.translate(640 + (1 - v) * 1800, 770); c.rotate(-0.2);
      c.fillStyle = css(P.blk); c.fillRect(-700, -112, 1400, 224);
      c.fillStyle = css(P.red); c.fillRect(-700, 112, 1400, 22);
      c.font = `400 190px ${ANTON}`; setLS(c, 30); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = css(P.wht); c.fillText('VICTORY', 30, 6); setLS(c, 0);
      c.restore();
    }
    // header: league, season, match, slid in on thin rules
    const h = slideIn(t, T_HEAD, 0.25);
    if (h > 0) {
      c.save(); c.globalAlpha = h;
      c.fillStyle = css(P.blk); c.fillRect(60, 54, 1800 * h, 6);
      c.font = `400 34px ${RMO}`; setLS(c, 8); c.textBaseline = 'top'; c.fillStyle = css(P.blk);
      c.textAlign = 'left'; c.fillText('ARC LEAGUE', 60, 76);
      c.textAlign = 'right'; c.fillText(`${M.season} · ${M.no}`, 1860, 76); setLS(c, 0);
      c.restore();
    }
    // the winner's callsign under VICTORY
    const n = slideIn(t, T_VIC + 0.35, 0.2);
    if (n > 0) {
      c.save(); c.translate(150 - (1 - n) * 900, 1085); c.rotate(-0.2);
      c.font = `700 92px ${OSW}`; setLS(c, 4); c.fillStyle = css(P.red); c.textBaseline = 'middle';
      c.fillText(M.name, 0, 0);
      c.font = `500 44px ${OSW}`; c.fillStyle = css(P.blk); c.fillText(`DEFEATS ${M.vs} · ${M.cls} · ${M.arena}`, 0, 74); setLS(c, 0);
      c.restore();
    }
  }

  function stats(c, t) {
    // a red band the strips sit on
    const band = E.outQt(seg(t, T_WHIP + 0.05, T_STAT0));
    if (band > 0) {
      c.save(); c.translate(960, 1440); c.rotate(-0.1);
      c.fillStyle = css(P.red); c.fillRect(-1300, -330 * band, 2600, 660 * band);
      c.restore();
    }
    M.stats.forEach((s, i) => {
      const t0 = statT(i), from = i % 2 ? 1 : -1, k = slideIn(t, t0, 0.16);
      if (k <= 0) return;
      const y = 1170 + i * 116, x = 760 + (1 - k) * 1900 * from;
      c.save(); c.translate(x, y); c.rotate(-0.1);
      c.fillStyle = css(i === M.stats.length - 1 ? P.blk : P.wht); c.fillRect(-560, -48, 1120, 96);
      c.fillStyle = css(P.blk); c.fillRect(-560, -48, 26, 96);
      c.font = `500 54px ${OSW}`; setLS(c, 6); c.textBaseline = 'middle'; c.textAlign = 'left';
      c.fillStyle = css(i === M.stats.length - 1 ? P.wht : P.blk); c.fillText(s.k, -500, 4); setLS(c, 0);
      const cnt = E.outQt(seg(t, t0, t0 + 0.42));
      const ns = slam(t, t0 + 0.05, 1.8, 0.1) || 1;
      c.save(); c.translate(530, 4); c.scale(ns, ns);
      c.font = `400 84px ${ANTON}`; c.textAlign = 'right'; c.fillStyle = css(P.red);
      c.fillText(s.f(s.v * cnt), 0, 0);
      c.restore();
      c.restore();
    });
  }

  function rpStamp(c, t) {
    const s = slam(t, T_RP, 3.2, 0.14);
    if (s <= 0) return;
    c.save(); c.translate(1560, 1400); c.rotate(0.22); c.scale(s, s);
    c.fillStyle = css(P.blk); c.beginPath(); c.arc(10, 12, 230, 0, TAU); c.fill();
    c.fillStyle = css(P.wht); c.beginPath(); c.arc(0, 0, 230, 0, TAU); c.fill();
    c.strokeStyle = css(P.red); c.lineWidth = 16; c.beginPath(); c.arc(0, 0, 206, 0, TAU); c.stroke();
    c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 186, 0, TAU); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `400 150px ${ANTON}`; c.fillStyle = css(P.red); c.fillText(`+${M.rp}`, 0, -30);
    c.font = `400 42px ${RMO}`; setLS(c, 8); c.fillStyle = css(P.blk); c.fillText('RP', 6, 70); setLS(c, 0);
    c.restore();
    // tier ribbon
    const k = slideIn(t, T_RP + 0.35, 0.2);
    if (k > 0) {
      c.save(); c.translate(1560 + (1 - k) * 700, 1650); c.rotate(-0.1);
      c.fillStyle = css(P.blk); poly(c, [[-300, -56], [300, -56], [340, 0], [300, 56], [-300, 56], [-260, 0]]); c.fill();
      c.font = `400 66px ${ANTON}`; setLS(c, 14); c.fillStyle = css(P.wht); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(`${M.tier} ${M.div}`, 0, 4); setLS(c, 0);
      c.restore();
    }
  }

  function footer(c, t) {
    const k = slideIn(t, T_TITLE + 0.3, 0.3);
    if (k <= 0) return;
    c.save(); c.globalAlpha = k;
    c.fillStyle = css(P.blk); c.fillRect(60, WH - 70, 1800, 6);
    c.font = `400 30px ${RMO}`; setLS(c, 8); c.textBaseline = 'bottom'; c.fillStyle = css(P.blk);
    c.textAlign = 'left'; c.fillText('ARC · ROBOT COMBAT', 60, WH - 84);
    c.textAlign = 'right'; c.fillText('WWW.ARCLEAGUE.COM', 1860, WH - 84); setLS(c, 0);
    c.restore();
  }

  function speedLines(c, t, W, H) {
    const v = whip(t);
    if (v < 25) return;
    const a = clamp((v - 25) / 160), r = rng(Math.floor(t * 30) + 3);
    c.save(); c.translate(W / 2, H / 2); c.rotate(-1.3);
    for (let i = 0; i < 70; i++) {
      const y = (r() - 0.5) * 2600, x = (r() - 0.5) * 2600, l = 300 + r() * 1400;
      c.fillStyle = css(i % 5 === 0 ? P.red : P.blk, a * (0.25 + r() * 0.5));
      c.fillRect(x, y, l, 2 + r() * 10);
    }
    c.restore();
  }

  function draw(c, t, W, H, st) {
    c.fillStyle = css(P.ink); c.fillRect(0, 0, W, H);
    const k = cam(t), sh = shake(t);
    c.save();
    c.translate(W / 2 + sh.x, H / 2 + sh.y); c.rotate(k.r + sh.r); c.scale(k.s, k.s); c.translate(-k.x, -k.y);
    // the poster sheet with a red frame, its own drop shadow on black
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(24, 30, WW, WH);
    c.save(); c.beginPath(); c.rect(0, 0, WW, WH); c.clip();
    c.drawImage(st.pap, 0, 0);
    wedge(c, t);
    sun(c, t, st);
    hero(c, t);
    stats(c, t);
    rpStamp(c, t);
    footer(c, t);
    c.restore();
    const fr = E.outQt(seg(t, T_PULL, T_TITLE));
    if (fr > 0) { c.strokeStyle = css(P.red); c.lineWidth = 22; c.globalAlpha = fr; c.strokeRect(-30, -30, WW + 60, WH + 60); c.globalAlpha = 1; }
    c.restore();
    speedLines(c, t, W, H);
    // red flash on the big impacts
    [[T_STRIKE, 0.55], [T_GRADE, 0.25], [T_RP, 0.3], [T_TITLE, 0.2]].forEach(([ti, a]) => {
      const f = decay(t, ti, 16) * a;
      if (f > 0.01) { c.fillStyle = css(P.red, f); c.fillRect(0, 0, W, H); }
    });
    // pre-strike: black with a thin red line drawing in
    if (t < T_STRIKE) {
      const a = 1 - E.inQ(seg(t, T_STRIKE - 0.08, T_STRIKE));
      c.fillStyle = css(P.ink, a); c.fillRect(0, 0, W, H);
      c.strokeStyle = css(P.red, a); c.lineWidth = 6;
      c.beginPath(); c.moveTo(0, H * 0.78); c.lineTo(W * E.outQt(seg(t, 0, 0.42)), H * 0.78 - W * 0.36 * E.outQt(seg(t, 0, 0.42))); c.stroke();
    }
    grain(c, W, H, t, 0.07);
    vignette(c, W, H, 0.35);
  }

  function score(A) {
    A.bus.gain.value = 0.8; A.send.gain.value = 0.8;
    const metal = (t, f, g = 0.05, pan = 0) => { A.bell(t, f, { g, dur: 0.5, ratios: [1, 2.13, 3.71, 5.29, 7.1], rev: 0.15, pan }); A.noise(t + 0.0007, { type: 'bandpass', f: 5200, q: 3, dur: 0.05, g: g * 0.8, pan }); };
    const brass = (t, notes, g = 0.05, dur = 0.3) => notes.forEach((m, i) => A.osc(t, { type: 'sawtooth', f: midi(m), dur, g, a: 0.008, lp: 500, lp2: 2600, lpT: 0.05, detune: i % 2 ? 9 : -9, rev: 0.25 }));
    // tension roll into the strike
    for (let k = 0; k < 16; k++) A.noise(k * 0.03 + k * 0.0003, { type: 'bandpass', f: 2600, q: 0.8, dur: 0.05, g: 0.02 + k * 0.006 });
    A.osc(0.0, { type: 'sawtooth', f: midi(26), f2: midi(38), glide: 0.5, dur: 0.5, g: 0.06, a: 0.4, lp: 300, lp2: 1200, lpT: 0.5 });
    // STRIKE
    A.impact(T_STRIKE, 0.8); A.kick(T_STRIKE, 0.9, { f: 120, f2: 35, dur: 0.6 }); metal(T_STRIKE, 210, 0.12);
    brass(T_STRIKE, [26, 38, 45, 50], 0.06, 0.6);
    // K, O!, VICTORY: rising major stabs
    [[T_SHO, [38, 45, 50, 54]], [T_RI, [40, 47, 52, 56]], [T_VIC, [43, 50, 55, 59, 62]]].forEach(([t, ch], i) => {
      brass(t, ch, 0.055, i === 2 ? 0.7 : 0.3); A.kick(t, 0.65, { f: 130, f2: 40 }); metal(t, 260 + i * 70, 0.05);
      A.noise(t + 0.0011 * i, { type: 'lowpass', f: 3000, f2: 300, dur: 0.4, g: 0.12 });
    });
    A.whoosh(T_VIC - 0.22, 0.22, { f1: 500, f2: 4500, g: 0.12 });
    // march under the hero, into the grade
    for (let k = 0; k < 6; k++) { const t = 1.5 + k * 0.125; A.snare(t, 0.06 + k * 0.02, { rev: 0.05 }); }
    // GRADE lands: big hit and a bright bell
    A.impact(T_GRADE, 0.7); A.kick(T_GRADE, 0.85, { f: 110, f2: 32, dur: 0.7 });
    A.bell(T_GRADE, midi(74), { g: 0.12, dur: 2.2, rev: 0.5 }); A.bell(T_GRADE + 0.004, midi(81), { g: 0.06, dur: 1.6, rev: 0.5 });
    brass(T_GRADE, [38, 45, 50, 54, 57], 0.05, 0.9);
    // whip down to the stats
    A.whoosh(T_WHIP, 0.3, { f1: 4000, f2: 400, g: 0.15 });
    // foundry pulse under the stats, a stab and a counter-tick per stat
    for (let k = 0; k < 22; k++) {
      const t = T_STAT0 + k * 0.125;
      if (t > T_RP - 0.05) break;
      A.osc(t, { type: 'square', f: midi([26, 26, 33, 26][k % 4]), dur: 0.1, g: 0.035, lp: 500 });
      if (k % 2 === 0) A.kick(t, 0.4, { f: 95, f2: 40, dur: 0.3 });
      else A.hat(t, 0.05);
    }
    M.stats.forEach((_, i) => {
      const t = statT(i);
      A.whoosh(t - 0.16, 0.16, { f1: 600, f2: 3500, g: 0.08, pan: i % 2 ? 0.5 : -0.5 });
      brass(t, [38 + i * 2, 45 + i * 2, 50 + i * 2], 0.045, 0.22); metal(t, 400 + i * 60, 0.04, i % 2 ? 0.4 : -0.4);
      for (let j = 0; j < 7; j++) A.osc(t + 0.03 + j * 0.055, { type: 'square', f: 1800 + j * 90, dur: 0.02, g: 0.012, lp: 5000 });
    });
    // RP STAMP
    A.impact(T_RP, 0.85); A.kick(T_RP, 0.9, { f: 120, f2: 30, dur: 0.8 }); metal(T_RP, 180, 0.1); metal(T_RP + 0.02, 270, 0.06, 0.4);
    brass(T_RP, [38, 45, 50, 54, 57], 0.05, 0.6);
    A.osc(T_RP + 0.35, { type: 'triangle', f: midi(74), f2: midi(86), glide: 0.25, dur: 0.35, g: 0.05 });
    // build and pull back
    A.riser(5.95, 1.15, { g: 0.12, f: 73 });
    for (let k = 0; k < 8; k++) A.snare(6.6 + k * 0.0625, 0.05 + k * 0.025, { rev: 0.05 });
    A.whoosh(T_PULL, 0.6, { f1: 3000, f2: 300, g: 0.14 });
    // TITLE: the victory chord, D major, held to the end
    A.impact(T_TITLE, 0.85); A.kick(T_TITLE, 0.9, { f: 120, f2: 32, dur: 0.7 });
    brass(T_TITLE, [26, 38, 45, 50, 54, 57, 62], 0.042, 1.2);
    [7.55, 7.75, 7.95].forEach((t, i) => { A.kick(t, 0.5, { f: 110, f2: 45, dur: 0.3 }); metal(t, 300 + i * 90, 0.035); });
    [38, 45, 50, 54, 57].forEach((m, i) => A.osc(8.1, { type: 'sawtooth', f: midi(m), dur: 1.85, g: 0.032, a: 0.03, lp: 1800, lp2: 600, lpT: 1.7, detune: i % 2 ? 6 : -6, rev: 0.4, hold: true, rel: 1.0 }));
    A.bell(8.1, midi(62), { g: 0.09, dur: 1.9, rev: 0.55 }); A.kick(8.1, 0.75, { f: 80, f2: 30, dur: 1.0 });
  }

  MG.film({
    id: 'arc-victory', dur: 10, poster: 9.4,
    fonts: [['400 120px Anton', 'VICTORY S +50 RP 0123456789'], ['700 60px Oswald', 'RILEY-07 HITS LANDED'], ['400 40px "Rubik Mono One"', 'ARC LEAGUE GRADE RP']],
    meta: {
      family: 'M', name: 'ARC Victory', sub: 'Match-end result screen, Constructivism', era: '2026',
      origin: 'The ARC League victory screen for a robot combat match: the result as an agit-prop poster. A first version for the game system (robot-combat broadcast and the ARC site), in the Constructivism look of the atlas.',
      works: 'ARC League game system, 2026',
      tech: ['Steep diagonal camera with whip-pan blur', 'Procedural halftone sun', 'Hard slams with overshoot and shake', 'Stats counted up on slammed strips'],
      accent: '#cc221c',
      motionDNA: 'Wedge strike, K and O! slam, VICTORY whips in on a bar, the grade lands in a halftone sun with rays, the camera whips down to stats that slam in from alternating sides and count up, the RP stamp hits, and the camera pulls back to the whole poster.',
      visualDNA: 'Red, black and cream; wedge, circle and bar; Anton and Oswald on diagonals; halftone sun and radiating rays on mottled paper; poster framed on black.',
      transitions: 'Whip pans with speed lines, red flash on impact, slam-in scale stamps, final pull-back reveal.',
      implementation: ['Canvas 2D', 'Web Audio'],
      reproducibility: 'Fully procedural',
      loopable: false,
    },
    setup,
    draw,
    score,
  });
})();
