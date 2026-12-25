/* Signet Artists — GA4 event instrumentation (WEBSITE-PLAN.md §7).
   Seven events, nothing more: lead_submit, cta_click, email_click,
   pricing_engaged, roster_filter, nav_click, ai_referral. No-ops cleanly if
   gtag is absent or blocked. */
(function () {
  "use strict";

  function send(name, params) {
    try {
      if (typeof window.gtag !== "function") return;
      var p = params || {};
      p.page = location.pathname;
      p.transport_type = "beacon"; // survives the navigation on links/submits
      window.gtag("event", name, p);
    } catch (e) { /* analytics must never break the page */ }
  }

  // cta_click: .btn and .act-card-link anchors into contact/ (with or without
  // a pick — Inquire links carry #act=<id>) plus the form's Send button.
  // email_click: any mailto link. One delegated listener covers both;
  // capture phase so a stopPropagation elsewhere can't swallow them.
  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest && e.target.closest("a, button");
    if (!el) return;
    var href = el.getAttribute("href") || "";
    if (href.slice(0, 7) === "mailto:") return send("email_click");
    if (!el.classList.contains("btn") && !el.classList.contains("act-card-link")) return;
    if (el.tagName === "A" && !/contact\/(\?[^#]*|#[a-z-]+=.*)?$/.test(href)) return;
    var label = (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 100);
    send("cta_click", { label: label });
  }, true);

  // nav_click: a link in the desktop row, the mobile menu or the footer
  // (2026-11-02). Until this a header click and a body link were the same
  // page view, so nothing said which nav items people use. The params are
  // GA's predefined Link text / Link URL / Link classes dimensions, readable
  // in reports with no custom definition: link_classes carries WHERE the link
  // sat (nav-desktop, nav-mobile, site-footer), not the link's own classes.
  // Mailto links stay email_click only.
  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest && e.target.closest("a");
    if (!el) return;
    var where = el.closest(".nav-desktop, .nav-mobile, .site-footer");
    if (!where) return;
    var href = el.getAttribute("href") || "";
    if (href.slice(0, 7) === "mailto:") return;
    send("nav_click", {
      link_text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 100),
      link_url: href,
      link_classes: where.className.split(" ")[0]
    });
  }, true);

  // lead_submit: observe the formsubmit.co POST without touching it —
  // no preventDefault, the browser submit proceeds untouched.
  document.addEventListener("submit", function (e) {
    var action = e.target && e.target.getAttribute
      ? e.target.getAttribute("action") || "" : "";
    if (action.indexOf("formsubmit.co") !== -1) send("lead_submit");
  }, true);

  // roster_filter: a sort chip on the roster page was clicked (the selects
  // until 2026-11-11). facet is "night", value the kind of event picked;
  // clicking the picked chip again sends "any". A size chip (data-size) sends
  // facet "size" with the size picked.
  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("[data-fit], [data-size]") : null;
    if (!el || !el.closest("#roster-filters")) return;
    var on = el.getAttribute("aria-pressed") === "true";
    var size = el.getAttribute("data-size");
    send("roster_filter", {
      facet: size ? "size" : "night",
      value: on ? "any" : size || el.getAttribute("data-fit")
    });
  }, true);

  // pricing_engaged: first .rate-table scrolled into view, once per page view.
  // Since 2026-09-04 the table that carries that class is the MARKET table
  // (build.py market_table), so the event still means what it always meant:
  // a reader reached the money block and read it. No change was needed here.
  // ai_referral: a visit that arrives from an AI assistant, once per session.
  // ai_source is the assistant's host (bing.com/chat for Copilot in Bing,
  // when the referrer carries its path).
  (function () {
    var AI = ["chatgpt.com", "chat.openai.com", "perplexity.ai", "copilot.microsoft.com", "gemini.google.com", "claude.ai"];
    try {
      if (typeof window.gtag !== "function" || !document.referrer) return;
      var r = new URL(document.referrer);
      var host = r.hostname.replace(/^www\./, "");
      var source = "";
      for (var i = 0; i < AI.length; i++) {
        if (host === AI[i] || host.slice(-(AI[i].length + 1)) === "." + AI[i]) { source = AI[i]; break; }
      }
      if (!source && host === "bing.com" && /^\/chat/.test(r.pathname)) source = "bing.com/chat";
      if (!source || sessionStorage.getItem("signet_ai_referral")) return;
      sessionStorage.setItem("signet_ai_referral", source);
      send("ai_referral", { ai_source: source });
    } catch (e) { /* analytics must never break the page */ }
  })();

  var tables = document.querySelectorAll(".rate-table");
  if (tables.length && "IntersectionObserver" in window) {
    var fired = false; // latch: a pending batch can land after disconnect()
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (fired || !entries[i].isIntersecting) continue;
        fired = true;
        io.disconnect();
        send("pricing_engaged");
      }
    }, { threshold: 0.4 });
    for (var i = 0; i < tables.length; i++) io.observe(tables[i]);
  }
})();
