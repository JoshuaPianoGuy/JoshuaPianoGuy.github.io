/* =========================================================
   script.js — boot screen, pixel sprites, generative album
   sleeves, poster maker demo, sims, achievements
   ========================================================= */
(function () {
    'use strict';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const store = {
        get(k, s = localStorage) { try { return s.getItem(k); } catch (e) { return null; } },
        set(k, v, s = localStorage) { try { s.setItem(k, v); } catch (e) { /* storage unavailable */ } }
    };
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

    /* ---------------- seeded rng ---------------- */
    function rng(seed) {
        let a = seed * 2654435761 >>> 0;
        return function () {
            a |= 0; a = a + 0x6D2B79F5 | 0;
            let t = Math.imul(a ^ a >>> 15, 1 | a);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }

    /* =====================================================
       ACHIEVEMENTS / TOASTS
       ===================================================== */
    const unlocked = new Set();
    function achieve(key, title, icon = '★') {
        if (unlocked.has(key)) return;
        unlocked.add(key);
        const t = document.createElement('div');
        t.className = 'toast';
        t.innerHTML = `<span class="ach-icon">${icon}</span><div><b>ACHIEVEMENT UNLOCKED</b><span>${title}</span></div>`;
        $('#toasts').appendChild(t);
        setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 350); }, 3200);
    }

    /* =====================================================
       PIXEL SPRITES
       ===================================================== */
    const SPRITES = {
        avatar: {
            pal: { k: '#2a2238', h: '#4a3f6b', s: '#d39b74', w: '#ebe5d6', m: '#8a3b3b', g: '#b9c4d0', r: '#e3263b', d: '#1c1b24', e: '#120f19' },
            px: [
                '....gggggggg....',
                '...g.hkkkkkk.g..',
                '..g.hkkkkkkkk.g.',
                '..gkhkkkkkkkkkg.',
                '.rrkkkkkkkkkkkrr',
                '.rrkkkkkkkksssrr',
                '.rrkkkkkkkssesrr',
                '.rrkkkkkkssssssr',
                '...kkkkksssssss.',
                '...kkk.sssmmsss.',
                '....k...sssssss.',
                '.........ss.ss..',
                '....ddddddddddd.',
                '...ddddddwwwdddd',
                '..dddddddwrwdddd',
                '..ddddddddwddddd'
            ]
        },
        mail: { pal: { w: '#ebe5d6', k: '#e3263b' }, px: ['wwwwwwwww', 'wkwwwwwkw', 'wwkwwwkww', 'wwwkwkwww', 'wwwwkwwww', 'wwwwwwwww'] },
        floppy: { pal: { b: '#8b6cff', w: '#ebe5d6', k: '#120f19', g: '#5ef1ff' }, px: ['bbbbbbb.', 'bwwwwbkb', 'bwwwwbkb', 'bbbbbbbb', 'bggggggb', 'bgkkkkgb', 'bggggggb', 'bbbbbbbb'] },
        link: { pal: { c: '#5ef1ff' }, px: ['...cc...', '..c..c..', '..c..c..', '...cccc.', '.cccc...', '..c..c..', '..c..c..', '...cc...'] },
        scroll: { pal: { p: '#8a5a2b', y: '#f3dfa8', a: '#8a7a5a' }, px: ['.pppppp.', 'pyyyyyyp', '.yaaaay.', '.yyyyyy.', '.yaaay..', '.yyyyyy.', 'pyyyyyyp', '.pppppp.'] },
        sword: { pal: { w: '#e8eef5', g: '#9aa6b4', y: '#ffd34e', b: '#8a5a2b' }, px: ['.........w', '........wg', '.......wg.', '......wg..', '.....wg...', '..y.wg....', '...yg.....', '...by.....', '..b..y....', '.b........'] },
        potion: { pal: { w: '#e8eef5', p: '#ff5fa8', h: '#ffffff', c: '#8a5a2b' }, px: ['...cc...', '...ww...', '...ww...', '..wppw..', '.wppppw.', 'wphppppw', 'wppppppw', 'wppppppw', '.wppppw.', '..wwww..'] },
        shield: { pal: { g: '#9aa6b4', r: '#e3263b', w: '#ebe5d6' }, px: ['gggggggg', 'grrrwwwg', 'grrrwwwg', 'grrrwwwg', 'gwwwrrrg', '.gwwrrg.', '..gwrg..', '...gg...'] },
        key: { pal: { y: '#ffd34e' }, px: ['.yyy......', 'y...y.....', 'y...yyyyyy', 'y...y..y.y', '.yyy......'] },
        heart: { pal: { r: '#e3263b', w: '#ffb3c0' }, px: ['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'] }
    };
    function drawSprite(canvas) {
        const sp = SPRITES[canvas.dataset.sprite]; if (!sp) return;
        const scale = +canvas.dataset.scale || 3;
        const w = Math.max(...sp.px.map(r => r.length)), h = sp.px.length;
        canvas.width = w * scale; canvas.height = h * scale;
        const ctx = canvas.getContext('2d');
        sp.px.forEach((row, y) => [...row].forEach((ch, x) => {
            const col = sp.pal[ch]; if (!col) return;
            ctx.fillStyle = col; ctx.fillRect(x * scale, y * scale, scale, scale);
        }));
    }
    $$('canvas.sprite').forEach(drawSprite);

    /* =====================================================
       GENERATIVE ALBUM SLEEVES
       Original artwork, each loosely nodding to a band's
       general mood: stark monochrome, warm retro, acid
       neon, foggy dreamscape, plus pixel and ALife sleeves.
       ===================================================== */
    function grain(ctx, W, H, amt, mono = true) {
        const img = ctx.getImageData(0, 0, W, H), d = img.data;
        for (let i = 0; i < d.length; i += 4) {
            const n = (Math.random() - 0.5) * amt;
            if (mono) { d[i] += n; d[i + 1] += n; d[i + 2] += n; }
            else { d[i] += n; d[i + 1] += (Math.random() - .5) * amt; d[i + 2] += (Math.random() - .5) * amt; }
        }
        ctx.putImageData(img, 0, 0);
    }
    function vignette(ctx, W, H, a = .55) {
        const g = ctx.createRadialGradient(W / 2, H / 2, W * .25, W / 2, H / 2, W * .75);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    function spaced(ctx, text, x, y, sp) {
        let cx = x;
        for (const ch of text) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + sp; }
        return cx - x;
    }

    const SLEEVES = {
        // stark monochrome, marching procession, red slash
        parade(ctx, W, H, r, title) {
            ctx.fillStyle = '#0b0b0b'; ctx.fillRect(0, 0, W, H);
            ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.32);
            ctx.fillStyle = '#c4162a'; ctx.fillRect(-W, -40, W * 2, 70);
            ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-W, 10, W * 2, 6);
            ctx.restore();
            const horizon = H * 0.58;
            for (let row = 0; row < 6; row++) {
                const depth = row / 5;
                const y = horizon + row * row * 9 + row * 10;
                const n = 22 - row * 2;
                const fw = 3 + depth * 7, fh = 18 + depth * 46;
                for (let i = 0; i < n; i++) {
                    const x = (i + (row % 2) * .5) * (W / n) + (r() - .5) * 6;
                    ctx.fillStyle = `rgba(235,229,214,${0.25 + depth * .7})`;
                    ctx.fillRect(x, y - fh, fw, fh);
                    ctx.fillRect(x - fw * .15, y - fh - fw * 1.1, fw * 1.3, fw * 1.1);
                    if (r() < .25) { ctx.fillRect(x + fw, y - fh - fw * 2.5, 1.5, fh * .8); }
                }
            }
            ctx.fillStyle = '#ebe5d6';
            ctx.font = '72px "Archivo Black", Impact, sans-serif';
            ctx.save(); ctx.translate(36, 108); ctx.transform(1, 0, -0.08, 1, 0, 0);
            ctx.fillText(title, 0, 0); ctx.restore();
            ctx.font = '22px "VT323", monospace'; ctx.fillStyle = '#c4162a';
            spaced(ctx, 'THE QUEST LOG  ·  VOL. 02', 40, 140, 3);
            ctx.strokeStyle = 'rgba(235,229,214,.18)';
            for (let i = 0; i < 26; i++) { ctx.beginPath(); const x = r() * W; ctx.moveTo(x, 0); ctx.lineTo(x + (r() - .5) * 30, H); ctx.lineWidth = r() * 1.2; ctx.stroke(); }
            vignette(ctx, W, H, .7); grain(ctx, W, H, 70);
        },

        // warm retro colour fields, halftone, lowercase type
        strokes(ctx, W, H, r, title) {
            ctx.fillStyle = '#eadfc6'; ctx.fillRect(0, 0, W, H);
            const cols = ['#d9a12b', '#c4432b', '#2f6f73', '#1c1c1c'];
            cols.forEach((c, i) => {
                ctx.fillStyle = c; ctx.beginPath();
                const y0 = 120 + i * 85, amp = 18 + r() * 20, ph = r() * 6;
                ctx.moveTo(-10, y0);
                for (let x = 0; x <= W + 10; x += 10) ctx.lineTo(x, y0 + Math.sin(x / 90 + ph) * amp + x * .12);
                for (let x = W + 10; x >= -10; x -= 10) ctx.lineTo(x, y0 + 62 + Math.sin(x / 70 + ph) * amp * .6 + x * .12);
                ctx.closePath(); ctx.fill();
            });
            ctx.fillStyle = '#1c1c1c'; ctx.beginPath(); ctx.arc(W * .74, H * .2, 70, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#eadfc6'; ctx.beginPath(); ctx.arc(W * .74 + 18, H * .2 - 14, 18, 0, Math.PI * 2); ctx.fill();
            for (let y = 0; y < H; y += 12) for (let x = 0; x < W; x += 12) {
                const rad = (x / W) * 3.2 * (y / H);
                if (rad > .3) { ctx.fillStyle = 'rgba(28,28,28,.35)'; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill(); }
            }
            ctx.fillStyle = '#eadfc6'; ctx.fillRect(0, H - 92, W, 92);
            ctx.fillStyle = '#1c1c1c'; ctx.font = '700 54px "Space Grotesk", Helvetica, sans-serif';
            ctx.fillText(title, 32, H - 32);
            ctx.font = '700 20px "Space Grotesk", sans-serif'; ctx.fillText('jd', W - 56, H - 36);
            const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,190,90,.12)'); g.addColorStop(1, 'rgba(90,40,0,.18)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
            grain(ctx, W, H, 34, false);
        },

        // acid neon blur, scratches, stretched serif
        fontaines(ctx, W, H, r, title) {
            const g = ctx.createLinearGradient(0, 0, W, H);
            g.addColorStop(0, '#b8ff3c'); g.addColorStop(.55, '#ff5fa8'); g.addColorStop(1, '#2a0a2a');
            ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
            ctx.filter = 'blur(38px)';
            [['#ffffff', .35], ['#ff2d8a', .6], ['#d6ff00', .5], ['#3b0a4a', .7]].forEach(([c, a]) => {
                ctx.globalAlpha = a; ctx.fillStyle = c;
                ctx.beginPath(); ctx.arc(r() * W, r() * H, 80 + r() * 140, 0, Math.PI * 2); ctx.fill();
            });
            ctx.filter = 'none'; ctx.globalAlpha = 1;
            ctx.strokeStyle = 'rgba(255,255,255,.55)';
            for (let i = 0; i < 40; i++) {
                ctx.lineWidth = r() * 1.5; ctx.beginPath();
                const x = r() * W, y = r() * H; ctx.moveTo(x, y); ctx.lineTo(x + (r() - .5) * 160, y + (r() - .5) * 40); ctx.stroke();
            }
            ctx.save(); ctx.translate(W / 2, H * .56); ctx.scale(1, 1.7);
            ctx.textAlign = 'center'; ctx.font = 'italic 700 104px Georgia, "Times New Roman", serif';
            ctx.fillStyle = '#b8ff3c'; ctx.fillText(title, 6, 4);
            ctx.fillStyle = '#120612'; ctx.fillText(title, 0, 0);
            ctx.restore();
            ctx.font = '22px "VT323", monospace'; ctx.fillStyle = '#120612'; ctx.textAlign = 'left';
            spaced(ctx, 'TAXONOMY / SIX LEVELS / ONE MODEL', 30, H - 30, 2);
            grain(ctx, W, H, 60, false);
        },

        // smudged gothic dreamscape: blurred painted blooms, smeared, scrawled title
        cure(ctx, W, H, r, title) {
            const g = ctx.createLinearGradient(0, 0, W, H);
            g.addColorStop(0, '#141833'); g.addColorStop(.6, '#22122b'); g.addColorStop(1, '#0a0a12');
            ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
            ctx.filter = 'blur(6px)';
            const cols = ['#7a1030', '#3b4f8a', '#b04a6a', '#d9cbb3', '#5a2a5e'];
            for (let f = 0; f < 9; f++) {
                const cx = r() * W, cy = H * .3 + r() * H * .65, rad = 20 + r() * 55, petals = 5 + Math.floor(r() * 4);
                const col = cols[Math.floor(r() * cols.length)];
                ctx.globalAlpha = .45 + r() * .35; ctx.fillStyle = col;
                for (let p = 0; p < petals; p++) {
                    const a = p / petals * Math.PI * 2 + r() * .4;
                    ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * rad * .6, cy + Math.sin(a) * rad * .6, rad * .55, rad * .28, a, 0, Math.PI * 2); ctx.fill();
                }
                ctx.fillStyle = '#0a0a12'; ctx.beginPath(); ctx.arc(cx, cy, rad * .18, 0, Math.PI * 2); ctx.fill();
            }
            ctx.filter = 'none';
            // brush strokes
            for (let i = 0; i < 60; i++) {
                ctx.globalAlpha = .08 + r() * .15; ctx.strokeStyle = cols[Math.floor(r() * cols.length)];
                ctx.lineWidth = 4 + r() * 18; ctx.lineCap = 'round'; ctx.beginPath();
                const x = r() * W, y = r() * H; ctx.moveTo(x, y);
                ctx.quadraticCurveTo(x + (r() - .5) * 160, y + (r() - .5) * 60, x + (r() - .5) * 260, y + (r() - .5) * 90); ctx.stroke();
            }
            // horizontal smear
            ctx.globalAlpha = .12;
            for (let i = 1; i <= 6; i++) ctx.drawImage(ctx.canvas, i * 7, 0);
            ctx.globalAlpha = 1;
            // scrawled title
            ctx.font = 'italic 46px Georgia, "Times New Roman", serif';
            let x = 34; const y = 92;
            for (const ch of title) {
                ctx.save(); ctx.translate(x, y + (r() - .5) * 10); ctx.rotate((r() - .5) * .22);
                ctx.fillStyle = '#7a1030'; ctx.fillText(ch, 3, 3);
                ctx.fillStyle = '#efe4d0'; ctx.fillText(ch, 0, 0);
                ctx.restore(); x += ctx.measureText(ch).width + 1 + r() * 3;
            }
            vignette(ctx, W, H, .65); grain(ctx, W, H, 50);
        },

        // duotone-tinted "film still" of a hotel facade, small tracked type
        smiths(ctx, W, H, r, title) {
            // greyscale scene first
            const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#d8d8d8'); sky.addColorStop(1, '#8a8a8a');
            ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
            ctx.filter = 'blur(30px)'; ctx.fillStyle = '#f4f4f4'; ctx.beginPath(); ctx.arc(W * .2, H * .2, 120, 0, Math.PI * 2); ctx.fill(); ctx.filter = 'none';
            const bx = W * .22, bw = W * .62, top = H * .2;
            ctx.fillStyle = '#3a3a3a'; ctx.fillRect(bx, top, bw, H - top);
            ctx.fillStyle = '#262626'; ctx.fillRect(bx + bw, top + 30, 26, H);
            ctx.fillStyle = '#4a4a4a'; ctx.fillRect(bx - 10, top - 14, bw + 20, 16);
            const cols = 6, rows = 9, ww = bw / cols, wh = (H - top - 90) / rows;
            for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
                const lit = r() < .3;
                ctx.fillStyle = lit ? '#efefef' : (r() < .5 ? '#151515' : '#202020');
                ctx.fillRect(bx + i * ww + ww * .2, top + 20 + j * wh + wh * .18, ww * .6, wh * .62);
                if (lit && r() < .5) { ctx.fillStyle = '#9a9a9a'; ctx.fillRect(bx + i * ww + ww * .2, top + 20 + j * wh + wh * .18, ww * .28, wh * .62); }
            }
            ctx.fillStyle = '#111'; ctx.fillRect(bx + bw * .38, H - 70, bw * .24, 70);
            ctx.fillStyle = '#dcdcdc'; ctx.fillRect(bx + bw * .3, H - 92, bw * .4, 16);
            ctx.font = '700 13px "Space Grotesk", sans-serif'; ctx.fillStyle = '#222'; ctx.textAlign = 'center';
            ctx.fillText('H O T E L', bx + bw * .5, H - 79); ctx.textAlign = 'left';
            grain(ctx, W, H, 40);
            // duotone map: luminance -> deep teal .. pale mint
            const img = ctx.getImageData(0, 0, W, H), d = img.data;
            const lo = [16, 46, 52], hi = [176, 222, 205];
            for (let i = 0; i < d.length; i += 4) {
                const l = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255;
                d[i] = lo[0] + (hi[0] - lo[0]) * l; d[i + 1] = lo[1] + (hi[1] - lo[1]) * l; d[i + 2] = lo[2] + (hi[2] - lo[2]) * l;
            }
            ctx.putImageData(img, 0, 0);
            ctx.fillStyle = '#f2ece0'; ctx.font = '700 22px "Space Grotesk", Helvetica, sans-serif';
            spaced(ctx, 'THE QUEST LOG', 28, 44, 3);
            ctx.font = '400 22px "Space Grotesk", Helvetica, sans-serif';
            spaced(ctx, title, 28, 72, 3);
        },

        // pixel landscape with a real abelian sandpile as the sun
        pixel(ctx, W, H, r, title) {
            const p = 15;
            const bands = ['#1b1035', '#2a1450', '#45196a', '#6b1d78', '#a32a76', '#e0466d', '#ff7a5c'];
            const rows = Math.ceil(H / p);
            for (let y = 0; y < rows; y++) {
                const t = y / rows * (bands.length - 1);
                const i = Math.floor(t), frac = t - i;
                for (let x = 0; x < W / p; x++) {
                    const dither = ((x + y) % 2 === 0 ? .25 : .75);
                    ctx.fillStyle = bands[Math.min(bands.length - 1, frac > dither ? i + 1 : i)];
                    ctx.fillRect(x * p, y * p, p, p);
                }
            }
            for (let i = 0; i < 40; i++) { ctx.fillStyle = r() < .3 ? '#5ef1ff' : '#ebe5d6'; ctx.fillRect(Math.floor(r() * 40) * p, Math.floor(r() * 14) * p, p / 3, p / 3); }
            // sandpile
            const N = 49, grid = new Int32Array(N * N); grid[(N >> 1) * N + (N >> 1)] = 4000;
            let changed = true;
            while (changed) {
                changed = false;
                for (let i = 0; i < N * N; i++) if (grid[i] >= 4) {
                    const q = grid[i] >> 2; grid[i] -= q * 4; changed = true;
                    const x = i % N, y = (i / N) | 0;
                    if (x > 0) grid[i - 1] += q; if (x < N - 1) grid[i + 1] += q;
                    if (y > 0) grid[i - N] += q; if (y < N - 1) grid[i + N] += q;
                }
            }
            const sc = 6, ox = (W - N * sc) / 2, oy = H * .1;
            const pc = [null, '#5ef1ff', '#ff5fa8', '#ffd34e'];
            for (let i = 0; i < N * N; i++) if (grid[i]) { ctx.fillStyle = pc[grid[i]]; ctx.fillRect(ox + (i % N) * sc, oy + ((i / N) | 0) * sc, sc, sc); }
            const mtn = (base, rough, col) => {
                ctx.fillStyle = col; let h = base;
                for (let x = 0; x < W / p; x++) { h += Math.floor((r() - .5) * rough); h = Math.max(base - 6, Math.min(base + 4, h)); ctx.fillRect(x * p, H - h * p, p, h * p); }
            };
            mtn(13, 3, '#2a0f3a'); mtn(8, 2, '#140a1f');
            ctx.font = '64px "VT323", monospace';
            const tw = ctx.measureText(title).width + 24;
            ctx.fillStyle = '#000'; ctx.fillRect(24, H - 86, tw, 56);
            ctx.fillStyle = '#ebe5d6'; ctx.fillText(title, 36, H - 42);
            ctx.fillStyle = '#ff5fa8'; ctx.fillRect(24, H - 30, tw, 4);
        },

        // co-evolution: a receding board with a white and a black population facing off, fitness curves above
        gambit(ctx, W, H, r, title) {
            const sky = ctx.createLinearGradient(0, 0, 0, H);
            sky.addColorStop(0, '#12081f'); sky.addColorStop(.55, '#2a0f3a'); sky.addColorStop(1, '#09080d');
            ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
            // board in perspective
            const hz = H * .44, vx = W / 2, rows = 9;
            const yAt = t => hz + (H - hz) * t * t;
            for (let j = 0; j < rows; j++) {
                const t0 = j / rows, t1 = (j + 1) / rows, y0 = yAt(t0), y1 = yAt(t1);
                const w0 = W * (.15 + 1.3 * t0), w1 = W * (.15 + 1.3 * t1);
                for (let i = 0; i < 8; i++) {
                    ctx.fillStyle = (i + j) % 2 ? '#ebe5d6' : '#1a1324';
                    ctx.beginPath();
                    ctx.moveTo(vx - w0 / 2 + w0 * i / 8, y0); ctx.lineTo(vx - w0 / 2 + w0 * (i + 1) / 8, y0);
                    ctx.lineTo(vx - w1 / 2 + w1 * (i + 1) / 8, y1); ctx.lineTo(vx - w1 / 2 + w1 * i / 8, y1);
                    ctx.closePath(); ctx.fill();
                }
            }
            ctx.fillStyle = 'rgba(9,8,13,.35)'; ctx.fillRect(0, hz, W, H - hz);
            // pixel pawns: white population on the left, black on the right
            const PAWN = ['..xx..', '.xxxx.', '.xxxx.', '..xx..', '..xx..', '.xxxx.', 'xxxxxx', 'xxxxxx'];
            const pawn = (x, y, s, fill, edge) => {
                PAWN.forEach((row, py) => [...row].forEach((ch, px) => {
                    if (ch !== 'x') return;
                    ctx.fillStyle = edge; ctx.fillRect(x + px * s - 1, y + py * s - 1, s + 2, s + 2);
                }));
                PAWN.forEach((row, py) => [...row].forEach((ch, px) => {
                    if (ch !== 'x') return;
                    ctx.fillStyle = fill; ctx.fillRect(x + px * s, y + py * s, s, s);
                }));
            };
            for (let row = 0; row < 4; row++) {
                const t = .25 + row * .2, y = yAt(t), s = 2 + row * 1.6;
                for (let k = 0; k < 3 + row; k++) {
                    const off = (k + .5) * s * 9;
                    pawn(W * .18 - off * .6 + r() * 4, y - PAWN.length * s, s, '#ebe5d6', '#000');
                    pawn(W * .82 + off * .6 - s * 6 + r() * 4, y - PAWN.length * s, s, '#120f19', '#5ef1ff');
                }
            }
            // fitness curves: two lineages climbing together
            const curve = (col, ph, lift) => {
                ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath();
                for (let x = 0; x <= W; x += 6) {
                    const t = x / W, y = H * .4 - t * H * .2 - Math.sin(t * 18 + ph) * 8 * (1 - t) - lift + (r() - .5) * 3;
                    x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
                }
                ctx.stroke();
            };
            curve('#ff5fa8', 0, 0); curve('#5ef1ff', 1.7, 10);
            // title
            ctx.font = '78px "Archivo Black", Impact, sans-serif';
            ctx.fillStyle = '#e3263b'; ctx.fillText(title, 34, 98);
            ctx.fillStyle = '#ebe5d6'; ctx.fillText(title, 30, 94);
            ctx.font = '24px "VT323", monospace'; ctx.fillStyle = '#5ef1ff';
            spaced(ctx, 'WHITE VS BLACK  ·  GEN 540+', 34, 126, 3);
            vignette(ctx, W, H, .6); grain(ctx, W, H, 40);
        },

        /* ---- poster-maker covers: original, mood-only ---- */

        // golden-hour sun cut by stripes, sinking behind a flat-topped mountain, sea below
        dusk(ctx, W, H, r, title) {
            const sky = ctx.createLinearGradient(0, 0, 0, H * .62);
            sky.addColorStop(0, '#1d1240'); sky.addColorStop(.45, '#7a2a6a'); sky.addColorStop(.8, '#ff7a5c'); sky.addColorStop(1, '#ffc27a');
            ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
            // sun with venetian cut-outs
            const cx = W * .5, cy = H * .5, R = W * .3;
            const sun = ctx.createLinearGradient(0, cy - R, 0, cy + R);
            sun.addColorStop(0, '#ffe08a'); sun.addColorStop(1, '#ff4f7a');
            ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
            ctx.fillStyle = sun; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
            for (let k = 0; k < 6; k++) { const y = cy - R * .55 + k * k * 2.6 + k * 9; ctx.clearRect(cx - R, y, R * 2, 2 + k * 1.5); }
            ctx.restore();
            ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
            // mountain with a flat top
            const base = H * .62;
            ctx.fillStyle = '#1a0f2e'; ctx.beginPath(); ctx.moveTo(0, base);
            ctx.lineTo(W * .08, base - 40); ctx.lineTo(W * .2, base - 120); ctx.lineTo(W * .32, base - 150);
            ctx.lineTo(W * .68, base - 156); ctx.lineTo(W * .74, base - 132); ctx.lineTo(W * .86, base - 90); ctx.lineTo(W, base - 70); ctx.lineTo(W, base);
            ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#12091f'; ctx.beginPath(); ctx.moveTo(W * .7, base); ctx.lineTo(W * .82, base - 60); ctx.lineTo(W * .9, base - 72); ctx.lineTo(W, base - 30); ctx.lineTo(W, base); ctx.fill();
            // sea with broken reflections
            const sea = ctx.createLinearGradient(0, base, 0, H); sea.addColorStop(0, '#2a1450'); sea.addColorStop(1, '#09080d');
            ctx.fillStyle = sea; ctx.fillRect(0, base, W, H - base);
            for (let y = base + 6; y < H; y += 7) {
                const d = (y - base) / (H - base), w = R * (1.1 - d * .6) * (.6 + r() * .5);
                ctx.fillStyle = `rgba(255,${150 + r() * 60 | 0},120,${.55 - d * .45})`;
                ctx.fillRect(cx - w / 2 + (r() - .5) * 30, y, w, 2 + d * 2);
            }
            ctx.fillStyle = '#ffe9c9'; ctx.font = 'italic 54px Georgia, "Times New Roman", serif';
            ctx.fillText(title, 34, 84);
            grain(ctx, W, H, 42, false);
        },

        // VHS static: tv glow, colour-split title, tracking bars
        tape(ctx, W, H, r, title) {
            ctx.fillStyle = '#060a1a'; ctx.fillRect(0, 0, W, H);
            const glow = ctx.createRadialGradient(W / 2, H * .48, 20, W / 2, H * .48, W * .62);
            glow.addColorStop(0, 'rgba(94,241,255,.55)'); glow.addColorStop(.5, 'rgba(139,108,255,.22)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
            // snow
            const img = ctx.getImageData(0, 0, W, H), d = img.data;
            for (let i = 0; i < d.length; i += 4) { const n = r() < .5 ? r() * 70 : 0; d[i] += n * .6; d[i + 1] += n * .8; d[i + 2] += n; }
            ctx.putImageData(img, 0, 0);
            // tracking bars
            for (let k = 0; k < 5; k++) {
                const y = r() * H, h = 4 + r() * 18;
                ctx.drawImage(ctx.canvas, 0, y, W, h, (r() - .5) * 60, y, W, h);
                ctx.fillStyle = `rgba(255,255,255,${.05 + r() * .12})`; ctx.fillRect(0, y, W, h * .3);
            }
            // title, rgb split
            ctx.font = '96px "VT323", monospace'; ctx.textAlign = 'center';
            const tw = ctx.measureText(title).width; if (tw > W - 70) ctx.font = `${Math.floor(96 * (W - 70) / tw)}px "VT323", monospace`;
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = '#ff2d55'; ctx.fillText(title, W / 2 - 5, H * .53);
            ctx.fillStyle = '#2dff9a'; ctx.fillText(title, W / 2, H * .53 + 2);
            ctx.fillStyle = '#3d6bff'; ctx.fillText(title, W / 2 + 5, H * .53);
            ctx.globalCompositeOperation = 'source-over'; ctx.textAlign = 'left';
            ctx.font = '30px "VT323", monospace'; ctx.fillStyle = '#ebe5d6';
            ctx.fillText('PLAY ▶', 34, 56); ctx.fillText('SP  0:00:00', W - 220, H - 34);
            for (let y = 0; y < H; y += 3) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, y, W, 1); }
            vignette(ctx, W, H, .75);
        },

        // late-night city through a rainy window: bokeh, streaks, handwritten caption
        bokeh(ctx, W, H, r, title) {
            const g = ctx.createLinearGradient(0, 0, 0, H);
            g.addColorStop(0, '#0b0d1e'); g.addColorStop(1, '#22101e');
            ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
            const cols = ['#ffb347', '#ff5fa8', '#5ef1ff', '#ffe08a', '#e3263b'];
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 70; i++) {
                const x = r() * W, y = H * .25 + r() * H * .7, rad = 8 + r() * 46, c = cols[Math.floor(r() * cols.length)];
                const b = ctx.createRadialGradient(x, y, rad * .2, x, y, rad);
                b.addColorStop(0, c + '66'); b.addColorStop(.85, c + '33'); b.addColorStop(1, c + '00');
                ctx.fillStyle = b; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
            }
            ctx.globalCompositeOperation = 'source-over';
            // rain on the glass
            for (let i = 0; i < 140; i++) {
                const x = r() * W, y = r() * H, len = 6 + r() * 30;
                ctx.strokeStyle = `rgba(235,229,214,${.08 + r() * .2})`; ctx.lineWidth = 1 + r();
                ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - .5) * 3, y + len); ctx.stroke();
                if (r() < .3) { ctx.fillStyle = 'rgba(235,229,214,.25)'; ctx.beginPath(); ctx.arc(x, y + len, 2 + r() * 2, 0, Math.PI * 2); ctx.fill(); }
            }
            // caption
            ctx.font = 'italic 42px Georgia, "Times New Roman", serif';
            let x = 36;
            for (const ch of title) {
                ctx.save(); ctx.translate(x, 92 + (r() - .5) * 6); ctx.rotate((r() - .5) * .12);
                ctx.fillStyle = '#efe4d0'; ctx.fillText(ch, 0, 0); ctx.restore();
                x += ctx.measureText(ch).width + .5;
            }
            vignette(ctx, W, H, .6); grain(ctx, W, H, 46);
        },

        // fitness-landscape slice: 47x47 viridis heatmap, contours, evolution vs learning trajectories, lift inset
        landscape(ctx, W, H, r, title) {
            const N = 47;
            const vir = [[68, 1, 84], [72, 40, 120], [62, 74, 137], [49, 104, 142], [38, 130, 142], [31, 158, 137], [53, 183, 121], [109, 205, 89], [180, 222, 44], [253, 231, 37]];
            const cmap = (t, stops) => { t = Math.max(0, Math.min(.9999, t)) * (stops.length - 1); const i = Math.floor(t), f = t - i, a = stops[i], b = stops[i + 1]; return `rgb(${a[0] + (b[0] - a[0]) * f | 0},${a[1] + (b[1] - a[1]) * f | 0},${a[2] + (b[2] - a[2]) * f | 0})`; };
            // procedural landscape: one broad ridge + a peak + ripple
            const peaks = [[.72, .3, .5, .2], [.55, .52, .35, .14], [.2, .8, -.25, .18], [.85, .75, .15, .1]];
            const field = (x, y) => {
                let v = .18 + .35 * (x * .6 + (1 - y) * .4);
                for (const [px, py, h, w] of peaks) v += h * Math.exp(-((x - px) ** 2 + (y - py) ** 2) / (2 * w * w));
                v += .04 * Math.sin(x * 13 + r() * .2) * Math.cos(y * 11);
                return v;
            };
            const grid = []; let mn = 1e9, mx = -1e9;
            for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = field(i / (N - 1), j / (N - 1)) + (r() - .5) * .03; grid.push(v); mn = Math.min(mn, v); mx = Math.max(mx, v); }
            const cs = W / N;
            for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
                ctx.fillStyle = cmap((grid[j * N + i] - mn) / (mx - mn), vir);
                ctx.fillRect(Math.floor(i * cs), Math.floor(j * cs), Math.ceil(cs), Math.ceil(cs));
            }
            // contour-ish iso lines
            ctx.fillStyle = 'rgba(255,255,255,.18)';
            for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
                const a = (grid[j * N + i] - mn) / (mx - mn), b = (grid[j * N + i + 1] - mn) / (mx - mn), c = (grid[(j + 1) * N + i] - mn) / (mx - mn);
                for (const lv of [.3, .5, .7, .85]) if ((a - lv) * (b - lv) < 0 || (a - lv) * (c - lv) < 0) ctx.fillRect((i + .5) * cs, (j + .5) * cs, 2, 2);
            }
            // axes ticks
            ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.setLineDash([2, 6]); ctx.stroke(); ctx.setLineDash([]);
            // trajectories: evolution (solid, slow, wanders) vs learning (dashed, climbs fast)
            const path = (pts, dash, col, w) => {
                ctx.save(); ctx.setLineDash(dash); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
                ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = w + 4; ctx.beginPath(); pts.forEach(([x, y], k) => k ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)); ctx.stroke();
                ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); ctx.restore();
            };
            const star = (x, y, R, col) => { ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? R * .45 : R; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.stroke(); };
            const evo = [[.22, .78], [.27, .74], [.3, .7], [.29, .64], [.34, .6], [.4, .58], [.44, .55], [.5, .53], [.55, .52]];
            const lrn = [[.22, .78], [.32, .66], [.44, .5], [.56, .4], [.66, .33], [.72, .3]];
            path(evo, [], '#ebe5d6', 4);
            path(lrn, [12, 8], '#ff5fa8', 5);
            ctx.fillStyle = '#ebe5d6'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(.22 * W, .78 * H, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            star(.55 * W, .52 * H, 13, '#ebe5d6'); star(.72 * W, .3 * H, 16, '#ff5fa8');
            // lift inset (red/blue diverging), bottom-right
            const iw = 150, ix = W - iw - 22, iy = H - iw - 22, n = 18, ic = iw / n;
            ctx.fillStyle = '#000'; ctx.fillRect(ix - 4, iy - 4, iw + 8, iw + 8);
            const div = [[33, 102, 172], [146, 197, 222], [247, 247, 247], [244, 165, 130], [178, 24, 43]];
            for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
                const v = .55 + .4 * Math.exp(-(((i / n) - .3) ** 2 + ((j / n) - .35) ** 2) / .05) - .35 * Math.exp(-(((i / n) - .75) ** 2 + ((j / n) - .55) ** 2) / .03) + (r() - .5) * .25;
                ctx.fillStyle = cmap(v, div); ctx.fillRect(ix + i * ic, iy + j * ic, Math.ceil(ic), Math.ceil(ic));
            }
            ctx.font = '20px "VT323", monospace'; ctx.fillStyle = '#ebe5d6'; ctx.fillText('LIFT', ix, iy - 10);
            // colour bar on the left edge
            for (let k = 0; k < 200; k++) { ctx.fillStyle = cmap(1 - k / 200, vir); ctx.fillRect(18, 230 + k, 10, 1); }
            ctx.font = '18px "VT323", monospace'; ctx.fillStyle = '#ebe5d6'; ctx.fillText('f(θ)', 12, 222);
            ctx.fillText('α →', W / 2 + 8, H - 12); ctx.save(); ctx.translate(W / 2 - 8, 132); ctx.rotate(-Math.PI / 2); ctx.fillText('β →', 0, 0); ctx.restore();
            // title
            ctx.font = '58px "VT323", monospace';
            const words = title.split(' '), lines = []; let line = '';
            for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > W - 100 && line) { lines.push(line); line = w; } else line = t; }
            lines.push(line);
            lines.forEach((ln, i) => {
                ctx.fillStyle = '#09080d'; ctx.fillRect(22, 22 + i * 60, ctx.measureText(ln).width + 26, 56);
                ctx.fillStyle = '#fde725'; ctx.fillText(ln, 35, 66 + i * 60);
            });
            ctx.font = '20px "VT323", monospace';
            const leg = '— evolution   - - learning   ★ final gen';
            ctx.fillStyle = '#09080d'; ctx.fillRect(22, 24 + lines.length * 60, ctx.measureText(leg).width + 18, 26);
            ctx.fillStyle = '#ebe5d6'; ctx.fillText(leg, 30, 43 + lines.length * 60);
            grain(ctx, W, H, 18);
        }
    };

    function drawSleeves() {
        $$('canvas[data-sleeve]').forEach(c => {
            const W = 600, H = 600; c.width = W; c.height = H;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            const fn = SLEEVES[c.dataset.sleeve];
            if (fn) fn(ctx, W, H, rng(+c.dataset.seed || 1), c.dataset.title || '');
            c.setAttribute('role', 'img');
            c.setAttribute('aria-label', `Original sleeve artwork: ${c.dataset.title}`);
        });
    }
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(drawSleeves);
    $$('.sleeve-card').forEach(c => c.addEventListener('mouseenter', () => achieve('crate', 'Crate Digger: pulled a record from its sleeve', '◉'), { once: true }));

    /* =====================================================
       POSTER MAKER DEMO
       Same layout as the poster maker (A4, in mm), using the
       site's own sleeves as covers.
       ===================================================== */
    const POSTERS = [
        { sleeve: 'dusk', seed: 21, cover: 'long way home', title: 'Long Way Home', year: '2026', date: 'Summer 2026', length: '38:12', label: 'Bedroom Tapes',
          tracks: ['Southeaster', 'Kloof Nek', 'Golden Hour', 'Signal Hill', 'Low Tide', 'Lights On', 'Last Train', 'Home'] },
        { sleeve: 'tape', seed: 8, cover: 'SIGNAL / NOISE', title: 'Signal / Noise', year: '2026', date: 'Winter 2026', length: '29:40', label: 'Late Night Records',
          tracks: ['Power On', 'Tracking', 'Rewind', 'Channel 3', 'Dead Air', 'Fade Out'] },
        { sleeve: 'bokeh', seed: 31, cover: '2am, long street', title: '2am, Long Street', year: '2026', date: 'Spring 2026', length: '33:05', label: 'Bedroom Tapes',
          tracks: ['Taxi', 'Neon', 'Hold On', 'Strangers', 'Last Round', 'Walk Home', 'Morning'] }
    ];
    const PAPER = '#e8e4d6';
    const lum = h => { const n = parseInt(h.slice(1), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) / 255; };
    function swatchesFrom(src) {
        const c = document.createElement('canvas'); c.width = c.height = 32;
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, 32, 32);
        const d = x.getImageData(0, 0, 32, 32).data, px = [];
        for (let k = 0; k < d.length; k += 4) px.push([d[k], d[k + 1], d[k + 2]]);
        const D = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, C = [px[0]];
        while (C.length < 5) { let m = -1, q = px[0]; for (const p of px) { const v = Math.min(...C.map(c => D(c, p))); if (v > m) { m = v; q = p; } } C.push(q); }
        for (let t = 0; t < 8; t++) {
            const S = C.map(() => [0, 0, 0, 0]);
            for (const p of px) { let j = 0; for (let k = 1; k < 5; k++) if (D(C[k], p) < D(C[j], p)) j = k; S[j][0] += p[0]; S[j][1] += p[1]; S[j][2] += p[2]; S[j][3]++; }
            S.forEach((s, k) => { if (s[3]) C[k] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
        }
        return C.map(c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')).sort((a, b) => lum(a) - lum(b));
    }
    function drawPoster(canvas, p) {
        const cover = document.createElement('canvas'); cover.width = cover.height = 600;
        const cctx = cover.getContext('2d', { willReadFrequently: true });
        SLEEVES[p.sleeve](cctx, 600, 600, rng(p.seed), p.cover);
        const z = 5; canvas.width = 210 * z; canvas.height = 297 * z;
        const x = canvas.getContext('2d'); x.setTransform(z, 0, 0, z, 0, 0);
        const L = 16, R = 194, Wd = 178, ink = '#111111';
        const big = s => x.font = `${s}px "Archivo Black", Impact, sans-serif`;
        const txt = (s, b = 400) => x.font = `${b} ${s}px "Space Grotesk", Helvetica, sans-serif`;
        x.fillStyle = PAPER; x.fillRect(0, 0, 210, 297);
        x.fillStyle = ink; x.fillRect(L, 11, Wd, .5);
        x.textAlign = 'right'; big(8); x.fillText(p.year, R, 20.5);
        const yw = x.measureText(p.year).width;
        x.textAlign = 'left'; big(15); const tw = x.measureText(p.title).width;
        if (tw > Wd - yw - 8) big(15 * (Wd - yw - 8) / tw);
        x.fillText(p.title, L, 28.5);
        x.drawImage(cover, L, 34, Wd, Wd);
        big(10.5); x.fillText('Joshua Diegaardt', L, 224.5);
        const T = p.tracks.map((t, i) => `${i + 1}. ${t}`), rows = Math.ceil(T.length / 2);
        txt(3.6);
        T.forEach((t, i) => x.fillText(t, L + (i < rows ? 0 : 58), 233 + (i % rows) * 4.9));
        x.textAlign = 'right'; let y = 233;
        for (const [k, v] of [['Release date', p.date], ['Album length', p.length], ['Label', p.label]]) {
            txt(3.1, 700); x.fillText(k, R, y); txt(3.5); x.fillText(v, R, y + 5); y += 12;
        }
        swatchesFrom(cover).forEach((c, i) => { x.fillStyle = c; x.fillRect(R - 46 + i * 9.2, 281, 9.25, 5.5); });
        x.textAlign = 'left';
    }
    const posterCanvas = $('#posterCanvas');
    if (posterCanvas) {
        let pi = 0;
        const show = () => {
            drawPoster(posterCanvas, POSTERS[pi]);
            posterCanvas.setAttribute('aria-label', `Example poster for a made-up album, ${POSTERS[pi].title}`);
        };
        (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(show);
        $('#posterBtn').addEventListener('click', () => {
            pi = (pi + 1) % POSTERS.length; show();
            achieve('press', 'Pressing Plant: printed another poster', '▤');
        });
    }

    /* =====================================================
       BOOT SCREEN
       ===================================================== */
    const boot = $('#boot');
    const bootLines = [
        'BIOS v2.0.03 ............ OK',
        'loading memory card ..... OK',
        `mounting /quests ........ ${$$('.quest, .side-q, .contract').length} found`,
        'spawning organisms ...... OK',
        'tuning guitars .......... drop D'
    ];
    let booted = false;
    function dismissBoot() {
        if (booted) return; booted = true;
        boot.classList.add('gone');
        store.set('jd-booted', '1', sessionStorage);
        setTimeout(() => { boot.remove(); achieve('start', 'New Game: pressed start', '▶'); }, 500);
    }
    if (store.get('jd-booted', sessionStorage) || reduceMotion) { boot.remove(); booted = true; }
    else {
        const log = $('#bootLog'); let i = 0;
        const iv = setInterval(() => { if (i >= bootLines.length || booted) return clearInterval(iv); log.textContent += bootLines[i++] + '\n'; }, 260);
        boot.addEventListener('click', dismissBoot);
        window.addEventListener('keydown', function k() { if (!booted) { dismissBoot(); } window.removeEventListener('keydown', k); });
    }

    /* =====================================================
       HUD COUNTERS
       ===================================================== */
    const counts = {
        quests: $$('.quest, .side-q, .contract').length,
        saves: $$('.save').length,
        achievements: $$('.ach').length
    };
    $$('[data-count]').forEach(el => {
        const target = counts[el.dataset.count] || 0;
        if (reduceMotion) { el.textContent = String(target).padStart(2, '0'); return; }
        let n = 0; const iv = setInterval(() => { n++; el.textContent = String(n).padStart(2, '0'); if (n >= target) clearInterval(iv); }, 90);
    });

    /* =====================================================
       NAV ACTIVE STATE
       ===================================================== */
    const navLinks = $$('.menu a');
    if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(es => es.forEach(e => {
            if (e.isIntersecting) navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
        }), { rootMargin: '-45% 0px -50% 0px' });
        $$('main section[id]').forEach(s => io.observe(s));
    }

    /* =====================================================
       SIMULATIONS
       ===================================================== */
    let hero = null, lab = null;
    if (window.LifeSim) {
        hero = new LifeSim($('#heroSim'), { cell: 10, ambient: true, maxOrgs: 220 });
        if (reduceMotion) hero.draw(); else hero.start();

        const st = { pop: $('#statPop'), food: $('#statFood'), gen: $('#statGen'), tick: $('#statTick') };
        lab = new LifeSim($('#labSim'), {
            cell: 6, maxOrgs: 420, speed: 2,
            onStats: s => { st.pop.textContent = s.pop; st.food.textContent = s.food; st.gen.textContent = s.gen; st.tick.textContent = s.tick; }
        });
        lab.draw(); lab.onStats(lab.stats());
        const playBtn = $('#labPlay');
        const setPlay = on => { on ? lab.start() : lab.stop(); playBtn.innerHTML = on ? '&#10074;&#10074; pause' : '&#9654; play'; };
        setPlay(!reduceMotion);
        playBtn.addEventListener('click', () => setPlay(!lab.running));
        $('#labReset').addEventListener('click', () => { lab.reset(); lab.draw(); lab.onStats(lab.stats()); });
        $('#labLearn').addEventListener('change', e => { lab.learning = e.target.checked; if (lab.learning) achieve('baldwin', 'Baldwin Would Be Proud: enabled lifetime learning', '✦'); });
        $('#labSpeed').addEventListener('input', e => { lab.speed = +e.target.value; });
    }

    /* =====================================================
       GLOBAL KEYS: konami
       ===================================================== */
    const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    let kpos = 0;
    window.addEventListener('keydown', e => {
        if (!booted) return;
        if (e.target.matches && e.target.matches('input, textarea, select')) return;
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        kpos = (k === KONAMI[kpos]) ? kpos + 1 : (k === KONAMI[0] ? 1 : 0);
        if (kpos === KONAMI.length) { kpos = 0; document.body.classList.toggle('crt'); achieve('konami', 'Old School: entered the code (CRT mode toggled)', '↑'); }
    });

    /* =====================================================
       FOOTER COUNTDOWN
       ===================================================== */
    const cd = $('#countdown'); let cdStarted = false;
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(es => {
            if (!es[0].isIntersecting || cdStarted) return; cdStarted = true;
            let n = 9; const iv = setInterval(() => {
                n--; cd.textContent = n;
                if (n <= 0) { clearInterval(iv); $('.continue').innerHTML = 'THANKS FOR PLAYING <span>&#10022;</span>'; achieve('patience', 'Patience: watched the whole countdown', '⌛'); }
            }, 1000);
        }, { threshold: .6 }).observe($('.footer'));
    }
})();
