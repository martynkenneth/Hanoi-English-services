(function () {
  const TIER_ORDER = { prime: 0, featured: 1, free: 2 };

  const categoryGrid = document.getElementById("categoryGrid");
  const listingsEl = document.getElementById("listings");
  const searchInput = document.getElementById("searchInput");
  const resultsCount = document.getElementById("resultsCount");
  const clearFiltersBtn = document.getElementById("clearFilters");

  // A typo in data/listings.js stops that file executing, so LISTINGS never
  // gets defined and every listing vanishes. Say so plainly instead of
  // leaving a blank page with no clue what went wrong.
  if (typeof LISTINGS === "undefined" || typeof CATEGORIES === "undefined") {
    listingsEl.innerHTML =
      '<div class="empty-state">' +
      "<strong>The listings file has a syntax error.</strong><br>" +
      "Nothing is broken permanently — data/listings.js just couldn't be read, " +
      "usually a missing comma or an unclosed quote in the entry you edited last.<br>" +
      "Open the browser console (F12) to see the exact line." +
      "</div>";
    return;
  }

  // Drop entries that would render as a broken card, and say which and why in
  // the console. One bad listing should never take the other 40 down with it.
  const VALID_TIERS = ["free", "featured", "prime"];
  const seenIds = new Set();
  const rejected = [];

  const CLEAN_LISTINGS = LISTINGS.filter((l, i) => {
    const where = `entry #${i + 1} (${(l && l.name) || l?.id || "unnamed"})`;
    if (!l || typeof l !== "object") {
      rejected.push(`${where}: not a listing object`);
      return false;
    }
    if (!l.name) {
      rejected.push(`${where}: missing "name"`);
      return false;
    }
    if (!CATEGORIES.some((c) => c.key === l.category)) {
      rejected.push(`${where}: category "${l.category}" is not in CATEGORIES`);
      return false;
    }
    if (l.id && seenIds.has(l.id)) {
      rejected.push(`${where}: duplicate id "${l.id}"`);
      return false;
    }
    if (l.id) seenIds.add(l.id);
    if (l.tier && !VALID_TIERS.includes(l.tier)) {
      // Not fatal — just fall back to a free listing rather than dropping it.
      rejected.push(`${where}: unknown tier "${l.tier}", treated as "free"`);
      l.tier = "free";
    }
    return true;
  });

  if (rejected.length) {
    console.warn(
      "[Hanoi Directory] " +
        rejected.length +
        " listing problem(s) found in data/listings.js:\n  - " +
        rejected.join("\n  - ")
    );
  }

  let activeCategory = null; // null = all categories
  let searchTerm = "";

  function categoryMeta(key) {
    return CATEGORIES.find((c) => c.key === key);
  }

  // Business details are hand-typed into data/listings.js, so an stray "&" or
  // "<" in a name would otherwise break the page silently.
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Only allow real web links through to href. A bare "example.com" gets
  // https:// added; anything carrying another scheme (javascript:, data:) is
  // dropped rather than linked.
  function safeUrl(url) {
    const trimmed = String(url || "").trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) return esc(trimmed);
    if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return "";
    return esc("https://" + trimmed.replace(/^\/+/, ""));
  }

  function renderCategoryChips() {
    const allChip = document.createElement("button");
    allChip.className = "chip active";
    allChip.textContent = "All Services";
    allChip.dataset.key = "";
    categoryGrid.appendChild(allChip);

    CATEGORIES.forEach((cat) => {
      const chip = document.createElement("button");
      chip.className = "chip";
      chip.dataset.key = cat.key;
      chip.innerHTML = `${cat.icon} ${cat.label}`;
      categoryGrid.appendChild(chip);
    });

    categoryGrid.addEventListener("click", (e) => {
      const chip = e.target.closest(".chip");
      if (!chip) return;
      activeCategory = chip.dataset.key || null;
      [...categoryGrid.children].forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      render();
    });
  }

  function matchesSearch(listing, term) {
    if (!term) return true;
    const cat = categoryMeta(listing.category);
    const haystack = [
      listing.name,
      listing.description,
      listing.address,
      cat ? cat.label : "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(term);
  }

  // A listing that paid for its placement must not pass PageRank to the
  // business through it. Google treats a link bought with money as a link
  // scheme unless it carries rel="sponsored", and the penalty would land on
  // this site — which would make every slot already sold worth nothing.
  // Free listings are editorial, nobody paid for them, so they stay as they
  // are. Keyed off the tier rather than the renderer, so a paid listing drawn
  // as a row is marked too.
  function webRel(listing) {
    const paid = listing.tier === "prime" || listing.tier === "featured";
    return paid ? "noopener sponsored" : "noopener";
  }

  function cardHtml(listing, showCategory) {
    const isFeatured = listing.tier === "featured" || listing.tier === "prime";
    const badge =
      listing.tier === "prime"
        ? `<span class="badge-featured badge-prime">👑 Prime</span>`
        : listing.tier === "featured"
        ? `<span class="badge-featured badge-feat">⭐ Featured</span>`
        : "";
    const phoneHref = (listing.phone || "").replace(/[^\d+]/g, "");
    const callBtn = listing.phone
      ? `<a href="tel:${esc(phoneHref)}">📞 Call</a>`
      : "";
    // A referral link is an extra button, not a replacement for the website.
    // Someone clicking "Website" expects the clinic's own site, and sending
    // them through a partner funnel instead would be a small dishonesty.
    // It carries rel="sponsored" as Google asks for paid links, and the card
    // says plainly that a fee may be earned.
    const ref = safeUrl(listing.referralUrl);
    const url = safeUrl(listing.website);
    const webBtn = url
      ? `<a class="${ref ? "" : "primary"}" href="${url}" target="_blank" rel="${webRel(listing)}">🌐 Website</a>`
      : "";
    const bookBtn = ref
      ? `<a class="primary" href="${ref}" target="_blank" rel="noopener sponsored nofollow">📅 Book</a>`
      : "";
    const refNote = ref
      ? `<div class="meta ref-note">We may earn a fee if you book through this link. It does not affect placement.</div>`
      : "";
    // Two different states, deliberately worded differently: a sample is
    // invented and must go, whereas an unverified listing is a real business
    // whose phone and address nobody has confirmed yet.
    const sampleNote = listing.sample
      ? `<div class="meta">🧪 sample listing — replace with a real business</div>`
      : listing.unverified
      ? `<div class="meta">⚠️ details not confirmed yet — please check before visiting</div>`
      : "";
    // On the spotlight row the category is useful context; inside a category
    // section it would just repeat the heading.
    const catMeta = categoryMeta(listing.category);
    const catNote =
      showCategory && catMeta
        ? `<div class="meta">${catMeta.icon} ${esc(catMeta.label)}</div>`
        : "";

    return `
      <div class="card ${isFeatured ? "featured" : ""}">
        ${badge}
        <span class="english-level">English: ${esc(listing.englishLevel || "Unknown")}</span>
        <h3>${esc(listing.name)}</h3>
        <p class="desc">${esc(listing.description)}</p>
        <div class="meta">📍 ${esc(listing.address || "Hanoi")}</div>
        ${catNote}
        ${sampleNote}
        ${refNote}
        <div class="card-actions">${callBtn}${webBtn}${bookBtn}</div>
      </div>
    `;
  }

  // Free listings render as a compact row rather than a card. Paid placement
  // has to look different from unpaid or there is nothing to sell — but the
  // row still carries name, description, district, English level and both
  // contact links, because a directory whose free listings are useless stops
  // being worth visiting at all.
  function rowHtml(listing) {
    const phoneHref = (listing.phone || "").replace(/[^\d+]/g, "");
    const callBtn = listing.phone
      ? `<a href="tel:${esc(phoneHref)}">📞 Call</a>`
      : "";
    const ref = safeUrl(listing.referralUrl);
    const url = safeUrl(listing.website);
    const webBtn = url
      ? `<a href="${url}" target="_blank" rel="${webRel(listing)}">🌐 Website</a>`
      : "";
    const bookBtn = ref
      ? `<a href="${ref}" target="_blank" rel="noopener sponsored nofollow">📅 Book</a>`
      : "";
    const flag = listing.sample
      ? `<span class="row-flag">🧪 sample</span>`
      : listing.unverified
      ? `<span class="row-flag">⚠️ unconfirmed</span>`
      : "";
    return `
      <div class="row">
        <div class="row-main">
          <h3>${esc(listing.name)} ${flag}</h3>
          <p class="row-desc">${esc(listing.description)}</p>
          <div class="row-meta">📍 ${esc(listing.address || "Hanoi")} · English: ${esc(listing.englishLevel || "Unknown")}</div>
        </div>
        <div class="row-actions">${callBtn}${webBtn}${bookBtn}</div>
      </div>
    `;
  }

  function render() {
    const term = searchTerm.trim().toLowerCase();
    clearFiltersBtn.hidden = !(activeCategory || term);

    const categoriesToShow = activeCategory
      ? CATEGORIES.filter((c) => c.key === activeCategory)
      : CATEGORIES;

    let totalResults = 0;
    let html = "";

    // Filtering to a category is the moment someone is deciding between
    // businesses — which is exactly when the price guide is useful. The chips
    // filter in place rather than navigating, so without this the guides were
    // only reachable from the links at the foot of the page.
    const guide = (window.GUIDE_INFO || {})[activeCategory];
    if (activeCategory && guide) {
      html += `
        <a class="guide-banner" href="/guides/${encodeURIComponent(guide.slug)}/">
          <span class="guide-banner-text">
            <strong>${esc(guide.q)}</strong>
            Real price ranges and what to check before you book, updated August 2026.
          </span>
          <span class="guide-banner-cta">Read the guide →</span>
        </a>
      `;
    }

    // Prime listings get a spotlight at the top of the homepage, across every
    // category. Only when nothing is filtered, so it never hides real results.
    const primes = CLEAN_LISTINGS.filter((l) => l.tier === "prime");
    if (!activeCategory && !term && primes.length) {
      html += `
        <section class="category-section spotlight">
          <h2 class="category-title">👑 Featured this week <span class="count">(${primes.length})</span></h2>
          <div class="card-grid">
            ${primes.map((l) => cardHtml(l, true)).join("")}
          </div>
        </section>
      `;
    }

    categoriesToShow.forEach((cat) => {
      const items = CLEAN_LISTINGS.filter(
        (l) => l.category === cat.key && matchesSearch(l, term)
      ).sort((a, b) => (TIER_ORDER[a.tier] ?? 2) - (TIER_ORDER[b.tier] ?? 2));

      if (items.length === 0) return;
      totalResults += items.length;

      const paid = items.filter(
        (l) => l.tier === "prime" || l.tier === "featured"
      );
      const free = items.filter(
        (l) => l.tier !== "prime" && l.tier !== "featured"
      );

      html += `
        <section class="category-section">
          <h2 class="category-title">${cat.icon} ${esc(cat.label)} <span class="count">(${items.length})</span></h2>
          ${
            paid.length
              ? `<div class="card-grid">${paid
                  .map((l) => cardHtml(l, false))
                  .join("")}</div>`
              : ""
          }
          ${
            free.length
              ? `<div class="listing-list">${free.map(rowHtml).join("")}</div>`
              : ""
          }
        </section>
      `;
    });

    if (totalResults === 0) {
      html = `<div class="empty-state">No listings match yet. New businesses are added daily — check back soon, or <a href="#advertise">get your business listed</a>.</div>`;
    }

    listingsEl.innerHTML = html;
    resultsCount.textContent = `${totalResults} listing${totalResults === 1 ? "" : "s"}`;
  }

  searchInput.addEventListener("input", (e) => {
    searchTerm = e.target.value;
    render();
  });

  clearFiltersBtn.addEventListener("click", () => {
    activeCategory = null;
    searchTerm = "";
    searchInput.value = "";
    [...categoryGrid.children].forEach((c, i) =>
      c.classList.toggle("active", i === 0)
    );
    render();
  });

  renderCategoryChips();
  render();
})();
