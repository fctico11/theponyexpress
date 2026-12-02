// Renders the Drops page from drops-data.js: the current drop's teaser, a countdown to
// the day it ships, and the archive of past drops.
(function drops() {
  const data = window.DROPS;
  if (!data) return;
  const cur = data.current;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  // ---- the teaser
  document.querySelectorAll("[data-drop-no]").forEach((n) => { n.textContent = cur.no; });
  document.querySelectorAll("[data-drop-title]").forEach((element) => { element.textContent = cur.title; });
  $("drop-title").textContent = cur.title;
  $("drop-edition").textContent = cur.edition || "The Zebra Express presents";
  $("drop-kicker").textContent = cur.kicker;
  const blurb = $("drop-blurb");
  blurb.replaceChildren(...cur.blurb.map((p) => el("p", null, p)));
  const list = $("drop-chapters");
  const chapters = cur.chapters || [];
  list.parentElement.hidden = chapters.length === 0;
  if (cur.zine) {
    for (const field of ["tagline", "intro"]) {
      const element = $(`zine-${field}`);
      element.textContent = cur.zine[field] || "";
      element.hidden = !cur.zine[field];
    }
    const closer = $("zine-closer");
    closer.textContent = cur.zine.closer || "";
    closer.hidden = !cur.zine.closer;
  }
  chapters.forEach((c, i) => {
    const li = el("li");
    const chapter = typeof c === "string" ? { title: c } : c;
    const number = el("span", "tracklist__no", String(i + 1).padStart(2, "0"));
    number.setAttribute("aria-hidden", "true");
    const summary = el("div");
    summary.append(el("strong", "tracklist__name", chapter.title));
    if (chapter.description) summary.append(el("p", "tracklist__description", chapter.description));
    li.append(number, summary);
    list.append(li);
  });
  const contents = $("drop-contents");
  const items = cur.contents || [];
  contents.hidden = items.length === 0;
  contents.replaceChildren(...items.map(({ title, tagline }) => {
    const card = el("section", "tracklist");
    card.append(el("h3", "tracklist__head", title), el("p", "tracklist__tagline", tagline));
    return card;
  }));
  $("drop-extras").textContent = cur.extras;
  $("drop-vip-extras").textContent = cur.vipExtras || "";
  $("drop-vip").hidden = !cur.vipExtras;

  // ---- when it ships, and the countdown to it
  const when = $("drop-when");
  const clock = $("drop-clock");
  const ships = cur.ships ? new Date(cur.ships + "T09:00:00") : null;
  if (!ships || isNaN(ships)) {
    when.textContent = "Date coming soon";
    clock.hidden = true;
  } else {
    const fmt = { month: "long", day: "numeric", year: "numeric" };
    const join = new Date(ships); join.setDate(join.getDate() - 1);
    when.textContent = `${ships.toLocaleDateString("en-US", fmt)} · Join by ${join.toLocaleDateString("en-US", { month: "long", day: "numeric" })}`;
    const parts = { d: $("clock-d"), h: $("clock-h"), m: $("clock-m"), s: $("clock-s") };
    const tick = () => {
      const left = Math.max(0, ships - Date.now());
      const s = Math.floor(left / 1000);
      parts.d.textContent = String(Math.floor(s / 86400)).padStart(2, "0");
      parts.h.textContent = String(Math.floor(s / 3600) % 24).padStart(2, "0");
      parts.m.textContent = String(Math.floor(s / 60) % 60).padStart(2, "0");
      parts.s.textContent = String(s % 60).padStart(2, "0");
      if (left <= 0) {
        when.textContent = `Issue ${cur.no} is on its way`;
        clock.hidden = true;
        return;
      }
      clock.hidden = false;
      setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    tick();
  }

  // ---- the archive
  const past = $("drop-past");
  if (!data.past.length) {
    past.closest(".archive").classList.add("archive--empty");
    past.append(el("p", "archive__empty", `Issue ${cur.no} is the first.`));
    return;
  }
  const ul = el("ul", "archive__list");
  data.past.forEach((d) => {
    const li = el("li", "archive__item");
    if (d.image) {
      const img = el("img");
      img.src = d.image; img.alt = ""; img.loading = "lazy";
      li.append(img);
    }
    li.append(el("p", "archive__no", `Drop ${d.no}`), el("h3", null, d.title));
    if (d.shipped) li.append(el("p", "archive__date", new Date(d.shipped + "T12:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" })));
    if (d.blurb) li.append(el("p", null, d.blurb));
    ul.append(li);
  });
  past.append(ul);
})();
