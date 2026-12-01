// Each waitlist form submits to the same server-side Resend endpoint.
function bindWaitlist(form, onSuccess) {
  const input = form.elements.namedItem("email");
  const msg = form.querySelector(".signup__msg");
  const submit = form.querySelector('button[type="submit"]');

  function say(text, isError = false, invalidEmail = false) {
    msg.textContent = text;
    msg.classList.toggle("is-error", isError);
    input.setAttribute("aria-invalid", String(invalidEmail));
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const email = input.value.trim();

    if (!email || !input.checkValidity()) {
      say(email ? "That email doesn't look right. Check it and try again." : "Pop your email in first so Marty knows where to find you.", true, true);
      input.focus();
      return;
    }

    submit.disabled = true;
    say("Adding you to the waitlist…");
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, website: form.elements.namedItem("website").value }),
      });
      if (response.status === 400) {
        say("That email doesn't look right. Check it and try again.", true, true);
        input.focus();
        return;
      }
      if (!response.ok || (await response.json()).ok !== true) throw new Error("Waitlist signup failed");
      form.reset();
      say("");
      onSuccess();
    } catch {
      say("That didn't go through. Give it another try in a minute.", true);
    } finally {
      submit.disabled = false;
    }
  });

  input.addEventListener("input", () => {
    if (msg.classList.contains("is-error")) say("");
  });
}

(function inlineWaitlist() {
  const form = document.getElementById("signup");
  if (!form) return;

  bindWaitlist(form, () => {
    const ask = document.getElementById("join-ask");
    const done = document.getElementById("join-done");
    if (ask && done) {
      ask.hidden = true;
      done.hidden = false;
      done.querySelector("h2").focus({ preventScroll: true });
      done.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      form.querySelector(".signup__msg").textContent = "You're on the waitlist. Marty's lacing up.";
    }
  });
})();

(function waitlistOverlay() {
  if (typeof HTMLDialogElement === "undefined" || !HTMLDialogElement.prototype.showModal) return;

  const links = 'a[href="#join"], a[href="index.html#join"]';
  document.querySelectorAll(links).forEach((link) => link.setAttribute("aria-haspopup", "dialog"));
  let dialog;
  let trigger;

  function build() {
    dialog = document.createElement("dialog");
    dialog.className = "modal waitlist-modal";
    dialog.setAttribute("aria-labelledby", "waitlist-title");
    dialog.innerHTML = `
      <div class="modal__inner">
        <div class="waitlist-modal__head">
          <h2 id="waitlist-title" tabindex="-1" autofocus>Join the waitlist</h2>
          <button class="modal__close" type="button" aria-label="Close waitlist"><span aria-hidden="true">×</span></button>
        </div>
        <div class="join__ask">
          <p>Leave your email and we’ll let you know when subscriptions open.</p>
          <form class="signup" action="/api/waitlist" method="post" novalidate>
            <input type="text" name="website" hidden tabindex="-1" autocomplete="off">
            <label for="waitlist-email">Email address</label>
            <div class="signup__row">
              <input id="waitlist-email" name="email" type="email" maxlength="254" autocomplete="email" placeholder="you@example.com" required aria-describedby="waitlist-note waitlist-message">
              <button class="btn" type="submit">Join the waitlist</button>
            </div>
            <p class="signup__msg" id="waitlist-message" role="status" aria-live="polite"></p>
            <p class="signup__note" id="waitlist-note">A few letters a year, never spam. Leave whenever you like. <a href="#privacy" data-modal="privacy">Privacy</a></p>
          </form>
        </div>
        <p class="waitlist-modal__done" hidden>Watch your inbox for the signup link when subscriptions open.</p>
      </div>`;

    document.body.append(dialog);
    const heading = dialog.querySelector("h2");
    bindWaitlist(dialog.querySelector("form"), () => {
      dialog.querySelector(".join__ask").hidden = true;
      dialog.querySelector(".waitlist-modal__done").hidden = false;
      heading.textContent = "You're in.";
      if (dialog.open) heading.focus({ preventScroll: true });
    });
    dialog.querySelector(".modal__close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => {
      const returnTo = trigger?.getClientRects().length && !trigger.closest("[inert]")
        ? trigger : document.querySelector(".nav-toggle");
      returnTo?.focus({ preventScroll: true });
    });
  }

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.(links);
    if (!link) return;

    event.preventDefault();
    if (!dialog) build();
    if (dialog.open) return;
    trigger = link;
    dialog.showModal();
    const email = dialog.querySelector("#waitlist-email");
    if (email.getClientRects().length && window.matchMedia("(pointer: fine)").matches) {
      email.focus({ preventScroll: true });
    }
  });
})();

// Fit each footer sign-off to the mobile width using its rendered font.
(function fitFooterSignoff() {
  const signoff = document.querySelector(".footer__big");
  if (!signoff) return;

  const mobile = window.matchMedia("(max-width: 860px)");
  const textRange = document.createRange();
  textRange.selectNodeContents(signoff);

  function fit() {
    if (!mobile.matches) return;
    const textWidth = textRange.getBoundingClientRect().width;
    if (!textWidth) return;

    const fontSize = parseFloat(getComputedStyle(signoff).fontSize);
    // Leave room on both edges for the offset text shadow.
    const fitted = (signoff.clientWidth - 2) / (textWidth / fontSize + 0.18);
    signoff.style.setProperty("--footer-fit", `${Math.floor(fitted * 10) / 10}px`);
  }

  let width;
  const observer = new ResizeObserver(([entry]) => {
    if (width === entry.contentRect.width) return;
    width = entry.contentRect.width;
    fit();
  });
  observer.observe(signoff);
  mobile.addEventListener("change", fit);
  document.fonts.ready.then(fit);
})();

// Reveal each marked list entry the first time it scrolls into view.
(function revealLists() {
  const rows = document.querySelectorAll("[data-scroll-reveal] > li");
  if (!rows.length || !window.IntersectionObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const observer = new IntersectionObserver((entries) => {
    entries.filter((entry) => entry.isIntersecting).forEach(({ target }, index) => {
      target.style.setProperty("--reveal-delay", `${index * 75}ms`);
      target.classList.replace("reveal-pending", "reveal-in");
      observer.unobserve(target);
    });
  }, { threshold: 0.12 });

  rows.forEach((row) => {
    row.classList.add("reveal-pending");
    observer.observe(row);
  });
})();

// Repeat the desktop ticker far enough to cover the viewport throughout the loop.
(function ticker() {
  const track = document.querySelector(".ticker__track");
  if (!track) return;

  const banner = track.parentElement;
  const group = track.firstElementChild;
  const desktop = window.matchMedia("(min-width: 861px)");
  banner.classList.add("ticker--compact");

  function fit() {
    if (!desktop.matches) return;
    const width = group.getBoundingClientRect().width;
    if (!width) return;

    const copies = Math.ceil(banner.clientWidth / width) + 1;
    while (track.childElementCount < copies) track.append(group.cloneNode(true));
    while (track.childElementCount > copies) track.lastElementChild.remove();
    track.style.setProperty("--ticker-shift", `${-width}px`);
    track.style.setProperty("--ticker-duration", `${width / 50}s`);
  }

  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(banner);
  observer.observe(group);
})();

// ---------------------------------------------------------------------------
// Phone and tablet menu: a button that opens the header's links in a panel.
// Without JavaScript the links are still in the footer of every page.
// ---------------------------------------------------------------------------
(function menu() {
  const header = document.querySelector(".site-header");
  const nav = header && header.querySelector("nav");
  if (!nav) return;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "nav-toggle";
  button.setAttribute("aria-controls", "site-menu");
  button.innerHTML = "<span></span><span></span><span></span>";

  const panel = document.createElement("div");
  panel.className = "site-menu";
  panel.id = "site-menu";
  panel.setAttribute("role", "navigation");
  panel.setAttribute("aria-label", "Menu");
  nav.querySelectorAll("a").forEach((link) => {
    const copy = link.cloneNode(true);
    copy.removeAttribute("class");
    panel.append(copy);
  });

  const backdrop = document.createElement("div");
  backdrop.className = "site-menu-backdrop";
  backdrop.setAttribute("aria-hidden", "true");
  const pageContent = document.querySelectorAll(".skip, main, .site-footer");
  let isOpen;

  function set(open) {
    if (open === isOpen) return;
    isOpen = open;
    if (!open && panel.contains(document.activeElement)) button.focus({ preventScroll: true });
    header.classList.toggle("is-open", open);
    panel.inert = !open;
    pageContent.forEach((element) => { element.inert = open; });
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  set(false);
  header.append(button, panel);
  header.after(backdrop);

  button.addEventListener("click", () => set(!isOpen));
  header.addEventListener("click", (event) => { if (event.target.closest("a")) set(false); });
  document.addEventListener("click", (event) => { if (!header.contains(event.target)) set(false); });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !isOpen) return;
    set(false);
    button.focus();
  });
  window.matchMedia("(min-width: 1001px)").addEventListener("change", () => set(false));
})();

// ---------------------------------------------------------------------------
// Background: slow zebra stripes drawn with WebGL, warped (home), lasers and fire (Marty), a bead pegboard (shop) or a lit floor (Dancefloor) or a halftone kaleidoscope (Art Tent).
// Falls back to a CSS gradient if WebGL isn't available.
// ---------------------------------------------------------------------------
(function initBackgrounds() {
  const backdrop = document.getElementById("trip");
  if (!backdrop) return;
  const sections = [...document.querySelectorAll(".window")];
  const inSection = window.matchMedia("(max-width: 1000px), (pointer: coarse)");
  let desktopReady = false;
  let mobileReady = false;

  function mount(reveal = false) {
    if (inSection.matches && !mobileReady) {
      mobileReady = true;
      for (const section of sections) {
        const canvas = backdrop.cloneNode();
        canvas.removeAttribute("id");
        canvas.className = "trip--section";
        section.prepend(canvas);
        trip(canvas, [section], reveal);
      }
    }
    if (!inSection.matches && !desktopReady) {
      desktopReady = true;
      trip(backdrop, sections, reveal);
    }
  }
  inSection.addEventListener("change", () => mount());
  mount(true);
})();

// Bring the outgoing background down before Home fades its stripes up.
(function easeIntoHome() {
  if (!document.getElementById("trip") || document.body.classList.contains("home-page")) return;

  const home = new URL("index.html", document.baseURI);
  const root = new URL("./", home);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const duration = 80;
  let exit = [];
  let navigation;

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey
        || event.shiftKey || event.altKey || reducedMotion.matches) return;
    const link = event.target.closest?.("a[href]");
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
    const destination = new URL(link.href);
    if (destination.origin !== home.origin || destination.search || destination.hash
        || (destination.pathname !== home.pathname && destination.pathname !== root.pathname)) return;

    const backgrounds = [...document.querySelectorAll("#trip, .trip--section")]
      .filter((canvas) => canvas.clientWidth && canvas.animate);
    if (!backgrounds.length) return;

    event.preventDefault();
    if (exit.length) return;

    exit = backgrounds.map((canvas) => canvas.animate(
      [{ opacity: getComputedStyle(canvas).opacity }, { opacity: 0 }],
      { duration, easing: "ease-in", fill: "forwards" },
    ));
    navigation = window.setTimeout(() => window.location.assign(destination.href), duration);
  });

  window.addEventListener("pagehide", () => window.clearTimeout(navigation));
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    exit.forEach((animation) => animation.cancel());
    exit = [];
  });
})();

function trip(canvas, sections, reveal) {
  function revealBackground() {
    if (!reveal || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    function finish() {
      canvas.classList.remove("trip--reveal");
      canvas.removeEventListener("animationend", finish);
      canvas.removeEventListener("animationcancel", finish);
    }

    canvas.addEventListener("animationend", finish);
    canvas.addEventListener("animationcancel", finish);
    canvas.classList.add("trip--reveal");
  }

  function showFallback() {
    canvas.classList.add("trip--fallback");
    revealBackground();
  }

  const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
  if (!gl) {
    showFallback();
    return;
  }

  const vert = `
    attribute vec2 a;
    void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

  const frag = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform vec2 u_res;
    uniform float u_time;
    uniform vec2 u_mouse;
    uniform float u_mode;

    float hash(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 v) {
      vec2 i = floor(v);
      vec2 f = fract(v);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 v) {
      float amp = 0.5;
      float sum = 0.0;
      for (int i = 0; i < 4; i++) { sum += amp * noise(v); v *= 2.03; amp *= 0.5; }
      return sum;
    }

    // Pyro: lasers sweeping down through haze, flame cannons along the bottom, embers.
    vec3 pyro() {
      float asp = u_res.x / u_res.y;
      vec2 sc = gl_FragCoord.xy / u_res;
      vec2 s = vec2((sc.x - 0.5) * asp, sc.y);   // x centred, y: 0 at the bottom, 1 at the top
      float tt = u_time;
      vec3 col = vec3(0.014, 0.008, 0.024);

      float haze = 0.45 + 0.9 * fbm(s * 2.6 + vec2(tt * 0.07, -tt * 0.04));
      for (int i = 0; i < 10; i++) {
        float fi = float(i);
        float side = mod(fi, 2.0) * 2.0 - 1.0;
        vec2 o = vec2(side * asp * 0.4, 1.06);
        float a = -1.5708 - side * 0.3 + (u_mouse.x - 0.5) * 0.5
                + 0.8 * sin(tt * (0.3 + 0.06 * fi) + fi * 1.9);
        vec2 dir = vec2(cos(a), sin(a));
        vec2 r = s - o;
        float d = abs(r.x * dir.y - r.y * dir.x);
        float beam = (0.0015 / (d + 0.0015) + 0.06 * exp(-d * 24.0)) * step(0.0, dot(r, dir));
        float pulse = 0.6 + 0.4 * sin(tt * 1.2 + fi * 2.4);
        float m = mod(fi, 4.0);
        vec3 lc = m < 0.5 ? vec3(0.776, 1.0, 0.122)
                : m < 1.5 ? vec3(1.0, 0.165, 0.576)
                : m < 2.5 ? vec3(0.098, 0.902, 1.0)
                : vec3(0.55, 0.3, 1.0);
        col += lc * beam * pulse * haze * 0.75;
      }

      // Five flame cannons that fire in turn, on top of a low bed of fire.
      float jets = 0.0;
      for (int j = 0; j < 5; j++) {
        float fj = float(j);
        float x0 = (fj - 2.0) * asp * 0.21;
        float burst = pow(max(0.0, sin(tt * 0.85 + fj * 1.3)), 6.0);
        float w = (s.x - x0) * 9.0;
        jets += burst * exp(-w * w);
      }
      float height = 0.09 + 0.6 * jets;
      float n = fbm(vec2(s.x * 4.5, s.y * 3.2 - tt * 2.0));
      float heat = clamp((1.0 - s.y / height) + (n - 0.5) * 1.5, 0.0, 1.0);
      heat *= heat;
      vec3 fire = mix(vec3(1.0, 0.12, 0.38), vec3(1.0, 0.5, 0.08), smoothstep(0.1, 0.5, heat));
      fire = mix(fire, vec3(1.0, 0.96, 0.7), smoothstep(0.55, 1.0, heat));
      col = mix(col, fire, smoothstep(0.0, 0.25, heat));
      col += vec3(1.0, 0.35, 0.1) * 0.25 * exp(-s.y * 5.0);   // glow off the fire

      // Embers drifting up.
      vec2 g = vec2(s.x * 15.0, s.y * 9.0 - tt * 1.1);
      vec2 id = floor(g);
      float h = hash(id);
      vec2 e = fract(g) - 0.5 + vec2(sin(tt * 1.5 + h * 6.28) * 0.2, 0.0)
             + (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.55;   // scatter them off the grid
      col += vec3(1.0, 0.65, 0.2) * smoothstep(0.07, 0.0, length(e)) * step(0.82, h) * (1.0 - s.y);

      return col;
    }

    float frequencyBand(vec2 point, float travel, float phase, float lift) {
      float wave = 0.5 + lift + 0.23 * sin(point.x * 7.0 - travel + phase);
      float distanceToWave = abs(point.y - wave);
      return 0.28 * exp(-17.0 * distanceToWave)
           + 0.23 * (1.0 - smoothstep(0.003, 0.032, distanceToWave));
    }

    vec3 frequency() {
      vec2 point = gl_FragCoord.xy / u_res;
      float seconds = u_time - 40.0;
      float travel = 0.8 + seconds * 0.23;
      // The three phases meet about every 28 seconds.
      float spread = cos(seconds * 0.1122);
      vec3 color = vec3(0.018, 0.014, 0.035);
      color += vec3(0.08, 0.78, 1.0) * frequencyBand(point, travel, spread * 1.75, spread * 0.15);
      color += vec3(1.0, 0.11, 0.51) * frequencyBand(point, travel, spread * -1.55, spread * -0.15);
      color += vec3(0.55, 0.25, 1.0) * frequencyBand(point, travel, spread * 0.36, spread * 0.035);
      return color;
    }

    // Acid terminal: descending pixel glyphs with occasional horizontal signal tears.
    vec3 acidTerminal() {
      vec2 uv = gl_FragCoord.xy / u_res;
      float seconds = u_time - 40.0;
      float columns = clamp(floor(34.0 * u_res.x / u_res.y), 16.0, 78.0);
      float burst = fract(seconds / 7.0 + 0.12);
      float tear = smoothstep(0.08, 0.12, burst) * (1.0 - smoothstep(0.18, 0.25, burst));
      float band = floor(uv.y * 27.0);
      float bandNoise = hash(vec2(band, floor(seconds / 7.0 + 0.12)));
      float shiftedBand = step(0.77, bandNoise);
      float shift = (bandNoise - 0.5) * tear * shiftedBand * 3.2;
      vec2 grid = vec2(uv.x * columns + shift, (1.0 - uv.y) * 42.0);
      vec2 character = floor(grid);
      vec2 local = fract(grid);
      float lane = hash(vec2(character.x, 11.0));
      float fall = seconds * (2.0 + 3.2 * lane) + 46.0 * lane;
      float age = mod(fall - character.y, 46.0);
      float trail = 1.0 - smoothstep(1.1, 10.0 + 17.0 * lane, age);
      float hot = 1.0 - smoothstep(0.1, 2.4, age);
      vec2 bitmap = (local - vec2(0.19, 0.14)) * vec2(4.85, 6.95);
      vec2 pixel = floor(bitmap);
      float inside = step(0.0, pixel.x) * step(pixel.x, 2.0)
                   * step(0.0, pixel.y) * step(pixel.y, 4.0);
      float glyph = step(0.47, hash(character + pixel * vec2(13.7, 19.3))) * inside;
      float detail = hash(character + vec2(37.0, 19.0));
      float isNote = step(0.91, detail);
      vec2 notePixel = (floor(local * vec2(12.0, 14.0)) + 0.5) / vec2(12.0, 14.0);
      float noteHead = 1.0 - smoothstep(0.91, 1.0, length((notePixel - vec2(0.39, 0.70)) / vec2(0.24, 0.13)));
      float noteStem = step(0.48, notePixel.x) * step(notePixel.x, 0.62)
                     * step(0.17, notePixel.y) * step(notePixel.y, 0.72);
      float noteFlag = step(0.58, notePixel.x) * step(notePixel.x, 0.85)
                     * (1.0 - step(0.075, abs(notePixel.y - (0.19 + (notePixel.x - 0.58) * 0.64))));
      glyph = mix(glyph, max(noteHead, max(noteStem, noteFlag)), isNote);
      float scan = 0.88 + 0.12 * sin(gl_FragCoord.y * 2.65);
      vec3 cyan = vec3(0.06, 0.94, 1.0);
      vec3 pink = vec3(1.0, 0.12, 0.63);
      vec3 phosphor = mix(vec3(0.13, 0.91, 0.31), vec3(0.76, 1.0, 0.46), hot);
      phosphor = mix(phosphor, mix(cyan, pink, step(0.958, detail)), isNote);
      vec3 color = vec3(0.012, 0.032, 0.022);
      color += phosphor * scan * trail * (0.055 + glyph * (0.53 + 0.27 * hot + 0.14 * isNote));
      color += phosphor * isNote * glyph * (1.0 - smoothstep(8.0, 24.0, age)) * 0.36;
      float streak = 1.0 - smoothstep(0.0, 0.09, abs(fract(uv.y * 27.0) - 0.46));
      float segments = smoothstep(0.41, 0.66, fract(uv.x * 3.0 + bandNoise));
      return color + mix(cyan, pink, step(0.87, bandNoise)) * tear * shiftedBand * streak * segments * 0.42;
    }

    void main() {
      if (u_mode > 6.5) { gl_FragColor = vec4(acidTerminal(), 1.0); return; }
      if (u_mode > 5.5) { gl_FragColor = vec4(frequency(), 1.0); return; }
      if (u_mode > 3.5 && u_mode < 4.5) { gl_FragColor = vec4(pyro(), 1.0); return; }
      vec2 p = 1.35 * (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
      float t = u_time * 0.11;
      float band;
      float k1;
      float k2;

      if (u_mode > 4.5) {
        // Kaleido: a slowly turning kaleidoscope of striped lava blobs, printed in halftone
        // like an old rave flyer. The classic chill-out room projection.
        p += (u_mouse - 0.5) * 0.15;
        float tc = u_time * 0.05;
        float r = length(p);
        float seg = 6.28318 / 8.0;
        float ang = mod(atan(p.y, p.x) + tc * 0.6, seg);
        ang = abs(ang - seg * 0.5);
        vec2 q = r * vec2(cos(ang), sin(ang));
        // A light fractal: smaller, fainter mirrored copies of the same blobs are tiled through
        // each slice, twice over, so the pattern repeats inside itself.
        float field = 0.0;
        float weight = 1.0;
        float scale = 1.0;
        vec2 qq = q;
        for (int o = 0; o < 3; o++) {
          float fo = float(o);
          for (int i = 0; i < 4; i++) {
            float fi = float(i);
            vec2 c = vec2(0.25 + 0.5 * (0.5 + 0.5 * sin(tc * (0.9 + 0.2 * fi) + fi * 2.1 + fo)),
                          0.22 * (0.5 + 0.5 * cos(tc * (0.7 + 0.15 * fi) + fi * 1.3 - fo)));
            vec2 d = qq - c * 1.4;
            field += weight * (0.03 + 0.01 * sin(fi * 1.7)) / (dot(d, d) + 0.01);
          }
          scale *= 2.4;
          weight *= 0.4;
          qq = abs(mod(q * scale + vec2(tc * 0.4, 0.0), 1.4) - 0.7) * 1.4;   // mirror-tiled copies
        }
        field += 0.4 / (r * r + 0.15);   // a glowing eye in the middle
        float wave = log(field) * 15.0 - u_time * 0.5;
        float s = sin(wave);
        float ring = floor(wave / 6.28318);   // each stripe gets its own colour, like a rainbow-ringed flyer
        float stripe = smoothstep(-0.12, 0.12, s);
        // Halftone dots in the dark gaps, bigger where the glow is stronger.
        vec2 cell = fract(gl_FragCoord.xy / 7.0) - 0.5;
        float glow = clamp(log(field) * 0.35, 0.0, 1.0);
        float dots = smoothstep(0.05, 0.0, length(cell) - 0.42 * glow) * 0.55;
        band = max(stripe * (0.45 + 0.5 * glow), dots) * smoothstep(0.0, 0.05, r);
        k1 = step(0.5, fract(ring * 0.5));
        k2 = step(0.5, fract(ring * 0.25));
      } else if (u_mode > 2.5) {
        // Floor: lit tiles running to the horizon.
        float y = 0.16 + (u_mouse.y - 0.5) * 0.08 - p.y;
        float z = 1.0 / max(y, 0.02);
        vec2 g = vec2((p.x + (u_mouse.x - 0.5) * 0.3) * z * 1.5, z * 1.5 + t * 5.0);
        vec2 id = floor(g);
        vec2 q = fract(g);
        float colourStep = floor(u_time * 1.95);
        float rnd = fract(sin(dot(id, vec2(12.9898, 78.233)) + colourStep * 1.7) * 43758.5453);
        float tile = step(0.07, q.x) * step(0.07, q.y);
        float lit = 0.12 + 0.88 * step(0.5, rnd);
        band = tile * lit * smoothstep(0.0, 0.3, y);
        k1 = fract(rnd * 7.31);
        k2 = fract(rnd * 3.17 + 0.2);
      } else if (u_mode > 1.5) {
        // Beads: a pegboard of fused beads, size and colour rippling outward.
        p += (u_mouse - 0.5) * 0.12;
        vec2 g = p * 9.0;
        vec2 id = floor(g);
        vec2 q = fract(g) - 0.5;
        float d = length(q);
        float ring = length(id + 0.5);
        // Kept dim and gently pulsing so it stays a backdrop, not a strobe.
        float size = 0.36 + 0.04 * sin(ring * 0.6 - t * 3.0);
        band = (1.0 - smoothstep(size - 0.05, size, d)) * smoothstep(0.07, 0.12, d) * 0.4;
        k1 = 0.5 + 0.5 * sin(id.x * 0.45 + id.y * 0.3 + t * 1.2);
        k2 = 0.5 + 0.5 * sin(ring * 0.45 - t * 1.0);
      } else if (u_mode > 0.5) {
        // Spiral: four striped arms winding slowly into the centre.
        p += (u_mouse - 0.5) * 0.25;
        float r = length(p) + 0.0001;
        float a = atan(p.y, p.x);
        float wobble = 0.5 * sin(4.0 * a + t * 1.5) + 0.45 * sin(r * 6.0 - t * 2.0);
        float s = sin(13.0 * log(r) + 4.0 * a - t * 3.0 + wobble);
        band = smoothstep(-0.1, 0.1, s) * smoothstep(0.03, 0.14, r);
        k1 = 0.5 + 0.5 * sin(2.0 * a + r * 2.0 + t * 1.5);
        k2 = 0.5 + 0.5 * sin(3.0 * log(r) - t);
      } else {
        // Warp: fold the plane over itself a few times, then stripe it.
        // Half speed: a slow, drifting festival visual rather than a busy screensaver.
        t *= 0.5;
        p += (u_mouse - 0.5) * 0.18;
        for (int i = 1; i < 5; i++) {
          float f = float(i);
          p += 0.32 / f * sin(p.yx * f * 1.9 + t * f * 0.7 + vec2(0.0, 1.7));
        }
        float s = sin(p.x * 13.0 + p.y * 4.0 + t * 2.0);
        band = smoothstep(-0.1, 0.1, s);
        k1 = 0.5 + 0.5 * sin(p.y * 3.1 + t * 1.5);
        k2 = 0.5 + 0.5 * sin(p.x * 2.3 - t);
      }

      vec3 acid = vec3(0.776, 1.0, 0.122);
      vec3 pink = vec3(1.0, 0.165, 0.576);
      vec3 uv   = vec3(0.478, 0.231, 1.0);
      vec3 cyan = vec3(0.098, 0.902, 1.0);
      vec3 c = mix(mix(acid, pink, k1), mix(uv, cyan, k1), k2);

      gl_FragColor = vec4(mix(vec3(0.02), c, band), 1.0);
    }`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  }
  const vs = compile(gl.VERTEX_SHADER, vert);
  const fs = compile(gl.FRAGMENT_SHADER, frag);
  if (!vs || !fs) {
    showFallback();
    return;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    showFallback();
    return;
  }
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, "u_res");
  const uTime = gl.getUniformLocation(prog, "u_time");
  const uMouse = gl.getUniformLocation(prog, "u_mouse");
  const modes = { spiral: 1, beads: 2, floor: 3, pyro: 4, kaleido: 5, frequency: 6, acid: 7 };
  gl.uniform1f(gl.getUniformLocation(prog, "u_mode"), modes[canvas.dataset.mode] || 0);

  const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  window.addEventListener("pointermove", (e) => {
    mouse.tx = e.clientX / window.innerWidth;
    mouse.ty = 1 - e.clientY / window.innerHeight;
  }, { passive: true });
  let painted = false;

  function resize() {
    // Soft stripes don't need full resolution; keep the GPU cost low.
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5, 2048 / clientHeight) * 0.75;
    const width = Math.max(1, Math.round(clientWidth * scale));
    const height = Math.max(1, Math.round(clientHeight * scale));
    if (painted && canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw(still.matches ? 40 : time);
  }

  function draw(seconds) {
    mouse.x += (mouse.tx - mouse.x) * 0.04;
    mouse.y += (mouse.ty - mouse.y) * 0.04;
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, seconds);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!painted) {
      painted = true;
      revealBackground();
    }
  }

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Only animate while a see-through section is on screen.
  const visible = new Set();
  let raf = 0;
  let time = 40;
  let lastFrame = null;
  function loop(ms) {
    if (lastFrame !== null) time += (ms - lastFrame) / 1000;
    lastFrame = ms;
    draw(time);
    raf = requestAnimationFrame(loop);
  }
  function update() {
    const shown = visible.size && canvas.clientWidth && !document.hidden;
    if (!still.matches && shown) {
      if (!raf) raf = requestAnimationFrame(loop);
      return;
    }
    cancelAnimationFrame(raf);
    raf = 0;
    lastFrame = null;
    if (still.matches && shown) draw(40);
  }

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
    update();
  });
  sections.forEach((el) => io.observe(el));

  new ResizeObserver(() => {
    resize();
    update();
  }).observe(canvas);
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", update);
  still.addEventListener("change", update);

  resize();
}

// ---------------------------------------------------------------------------
// Privacy policy: a modal opened from the footer's "Privacy" link (or any link to #privacy).
// Edit the policy text here; every page uses this one copy.
// ---------------------------------------------------------------------------
const PRIVACY_HTML = `
  <p class="modal__updated">Last updated: November 22, 2026</p>
  <h2 id="privacy-title">Privacy</h2>
  <p>The short version: we only collect what we need to get mail to your door, we never sell it, and you can ask us to delete it any time.</p>

  <h3>What we collect</h3>
  <ul>
    <li><strong>Your email</strong>, when you join the waitlist or the route.</li>
    <li><strong>Your name and US shipping address</strong>, when you subscribe or order from the shop.</li>
    <li><strong>Your name, email and artwork</strong>, when you send work to the Art Tent. We only use your art the way the form says: in a drop, on this site and on Instagram, with credit.</li>
    <li><strong>Payment details</strong> are handled by our payment provider. We never see or store your full card number.</li>
  </ul>

  <h3>What we use it for</h3>
  <ul>
    <li>Sending your monthly envelope and any shop orders.</li>
    <li>Emails about your subscription, each drop, and the occasional news. Every email has an unsubscribe link.</li>
    <li>Answering you when you get in touch.</li>
  </ul>

  <h3>Who else sees it</h3>
  <p>We never sell or rent your details. We share them only with the services that help us run the club, like our email, payment and postage providers, and only what they need to do their job.</p>
  <p>The site loads fonts from Google Fonts and 3D code from jsDelivr, so those services see your IP address when the page loads. Marty's tune only loads Spotify's player if you press play.</p>

  <h3>Cookies</h3>
  <p>We don't use advertising or tracking cookies.</p>

  <h3>Your choices</h3>
  <p>Unsubscribe from emails any time from the link in any email. To see, correct or delete what we hold about you, DM us on <a href="https://www.instagram.com/thezebraexpress/" rel="noopener" target="_blank">Instagram @thezebraexpress</a>. We keep shipping and payment records only as long as the law requires.</p>

  <h3>Kids</h3>
  <p>The Zebra Express is for adults. We don't knowingly collect details from anyone under 18.</p>

  <h3>Changes</h3>
  <p>If this policy changes, we'll update the date at the top. If it's a big change, we'll email members first.</p>
`;

(function modals() {
  let dialog = null;

  function build() {
    dialog = document.createElement("dialog");
    dialog.className = "modal";
    dialog.id = "privacy";
    dialog.setAttribute("aria-labelledby", "privacy-title");
    dialog.innerHTML = `<button class="modal__close" type="button">Close</button><div class="modal__inner">${PRIVACY_HTML}</div>`;
    document.body.append(dialog);
    dialog.querySelector(".modal__close").addEventListener("click", () => dialog.close());
    // a click on the dimmed backdrop (outside the box) closes it too
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener("close", () => {
      if (location.hash === "#privacy") history.replaceState(null, "", location.pathname + location.search);
    });
  }

  function open() {
    if (!dialog) build();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[data-modal="privacy"], a[href="#privacy"]');
    if (!link) return;
    event.preventDefault();
    open();
  });
  if (location.hash === "#privacy") open();
})();
