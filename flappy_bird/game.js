(() => {
  'use strict';

  const HEIGHT = 420;
  const GROUND_HEIGHT = 30;
  const GRAVITY = 760;
  const FLAP_SPEED = -252;
  const BIRD_RADIUS = 10;
  const PIPE_WIDTH = 52;
  const SHIELD_TIME = 5;
  const DASH_TIME = 1.45;
  const TAU = Math.PI * 2;
  const random = (min, max) => min + Math.random() * (max - min);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const smooth = t => t * t * (3 - 2 * t);

  // The moving hazard and pickups use the same hard pixel edges as the supplied sprites.
  const icons = {
    shield: [
      '..ooooooo..', '.occccccco.', '.ocwwwwcco.', '.ocwccwcco.',
      '.ocwccwcco.', '..ocwwcco..', '...occco...', '....oco....', '.....o.....'
    ],
    turbo: [
      '.....ooooo.', '....oyyyyo.', '...oyyyyo..', '..oyyyyo...', '.oyyyyyyyo.',
      '.ooooyyyo..', '....oyyo...', '...oyo.....', '..oo.......'
    ],
    drone: [
      'o...o.....o...o', 'oo..oo...oo..oo', 'oroooroooroooro', 'orrrprppprprrro',
      '.orprwwpwwrpro.', '..orpppppppro..', '...ooppwppoo...', '.....opppo.....',
      '......ooo......'
    ]
  };
  const ink = { o: '#253047', c: '#58c5ff', w: '#fff9df', r: '#8561da', p: '#bb92ff', y: '#ffcb52' };

  function pixelIcon(ctx, name, x, y, size) {
    const rows = icons[name];
    const left = Math.round(x - rows[0].length * size / 2);
    const top = Math.round(y - rows.length * size / 2);
    rows.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        const color = ink[row[dx]];
        if (color) {
          ctx.fillStyle = color;
          ctx.fillRect(left + dx * size, top + dy * size, size, size);
        }
      }
    });
  }

  class FlightGame {
    constructor(canvas, events = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.events = events;
      this.phase = 'home';
      this.raf = 0;
      this.width = 0;
      this.gates = [];
      this.birdX = 0;
      this.lastBoost = '';
      this.images = {};
      for (const name of ['yellowbird-upflap', 'yellowbird-midflap', 'yellowbird-downflap', 'pipe-green']) {
        const image = new Image();
        image.onload = () => this.draw();
        image.src = 'assets/Flappy Bird/' + name + '.png';
        this.images[name] = image;
      }
      this.frame = this.frame.bind(this);
      this.resize = this.resize.bind(this);
      this.resize();
      if (window.ResizeObserver) {
        this.observer = new ResizeObserver(this.resize);
        this.observer.observe(canvas);
      } else {
        window.addEventListener('resize', this.resize);
      }
    }

    resize() {
      const { width, height } = this.canvas.getBoundingClientRect();
      if (!width || height <= GROUND_HEIGHT) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(height * ratio);
      this.scale = (height - GROUND_HEIGHT) / HEIGHT * ratio;
      this.width = this.canvas.width / this.scale;
      const x = Math.min(179, this.width * 0.265);
      const dx = x - this.birdX;
      this.gates.forEach(gate => { gate.x += dx; });
      this.birdX = x;
      this.draw();
    }

    setPhase(phase) {
      this.phase = phase;
      this.events.onPhase?.(phase);
    }

    setBoost(label) {
      if (label === this.lastBoost) return;
      this.lastBoost = label;
      this.events.onBoost?.(label);
    }

    start() {
      this.stopFrame();
      this.resize();
      this.gates = [];
      this.gateCount = 0;
      this.score = 0;
      this.bestAtStart = this.events.getBest?.() || 0;
      this.time = 0;
      this.shield = 0;
      this.dash = null;
      this.landingTime = 0;
      this.impact = false;
      this.recordTime = 0;
      this.bird = { y: HEIGHT * 0.48, velocity: 0, angle: -0.32 };
      this.fillCourse();
      this.setBoost('');
      this.events.onScore?.(0);
      this.setPhase('playing');
      this.flap();
      this.draw();
      this.scheduleFrame();
    }

    home() {
      this.stopFrame();
      this.phase = 'home';
      this.score = 0;
      this.bird = null;
      this.gates = [];
      this.setBoost('');
      this.events.onScore?.(0);
      this.draw();
    }

    flap() {
      if (this.phase !== 'playing' || this.dash) return;
      this.bird.velocity = FLAP_SPEED;
      this.bird.angle = -0.42;
      this.events.onSound?.('wing');
    }

    togglePause() {
      if (this.phase === 'playing') {
        this.stopFrame();
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.setPhase('playing');
        this.scheduleFrame();
      }
    }

    stopFrame() {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.previousTime = null;
    }

    scheduleFrame() {
      if (!this.raf) this.raf = requestAnimationFrame(this.frame);
    }

    frame(now) {
      this.raf = 0;
      let dt = this.previousTime === null ? 0 : Math.min((now - this.previousTime) / 1000, 0.1);
      this.previousTime = now;
      // Small substeps keep hits and scores accurate on slow displays and during turbo.
      while (dt > 0.000001) {
        const step = Math.min(dt, 1 / 120);
        this.update(step);
        dt -= step;
      }
      this.draw();
      if (['playing', 'falling', 'record'].includes(this.phase)) this.scheduleFrame();
    }

    addGate() {
      const previous = this.gates[this.gates.length - 1];
      const index = this.gateCount++;
      const gap = random(132, 159) - Math.min(this.score, 12) * 0.7;
      const center = previous ? clamp(previous.center + random(-79, 79), 99, HEIGHT - 99)
        : HEIGHT * random(0.43, 0.57);
      const x = previous ? previous.x + random(213, 247) : this.birdX + 250;
      const pickup = index % 6 === 1 ? 'shield' : index % 6 === 4 ? 'turbo' : '';
      // The drone flies between two pipe pairs, leaving room both above and below it.
      const drone = index % 4 === 3 ? {
        y: clamp((previous.center + center) / 2 + (index % 8 === 3 ? -55 : 55), 57, HEIGHT - 57),
        offset: random(0, TAU)
      } : null;
      this.gates.push({ x, gap, center, pickup, drone, passed: false });
    }

    fillCourse() {
      while (!this.gates.length || this.gates[this.gates.length - 1].x < this.width + 170) this.addGate();
    }

    moveCourse(distance) {
      this.gates.forEach(gate => { gate.x -= distance; });
      while (this.gates.length && this.gates[0].x < -PIPE_WIDTH - 4) this.gates.shift();
      this.fillCourse();
    }

    countPassed() {
      for (const gate of this.gates) {
        if (!gate.passed && gate.x + PIPE_WIDTH < this.birdX - BIRD_RADIUS) {
          gate.passed = true;
          this.score += 1;
          this.events.onScore?.(this.score);
          this.events.onSound?.('point');
        }
      }
    }

    startDash() {
      let next = this.gates.filter(gate => !gate.passed);
      while (next.length < 3) {
        this.addGate();
        next = this.gates.filter(gate => !gate.passed);
      }
      const path = [{ distance: 0, y: this.bird.y }];
      for (const gate of next.slice(0, 3)) {
        const entry = gate.x - BIRD_RADIUS - this.birdX;
        const exit = gate.x + PIPE_WIDTH + BIRD_RADIUS - this.birdX + 1;
        if (entry > 0) path.push({ distance: entry, y: gate.center });
        path.push({ distance: exit, y: gate.center });
      }
      this.dash = { path, distance: path[path.length - 1].distance, travelled: 0, time: 0 };
      this.setBoost('Turbo +3');
      this.events.onSound?.('swoosh');
    }

    updateDash(dt) {
      const dash = this.dash;
      dash.time = Math.min(DASH_TIME, dash.time + dt);
      const progress = dash.time / DASH_TIME;
      const distance = dash.distance * (progress * 0.25 + 0.75 * smooth(progress));
      const delta = distance - dash.travelled;
      const path = dash.path;
      const endIndex = path.findIndex((point, i) => i > 0 && point.distance >= distance);
      const i = endIndex < 0 ? path.length - 1 : endIndex;
      const from = path[i - 1], to = path[i];
      const t = clamp((distance - from.distance) / (to.distance - from.distance), 0, 1);
      const y = from.y + (to.y - from.y) * smooth(t);
      this.bird.angle = Math.atan2(y - this.bird.y, Math.max(0.1, delta)) * 0.65;
      this.bird.y = y;
      this.moveCourse(delta);
      this.countPassed();
      dash.travelled = distance;
      if (dash.time >= DASH_TIME) {
        this.dash = null;
        this.bird.velocity = -96;
        this.setBoost(this.shield > 0 ? 'Tarcza · ' + Math.ceil(this.shield) + ' s' : '');
      }
    }

    droneY(drone) {
      return drone.y + Math.sin(this.time * 2.4 + drone.offset) * 15;
    }

    pickupY(gate) {
      return gate.center + Math.sin(this.time * 3.5 + gate.center) * 5;
    }

    checkCourse() {
      const x = this.birdX, y = this.bird.y;
      for (const gate of this.gates) {
        if (gate.pickup && Math.hypot(x - (gate.x - 56), y - this.pickupY(gate)) < BIRD_RADIUS + 14) {
          const type = gate.pickup;
          gate.pickup = '';
          if (type === 'turbo') {
            this.startDash();
            return;
          }
          this.shield = SHIELD_TIME;
          this.setBoost('Tarcza · ' + SHIELD_TIME + ' s');
          this.events.onSound?.('swoosh');
        }
        if (this.shield > 0) continue;
        const hDistance = x - clamp(x, gate.x, gate.x + PIPE_WIDTH);
        const topDistance = Math.max(0, y - gate.center + gate.gap / 2);
        const bottomDistance = Math.max(0, gate.center + gate.gap / 2 - y);
        if (hDistance * hDistance + Math.min(topDistance, bottomDistance) ** 2 < BIRD_RADIUS ** 2 ||
          (gate.drone && Math.hypot(x - (gate.x - 88), y - this.droneY(gate.drone)) < BIRD_RADIUS + 11)) {
          this.crash();
          return;
        }
      }
    }

    crash() {
      this.shield = 0;
      this.dash = null;
      this.setBoost('');
      this.events.onSound?.('hit');
      this.bird.velocity = Math.max(this.bird.velocity * 0.4, 20);
      this.setPhase('falling');
    }

    fall(dt) {
      if (!this.impact) {
        this.bird.velocity += GRAVITY * 1.25 * dt;
        this.bird.y += this.bird.velocity * dt;
        this.bird.angle = Math.min(1.45, this.bird.angle + 4.4 * dt);
        if (this.bird.y < HEIGHT - 9) return;
        this.bird.y = HEIGHT - 9;
        this.bird.angle = 1.45;
        this.impact = true;
        this.events.onSound?.('die');
      }
      this.landingTime += dt;
      if (this.landingTime >= 0.27) this.setPhase(this.score > this.bestAtStart ? 'record' : 'over');
    }

    celebrate(dt) {
      this.recordTime = Math.min(3, this.recordTime + dt);
      const t = this.recordTime / 3;
      const lift = smooth(Math.min(this.recordTime / 0.7, 1));
      this.bird.y = HEIGHT - 9 - lift * HEIGHT * 0.56 + Math.sin(t * TAU * 2) * 8;
      this.bird.angle = 1.45 * (1 - lift) + t * TAU * 3;
      if (this.recordTime >= 3) this.setPhase('congrats');
    }

    update(dt) {
      this.time += dt;
      if (this.phase === 'falling') return this.fall(dt);
      if (this.phase === 'record') return this.celebrate(dt);
      if (this.phase !== 'playing') return;
      if (this.shield > 0) {
        this.shield = Math.max(0, this.shield - dt);
        if (!this.dash) this.setBoost(this.shield > 0 ? 'Tarcza · ' + Math.ceil(this.shield) + ' s' : '');
      }
      if (this.dash) return this.updateDash(dt);
      this.bird.velocity += GRAVITY * dt;
      this.bird.y += this.bird.velocity * dt;
      if (this.bird.y < BIRD_RADIUS) {
        this.bird.y = BIRD_RADIUS;
        this.bird.velocity = Math.max(0, this.bird.velocity);
      }
      const targetAngle = clamp((this.bird.velocity - 25) / 390, -0.42, 1.18);
      this.bird.angle += (targetAngle - this.bird.angle) * Math.min(dt * 9, 1);
      this.moveCourse((134 + Math.min(this.score, 18) * 1.4) * dt);
      if (this.bird.y >= HEIGHT - 10) return this.crash();
      this.checkCourse();
      if (this.phase === 'playing') this.countPassed();
    }

    drawPipe(ctx, x, y, length, inverted) {
      const image = this.images['pipe-green'];
      if (!image?.naturalWidth) return;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      if (inverted) ctx.scale(1, -1);
      const cap = 25;
      ctx.drawImage(image, 0, cap, 52, 320 - cap, 0, cap - 1, PIPE_WIDTH, Math.max(1, length - cap + 2));
      ctx.drawImage(image, 0, 0, 52, cap, 0, 0, PIPE_WIDTH, cap);
      ctx.restore();
    }

    drawCourse(ctx) {
      for (const gate of this.gates) {
        if (gate.x > this.width + 120) break;
        const top = gate.center - gate.gap / 2, bottom = gate.center + gate.gap / 2;
        ctx.globalAlpha = this.shield > 0 ? 0.40 : 1;
        this.drawPipe(ctx, gate.x, top, top + 1, true);
        this.drawPipe(ctx, gate.x, bottom, HEIGHT - bottom, false);
        if (gate.drone) pixelIcon(ctx, 'drone', gate.x - 88, this.droneY(gate.drone), 2);
        ctx.globalAlpha = 1;
        if (gate.pickup) {
          const x = Math.round(gate.x - 56), y = Math.round(this.pickupY(gate));
          ctx.fillStyle = 'rgba(28,47,65,.75)';
          ctx.fillRect(x - 13, y - 11, 26, 22);
          ctx.fillRect(x - 10, y - 14, 20, 28);
          pixelIcon(ctx, gate.pickup, x, y, 2);
        }
      }
    }

    drawBird(ctx) {
      const { y, angle } = this.bird;
      const x = this.birdX;
      const wing = ['upflap', 'midflap', 'downflap', 'midflap'][Math.floor(this.time * 12) % 4];
      const image = this.images['yellowbird-' + (this.phase === 'falling' ? 'midflap' : wing)];
      if (this.dash) {
        for (let i = 0; i < 7; i++) {
          const offset = (this.time * 270 + i * 13) % 76;
          ctx.fillStyle = i % 2 ? '#fff4ab' : '#ffb144';
          ctx.fillRect(x - 17 - offset, y + (i % 5 - 2) * 4, 6 + i % 4, 2);
        }
      }
      if (this.shield > 0) {
        ctx.beginPath();
        ctx.arc(x, y, 22 + Math.sin(this.time * 8), 0, TAU);
        ctx.fillStyle = 'rgba(89,195,255,.26)';
        ctx.fill();
        ctx.strokeStyle = '#d9f7ff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (this.phase === 'record') {
        for (let i = 0; i < 12; i++) {
          const a = i * TAU / 12 + this.recordTime * 2;
          const r = 30 + ((this.recordTime * 30 + i * 5) % 35);
          ctx.fillStyle = ['#ffdc57', '#fff9e1', '#f77e55'][i % 3];
          ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 3, 3);
        }
      }
      if (image?.naturalWidth) {
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        ctx.rotate(angle);
        ctx.drawImage(image, -17, -12, 34, 24);
        ctx.restore();
      }
    }

    draw() {
      const ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      if (!this.bird || !this.scale || this.phase === 'home') return;
      ctx.save();
      ctx.scale(this.scale, this.scale);
      ctx.imageSmoothingEnabled = false;
      ctx.beginPath();
      ctx.rect(0, 0, this.width, HEIGHT);
      ctx.clip();
      this.drawCourse(ctx);
      this.drawBird(ctx);
      ctx.restore();
    }
  }

  window.FlightGame = FlightGame;
})();
