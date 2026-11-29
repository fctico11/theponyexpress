// Renders Marty's dates and gallery from marty-data.js.
(function () {
  const data = window.MARTY || { stops: [], media: [] };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  // ---- Dates ---------------------------------------------------------------

  // Parse "YYYY-MM-DD" as a local date so it doesn't shift a day by timezone.
  function parse(date) {
    const [y, m, d] = String(date).split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const stops = (data.stops || [])
    .map((s) => {
      const when = parse(s.date);
      const until = s.end ? parse(s.end) : when;
      return { ...s, when, until: Number.isNaN(until.getTime()) ? when : until };
    })
    .filter((s) => !Number.isNaN(s.when.getTime()));

  // A festival counts as upcoming until its last day has passed.
  const upcoming = stops.filter((s) => s.until >= today).sort((a, b) => a.when - b.when);
  const completed = stops.filter((s) => s.until < today).sort((a, b) => b.when - a.when);
  const yearOf = (stop) => stop.year ?? stop.when.getFullYear();
  const been = [...completed, ...(data.archive || [])].sort((a, b) => yearOf(b) - yearOf(a));

  const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" });

  function row(stop, kind) {
    const li = el("li");

    const time = el("time", "sets__time");
    if (stop.year) {
      time.dateTime = time.textContent = String(stop.year);
    } else {
      time.dateTime = stop.date;
      time.append(dayMonth.format(stop.when).toUpperCase());
      const year = String(stop.until.getFullYear());
      const multiDay = stop.until > stop.when;
      time.append(el("small", "", multiDay ? `to ${dayMonth.format(stop.until).toUpperCase()} ${year}` : year));
    }
    li.append(time);

    const body = el("div");
    body.append(el("h3", "", stop.event));
    const line = [stop.place, stop.note].filter(Boolean).join(" · ");
    if (line) body.append(el("p", "", line));
    li.append(body);

    li.append(el("span", "sets__kind", kind));
    return li;
  }

  function fill(listId, emptyId, items, getKind) {
    const list = document.getElementById(listId);
    const empty = document.getElementById(emptyId);
    if (!list) return;
    if (!items.length) {
      list.hidden = true;
      if (empty) empty.hidden = false;
      return;
    }
    items.forEach((stop) => list.append(row(stop, getKind(stop))));
  }

  fill("upcoming", "upcoming-empty", upcoming, (stop) => stop.status || "Heading there");
  const recentLimit = 3;
  const spotted = () => "Spotted";
  fill("been", "been-empty", been.slice(0, recentLimit), spotted);

  const archive = document.getElementById("been-archive");
  if (archive && been.length > recentLimit) {
    fill("been-earlier", null, been.slice(recentLimit), spotted);
    archive.hidden = false;
  }

  // ---- Gallery -------------------------------------------------------------

  const gallery = document.getElementById("gallery");
  if (!gallery) return;

  const media = data.media || [];

  function setupGalleryNavigation() {
    const nav = document.getElementById("gallery-nav");
    const slides = Array.from(gallery.children);
    if (!nav || slides.length < 2) return;

    const previous = document.getElementById("gallery-prev");
    const next = document.getElementById("gallery-next");
    const count = document.getElementById("gallery-count");
    const mobile = window.matchMedia("(max-width: 860px)");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let active = -1;

    function sync() {
      if (!mobile.matches) return;
      const step = slides[1].offsetLeft - slides[0].offsetLeft;
      if (step <= 0) return;
      const current = Math.max(0, Math.min(slides.length - 1, Math.round(gallery.scrollLeft / step)));
      if (current === active) return;

      slides[active]?.querySelector("video")?.pause();
      active = current;
      count.textContent = `${active + 1} of ${slides.length}`;
      previous.setAttribute("aria-disabled", String(active === 0));
      next.setAttribute("aria-disabled", String(active === slides.length - 1));
    }

    function go(direction) {
      const slide = slides[active + direction];
      if (!slide) return;
      gallery.scrollTo({ left: slide.offsetLeft, behavior: reduceMotion.matches ? "instant" : "smooth" });
    }

    previous.addEventListener("click", () => go(-1));
    next.addEventListener("click", () => go(1));
    gallery.addEventListener("scroll", sync, { passive: true });
    mobile.addEventListener("change", sync);
    nav.hidden = false;
    sync();
  }

  if (!media.length) {
    ["Photo coming soon", "Video coming soon", "Photo coming soon"].forEach((label) => {
      const fig = el("figure", "gallery__item gallery__item--empty");
      fig.append(el("div", "gallery__blank", label));
      gallery.append(fig);
    });
    setupGalleryNavigation();
    return;
  }

  media.forEach((item) => {
    const fig = el("figure", "gallery__item");
    if (item.type === "video") {
      const video = el("video");
      video.src = item.src;
      video.controls = true;
      video.preload = "metadata";
      video.playsInline = true;
      if (item.poster) video.poster = item.poster;
      if (item.caption) video.setAttribute("aria-label", item.caption);
      fig.append(video);
    } else {
      const img = el("img");
      img.src = item.src;
      img.alt = item.alt || item.caption || "Marty at a rave";
      img.loading = "lazy";
      fig.append(img);
    }
    if (item.caption) fig.append(el("figcaption", "", item.caption));
    gallery.append(fig);
  });
  setupGalleryNavigation();
})();

// The tune: Spotify's player is only loaded once someone asks for it, so the
// page doesn't talk to Spotify until then.
(function tune() {
  const button = document.getElementById("tune-load");
  const holder = document.getElementById("tune-player");
  const fine = document.getElementById("tune-fine");
  if (!button || !holder) return;
  const track = button.dataset.track;
  const playerHeight = 80;

  function plainPlayer() {
    const frame = document.createElement("iframe");
    frame.src = `https://open.spotify.com/embed/track/${track}?theme=0`;
    frame.title = "Free Your Mind by Prospa, Cloonee and Sybil, on Spotify";
    frame.height = String(playerHeight);
    frame.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
    holder.replaceChildren(frame);
  }

  button.addEventListener("click", () => {
    button.hidden = true;
    holder.hidden = false;
    fine.textContent = "Press play if it doesn't start automatically.";

    // Spotify's embed script lets us start playback straight away; if it
    // can't load, fall back to their ordinary player.
    const slot = document.createElement("div");
    holder.append(slot);
    window.onSpotifyIframeApiReady = (api) => {
      api.createController(slot, { uri: `spotify:track:${track}`, height: playerHeight, theme: "dark" }, (player) => {
        player.addListener("ready", () => player.play());
      });
    };
    const script = document.createElement("script");
    script.src = "https://open.spotify.com/embed/iframe-api/v1";
    script.async = true;
    script.onerror = plainPlayer;
    document.head.append(script);
  }, { once: true });
})();
