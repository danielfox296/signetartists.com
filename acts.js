/* The acts UI.
 *
 * Two behaviours, both guarded on the elements they need, so the one file
 * loads on the roster page and the contact page and does the right thing on
 * each: sorting the roster, and preselecting the act on the contact form.
 *
 * Progressive enhancement: the sort bar ships hidden in the HTML and this
 * file unhides it. With script off, or if this file fails to load, every act
 * on the roster is still on the page in its usual order.
 *
 * The roster sorts and never hides. The bar carries two groups: the types of
 * event (the cards' data-buckets) and the sizes (Solo, Duo, Trio, Band, DJ,
 * from the cards' data-configs). One of each can be picked. The acts that
 * suit every pick, from both lanes, gather in one group at the top of the
 * roster under a line that names the pick, and the rest stay in their lanes
 * under a heading. Picking a choice again, or Reset, undoes it. A choice no
 * act would suit beside the other pick is switched off until that pick
 * changes.
 *
 * ?night=<bucket> and ?size=<id> open the page sorted, and the address keeps
 * up with the picks, so coming back from an act's page finds the roster as
 * it was left.
 */
(function () {
  "use strict";

  var bar = document.getElementById("roster-filters");
  var grids = Array.prototype.slice.call(document.querySelectorAll(".roster-grid--sort"));
  if (!bar || !grids.length) return;

  var opts = Array.prototype.slice.call(bar.querySelectorAll("[data-fit], [data-size]"));
  if (!opts.length) return;
  var section = bar.closest("section") || bar.parentNode;
  var reset = document.getElementById("filter-reset");
  var countEl = document.getElementById("filter-count");
  var moreText = bar.getAttribute("data-more") || "";
  var sortedText = bar.getAttribute("data-sorted") || "";

  // Each grid's cards in the order the build wrote them.
  var order = grids.map(function (grid) {
    return Array.prototype.slice.call(grid.querySelectorAll(".act-card"));
  });
  var every = [].concat.apply([], order);

  // The picks: one kind of event and one size, either or both empty.
  var picked = { night: "", size: "" };

  function facetOf(opt) { return opt.hasAttribute("data-size") ? "size" : "night"; }
  function idOf(opt) { return opt.getAttribute("data-size") || opt.getAttribute("data-fit"); }

  function words(card, attr) {
    return (card.getAttribute(attr) || "").split(/\s+/).filter(Boolean);
  }

  function fitsNight(card, id) {
    return !id || words(card, "data-buckets").indexOf(id) !== -1;
  }

  function fitsSize(card, id) {
    if (!id) return true;
    return words(card, "data-configs").some(function (c) {
      if (id === "band") return c !== "dj" && c !== "solo" && c !== "duo" && c !== "trio";
      return c === id;
    });
  }

  function fits(card, pick) {
    return fitsNight(card, pick.night) && fitsSize(card, pick.size);
  }

  function labelOf(facet, id) {
    for (var i = 0; i < opts.length; i += 1) {
      if (facetOf(opts[i]) === facet && idOf(opts[i]) === id) return opts[i].textContent;
    }
    return "";
  }

  // "Cocktail", "Trio", or the two together as "Cocktail trio".
  function label() {
    var night = labelOf("night", picked.night);
    var size = labelOf("size", picked.size);
    if (night && size) return night + " " + (size === size.toUpperCase() ? size : size.toLowerCase());
    return night || size;
  }

  // The group the picked acts gather in, and the heading over the rest. Both
  // sit between the status line and the first lane.
  var lanes = grids.map(function (grid) { return grid.closest(".roster-lane"); });
  var found = document.createElement("div");
  found.className = "roster-grid roster-grid--photo roster-grid--sort roster-found";
  found.hidden = true;
  var restHead = document.createElement("p");
  restHead.className = "roster-rest";
  restHead.textContent = moreText;
  restHead.hidden = true;
  var first = lanes[0] || grids[0];
  first.parentNode.insertBefore(found, first);
  first.parentNode.insertBefore(restHead, first);

  // Rows never end on one card under three or more: the last two cards of
  // such a group start a row of their own.
  function tracks(grid) {
    var t = getComputedStyle(grid).gridTemplateColumns;
    if (!t || t === "none") return 1;
    return t.replace(/\[[^\]]*\]/g, " ").split(/\s+/).filter(Boolean).length;
  }

  function even(grid, cards) {
    var cols = tracks(grid);
    cards.forEach(function (card) { card.style.gridColumnStart = ""; });
    if (cols >= 3 && cards.length > cols && cards.length % cols === 1) {
      cards[cards.length - 2].style.gridColumnStart = "1";
    }
  }

  // Each grid with the cards it holds now, for evening the rows again when
  // the window changes width.
  var laid = [];

  function apply() {
    var on = !!(picked.night || picked.size);

    opts.forEach(function (opt) {
      var facet = facetOf(opt);
      var id = idOf(opt);
      var pressed = picked[facet] === id;
      opt.setAttribute("aria-pressed", pressed ? "true" : "false");
      // Would any act suit this choice beside the other group's pick?
      var trial = { night: picked.night, size: picked.size };
      trial[facet] = id;
      opt.disabled = !pressed && !every.some(function (card) { return fits(card, trial); });
    });

    every.forEach(function (card) {
      card.classList.toggle("is-fit", on && fits(card, picked));
      card.classList.remove("is-moved");
      var tags = card.querySelectorAll(".pill[data-bucket]");
      for (var i = 0; i < tags.length; i += 1) {
        tags[i].classList.toggle("pill--on", !!picked.night && tags[i].getAttribute("data-bucket") === picked.night);
      }
    });

    var top = on ? every.filter(function (c) { return fits(c, picked); }) : [];
    top.forEach(function (card) { found.appendChild(card); });
    found.hidden = !top.length;
    laid = [[found, top]];

    var left = 0;
    grids.forEach(function (grid, g) {
      var rest = on ? order[g].filter(function (c) { return !fits(c, picked); }) : order[g];
      rest.forEach(function (card) { grid.appendChild(card); });
      if (lanes[g]) lanes[g].hidden = !rest.length;
      left += rest.length;
      laid.push([grid, rest]);
    });
    restHead.hidden = !(top.length && left);
    laid.forEach(function (pair) { even(pair[0], pair[1]); });

    if (countEl) countEl.textContent = on ? sortedText.replace("{label}", label()) : "";
    if (reset) reset.hidden = !on;
    bar.setAttribute("data-picked", on ? "true" : "");
    section.classList.toggle("is-sorted", on);
  }

  // The address keeps the picks, without adding a step to the Back button.
  function remember() {
    if (!window.history || !history.replaceState) return;
    var kept = window.location.search.replace(/^\?/, "").split("&").filter(function (pair) {
      return pair && !/^(night|size)=/.test(pair);
    });
    if (picked.night) kept.push("night=" + encodeURIComponent(picked.night));
    if (picked.size) kept.push("size=" + encodeURIComponent(picked.size));
    try {
      history.replaceState(history.state, "", window.location.pathname + (kept.length ? "?" + kept.join("&") : "") + window.location.hash);
    } catch (e) {}
  }

  // The bar sits flush under the sticky header.
  var header = document.querySelector(".site-header");
  function place() {
    var h = header ? header.offsetHeight : 0;
    section.style.setProperty("--sort-top", h + "px");
    section.style.setProperty("--sort-height", bar.offsetHeight + "px");
    laid.forEach(function (pair) { even(pair[0], pair[1]); });
  }
  window.addEventListener("resize", place);
  window.addEventListener("load", place);

  // After a pick the top of the roster comes back under the bar, where the
  // acts that suit it are now gathered, and those acts rise into place.
  function show() {
    var top = section.getBoundingClientRect().top - (header ? header.offsetHeight : 0);
    if (top < -4) {
      var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollBy({ top: top, behavior: calm ? "auto" : "smooth" });
    }
    var fit = section.querySelectorAll(".act-card.is-fit");
    for (var i = 0; i < fit.length; i += 1) {
      void fit[i].offsetWidth;
      fit[i].classList.add("is-moved");
    }
  }

  opts.forEach(function (opt) {
    opt.addEventListener("click", function () {
      var facet = facetOf(opt);
      var id = idOf(opt);
      picked[facet] = picked[facet] === id ? "" : id;
      apply();
      remember();
      show();
    });
  });

  if (reset) {
    reset.addEventListener("click", function () {
      picked = { night: "", size: "" };
      apply();
      remember();
    });
  }

  // Open sorted from ?night=<bucket> and ?size=<id>. A value no choice
  // carries is ignored, and so is a size no act would suit beside the kind.
  ["night", "size"].forEach(function (name) {
    var m = new RegExp("[?&]" + name + "=([^&]+)").exec(window.location.search);
    if (!m) return;
    var wanted;
    try { wanted = decodeURIComponent(m[1]); } catch (e) { return; }
    if (!labelOf(name, wanted)) return;
    var trial = { night: picked.night, size: picked.size };
    trial[name] = wanted;
    if (every.some(function (card) { return fits(card, trial); })) picked[name] = wanted;
  });

  // Unhide last: until the listeners are attached the controls would be inert.
  bar.hidden = false;
  apply();
  place();
})();

/* Contact form: what the link that opened it carried, after the # or the ?.
 * The site's own links use the #, so the form stays one address for search
 * engines; links already out in the world may still use the ?. */
function linkPicks() {
  return (window.location.search || "?") + "&" + (window.location.hash || "").replace(/^#/, "");
}

/* Contact form: preselect the act from #act=<id>.
 *
 * Every "Inquire" link on the roster and every CTA on an act page carries the
 * act id. Without this the planner arrives at a blank form having already told
 * us what they wanted, and has to say it twice.
 *
 * Since 2026-09-23 the field ships hidden and disabled, and only appears when
 * the link named an act the select carries. A buyer who arrives any other way
 * never sees a roster-length dropdown, and a disabled select is not submitted,
 * so the enquiry email has no empty Act row. If this never runs the form is
 * still complete without it. */
(function () {
  "use strict";

  var field = document.getElementById("act");
  var wrap = document.getElementById("act-field");
  if (!field || !wrap) return;

  var match = /[?&]act=([^&]+)/.exec(linkPicks());
  if (!match) return;

  var wanted = decodeURIComponent(match[1]);
  var options = field.querySelectorAll("option[data-id]");
  for (var i = 0; i < options.length; i += 1) {
    if (options[i].getAttribute("data-id") === wanted) {
      field.value = options[i].value;
      field.disabled = false;
      wrap.hidden = false;
      return;
    }
  }
})();

/* Contact form: tick a checkbox from the link, the same way. A checkbox with
 * data-param="photo-video" is ticked when the page was opened with
 * #photo-video (any value). */
(function () {
  "use strict";

  var picks = linkPicks();
  var boxes = document.querySelectorAll("input[type=checkbox][data-param]");
  for (var i = 0; i < boxes.length; i += 1) {
    var key = boxes[i].getAttribute("data-param").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp("[?&]" + key + "(=|&|$)").test(picks)) boxes[i].checked = true;
  }
})();

/* Contact form: a one-of choice with data-param="package" ships hidden and
 * disabled, and appears with its choice made when the page was opened with
 * #package=<the choice in lower case, words joined by hyphens>, e.g.
 * #package=photos-and-film. Opened any other way, the form never shows it.
 * A choice that carries data-date-hint also puts that line under the event
 * date while it is shown (#program=weekly: the first night of a weekly program). */
(function () {
  "use strict";

  var picks = linkPicks();
  var sets = document.querySelectorAll("fieldset[data-param]");
  var slug = function (t) {
    return String(t).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  };
  for (var i = 0; i < sets.length; i += 1) {
    var key = sets[i].getAttribute("data-param").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    var match = new RegExp("[?&]" + key + "=([^&]+)").exec(picks);
    if (!match) continue;
    var wanted;
    try {
      wanted = slug(decodeURIComponent(match[1].replace(/\+/g, " ")));
    } catch (e) {
      continue;
    }
    var radios = sets[i].querySelectorAll("input[type=radio]");
    for (var j = 0; j < radios.length; j += 1) {
      if (slug(radios[j].value) === wanted) {
        radios[j].checked = true;
        sets[i].disabled = false;
        sets[i].hidden = false;
        var dateHint = sets[i].getAttribute("data-date-hint");
        var hintLine = document.getElementById("eventDate-hint");
        if (dateHint && hintLine) hintLine.textContent = dateHint;
        break;
      }
    }
  }
})();

/* Contact form: fill the venue from the link. A venue page's button opens
 * the form with #venue=<the venue's name>, and the venue field starts with it. */
(function () {
  "use strict";

  var field = document.getElementById("venue");
  var match = /[?&]venue=([^&]+)/.exec(linkPicks());
  if (!field || !match || field.value) return;
  try {
    field.value = decodeURIComponent(match[1].replace(/\+/g, " "));
  } catch (e) {}
})();
