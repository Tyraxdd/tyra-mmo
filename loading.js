// A painted loading screen for each area.
'use strict';

const LOADING = {
  town: { sky: ['#3b2b63', '#f08a5d', '#ffd98a'], tip: 'Your class trainer teaches new spells and higher ranks.' },
  meadow: { sky: ['#4aa3d8', '#a8e0e8', '#f4f7c4'], tip: 'Pick your pulls. Monsters never give up once they are after you.' },
};

function paintLoading(canvas, area) {
  const g = canvas.getContext('2d');
  const w = canvas.width = innerWidth, h = canvas.height = innerHeight;
  const style = LOADING[area] || LOADING.meadow;
  const sky = g.createLinearGradient(0, 0, 0, h);
  style.sky.forEach((c, i) => sky.addColorStop(i / (style.sky.length - 1), c));
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const circle = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  const hill = (base, amp, color, shift) => {
    g.fillStyle = color; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, h * base + Math.sin(x / (w / 7) + shift) * h * amp);
    g.lineTo(w, h); g.fill();
  };
  circle(w * 0.78, h * 0.26, h * 0.09, '#fff2c0');

  if (area === 'town') {
    hill(0.66, 0.04, '#7a4a78', 1);
    for (let i = 0; i < 9; i++) {
      const x = i * w / 8.5 - 30, bw = w / 11, bh = h * (0.14 + (i * 37 % 11) / 90), y = h * 0.82 - bh;
      g.fillStyle = '#4a2e57'; g.fillRect(x, y, bw, bh + h);
      g.beginPath(); g.moveTo(x - 10, y); g.lineTo(x + bw / 2, y - h * 0.08); g.lineTo(x + bw + 10, y); g.fill();
      g.fillStyle = '#ffd35a';
      for (const k of [0.25, 0.62]) g.fillRect(x + bw * k, y + bh * 0.3, bw * 0.13, h * 0.03);
    }
    // the fountain crystal
    g.fillStyle = '#9ff4ff'; g.beginPath();
    g.moveTo(w / 2, h * 0.5); g.lineTo(w / 2 + h * 0.06, h * 0.64); g.lineTo(w / 2, h * 0.78); g.lineTo(w / 2 - h * 0.06, h * 0.64); g.fill();
    g.fillStyle = '#d9d0bd'; g.beginPath(); g.ellipse(w / 2, h * 0.82, h * 0.2, h * 0.05, 0, 0, 7); g.fill();
    hill(0.9, 0.015, '#2e1e3e', 2);
  } else {
    hill(0.6, 0.07, '#8cc868', 0.5);
    hill(0.7, 0.05, '#6fb050', 2.4);
    for (const x of [0.08, 0.2, 0.86, 0.95]) {
      g.fillStyle = '#7a5238'; g.fillRect(w * x - 8, h * 0.56, 16, h * 0.2);
      circle(w * x, h * 0.52, h * 0.09, x === 0.2 ? '#f59ac0' : '#4f9443');
    }
    hill(0.82, 0.03, '#579a3e', 4);
    for (const [x, y, r, color] of [[0.34, 0.83, 0.07, '#6fd07a'], [0.63, 0.86, 0.055, '#5fb4e8'], [0.72, 0.8, 0.04, '#f0785a']]) {
      const cx = w * x, cy = h * y, s = h * r;
      g.fillStyle = color; g.beginPath(); g.ellipse(cx, cy, s * 1.15, s * 0.85, 0, 0, 7); g.fill();
      for (const side of [-0.35, 0.35]) { circle(cx + side * s, cy, s * 0.15, '#2c1a2e'); circle(cx + side * s - s * 0.04, cy - s * 0.05, s * 0.05, '#fff'); }
    }
  }
}
