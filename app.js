(function () {
  "use strict";
  var SITE = window.SITE || {};
  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  /* ---------- audio clips: one plays at a time ---------- */
  var PLAY = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5v11l9-5.5z"/></svg>';
  var PAUSE = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5h3v11H3zM8 1.5h3v11H8z"/></svg>';
  var current = null;

  function clip(file, label, kind, describe) {
    var b = el("button", "clip" + (kind === "gen" ? " gen" : ""));
    b.type = "button";
    b.innerHTML = PLAY + "<span></span>";
    var span = b.lastChild;
    span.textContent = label;
    b.setAttribute("aria-label", "Play " + describe);
    var audio = null;
    function reset() { b.innerHTML = PLAY + "<span></span>"; b.lastChild.textContent = label; b.style.setProperty("--p", 0); }
    function missing() {
      b.disabled = true; b.innerHTML = "<span></span>"; b.lastChild.textContent = "Clip not found";
      b.title = "Put " + file + " in the audio folder";
      if (current === api) current = null;
    }
    var api = { stop: function () { if (audio) { audio.pause(); audio.currentTime = 0; } reset(); } };
    b.addEventListener("click", function () {
      if (!audio) {
        audio = new Audio("audio/" + file);
        audio.addEventListener("timeupdate", function () {
          if (audio.duration) b.style.setProperty("--p", (audio.currentTime / audio.duration).toFixed(3));
        });
        audio.addEventListener("ended", function () { reset(); current = null; });
        audio.addEventListener("error", missing);
      }
      if (!audio.paused) { api.stop(); current = null; return; }
      if (current && current !== api) current.stop();
      current = api;
      b.innerHTML = PAUSE + "<span></span>"; b.lastChild.textContent = label;
      var p = audio.play();
      if (p && p.catch) p.catch(function () { if (audio.error) missing(); else reset(); });
    });
    return b;
  }

  /* ---------- hero: one sentence, six languages ---------- */
  var HERO = [
    ["English", "The weather is lovely today, so let us walk to the market together.", "en", ""],
    ["Hindi", "आज मौसम बहुत अच्छा है, चलो साथ में बाज़ार चलते हैं।", "hi", ""],
    ["Tamil", "இன்று வானிலை மிகவும் நன்றாக இருக்கிறது, நாம் சந்தைக்கு போகலாம்.", "ta", ""],
    ["Malayalam", "ഇന്ന് കാലാവസ്ഥ വളരെ നല്ലതാണ്, നമുക്ക് ഒരുമിച്ച് ചന്തയിലേക്ക് പോകാം.", "ml", ""],
    ["Marathi", "आज हवामान खूप छान आहे, चला एकत्र बाजारात जाऊया.", "mr", "never trained"],
    ["Bengali", "আজ আবহাওয়া খুব সুন্দর, চলো একসাথে বাজারে যাই।", "bn", "never trained"]
  ];
  var lines = $("hero-lines");
  HERO.forEach(function (r) {
    var li = el("li");
    var lang = el("span", "line-lang", r[0]);
    if (r[3]) lang.appendChild(el("span", "line-tag", r[3]));
    var text = el("p", "line-text", r[1]); text.lang = r[2];
    var plays = el("div", "line-plays");
    plays.appendChild(clip("audio_free_text__" + r[0] + "_prompt.wav", "Reference voice", "ref", "the English speaker's recording used for " + r[0]));
    plays.appendChild(clip("audio_free_text__" + r[0] + "_generated.wav", "In " + r[0], "gen", "the generated " + r[0] + " sentence"));
    li.appendChild(lang); li.appendChild(text); li.appendChild(plays);
    lines.appendChild(li);
  });

  /* ---------- inference diagram ---------- */
  (function () {
    function box(x, y, w, h, kind, a, b) {
      var fill = kind === "frozen" ? "var(--frozen)" : kind === "io" ? "none" : "var(--raised)";
      var stroke = kind === "frozen" ? "var(--soft)" : kind === "io" ? "var(--rule)" : "var(--accent)";
      var dash = kind === "io" ? ' stroke-dasharray="5 4"' : "";
      return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="8" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.5"' + dash + '/>' +
        '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 - (b ? 4 : -5)) + '" text-anchor="middle" class="d-a">' + a + '</text>' +
        (b ? '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 15) + '" text-anchor="middle" class="d-b">' + b + '</text>' : "");
    }
    function arrow(d) { return '<path d="' + d + '" fill="none" stroke="var(--ink)" stroke-width="1.5" marker-end="url(#ah)"/>'; }
    function note(x, y, t, anchor) { return '<text x="' + x + '" y="' + y + '" text-anchor="' + (anchor || "start") + '" class="d-b">' + t + '</text>'; }
    $("diagram").innerHTML =
      '<svg viewBox="0 0 1040 330" xmlns="http://www.w3.org/2000/svg">' +
      '<style>.d-a{font:600 14px "Instrument Sans",Arial,sans-serif;fill:var(--ink)}.d-b{font:400 12.5px "Instrument Sans",Arial,sans-serif;fill:var(--soft)}</style>' +
      '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0l10 5-10 5z" fill="var(--ink)"/></marker></defs>' +
      box(0, 30, 190, 64, "io", "Reference recording", "8 to 10 s, any speaker") +
      box(250, 30, 230, 64, "frozen", "JEPA audio encoder", "frozen, with CTC and style heads") +
      box(0, 230, 190, 64, "io", "Text as UTF-8 bytes", "any trained script") +
      box(250, 230, 230, 64, "train", "Text encoder + durations", "frames for every byte") +
      box(540, 105, 250, 120, "train", "Flow-matching transformer", "14 layers, 32 sampling steps") +
      box(850, 105, 190, 56, "frozen", "Vocos vocoder", "") +
      box(850, 215, 190, 56, "io", "24 kHz speech", "") +
      arrow("M190 62H248") + arrow("M190 262H248") +
      arrow("M480 62H665V103") + arrow("M480 262H665V227") +
      arrow("M365 94V228") + arrow("M790 133H848") + arrow("M945 161V213") +
      note(492, 52, "voice vector (256), reference mel") +
      note(492, 282, "byte vectors placed on frames") +
      note(375, 165, "rhythm and pace") +
      '</svg>';
  })();

  /* ---------- config-driven parts ---------- */
  var who = [SITE.author, SITE.affiliation].filter(Boolean).join(", ");
  $("byline").textContent = who ? who : "";
  $("foot-line").textContent = "JEPA-TTS" + (who ? ", " + who : "") + ". Project report, November 2026.";
  if (SITE.github) { $("repo-line").innerHTML = ' Code: <a href="' + SITE.github + '">' + SITE.github.replace(/^https?:\/\//, "") + "</a>."; }

  var notes = [];
  var demo = $("demo-button");
  if (SITE.hfSpace) { demo.href = SITE.hfSpace; demo.target = "_blank"; demo.rel = "noopener"; notes.push("The demo opens in a new tab and needs your microphone."); }
  else { demo.setAttribute("aria-disabled", "true"); demo.removeAttribute("href"); demo.textContent = "Live demo not online yet"; }

  var wb = $("weights-button");
  if (SITE.email) {
    var body = "Name:\nAffiliation:\nWhat I plan to do with the model:\n\nI will not use the model to imitate any person without their consent.\n";
    wb.href = "mailto:" + SITE.email + "?subject=" + encodeURIComponent("JEPA-TTS weights request") + "&body=" + encodeURIComponent(body);
    notes.push("Weights are sent by email on request.");
  } else { wb.setAttribute("aria-disabled", "true"); wb.removeAttribute("href"); wb.textContent = "Weights: contact not set"; }
  if (SITE.slidesPdf) $("slides-button").href = SITE.slidesPdf;
  $("actions-note").textContent = notes.join(" ");

  /* highlight the current section in the top bar */
  if ("IntersectionObserver" in window) {
    var links = {};
    document.querySelectorAll(".top nav a").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { Object.keys(links).forEach(function (k) { links[k].removeAttribute("aria-current"); }); if (links[en.target.id]) links[en.target.id].setAttribute("aria-current", "true"); }
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    Object.keys(links).forEach(function (k) { var s = $(k); if (s) io.observe(s); });
  }
})();
