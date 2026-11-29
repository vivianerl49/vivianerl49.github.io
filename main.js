/* ==========================================================
   Vivian Rodriguez Li — site interactions
   Plain JavaScript, no dependencies. Each feature lives in its own
   init function so one missing element (or one bug) can't stop the rest.
   ========================================================== */
(() => {
  "use strict";

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- reduced motion: read once, then follow live changes ---------- */
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const motion = { reduced: motionQuery.matches, listeners: [] };
  const onMotionChange = (fn) => motion.listeners.push(fn);
  motionQuery.addEventListener("change", (e) => {
    motion.reduced = e.matches;
    motion.listeners.forEach((fn) => fn(e.matches));
  });

  /* ---------- split text into per-letter spans (containers are aria-hidden in the HTML) ---------- */
  function splitLetters(el) {
    const text = el.textContent;
    el.textContent = "";
    [...text].forEach((c) => {
      const s = document.createElement("span");
      s.className = "ch";
      s.textContent = c === " " ? " " : c;
      el.appendChild(s);
    });
  }

  /* ==========================================================
     Intro: about 1 s, once per session (boot.js decides), any input skips.
     The timeline itself is CSS; JS only scrambles letters and cleans up.
     ========================================================== */
  function initIntro() {
    const intro = document.getElementById("intro");
    if (!intro) return;
    if (document.documentElement.classList.contains("intro-seen") || motion.reduced) {
      intro.remove();
      return;
    }
    const letters = [...intro.querySelectorAll(".intro-letter")];
    const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*01";
    const timers = letters.map((el, i) => {
      let n = 0;
      const t = setInterval(() => {
        el.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
        if (++n > 3 + i) { clearInterval(t); el.textContent = el.dataset.final; }
      }, 45);
      return t;
    });

    const skipEvents = ["pointerdown", "keydown", "wheel", "touchstart"];
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      timers.forEach(clearInterval);
      skipEvents.forEach((type) => window.removeEventListener(type, finish));
      intro.remove();
    };
    skipEvents.forEach((type) => window.addEventListener(type, finish, { passive: true }));
    intro.addEventListener("animationend", (e) => { if (e.target === intro) finish(); });
    setTimeout(finish, 1600); // safety net if animationend never fires
  }

  /* ==========================================================
     Hero: kinetic letters lean toward the pointer
     ========================================================== */
  function initHero() {
    document.querySelectorAll(".kinetic, .stack-row.big").forEach(splitLetters);
    const chars = [...document.querySelectorAll(".hero-title .ch")];
    if (!chars.length) return;

    // Cache each letter's resting center in page coordinates, so the pointer
    // handler never reads layout (and letters don't react to their own movement).
    let centers = [];
    const measure = () => {
      chars.forEach((ch) => (ch.style.transform = ""));
      centers = chars.map((ch) => {
        const r = ch.getBoundingClientRect();
        return { x: r.left + r.width / 2 + window.scrollX, y: r.top + r.height / 2 + window.scrollY };
      });
    };
    const reset = () => chars.forEach((ch) => { ch.style.transform = ""; ch.classList.remove("hot"); });

    measure();
    if (document.fonts) document.fonts.ready.then(measure);
    window.addEventListener("resize", measure);

    let px = -9999, py = -9999, ticking = false;
    const update = () => {
      ticking = false;
      chars.forEach((ch, i) => {
        const dx = px - centers[i].x;
        const dy = py - centers[i].y;
        const f = clamp(1 - Math.hypot(dx, dy) / 260, 0, 1);
        ch.style.transform = f
          ? `translateY(${-f * 0.18}em) rotate(${(dx > 0 ? -1 : 1) * f * 10}deg) scaleY(${1 + f * 0.15})`
          : "";
        ch.classList.toggle("hot", f > 0.35);
      });
    };
    window.addEventListener("pointermove", (e) => {
      if (motion.reduced) return;
      px = e.pageX; py = e.pageY;
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    onMotionChange((reduced) => { if (reduced) reset(); });
  }

  /* ==========================================================
     Scroll-driven pseudo-3D: about slabs + photo tunnel
     ========================================================== */
  function initScrollDepth() {
    const slabs = [...document.querySelectorAll(".slab")];
    const aboutStack = document.querySelector(".about-stack");
    const tunnel = document.querySelector(".tunnel");
    const stage = document.getElementById("tunnelStage");
    let items = [];

    if (stage) {
      const first = stage.querySelector("[data-first]");
      const rest = [...stage.querySelectorAll(".tw:not([data-first])")];
      for (let i = rest.length - 1; i > 0; i--) {           // shuffle everything after me.jpg
        const k = Math.floor(Math.random() * (i + 1));
        [rest[i], rest[k]] = [rest[k], rest[i]];
      }
      items = first ? [first, ...rest] : rest;
      items.forEach((el) => stage.appendChild(el));
      const offsets = [[0, 0], [20, 6], [-20, -6], [17, -10], [-17, 10], [22, 2], [-22, -2], [12, 12], [-12, -12]];
      items.forEach((el, i) => {
        const [x, y] = offsets[i % offsets.length];
        el.style.setProperty("--x", x + "vw");
        el.style.setProperty("--y", y + "vh");
      });
    }

    // Switch the tunnel between the 3D fly-through and the static grid (reduced motion).
    function applyMode() {
      if (!tunnel) return;
      tunnel.style.height = motion.reduced ? "" : items.length * 55 + 120 + "vh";
      items.forEach((w) => {
        if (motion.reduced) { w.style.transform = ""; w.style.opacity = ""; w.style.zIndex = ""; }
        const vid = w.querySelector("video");
        if (vid) { vid.controls = motion.reduced; if (motion.reduced) vid.pause(); }
      });
    }

    function update() {
      const vh = window.innerHeight;

      if (aboutStack) {
        const r = aboutStack.getBoundingClientRect();
        const p = motion.reduced ? 0.5 : clamp(1 - (r.top + r.height / 2) / vh, -0.5, 1.5); // ~0 entering, ~1 leaving
        slabs.forEach((s, i) => {
          s.style.setProperty("--tilt", ((0.5 - p) * 40).toFixed(2));
          s.style.setProperty("--spin", ((p - 0.5) * (12 + i * 8)).toFixed(2));
        });
      }

      if (!tunnel || motion.reduced) return;
      const r = tunnel.getBoundingClientRect();
      const offscreen = r.bottom < 0 || r.top > vh;
      const p = clamp(-r.top / (r.height - vh), 0, 1);
      const n = items.length;
      items.forEach((w, i) => {
        const vid = w.querySelector("video");
        if (offscreen) { if (vid && !vid.paused) vid.pause(); return; }
        const t = p * (n * 0.5 + 1.3) - i * 0.5;           // photos arrive in overlapping waves
        const z = -3000 + t * 3000;                        // from deep space toward the viewer, and back on scroll-up
        const op = clamp(t * 2, 0, 1) * clamp(1 - (z - 300) / 500, 0, 1);
        w.style.transform = `translate(-50%, -50%) translate3d(var(--x), var(--y), ${z.toFixed(0)}px) rotate(${(t * 6 - 3).toFixed(1)}deg)`;
        w.style.opacity = op.toFixed(3);
        w.style.zIndex = Math.round(z + 4000);
        if (vid) {
          const near = op > 0.5 && z > -1600 && z < 500;
          if (near && vid.paused) { vid.preload = "auto"; vid.play().catch(() => {}); }
          else if (!near && !vid.paused) vid.pause();
        }
      });
    }

    let ticking = false;
    const schedule = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { ticking = false; update(); });
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    onMotionChange(() => { applyMode(); update(); });
    applyMode();
    update();
  }

  /* ==========================================================
     Tilt cards (work frames + passions)
     ========================================================== */
  function initTilt() {
    const cards = [...document.querySelectorAll(".frame, .passion")];
    const level = (card) => { card.style.setProperty("--ry", "0deg"); card.style.setProperty("--rx", "0deg"); };
    cards.forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        if (motion.reduced) return;
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.setProperty("--ry", `${(x * 12).toFixed(2)}deg`);
        card.style.setProperty("--rx", `${(-y * 10).toFixed(2)}deg`);
      });
      card.addEventListener("pointerleave", () => level(card));
    });
    onMotionChange((reduced) => { if (reduced) cards.forEach(level); });
  }

  /* ==========================================================
     Work list: total for the CSS counter ("#01/05"), screenshot fallback
     ========================================================== */
  function initWorkList() {
    const list = document.querySelector(".work-list");
    if (list) {
      const total = String(list.children.length).padStart(2, "0");
      list.style.setProperty("--total", `"/${total}"`);
    }
    // If a screenshot is missing, drop it so the styled fallback card shows.
    document.querySelectorAll(".frame-shot img").forEach((img) => {
      const drop = () => img.remove();
      if (img.complete && img.naturalWidth === 0) drop();
      else img.addEventListener("error", drop);
    });
  }

  /* ==========================================================
     Reveal on scroll
     ========================================================== */
  function initReveal() {
    const els = document.querySelectorAll(".about-copy, .skill-groups, .case, .testimonial, .work-item, .passion, .wall, .contact-actions");
    els.forEach((el) => el.classList.add("reveal"));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("visible"); io.unobserve(en.target); } });
    }, { threshold: 0.15 });
    els.forEach((el) => io.observe(el));
  }

  /* ==========================================================
     Game carousel (Climb / Roll)
     ========================================================== */
  function initGames() {
    const track = document.getElementById("gameTrack");
    if (!track) return;
    const slides = [...track.querySelectorAll(".game-slide")];
    const tabs = [...document.querySelectorAll(".game-tabs [role=tab]")];
    let active = 0;
    function show(i, focusTab = false) {
      active = (i + slides.length) % slides.length;
      track.style.transform = `translateX(-${active * 100}%)`;
      slides.forEach((s, k) => { s.inert = k !== active; });
      tabs.forEach((t, k) => {
        t.setAttribute("aria-selected", String(k === active));
        t.tabIndex = k === active ? 0 : -1;
      });
      if (focusTab) tabs[active].focus();
    }
    tabs.forEach((t) => {
      t.addEventListener("click", () => show(+t.dataset.slide));
      t.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); show(active + 1, true); }
        if (e.key === "ArrowLeft") { e.preventDefault(); show(active - 1, true); }
      });
    });
    document.querySelectorAll(".game-arrow").forEach((b) => b.addEventListener("click", () => show(active + +b.dataset.dir)));
    show(0);
  }

  /* ==========================================================
     Climbing wall = career route. The cat pounces onto whichever hold
     you hover; each hold is a stop on the route, shown in the card below.
     ========================================================== */
  const ROUTE = [
    { x: 12, y: 88, s: 66, label: "START", when: "Start", title: "UC Berkeley",
      role: "B.A. Applied Mathematics, Data Science concentration",
      text: "Where the route starts: applied math, data science, and CS courses like Structure and Interpretation of Computer Programs and Data Structures." },
    { x: 30, y: 80, s: 50, label: "2021", when: "May – Aug 2021", title: "KPRS Construction Services",
      role: "Leadership & Development Intern / IT Intern",
      text: "Mined Procore data and used Oracle for risk analysis, and built 13 learning modules for 40+ employees." },
    { x: 16, y: 67, s: 56, label: "2021", when: "Aug 2021 – May 2023", title: "UC Berkeley University Health Services",
      role: "Nutrition Outreach Worker",
      text: "Led 3+ nutrition workshops and produced educational content for students that reached 6K+ views." },
    { x: 38, y: 62, s: 48, label: "2022", when: "May – Aug 2022", title: "KENDO Brands",
      role: "Data Analyst Intern",
      text: "Built 5+ dashboards from Microsoft Dynamics AX data and an internal Product Request Form website used by 15+ coworkers." },
    { x: 60, y: 72, s: 54, label: "2022", when: "Aug 2022 – Aug 2024", title: "Mosaic Boulders",
      role: "Receptionist",
      text: "Front desk at my climbing gym: 80+ daily visitors, check-ins, point of sale and inventory." },
    { x: 80, y: 62, s: 48, label: "2023", when: "May 2023", title: "Graduated from UC Berkeley",
      role: "B.A. Applied Mathematics, Data Science concentration",
      text: "Degree done. Next move: software." },
    { x: 56, y: 51, s: 56, label: "NOV '23", when: "Nov 2023 – now", title: "Banyan Infrastructure",
      role: "Software Engineer, Full Stack",
      text: "Joined a project finance platform. 24+ client-facing features shipped since, across Vue/TypeScript and Java/Spring Boot." },
    { x: 30, y: 44, s: 50, label: "TWIG", when: "At Banyan", title: "Twig component library",
      role: "Helped lead two engineers",
      text: "A shared Vue/TypeScript component library in Storybook, so the platform's apps use one set of UI components." },
    { x: 64, y: 38, s: 46, label: "IMPORT", when: "At Banyan", title: "Excel Importer",
      role: "Frontend lead",
      text: "Spreadsheet mapping with guardrails that cut Customer Success's manual effort by about half." },
    { x: 86, y: 44, s: 52, label: "TAX EQ", when: "At Banyan", title: "Tax Equity Phase II",
      role: "Frontend; wrote the technical design doc",
      text: "New Transferee and Sponsor organization types, delivered end to end." },
    { x: 44, y: 29, s: 50, label: "DASH", when: "At Banyan", title: "Dashboard Builder",
      role: "Full stack",
      text: "Customer-configurable dashboards, plus the Spring Boot APIs behind them." },
    { x: 72, y: 20, s: 66, label: "TOP", when: "Next", title: "Your team?", top: true,
      role: "The next problem on the route",
      text: "This is where the route goes next. If you have a hard problem worth projecting, let's talk.",
      cta: "Let's talk ↓" },
  ];

  function initWall() {
    const wall = document.getElementById("wall-board");
    const cat = document.getElementById("cat");
    const movesEl = document.getElementById("moves");
    const sendMsg = document.getElementById("sendMsg");
    const banner = document.getElementById("sentBanner");
    const card = document.getElementById("routeCard");
    if (!wall || !cat) return;

    const colors = ["var(--peach)", "var(--mint)", "var(--butter)", "var(--pink)", "var(--paper)", "var(--sky)"];
    const shapes = [
      "46% 54% 40% 60% / 55% 45% 55% 45%",
      "60% 40% 55% 45% / 40% 60% 40% 60%",
      "50% 50% 30% 70% / 60% 40% 60% 40%",
      "35% 65% 60% 40% / 50% 50% 50% 50%",
    ];
    const last = ROUTE.length - 1;

    const holds = ROUTE.map((m, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "hold" + (m.top ? " top" : "") + (i === 0 ? " visited" : "");
      b.style.left = m.x + "%";
      b.style.top = m.y + "%";
      b.style.setProperty("--s", m.s + "px");
      b.style.setProperty("--hc", colors[i % colors.length]);
      b.style.setProperty("--shape", shapes[i % shapes.length]);
      b.style.setProperty("--r", (i * 37) % 70 - 35 + "deg");
      b.setAttribute("aria-label", `${m.when}: ${m.title}`);
      wall.appendChild(b);

      const tag = document.createElement("span");
      tag.className = "hold-label" + (m.top ? " top" : "");
      tag.setAttribute("aria-hidden", "true");
      tag.textContent = m.label;
      tag.style.left = m.x + "%";
      tag.style.top = m.y + "%";
      tag.style.setProperty("--s", m.s + "px");
      wall.appendChild(tag);
      return b;
    });

    const make = (tag, cls, text) => {
      const el = document.createElement(tag);
      el.className = cls;
      el.textContent = text;
      return el;
    };
    function renderCard(i) {
      if (!card) return;
      const m = ROUTE[i];
      card.replaceChildren(
        make("p", "rc-meta", `Hold ${i + 1} / ${ROUTE.length} · ${m.when}`),
        make("p", "rc-title", m.title),
        make("p", "rc-role", m.role),
        make("p", "rc-text", m.text),
      );
      if (m.cta) {
        const a = make("a", "btn btn-ink rc-cta", m.cta);
        a.href = "#contact";
        card.append(a);
      }
      card.classList.toggle("is-top", !!m.top);
    }

    const CAT_W = 96, CAT_H = 80;
    let current = 0, jumping = false, pending = null, moves = 0, pos = { x: 0, y: 0 }, sent = false;

    // where the cat should stand to be perched on top of a hold
    function perch(hold) {
      const cx = hold.offsetLeft;               // hold is translated -50%, so offsetLeft/Top is its center
      const cy = hold.offsetTop;
      const s = hold.offsetHeight;
      return { x: cx - CAT_W / 2, y: Math.max(8, cy - s / 2 - CAT_H + 14) };  // never above the frame
    }
    function place(p) {
      pos = p;
      cat.style.transform = `translate(${p.x}px, ${p.y}px)`;
    }
    place(perch(holds[0]));
    renderCard(0);
    window.addEventListener("resize", () => { if (!jumping) place(perch(holds[current])); });

    function pounce(idx) {
      if (idx === current && !jumping) return;
      renderCard(idx);
      if (jumping) { pending = idx; return; }
      const from = pos, to = perch(holds[idx]);
      const dir = to.x >= from.x ? 1 : -1;
      cat.style.setProperty("--face", dir);
      jumping = true;

      const finish = () => {
        place(to);
        current = idx;
        jumping = false;
        holds[idx].classList.add("visited");
        moves += 1;
        movesEl.textContent = moves;
        if (idx === last && !sent) {
          sent = true;
          sendMsg.textContent = `sent in ${moves} moves ✦ hover the start hold to climb again`;
          banner.classList.add("show");
          setTimeout(() => banner.classList.remove("show"), 2200);
        }
        if (idx === 0 && sent) {
          sent = false; moves = 0; movesEl.textContent = 0;
          sendMsg.textContent = "project in progress";
          holds.forEach((h, i) => h.classList.toggle("visited", i === 0));
        }
        if (pending !== null) { const p = pending; pending = null; if (p !== current) pounce(p); }
      };

      if (motion.reduced) { finish(); return; }

      const dist = Math.hypot(to.x - from.x, to.y - from.y);
      const height = 50 + dist * 0.35;                 // arc height grows with distance
      const dur = clamp(380 + dist * 0.9, 420, 900);
      const frames = [];
      // crouch (anticipation)
      frames.push({ offset: 0, transform: `translate(${from.x}px, ${from.y}px) scale(1, 1)` });
      frames.push({ offset: 0.14, transform: `translate(${from.x}px, ${from.y + 8}px) scale(1.12, .78)` });
      // parabolic flight, stretched along the jump
      const steps = 12;
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        const x = from.x + (to.x - from.x) * t;
        const y = from.y + (to.y - from.y) * t - 4 * height * t * (1 - t);
        const rot = dir * (t < 0.5 ? -14 : 10) * Math.sin(Math.PI * t);
        const stretch = 1 + 0.18 * Math.sin(Math.PI * t);
        frames.push({
          offset: 0.14 + 0.72 * t,
          transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${(2 - stretch).toFixed(3)}, ${stretch.toFixed(3)})`,
        });
      }
      // landing squash, then settle
      frames.push({ offset: 0.93, transform: `translate(${to.x}px, ${to.y + 6}px) scale(1.18, .8)` });
      frames.push({ offset: 1, transform: `translate(${to.x}px, ${to.y}px) scale(1, 1)` });

      const anim = cat.animate(frames, { duration: dur, easing: "linear", fill: "forwards" });
      anim.onfinish = () => { anim.cancel(); finish(); };
    }

    holds.forEach((h, i) => {
      h.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") pounce(i); });
      h.addEventListener("click", () => pounce(i));             // tap / keyboard
      h.addEventListener("focus", () => { if (h.matches(":focus-visible")) pounce(i); });
    });
  }

  /* ==========================================================
     BJJ: the cat submits the mouse
     ========================================================== */
  function initBjj() {
    const cat = document.getElementById("bjjCat");
    const mouse = document.getElementById("bjjMouse");
    const bubble = document.getElementById("tapBubble");
    const buttons = [...document.querySelectorAll(".move-buttons button")];
    const tapsEl = document.getElementById("taps");
    const nameEl = document.getElementById("moveName");
    const descEl = document.getElementById("moveDesc");
    if (!cat || !mouse) return;

    // pose = { c: [x, y, rotate, scaleX], m: [x, y, rotate], tap: [bubbleX, bubbleY] }
    const NEUTRAL = { c: [170, 262, 0, 1], m: [440, 262, 0] };
    const MOVES = {
      triangle: {
        name: "Triangle",
        desc: "Triangle: from guard, her legs lock around the head and one arm in a triangle.",
        c: [262, 240, -90, 1], m: [340, 262, -18], tap: [470, 120],
      },
      armbar: {
        name: "Arm bar",
        desc: "Arm bar: hips under the elbow, the arm held straight across her body.",
        c: [258, 240, -90, 1], m: [348, 262, -10], tap: [470, 110],
      },
      rnc: {
        name: "Rear naked choke",
        desc: "Rear naked choke: she takes the back and wraps an arm under the chin.",
        c: [372, 258, 0, -1], m: [330, 262, 0], tap: [180, 120],
      },
    };

    let cur = { c: NEUTRAL.c.slice(), m: NEUTRAL.m.slice() };
    let taps = 0, busy = false;
    const setT = (el, x, y, r, sx = 1) => el.setAttribute("transform", `translate(${x} ${y}) rotate(${r}) scale(${sx} 1)`);
    const apply = (p) => { setT(cat, ...p.c); setT(mouse, ...p.m); };
    apply(cur);

    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    function tween(to, ms = 700) {
      if (motion.reduced) { cur = { c: to.c.slice(), m: to.m.slice() }; apply(cur); return Promise.resolve(); }
      const from = { c: cur.c.slice(), m: cur.m.slice() };
      return new Promise((res) => {
        const t0 = performance.now();
        const step = (now) => {
          const t = Math.min(1, (now - t0) / ms), e = ease(t);
          const hop = Math.sin(Math.PI * t) * 30;           // little hop while moving
          cur.c = from.c.map((v, i) => v + (to.c[i] - v) * e);
          cur.m = from.m.map((v, i) => v + (to.m[i] - v) * e);
          apply({ c: [cur.c[0], cur.c[1] - hop, cur.c[2], cur.c[3]], m: cur.m });
          t < 1 ? requestAnimationFrame(step) : res();
        };
        requestAnimationFrame(step);
      });
    }
    function tapping(on, at) {
      mouse.querySelector(".m-eyes").setAttribute("opacity", on ? 0 : 1);
      mouse.querySelector(".m-eyes-tap").setAttribute("opacity", on ? 1 : 0);
      if (at) bubble.setAttribute("transform", `translate(${at[0]} ${at[1]}) rotate(-6)`);
      bubble.setAttribute("opacity", on ? 1 : 0);
    }
    async function jiggle(ms) {           // mouse tapping out
      if (motion.reduced) return wait(ms);
      const base = cur.m.slice(), t0 = performance.now();
      while (performance.now() - t0 < ms) {
        const k = Math.sin((performance.now() - t0) / 45) * 2.5;
        setT(mouse, base[0], base[1], base[2] + k);
        await new Promise(requestAnimationFrame);
      }
      setT(mouse, ...base);
    }

    async function perform(key) {
      if (busy) return;
      busy = true;
      buttons.forEach((b) => (b.disabled = true));
      const mv = MOVES[key];
      nameEl.textContent = mv.name;
      descEl.textContent = mv.desc;
      await tween(mv);
      const ov = mouse.querySelector(`.ov[data-ov="${key}"]`);
      ov.classList.add("on");
      await wait(motion.reduced ? 0 : 600);
      tapping(true, mv.tap);
      await jiggle(1300);
      taps += 1;
      tapsEl.textContent = taps;
      tapping(false);
      ov.classList.remove("on");
      nameEl.textContent = `${mv.name} ✦ tapped! pick another move`;
      await tween(NEUTRAL, 650);
      buttons.forEach((b) => (b.disabled = false));
      busy = false;
    }
    buttons.forEach((b) => b.addEventListener("click", () => perform(b.dataset.move)));
  }

  /* ==========================================================
     "Under the hood" dialog
     ========================================================== */
  function initHood() {
    const dialog = document.getElementById("hood");
    const open = document.getElementById("hoodOpen");
    if (!dialog || !open || typeof dialog.showModal !== "function") { if (open) open.hidden = true; return; }
    open.addEventListener("click", () => {
      const weight = document.getElementById("hoodWeight");
      const bytes = performance.getEntriesByType("resource")
        .filter((e) => /\.js$/.test(new URL(e.name).pathname) && new URL(e.name).origin === location.origin)
        .reduce((sum, e) => sum + (e.decodedBodySize || 0), 0);
      if (weight && bytes) {
        weight.textContent = `All of this page's JavaScript is ${(bytes / 1024).toFixed(1)} KB uncompressed, measured by your browser just now.`;
      }
      dialog.showModal();
    });
    // click on the backdrop closes it
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  }

  /* ---------- boot: run each feature on its own ---------- */
  [initIntro, initHero, initScrollDepth, initTilt, initWorkList, initReveal, initGames, initWall, initBjj, initHood]
    .forEach((init) => {
      try { init(); } catch (err) { console.error(`${init.name} failed`, err); }
    });
})();
