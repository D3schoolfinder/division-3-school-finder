// Display settings: text size, colors and easier reading. Loaded first so a saved choice shows right away.
// Choices stay in this browser only.
(function () {
  "use strict";
  var KEY = "d3-display", root = document.documentElement;
  var OPTIONS = {text: ["normal", "large", "xlarge"], colors: ["standard", "contrast", "dark"], reading: ["standard", "easy"]};
  function usual() { // follows the device's own "more contrast" setting until the visitor picks something
    var more = window.matchMedia && matchMedia("(prefers-contrast: more)").matches;
    return {text: "normal", colors: more ? "contrast" : "standard", reading: "standard"};
  }
  function load() { // ignores anything damaged
    var now = usual(), raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
    if (raw && typeof raw === "object") Object.keys(OPTIONS).forEach(function (k) { if (OPTIONS[k].indexOf(raw[k]) > -1) now[k] = raw[k]; });
    return now;
  }
  var now = load();
  function apply() { Object.keys(OPTIONS).forEach(function (k) { root.setAttribute("data-" + k, now[k]); }); }
  apply();

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("display"), say = document.getElementById("displaySaid");
    function paint() { Object.keys(OPTIONS).forEach(function (k) { form.elements[k].value = now[k]; }); }
    paint(); form.hidden = false;
    form.addEventListener("submit", function (e) { e.preventDefault(); });
    form.addEventListener("change", function () {
      Object.keys(OPTIONS).forEach(function (k) { now[k] = form.elements[k].value; });
      apply();
      try { localStorage.setItem(KEY, JSON.stringify(now)); say.textContent = "Saved on this device."; }
      catch (e) { say.textContent = "Changed for this visit. This browser doesn't allow saving."; }
    });
    document.getElementById("displayReset").onclick = function () {
      try { localStorage.removeItem(KEY); } catch (e) { /* nothing was stored */ }
      now = usual(); apply(); paint(); say.textContent = "Display settings are back to normal.";
    };
    window.addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) { now = load(); apply(); paint(); } });
  });
})();
