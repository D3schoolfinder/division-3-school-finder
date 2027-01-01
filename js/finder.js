// Finder page: reads window.D3_DATA, applies every filter together, and draws the cards.
(function () {
  "use strict";
  var data = window.D3_DATA.schools, PAGE = 24, shown = PAGE;
  var $ = function (id) { return document.getElementById(id); };
  var STATES = {AL:"Alabama",AR:"Arkansas",CA:"California",CO:"Colorado",CT:"Connecticut",DC:"District of Columbia",DE:"Delaware",FL:"Florida",GA:"Georgia",IA:"Iowa",IL:"Illinois",IN:"Indiana",KS:"Kansas",KY:"Kentucky",LA:"Louisiana",MA:"Massachusetts",MD:"Maryland",ME:"Maine",MI:"Michigan",MN:"Minnesota",MO:"Missouri",MS:"Mississippi",MT:"Montana",NC:"North Carolina",NE:"Nebraska",NH:"New Hampshire",NJ:"New Jersey",NY:"New York",OH:"Ohio",OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",RI:"Rhode Island",SC:"South Carolina",TN:"Tennessee",TX:"Texas",VA:"Virginia",VT:"Vermont",WA:"Washington",WI:"Wisconsin",WV:"West Virginia"};
  var YEAR = {"2026-27":"listed for 2026-27", "new":"listed for 2026-27", "2024-25":"reported for 2024-25", "check":"reported for 2024-25, not confirmed for 2026-27"};
  var RANK = ["2026-27", "new", "2024-25", "check"];

  // Selectivity levels: [name, from, up to but not including]
  var TIERS = [["Most selective", 0, 15, "under 15% admitted"], ["Highly selective", 15, 30, "15% to 29%"], ["Very selective", 30, 50, "30% to 49%"], ["Moderately selective", 50, 75, "50% to 74%"], ["Less selective", 75, 90, "75% to 89%"], ["Open or nearly open", 90, 101, "90% or more"]];
  function tier(rate) { for (var i = 0; i < 6; i++) if (rate >= TIERS[i][1] && rate < TIERS[i][2]) return i; }

  // Some schools report track and cross country as one item, so it counts for both.
  function groups(sport) {
    if (/^Track and Field \/ Cross/.test(sport)) return ["Track and Field", "Cross Country"];
    if (/^Track and Field/.test(sport)) return ["Track and Field"];
    return sport === "Other Sports" ? [] : [sport];
  }
  var NICK = {"Occidental College": "Oxy", "Johns Hopkins University": "JHU", "Carnegie Mellon University": "CMU", "Case Western Reserve University": "CWRU", "University of Chicago": "UChicago", "Washington University in St. Louis": "WUSTL", "Washington and Lee University": "W&L", "Franklin & Marshall College": "F&M", "University of California, Santa Cruz": "UCSC", "Claremont McKenna College, Harvey Mudd College, and Scripps College": "CMS CMC HMC"}; // extra search words
  var all = {M: {}, W: {}};
  data.forEach(function (s) {
    s.find = {M: {}, W: {}};
    s.teams.forEach(function (t) {
      ["M", "W"].forEach(function (g) {
        if (!t[g]) return;
        groups(t.sport).forEach(function (n) {
          var old = s.find[g][n];
          if (!old || RANK.indexOf(t[g]) < RANK.indexOf(old.status)) s.find[g][n] = {status: t[g], together: / \/ Cross/.test(t.sport)};
          all[g][n] = 1;
        });
      });
    });
    s.sizes = s.members.map(function (m) { return m.enrollment; }).filter(function (x) { return x !== null; });
    s.rates = s.members.map(function (m) { return m.admitRate; }).filter(function (x) { return x !== null; });
    if (s.admitOther !== null) s.rates.push(s.admitOther); // federal sources disagree: keep both
    s.open = !s.rates.length && s.members.some(function (m) { return m.open; });
    s.levels = s.open ? [5] : s.rates.map(tier);
    s.settings = s.members.map(function (m) { return m.setting; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    s.nets = s.members.map(function (m) { return m.aid.net; }).filter(function (x) { return x !== null; });
    s.focus = []; s.members.forEach(function (m) { m.focus.forEach(function (f) { if (s.focus.indexOf(f) < 0) s.focus.push(f); }); });
    s.text = " " + plain([s.name, s.nickname, s.city, STATES[s.state] || "", s.short, NICK[s.name] || ""].concat(s.members.map(function (m) { return m.name; })).join(" "));
  });
  function plain(x) { return x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[–—-]/g, " ").replace(/[^a-z0-9& ]/g, ""); }

  // "St. Joseph", "Saint Joseph" and "st joseph" all mean the same thing.
  function saints(t) { return t.replace(/\b(saint|st) (?=[a-z])/g, "st@"); }
  data.forEach(function (s) { s.text += " " + saints(s.text.trim()) + " " + s.text.replace(/\bst\b/g, "saint"); });

  // Leagues are searched separately from school names, so "UAA" finds the league and nothing else.
  var LEAGUES = {}, COMMON = /\b(athletic|athletics|conference|league|association|intercollegiate|collegiate|freedom|commonwealth)\b/;
  data.forEach(function (s) { LEAGUES[s.conf] = {abbr: plain(s.confAbbr), full: plain(s.conf)}; });
  function findLeagues(q) {
    q = plain(q).replace(/\s+/g, " ").trim().replace(/^the /, "").replace(/ (schools|teams|colleges)$/, "");
    var bare = q.replace(/ (conference|league)$/, "");
    if (q.length < 2) return [];
    var hit = Object.keys(LEAGUES).filter(function (c) {
      var L = LEAGUES[c], core = L.full.replace(/ (conference|league)$/, "");
      return L.abbr && L.abbr === bare || L.full === q || core === bare;
    });
    if (hit.length || !COMMON.test(q)) return hit;
    return Object.keys(LEAGUES).filter(function (c) { return (" " + LEAGUES[c].full).indexOf(" " + q) > -1; });
  }

  // Understands searches that name a sport, such as "SCIAC baseball" or "women's soccer ohio".
  var SPORTS = [], sportOf = {};
  ["M", "W"].forEach(function (g) { Object.keys(all[g]).forEach(function (n) { sportOf[plain(n)] = n; }); });
  [["Track and Field", "track"], ["Cross Country", "xc"], ["Swimming and Diving", "swimming"], ["Swimming and Diving", "diving"], ["Ice Hockey", "hockey"]].forEach(function (x) { if (all.M[x[0]] || all.W[x[0]]) sportOf[x[1]] = x[0]; });
  SPORTS = Object.keys(sportOf).sort(function (a, b) { return b.length - a.length; });
  function readQuery(raw) {
    var out = {leagues: findLeagues(raw), state: "", words: [], sport: "", genders: ["M", "W"]};
    if (out.leagues.length) return out;
    var q = " " + plain(raw).replace(/\s+/g, " ").trim() + " ";
    var hit = SPORTS.filter(function (n) { return q.indexOf(" " + n + " ") > -1; })[0];
    if (hit) {
      out.sport = sportOf[hit]; q = q.replace(" " + hit + " ", " ");
      if (/ (womens|women|girls) /.test(q)) out.genders = ["W"]; else if (/ (mens|men|boys) /.test(q)) out.genders = ["M"];
      q = q.replace(/ (womens|women|girls|mens|men|boys) /, " ");
      if (q.trim().indexOf(" ") > -1) q = q.replace(/ (in|with|at|for|the|schools|teams|colleges) /g, " ");
      if (q.trim()) out.leagues = findLeagues(q);
      if (out.leagues.length) return out;
    }
    q = q.trim();
    if (STATES[q.toUpperCase()]) out.state = q.toUpperCase(); else out.words = saints(q).split(" ").filter(Boolean);
    return out;
  }
  // Which team records match the sport menu and the search box. Null means no sport was asked for.
  function askedTeams(s, query) {
    var f = [], sp = $("sport").value.split(":");
    if (sp[0]) f.push([[sp[0]], sp[1]]); if (query.sport) f.push([query.genders, query.sport]);
    if (!f.length) return null;
    var got = f.map(function (x) { return x[0].filter(function (g) { return s.find[g][x[1]]; }).map(function (g) { return {name: (g === "M" ? "Men's " : "Women's ") + x[1].toLowerCase(), team: s.find[g][x[1]]}; }); });
    return got.every(function (x) { return x.length; }) ? [].concat.apply([], got) : [];
  }

  function option(parent, value, label) { var o = document.createElement("option"); o.value = value; o.textContent = label; parent.appendChild(o); }
  function group(select, label) { var g = document.createElement("optgroup"); g.label = label; select.appendChild(g); return g; }
  [["M", "Men's"], ["W", "Women's"]].forEach(function (x) {
    var g = group($("sport"), x[1] + " sports");
    Object.keys(all[x[0]]).sort().forEach(function (n) { option(g, x[0] + ":" + n, x[1] + " " + n.toLowerCase().replace("stunt", "STUNT")); });
  });
  TIERS.forEach(function (t, i) { option($("admit"), i, t[0] + " (" + t[3] + ")"); });
  var rg = group($("loc"), "Regions"), sg = group($("loc"), "States"), have = {};
  ["Northeast", "Midwest", "South", "West"].forEach(function (r) { option(rg, "r:" + r, r); });
  data.forEach(function (s) { have[s.state] = 1; });
  Object.keys(have).sort(function (a, b) { return (STATES[a] || a).localeCompare(STATES[b] || b); }).forEach(function (s) { option(sg, "s:" + s, STATES[s] || s); });

  Object.keys(LEAGUES).map(function (c) { var a = data.filter(function (s) { return s.conf === c; })[0].confAbbr; return [c, a && a !== c ? a + ": " + c : c]; })
    .sort(function (a, b) { return a[1].localeCompare(b[1]); }).forEach(function (x) { option($("conf"), x[0], x[1]); }); // short name first, so it is never cut off

  // Saved list lives only in this browser.
  var KEY = "d3-my-list", STATUS = ["Interested", "Emailed", "Replied", "Visited"], saved = {}, canStore = true, known = {};
  data.forEach(function (s) { known[s.id] = 1; });
  function load() { // reads the newest list and ignores anything damaged or no longer on the site
    if (!canStore) return;
    var raw = null, clean = {};
    try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
    if (raw && typeof raw === "object") Object.keys(raw).forEach(function (id) { if (known[id]) clean[id] = {status: raw[id] && STATUS.indexOf(raw[id].status) > -1 ? raw[id].status : "Interested"}; });
    saved = clean;
  }
  function countSaved() { $("savedCount").textContent = Object.keys(saved).length; }
  function change(id, status) { // re-reads first, so another open tab's changes are kept
    load();
    if (status) saved[id] = {status: status}; else delete saved[id];
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { canStore = false; /* storage blocked: keep for this visit */ }
    countSaved();
  }

  var FIELDS = ["q", "sport", "conf", "loc", "set", "type", "focus", "size", "admit", "sort"];
  function readUrl() {
    var p = new URLSearchParams(location.search);
    FIELDS.forEach(function (f) { if (p.has(f)) { $(f).value = p.get(f); if ($(f).selectedIndex === -1) $(f).selectedIndex = 0; } });
    $("nr").checked = p.get("nr") !== "0";
  }
  function writeUrl() {
    var p = new URLSearchParams();
    FIELDS.forEach(function (f) { var v = $(f).value; if (v && !(f === "sort" && v === "name")) p.set(f, v); });
    if (!$("nr").checked) p.set("nr", "0");
    try { history.replaceState(null, "", p.toString() ? "?" + p + location.hash : location.pathname + location.hash); } catch (e) { /* not allowed in some previews */ }
  }
  function inRange(values, range, keepMissing) {
    if (!range) return true;
    if (!values.length) return keepMissing;
    var r = range.split("-").map(Number);
    return values.some(function (v) { return v >= r[0] && v < r[1]; });
  }
  function oneOf(values, want, keepMissing) { return !want || (values.length ? values.indexOf(want) > -1 : keepMissing); }
  function results() {
    var query = readQuery($("q").value), leagues = query.leagues, st = query.state, words = query.words, loc = $("loc").value, nr = $("nr").checked;
    var out = data.filter(function (s) {
      return (leagues.length ? leagues.indexOf(s.conf) > -1 : st ? s.state === st : words.every(function (w) { return s.text.indexOf(" " + w) > -1; })) &&
        (!$("conf").value || s.conf === $("conf").value) && (!$("type").value || s.type === $("type").value) &&
        (!$("focus").value || (s.members.length ? s.focus.indexOf($("focus").value) > -1 : nr)) &&
        (s.teams.length ? (askedTeams(s, query) || [1]).length : nr || !askedTeams(s, query)) &&
        (!loc || (loc[0] === "r" ? s.region : s.state) === loc.slice(2)) &&
        inRange(s.sizes, $("size").value, nr) &&
        oneOf(s.settings, $("set").value, nr) && oneOf(s.levels.map(String), $("admit").value, nr);
    });
    var sportAsked = query.sport || $("sport").value, unknown = sportAsked ? out.filter(function (s) { return !s.teams.length; }).length : 0, say = [];
    if (leagues.length || query.sport) say.push("Showing " + (query.sport ? (query.genders.length === 1 ? (query.genders[0] === "M" ? "men's " : "women's ") : "") + query.sport.toLowerCase() + " " : "") + "schools" + (leagues.length ? " in the " + leagues.join(" and ") : "") + ".");
    if (unknown) say.push(unknown + (unknown === 1 ? " of these doesn't" : " of these don't") + " have team information.");
    $("league").hidden = !say.length; $("league").textContent = say.join(" ");
    var how = $("sort").value, key = how === "small" || how === "large" ? "sizes" : how === "cheap" ? "nets" : "rates", up = how === "large" || how === "easy" ? -1 : 1;
    return out.sort(function (a, b) {
      if (how !== "name") {
        var x = a[key].length ? Math.min.apply(0, a[key]) : null, y = b[key].length ? Math.min.apply(0, b[key]) : null;
        if (x === null || y === null) { if (x !== y) return x === null ? 1 : -1; } else if (x !== y) return (x - y) * up;
      }
      return a.name.localeCompare(b.name);
    });
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function span(values, fmt) {
    if (!values.length) return null;
    var a = Math.min.apply(0, values), b = Math.max.apply(0, values);
    return a === b ? fmt(a) : fmt(a) + " to " + fmt(b);
  }
  function stat(value, label) { var d = el("div"); d.appendChild(el("dt", "", label)); d.appendChild(el("dd", value === null ? "nr" : "", value === null ? "Not reported" : value)); return d; }
  var usd = function (n) { return "$" + n.toLocaleString("en-US"); };
  function link(href, text) { var a = el("a", "", text); a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer"; return a; }
  function selectivity(s) {
    if (s.open) return ["Open or nearly open", "Open admission policy"];
    if (!s.rates.length) return ["Not reported", ""];
    var lo = Math.min.apply(0, s.levels), hi = Math.max.apply(0, s.levels), r = span(s.rates, function (n) { return (n < 10 ? n : Math.round(n)) + "%"; });
    return [lo === hi ? TIERS[lo][0] : TIERS[lo][0] + " to " + TIERS[hi][0].toLowerCase(), r + " admitted" + (s.admitOther !== null ? " (federal sources disagree)" : "")];
  }
  function aidBox(s) {
    var d = el("details", "aid"); d.appendChild(el("summary", "", "Financial aid details"));
    if (!s.members.length) { d.appendChild(el("p", "", "Not reported")); return d; }
    s.members.forEach(function (m) {
      var a = m.aid, dl = el("dl", "rows");
      if (s.members.length > 1) d.appendChild(el("h4", "", m.name));
      [["Average cost after aid" + (a.inState ? " (in-state)" : ""), a.net, usd], ["First-years getting grants", a.grantPct, function (n) { return n + "%"; }], ["Average grant", a.grantAvg, usd], ["First-years taking loans", a.loanPct, function (n) { return n + "%"; }]].forEach(function (x) {
        var r = el("div"); r.appendChild(el("dt", "", x[0])); r.appendChild(el("dd", "", x[1] === null ? "Not reported" : x[2](x[1]))); dl.appendChild(r);
      });
      d.appendChild(dl);
      if (a.calc) d.appendChild(link(a.calc, "Estimate your cost")).setAttribute("aria-label", "Estimate your cost at " + m.name + " (opens in a new tab)");
    });
    d.appendChild(el("p", "src", "U.S. Dept. of Education, 2022-23"));
    return d;
  }
  function teamBox(s) {
    var d = el("details", "aid"); d.appendChild(el("summary", "", "Teams"));
    if (!s.teams.length) { d.appendChild(el("p", "", "Not reported")); return d; }
    function nice(n) { return n === "Other Sports" ? "Other sports (not named in the data)" : n; }
    [["M", "Men's"], ["W", "Women's"]].forEach(function (g) {
      var sure = s.teams.filter(function (t) { return t[g[0]] && t[g[0]] !== "check"; }), ask = s.teams.filter(function (t) { return t[g[0]] === "check"; });
      if (!sure.length && !ask.length) return;
      d.appendChild(el("h4", "", g[1]));
      if (sure.length) d.appendChild(el("p", "", sure.map(function (t) { return nice(t.sport); }).join(", ")));
      if (ask.length) d.appendChild(el("p", "maybe", "Not confirmed for 2026-27: " + ask.map(function (t) { return nice(t.sport); }).join(", ")));
    });
    if (s.future.length) { d.appendChild(el("h4", "", "Coming later")); d.appendChild(el("p", "", s.future.join(". "))); }
    var years = {}; s.teams.forEach(function (t) { ["M", "W"].forEach(function (g) { if (t[g]) years[/2026|new/.test(t[g]) ? "a" : "b"] = 1; }); });
    d.appendChild(el("p", "src", [years.a ? "2026-27: Wikipedia league pages" : "", years.b ? "2024-25: U.S. Dept. of Education" : ""].filter(Boolean).join(". ")));
    return d;
  }
  // Saved colleges folder
  var tab = "";
  function drawFolder(focusId) {
    var mine = data.filter(function (s) { return saved[s.id]; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    if (tab && !mine.some(function (s) { return saved[s.id].status === tab; })) tab = "";
    $("tabs").replaceChildren();
    if (mine.length) [""].concat(STATUS).forEach(function (t) {
      var n = mine.filter(function (s) { return !t || saved[s.id].status === t; }).length, b = el("button", "tab", (t || "All") + " " + n);
      b.type = "button"; b.setAttribute("aria-pressed", t === tab); b.disabled = !n; b.onclick = function () { tab = t; drawFolder(); var on = $("tabs").querySelector("[aria-pressed=true]"); if (on) on.focus(); }; $("tabs").appendChild(b);
    });
    $("folderList").replaceChildren.apply($("folderList"), mine.filter(function (s) { return !tab || saved[s.id].status === tab; }).map(function (s) { var c = card(s, true); c.id = "f" + s.id; return c; }));
    $("folderEmpty").hidden = mine.length > 0;
    if (focusId) { var f = document.querySelector("#f" + CSS.escape(focusId) + " .status select"); if (f) f.focus(); }
  }
  // Four views in one page: the finder, the saved folder, the privacy page and the accessibility page.
  function show(e) {
    var v = location.hash === "#saved" ? "folder" : location.hash === "#privacy" ? "privacyPage" : location.hash === "#accessibility" ? "accessPage" : "finder";
    ["finder", "folder", "privacyPage", "accessPage"].forEach(function (id) { $(id).hidden = id !== v; });
    document.querySelector(".hero").hidden = v !== "finder";
    [["navFind", "finder"], ["navSaved", "folder"]].forEach(function (x) { if (x[1] === v) $(x[0]).setAttribute("aria-current", "page"); else $(x[0]).removeAttribute("aria-current"); });
    document.title = (v === "folder" ? "Saved colleges | " : v === "privacyPage" ? "Privacy | " : v === "accessPage" ? "Accessibility | " : "") + "Division 3 School Finder";
    if (v === "folder") { tab = ""; drawFolder(); } else { $("folderList").replaceChildren(); if (v === "finder") draw(true); }
    if (e) { // moving between pages: start the keyboard and screen reader at the new page's title
      var h = document.querySelector(v === "finder" ? ".hero h1" : "#" + v + " h1"); h.tabIndex = -1; h.focus({preventScroll: true});
    }
    window.scrollTo(0, 0);
  }
  function card(s, inFolder) {
    var li = el("li", "card"), head = el("div"), asked = inFolder ? null : askedTeams(s, readQuery($("q").value)), lv = selectivity(s);
    head.appendChild(el("h3", "", s.name)); head.appendChild(el("p", "place", s.city + ", " + s.state + ". " + s.conf + (s.confAbbr && s.confAbbr !== s.conf ? " (" + s.confAbbr + ")" : "") + (s.confNext ? ", moving to the " + s.confNext + " in 2027" : ""))); li.appendChild(head);
    var chips = el("p", "chips"); chips.appendChild(el("span", "chip", s.settings.length ? s.settings.join(", ") : "Setting not reported")); chips.appendChild(el("span", "chip", s.type)); li.appendChild(chips);
    var mj = el("div", "majors"); mj.appendChild(el("b", "", s.focus.length ? "Known for " + s.focus.map(function (f) { return f === "STEM" ? f : f.toLowerCase(); }).join(" and ") : s.members.length ? "Wide mix of majors" : "Majors not reported"));
    s.members.forEach(function (m) { if (m.majors.length) mj.appendChild(el("span", "", (s.members.length > 1 ? m.name + ": " : "Top majors: ") + m.majors.map(function (x) { return x[0].toLowerCase().replace("english", "English") + " " + x[1] + "%"; }).join(", "))); });
    li.appendChild(mj);
    var pick = el("p", "level"); pick.appendChild(el("b", "", lv[0] === "Not reported" ? "Selectivity not reported" : lv[0])); if (lv[1]) pick.appendChild(el("span", "", lv[1])); li.appendChild(pick);
    var dl = el("dl", "stats");
    dl.appendChild(stat(span(s.sizes, function (n) { return n.toLocaleString("en-US"); }), "undergraduates"));
    dl.appendChild(stat(span(s.nets, usd), "average yearly cost after aid"));
    li.appendChild(dl);
    if (asked) asked.length ? asked.forEach(function (x) { li.appendChild(el("p", "team", x.name + ": " + YEAR[x.team.status] + (x.team.together ? ". Track and cross country are reported together" : ""))); }) : li.appendChild(el("p", "team", "Teams not reported. Check with the school"));
    if (s.note && !(s.teams.length && /^No federal sports filing/.test(s.note))) li.appendChild(el("p", "heads", "Note: " + s.note + "."));
    li.appendChild(teamBox(s));
    li.appendChild(aidBox(s));
    var acts = el("div", "acts"), save = el("button", "btn"); save.type = "button";
    function paint() { var on = !!saved[s.id]; save.textContent = on ? "Saved" : "Save"; save.setAttribute("aria-pressed", on); save.setAttribute("aria-label", save.textContent + " " + s.name); }
    save.onclick = function () { change(s.id, saved[s.id] ? null : "Interested"); paint(); };
    paint(); acts.appendChild(save);
    if (inFolder) {
      save.textContent = "Remove"; save.setAttribute("aria-label", "Remove " + s.name); save.removeAttribute("aria-pressed");
      save.onclick = function () { change(s.id, null); drawFolder(); $("folderTitle").tabIndex = -1; $("folderTitle").focus(); };
      var lab = el("label", "field status", "Status"), sel = el("select"); sel.setAttribute("aria-label", "Status for " + s.name); STATUS.forEach(function (x) { option(sel, x, x); });
      sel.value = saved[s.id].status; sel.onchange = function () { change(s.id, sel.value); drawFolder(s.id); };
      lab.appendChild(sel); li.insertBefore(lab, li.children[1]);
    }
    s.members.forEach(function (m) { if (m.url) { var a = link(m.url, s.members.length > 1 ? m.name.replace(" College", "") + " website" : "School website"); a.className = "btn site"; a.setAttribute("aria-label", a.textContent + (s.members.length > 1 ? "" : ", " + m.name) + " (opens in a new tab)"); acts.appendChild(a); } });
    li.appendChild(acts);
    return li;
  }
  function draw(keep) {
    if (!keep) shown = PAGE;
    var r = results(), list = $("list"), frag = document.createDocumentFragment();
    r.slice(0, shown).forEach(function (s) { frag.appendChild(card(s)); });
    list.replaceChildren(frag);
    $("count").textContent = r.length + (r.length === 1 ? " school" : " schools");
    $("empty").hidden = r.length > 0; $("next").hidden = r.length <= shown;
    var n = ["conf", "loc", "set", "type", "focus", "size", "admit"].filter(function (f) { return $(f).value; }).length;
    $("more").textContent = ($("moreBox").classList.contains("open") ? "Hide filters" : "More filters") + (n ? " (" + n + " on)" : "");
    writeUrl();
  }
  FIELDS.concat("nr").forEach(function (f) { $(f).addEventListener(f === "q" ? "input" : "change", function () { draw(); }); });
  $("filters").addEventListener("submit", function (e) { e.preventDefault(); });
  $("filters").addEventListener("reset", function () { setTimeout(draw, 0); });
  $("more").onclick = function () { var o = $("moreBox").classList.toggle("open"); this.setAttribute("aria-expanded", o); draw(true); };
  $("next").onclick = function () { var at = shown; shown += PAGE; draw(true); var c = $("list").children[at]; if (c) c.querySelector("button").focus(); };
  $("skip").onclick = function (e) { // jump to the content of whichever page is showing
    e.preventDefault();
    var t = ["results", "folderTitle", "privacyTitle", "accessTitle"].map($).filter(function (x) { return x.getClientRects().length; })[0];
    t.tabIndex = -1; t.focus(); t.scrollIntoView();
  };
  window.addEventListener("storage", function (e) { // another tab changed the list
    if (e.key !== KEY && e.key !== null) return;
    load(); countSaved(); if (location.hash === "#saved") drawFolder(); else if (!$("finder").hidden) draw(true);
  });
  readUrl(); load(); countSaved(); draw(); show(); window.addEventListener("hashchange", show);
})();
