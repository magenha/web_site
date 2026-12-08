/* Genealogy in Cuba: star ratings and reviewed comments from the public JSON files, and the researcher-suggestion form link. */
(() => {
  // The Google Forms link for suggesting researchers (one place for both languages). After changing it, change
  // "cuba.js?v=…" in cuba.html and es/cuba.html. If it is empty the button stays hidden and an "available soon" note shows.
  const SUGGEST_FORM_URL = "https://docs.google.com/forms/d/e/1FAIpQLScU7KNUAJjjg-7YLSh8cqpxVzErE-y85svE0p9ZIXLVGLYwCw/viewform";

  const es = document.documentElement.lang === "es";
  const T = es ? {
    locale: "es-ES",
    none: "Sin valoraciones todavía",
    unavailable: "Las valoraciones no están disponibles en este momento.",
    average: "Valoración media:",
    count: n => (n === 1 ? "1 valoración" : `${n.toLocaleString("es-ES")} valoraciones`)
  } : {
    locale: "en-GB",
    none: "No ratings yet",
    unavailable: "Ratings are not available right now.",
    average: "Average rating:",
    count: n => (n === 1 ? "1 rating" : `${n.toLocaleString("en-GB")} ratings`)
  };

  const suggestLink = document.querySelector("[data-suggest-form]");
  const suggestPending = document.querySelector("[data-suggest-pending]");
  if (suggestLink && /^https:\/\//.test(SUGGEST_FORM_URL)) {
    suggestLink.href = SUGGEST_FORM_URL;
    suggestLink.hidden = false;
    if (suggestPending) suggestPending.hidden = true;
  }

  const list = document.querySelector("[data-ratings-url]");
  if (!list) return;
  const cards = [...list.querySelectorAll("[data-researcher]")];

  // state: "ok" (entry with ratings), "none" (no ratings yet) or "unavailable" (file or entry unusable).
  const show = (card, entry, failed) => {
    const box = card.querySelector("[data-rating]");
    const text = card.querySelector("[data-rating-text]");
    const fill = card.querySelector(".rating__fill");
    if (!box || !text || !fill) return;

    const count = entry && Number.isInteger(entry.rating_count) ? entry.rating_count : 0;
    const average = entry && typeof entry.average_rating === "number" ? entry.average_rating : null;
    let state = "ok";
    if (failed) state = "unavailable";
    else if (count < 1) state = "none";
    else if (average === null || average < 1 || average > 5) state = "unavailable";   // never shown as 0/5

    box.classList.toggle("rating--empty", state === "none");
    box.classList.toggle("rating--unavailable", state === "unavailable");
    text.textContent = "";
    if (state !== "ok") {
      fill.style.width = "0";
      text.textContent = state === "none" ? T.none : T.unavailable;
      return;
    }
    const rounded = Math.round(average * 10) / 10;
    fill.style.width = `${(rounded / 5) * 100}%`;
    const label = document.createElement("span");
    label.className = "sr-only";
    label.textContent = `${T.average} `;
    const shown = rounded.toLocaleString(T.locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    text.append(label, `${shown}/5 — ${T.count(count)}`);
  };

  fetch(list.dataset.ratingsUrl, { cache: "no-cache" })
    .then(response => {
      if (!response.ok) throw new Error("Ratings unavailable");
      return response.json();
    })
    .then(data => {
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Unexpected ratings file");
      cards.forEach(card => {
        const id = card.dataset.researcher;
        show(card, Object.prototype.hasOwnProperty.call(data, id) ? data[id] : null, false);
      });
    })
    .catch(() => cards.forEach(card => show(card, null, true)));

  // ---------------------------------------------------------------------------------------------------- comments
  // MAGENHA_DATA/cuba_researchers_comments.json = {researcher id: [{rating, month "YYYY-MM", langs ["es"|"en"], text}]},
  // written by the MAGENHA Manager only with authorised comments that passed its privacy filters or the owner's review.
  // Each card with comments gets «Read N comments», which opens one shared modal with star and language filters.
  // Everything is inserted as text (textContent), never as HTML.
  const commentsUrl = list.dataset.commentsUrl;
  const dialogWorks = typeof HTMLDialogElement === "function" && "showModal" in HTMLDialogElement.prototype;
  if (!commentsUrl || !dialogWorks) return;

  const C = es ? {
    open: n => (n === 1 ? "Leer 1 comentario" : `Leer ${n.toLocaleString("es-ES")} comentarios`),
    eyebrow: "Comentarios",
    title: name => `Qué dicen de ${name}`,
    note: "Opiniones de personas que declaran haber usado este servicio y que autorizaron su publicación. MAGENHA las revisa para proteger datos personales; no las corrige ni las traduce.",
    stars: "Estrellas", allStars: "Todas", lang: "Idioma", allLangs: "Todos", langNames: { es: "Español", en: "Inglés" },
    showing: (a, b) => (a === b ? (b === 1 ? "1 comentario" : `${b} comentarios`) : `${a} de ${b} comentarios`),
    empty: "Ningún comentario con estos filtros.",
    omitted: "[…] Texto omitido por MAGENHA para proteger datos personales.",
    outOf: n => `${n} de 5 estrellas`, close: "Cerrar"
  } : {
    open: n => (n === 1 ? "Read 1 comment" : `Read ${n.toLocaleString("en-US")} comments`),
    eyebrow: "Comments",
    title: name => `What clients say about ${name}`,
    note: "Opinions from people who state that they used this service and agreed to their publication. MAGENHA reviews them to protect personal data; it does not correct or translate them.",
    stars: "Stars", allStars: "All", lang: "Language", allLangs: "All", langNames: { es: "Spanish", en: "English" },
    showing: (a, b) => (a === b ? (b === 1 ? "1 comment" : `${b} comments`) : `${a} of ${b} comments`),
    empty: "No comments match these filters.",
    omitted: "[…] Text left out by MAGENHA to protect personal data.",
    outOf: n => `${n} out of 5 stars`, close: "Close"
  };
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };
  const monthName = month => {
    const m = /^(\d{4})-(\d{2})$/.exec(month || "");
    if (!m) return "";
    return new Date(Number(m[1]), Number(m[2]) - 1, 1).toLocaleDateString(es ? "es-ES" : "en-US", { month: "long", year: "numeric" });
  };
  const valid = c => c && typeof c.text === "string" && c.text.trim() && Number.isInteger(c.rating) && c.rating >= 1 && c.rating <= 5;

  // the shared modal
  const dialog = make("dialog", "comments-dialog");
  dialog.setAttribute("aria-labelledby", "comments-dialog-title");
  const inner = make("div", "comments-dialog__inner");
  const head = make("header", "comments-dialog__head");
  const heading = make("div");
  heading.append(make("p", "eyebrow", C.eyebrow));
  const title = make("h2", "comments-dialog__title");
  title.id = "comments-dialog-title";
  heading.append(title);
  const closeButton = make("button", "comments-dialog__close");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", C.close);
  closeButton.append(make("span", null, "×"));
  closeButton.firstChild.setAttribute("aria-hidden", "true");
  head.append(heading, closeButton);
  const filters = make("div", "comments-filters");
  const count = make("p", "comments-dialog__count");
  count.setAttribute("aria-live", "polite");
  const listBox = make("ol", "comments-list");
  inner.append(head, make("p", "comments-dialog__note", C.note), filters, count, listBox);
  dialog.append(inner);
  document.body.append(dialog);

  let opener = null;
  const close = () => { if (dialog.open) dialog.close(); };
  closeButton.addEventListener("click", close);
  dialog.addEventListener("click", e => { if (e.target === dialog) close(); });      // click on the backdrop
  dialog.addEventListener("close", () => {
    document.documentElement.classList.remove("has-comments-dialog");
    if (opener) opener.focus();
  });

  const chipGroup = (label, options, current, onPick) => {
    const group = make("div", "comments-filters__group");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    group.append(make("span", "comments-filters__label", label));
    options.forEach(([value, text, aria]) => {
      const chip = make("button", "comments-chip", text);
      chip.type = "button";
      chip.setAttribute("aria-pressed", String(value === current));
      if (aria) chip.setAttribute("aria-label", aria);
      chip.addEventListener("click", () => onPick(value));
      group.append(chip);
    });
    return group;
  };

  const render = (comments, state) => {
    filters.textContent = "";
    const ratings = [...new Set(comments.map(c => c.rating))].sort((a, b) => b - a);
    const langs = ["es", "en"].filter(l => comments.some(c => (c.langs || []).includes(l)));
    const rerender = change => render(comments, Object.assign(state, change));
    if (ratings.length > 1) {
      filters.append(chipGroup(C.stars, [["all", C.allStars], ...ratings.map(r => [r, `${r} ★`, C.outOf(r)])],
                               state.rating, value => rerender({ rating: value })));
    }
    if (langs.length > 1) {
      filters.append(chipGroup(C.lang, [["all", C.allLangs], ...langs.map(l => [l, C.langNames[l]])],
                               state.lang, value => rerender({ lang: value })));
    }
    filters.hidden = !filters.childElementCount;
    const shown = comments.filter(c => (state.rating === "all" || c.rating === state.rating)
                                       && (state.lang === "all" || (c.langs || []).includes(state.lang)));
    count.textContent = shown.length ? C.showing(shown.length, comments.length) : C.empty;
    listBox.textContent = "";
    shown.forEach(c => {
      const item = make("li", "comment");
      const meta = make("p", "comment__meta");
      const stars = make("span", "comment__stars");
      stars.setAttribute("role", "img");
      stars.setAttribute("aria-label", C.outOf(c.rating));
      stars.append(make("span", "comment__stars-on", "★".repeat(c.rating)), make("span", "comment__stars-off", "★".repeat(5 - c.rating)));
      meta.append(stars);
      const when = monthName(c.month);
      if (when) meta.append(make("span", "comment__date", when));
      const quote = make("blockquote", "comment__text");
      c.text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).forEach(p => quote.append(make("p", null, p)));
      item.append(meta, quote);
      if (c.text.includes("[…]")) item.append(make("p", "comment__omitted", C.omitted));
      listBox.append(item);
    });
  };

  const openFor = (card, comments, button) => {
    const name = card.querySelector(".researcher-card__name");
    title.textContent = C.title(name ? name.textContent.trim() : "");
    render(comments, { rating: "all", lang: "all" });
    opener = button;
    document.documentElement.classList.add("has-comments-dialog");
    dialog.showModal();
    inner.scrollTop = 0;
    closeButton.focus();
  };

  fetch(commentsUrl, { cache: "no-cache" })
    .then(response => {
      if (!response.ok) throw new Error("Comments unavailable");
      return response.json();
    })
    .then(data => {
      if (!data || typeof data !== "object" || Array.isArray(data)) return;
      cards.forEach(card => {
        const id = card.dataset.researcher;
        const entries = Object.prototype.hasOwnProperty.call(data, id) && Array.isArray(data[id]) ? data[id].filter(valid) : [];
        const box = card.querySelector(".researcher-card__rating");
        const rating = card.querySelector("[data-rating]");
        if (!entries.length || !box || !rating) return;
        const score = make("div", "researcher-card__score");
        rating.replaceWith(score);
        const button = make("button", "comments-open", C.open(entries.length));
        button.type = "button";
        button.setAttribute("aria-haspopup", "dialog");
        button.addEventListener("click", () => openFor(card, entries, button));
        score.append(rating, button);
      });
    })
    .catch(() => {});        // no comments file: the cards simply have no comments button
})();
