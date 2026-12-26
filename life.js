/* =========================================================
   life.js — a tiny Life Engine-style artificial life sandbox
   Organisms are clusters of typed cells on a grid:
     mouth (eats adjacent food), producer (spawns food),
     mover (lets the organism walk), killer (kills neighbours),
     armour (immune to killers).
   Organisms reproduce once they've eaten as much food as
   they have cells, and offspring anatomy mutates.
   ========================================================= */
(function () {
    'use strict';

    const MOUTH = 0, PROD = 1, MOVE = 2, KILL = 3, ARMOR = 4;
    const COLORS = ['#ff9a3c', '#6cff6c', '#5ec8ff', '#ff3b5c', '#a87bff'];
    const FOOD_COLOR = '#3e3560';
    const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const NEIGH = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const NEIGH8 = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];

    class LifeSim {
        constructor(canvas, opts = {}) {
            this.canvas = canvas;
            this.ctx = canvas.getContext('2d');
            this.cell = opts.cell || 6;
            this.ambient = !!opts.ambient;
            this.learning = !!opts.learning;
            this.maxOrgs = opts.maxOrgs || 400;
            this.speed = opts.speed || 1;
            this.onStats = opts.onStats || null;
            this.running = false;
            this.visible = true;
            this._raf = null;
            this._acc = 0;
            this.resize();
            this.reset();

            if ('ResizeObserver' in window) {
                let t;
                new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => { const changed = this.resize(); if (changed) this.reset(); }, 200); }).observe(canvas);
            }
            if ('IntersectionObserver' in window) {
                new IntersectionObserver(es => { this.visible = es[0].isIntersecting; }).observe(canvas);
            }
        }

        resize() {
            const r = this.canvas.getBoundingClientRect();
            const cols = Math.max(20, Math.floor(r.width / this.cell));
            const rows = Math.max(20, Math.floor(r.height / this.cell));
            if (cols === this.cols && rows === this.rows) return false;
            this.cols = cols; this.rows = rows;
            this.canvas.width = cols * this.cell;
            this.canvas.height = rows * this.cell;
            return true;
        }

        reset() {
            const n = this.cols * this.rows;
            this.occ = new Int32Array(n);      // organism id + 1
            this.cellType = new Int8Array(n).fill(-1);
            this.food = new Uint16Array(n);    // ticks of life left
            this.orgs = new Map();
            this.nextId = 1;
            this.tickCount = 0;
            this.maxGen = 0;
            this.seed();
        }

        idx(x, y) { return y * this.cols + x; }
        inb(x, y) { return x >= 0 && y >= 0 && x < this.cols && y < this.rows; }

        seed() {
            const count = this.ambient ? 26 : 34;
            for (let i = 0; i < count; i++) {
                const x = 3 + Math.floor(Math.random() * (this.cols - 6));
                const y = 3 + Math.floor(Math.random() * (this.rows - 6));
                const plant = i % 3 !== 0;
                const cells = plant
                    ? [{ dx: 0, dy: 0, t: MOUTH }, { dx: 1, dy: 0, t: PROD }, { dx: -1, dy: 0, t: PROD }]
                    : [{ dx: 0, dy: 0, t: MOUTH }, { dx: 0, dy: 1, t: MOVE }, { dx: 0, dy: -1, t: KILL }];
                this.spawn(x, y, cells, 0);
            }
            // sprinkle food
            for (let i = 0; i < this.cols * this.rows * 0.02; i++) {
                const k = Math.floor(Math.random() * this.cols * this.rows);
                if (!this.occ[k]) this.food[k] = 400 + Math.random() * 400;
            }
        }

        seedFew(n) {
            for (let i = 0; i < n; i++) {
                const x = 3 + Math.floor(Math.random() * (this.cols - 6));
                const y = 3 + Math.floor(Math.random() * (this.rows - 6));
                this.spawn(x, y, [{ dx: 0, dy: 0, t: MOUTH }, { dx: 1, dy: 0, t: PROD }, { dx: -1, dy: 0, t: PROD }], 0);
            }
        }

        fits(x, y, cells, selfId) {
            for (const c of cells) {
                const cx = x + c.dx, cy = y + c.dy;
                if (!this.inb(cx, cy)) return false;
                const o = this.occ[this.idx(cx, cy)];
                if (o && o !== selfId) return false;
            }
            return true;
        }

        spawn(x, y, cells, gen) {
            const id = this.nextId++;
            if (!this.fits(x, y, cells, id)) return null;
            const org = {
                id, x, y, cells, gen,
                energy: 0, age: 0,
                dir: Math.floor(Math.random() * 4),
                mover: cells.some(c => c.t === MOVE),
                lifespan: cells.length * (this.ambient ? 120 : 150) + Math.floor(Math.random() * 80)
            };
            this.place(org);
            this.orgs.set(id, org);
            if (gen > this.maxGen) this.maxGen = gen;
            return org;
        }

        place(org) {
            for (const c of org.cells) {
                const k = this.idx(org.x + c.dx, org.y + c.dy);
                this.occ[k] = org.id; this.cellType[k] = c.t;
                if (this.food[k]) { this.food[k] = 0; org.energy += 1; }
            }
        }
        unplace(org) {
            for (const c of org.cells) {
                const k = this.idx(org.x + c.dx, org.y + c.dy);
                if (this.occ[k] === org.id) { this.occ[k] = 0; this.cellType[k] = -1; }
            }
        }

        kill(org) {
            if (!this.orgs.has(org.id)) return;
            this.unplace(org);
            for (const c of org.cells) {
                const k = this.idx(org.x + c.dx, org.y + c.dy);
                if (!this.occ[k]) this.food[k] = 500 + Math.random() * 300;
            }
            this.orgs.delete(org.id);
        }

        mutate(cells) {
            const out = cells.map(c => ({ ...c }));
            const r = Math.random();
            if (r < 0.45 && out.length < 9) {
                // add a cell next to an existing one
                for (let tries = 0; tries < 8; tries++) {
                    const base = out[Math.floor(Math.random() * out.length)];
                    const [nx, ny] = NEIGH[Math.floor(Math.random() * 4)];
                    const dx = base.dx + nx, dy = base.dy + ny;
                    if (!out.some(c => c.dx === dx && c.dy === dy)) {
                        out.push({ dx, dy, t: Math.floor(Math.random() * 5) });
                        break;
                    }
                }
            } else if (r < 0.7 && out.length > 2) {
                out.splice(1 + Math.floor(Math.random() * (out.length - 1)), 1);
            } else {
                const c = out[Math.floor(Math.random() * out.length)];
                c.t = Math.floor(Math.random() * 5);
            }
            return out;
        }

        senseFood(org) {
            // lifetime "learning": look for the nearest food within a radius
            const R = 6;
            let best = null, bd = 1e9;
            for (let dy = -R; dy <= R; dy++) {
                const y = org.y + dy; if (y < 0 || y >= this.rows) continue;
                for (let dx = -R; dx <= R; dx++) {
                    const x = org.x + dx; if (x < 0 || x >= this.cols) continue;
                    if (this.food[this.idx(x, y)]) {
                        const d = Math.abs(dx) + Math.abs(dy);
                        if (d < bd) { bd = d; best = [dx, dy]; }
                    }
                }
            }
            if (!best) return -1;
            const [dx, dy] = best;
            if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 1 : 3;
            return dy > 0 ? 2 : 0;
        }

        step() {
            this.tickCount++;
            const prodRate = this.ambient ? 0.03 : 0.045;

            // food decay
            const f = this.food;
            for (let k = 0; k < f.length; k++) if (f[k]) f[k]--;

            for (const org of Array.from(this.orgs.values())) {
                if (!this.orgs.has(org.id)) continue;
                org.age++;
                if (org.age > org.lifespan) { this.kill(org); continue; }

                let dead = false;
                for (const c of org.cells) {
                    const cx = org.x + c.dx, cy = org.y + c.dy;
                    if (c.t === PROD && !org.mover && Math.random() < prodRate) {
                        const [nx, ny] = NEIGH[Math.floor(Math.random() * 4)];
                        const fx = cx + nx, fy = cy + ny;
                        if (this.inb(fx, fy)) {
                            const k = this.idx(fx, fy);
                            if (!this.occ[k] && !this.food[k]) this.food[k] = 350 + Math.random() * 300;
                        }
                    } else if (c.t === MOUTH) {
                        for (const [nx, ny] of NEIGH8) {
                            const fx = cx + nx, fy = cy + ny;
                            if (!this.inb(fx, fy)) continue;
                            const k = this.idx(fx, fy);
                            if (this.food[k]) { this.food[k] = 0; org.energy++; }
                        }
                    } else if (c.t === KILL) {
                        for (const [nx, ny] of NEIGH) {
                            const fx = cx + nx, fy = cy + ny;
                            if (!this.inb(fx, fy)) continue;
                            const k = this.idx(fx, fy);
                            const o = this.occ[k];
                            if (o && o !== org.id && this.cellType[k] !== ARMOR) {
                                const victim = this.orgs.get(o);
                                if (victim) this.kill(victim);
                            }
                        }
                    }
                }
                if (dead) continue;

                // movement
                if (org.mover) {
                    if (this.learning && this.tickCount % 3 === 0) {
                        const d = this.senseFood(org);
                        if (d >= 0) org.dir = d;
                    } else if (Math.random() < 0.06) {
                        org.dir = Math.floor(Math.random() * 4);
                    }
                    const [mx, my] = DIRS[org.dir];
                    this.unplace(org);
                    if (this.fits(org.x + mx, org.y + my, org.cells, org.id)) {
                        org.x += mx; org.y += my;
                    } else {
                        org.dir = Math.floor(Math.random() * 4);
                    }
                    this.place(org);
                }

                // reproduction
                if (org.energy >= org.cells.length && this.orgs.size < this.maxOrgs) {
                    org.energy = 0;
                    const anatomy = Math.random() < 0.35 ? this.mutate(org.cells) : org.cells.map(c => ({ ...c }));
                    const span = 3 + Math.max(...anatomy.map(c => Math.max(Math.abs(c.dx), Math.abs(c.dy)))) * 2;
                    const [ox, oy] = DIRS[Math.floor(Math.random() * 4)];
                    const jitter = Math.floor(Math.random() * 3) - 1;
                    this.spawn(org.x + ox * span + (oy ? jitter : 0), org.y + oy * span + (ox ? jitter : 0), anatomy, org.gen + 1);
                }
            }

            if (this.orgs.size === 0) this.seed();
            else if (this.orgs.size < 6 && this.tickCount % 50 === 0) this.seedFew(4);
        }

        draw() {
            const ctx = this.ctx, s = this.cell;
            ctx.fillStyle = this.ambient ? '#09080d' : '#050407';
            ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

            // subtle grid in the lab
            if (!this.ambient && s >= 6) {
                ctx.fillStyle = 'rgba(255,255,255,0.025)';
                for (let x = 0; x < this.cols; x += 4) ctx.fillRect(x * s, 0, 1, this.canvas.height);
                for (let y = 0; y < this.rows; y += 4) ctx.fillRect(0, y * s, this.canvas.width, 1);
            }

            ctx.fillStyle = FOOD_COLOR;
            const f = this.food, cols = this.cols;
            for (let k = 0; k < f.length; k++) {
                if (f[k]) ctx.fillRect((k % cols) * s + 1, Math.floor(k / cols) * s + 1, s - 2, s - 2);
            }
            for (const org of this.orgs.values()) {
                for (const c of org.cells) {
                    ctx.fillStyle = COLORS[c.t];
                    ctx.fillRect((org.x + c.dx) * s, (org.y + c.dy) * s, s - 1, s - 1);
                }
            }
        }

        stats() {
            let food = 0;
            for (let k = 0; k < this.food.length; k++) if (this.food[k]) food++;
            return { pop: this.orgs.size, food, gen: this.maxGen, tick: this.tickCount };
        }

        start() {
            if (this.running) return;
            this.running = true;
            let last = performance.now();
            const loop = (now) => {
                if (!this.running) return;
                const dt = now - last; last = now;
                if (this.visible && document.visibilityState === 'visible') {
                    this._acc += dt;
                    const interval = this.ambient ? 110 : 70;
                    let steps = 0;
                    while (this._acc >= interval && steps < 4) {
                        for (let i = 0; i < this.speed; i++) this.step();
                        this._acc -= interval; steps++;
                    }
                    if (this._acc > interval * 4) this._acc = 0;
                    if (steps) {
                        this.draw();
                        if (this.onStats && this.tickCount % 2 === 0) this.onStats(this.stats());
                    }
                }
                this._raf = requestAnimationFrame(loop);
            };
            this.draw();
            this._raf = requestAnimationFrame(loop);
        }

        stop() { this.running = false; cancelAnimationFrame(this._raf); }
    }

    window.LifeSim = LifeSim;
})();
