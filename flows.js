/* Animated step-by-step diagrams: stage 1 training, stage 3 training, inference. */
(function () {
  "use strict";
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var HOLD = 900;

  function make(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  function flow(host, cfg) {
    var P = cfg.id + "-";
    var el = function (id) { return document.getElementById(P + id); };

    /* ----- static drawing ----- */
    function node(n) {
      var k = n.kind;
      var fill = k === "frozen" ? "var(--frozen)" : k === "io" ? "var(--paper)" : k === "loss" ? "var(--accent-wash)" : "var(--raised)";
      var stroke = k === "frozen" || k === "io" ? "var(--soft)" : "var(--accent)";
      var dash = k === "io" ? ' stroke-dasharray="5 4"' : k === "loss" ? ' stroke-dasharray="2 3"' : "";
      var big = n.h > 100;
      var ya = big || n.b || n.top ? n.y + 26 : n.y + n.h / 2 + 5;
      return '<g class="node" id="' + P + "n-" + n.id + '"><rect class="box" x="' + n.x + '" y="' + n.y + '" width="' + n.w + '" height="' + n.h + '" rx="8" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.5"' + dash + '/>' +
        '<text class="t-a" x="' + (n.x + n.w / 2) + '" y="' + ya + '" text-anchor="middle">' + n.a + '</text>' +
        (n.b ? '<text class="t-b" x="' + (n.x + n.w / 2) + '" y="' + (ya + 19) + '" text-anchor="middle" id="' + P + "sub-" + n.id + '">' + n.b + '</text>' : "") +
        (n.extra || "") + '</g>';
    }
    var maxDots = 1;
    cfg.steps.forEach(function (s) { maxDots = Math.max(maxDots, s.w.length); });
    var svg = '<svg viewBox="0 0 1040 ' + cfg.height + '" role="img" aria-label="' + cfg.alt + '">' +
      '<defs><marker id="' + P + 'arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0l10 5-10 5z" fill="var(--soft)" style="fill:context-stroke"/></marker></defs>';
    cfg.wires.forEach(function (w) { svg += '<path class="wire" id="' + P + w[0] + '" d="' + w[1] + '" marker-end="url(#' + P + 'arrow)"/>'; });
    cfg.nodes.forEach(function (n) { svg += node(n); });
    (cfg.labels || []).forEach(function (l) { svg += '<text class="t-b" x="' + l[0] + '" y="' + l[1] + '" text-anchor="' + (l[3] || "start") + '">' + l[2] + '</text>'; });
    for (var d = 0; d < maxDots; d++) svg += '<circle class="dot" id="' + P + "dot" + d + '" r="6" visibility="hidden"/>';
    svg += "</svg>";

    var scroll = make("div", "flow-scroll"); scroll.innerHTML = svg; host.appendChild(scroll);
    var panel = make("div", "panel"), left = make("div"), now = make("div", "now");
    var nowStep = make("p", "now-step"), nowTitle = make("h3"), nowText = make("p");
    now.appendChild(nowStep); now.appendChild(nowTitle); now.appendChild(nowText);
    var controls = make("div", "controls"), playBtn = make("button", "button", "Pause"), nextBtn = make("button", "button ghost", "Next step");
    playBtn.type = "button"; nextBtn.type = "button"; controls.appendChild(playBtn); controls.appendChild(nextBtn);
    left.appendChild(now); left.appendChild(controls);
    var list = make("ol", "steps");
    cfg.steps.forEach(function (s, i) { var li = make("li"), b = make("button", null, s.t); b.type = "button"; b.addEventListener("click", function () { go(i); }); li.appendChild(b); list.appendChild(li); });
    panel.appendChild(left); panel.appendChild(list); host.appendChild(panel);
    var buttons = list.querySelectorAll("button");
    var wires = Array.prototype.slice.call(scroll.querySelectorAll(".wire"));

    /* ----- optional mel-canvas bars ----- */
    var B = cfg.bars, barEls = [], noise = [], target = [];
    if (B) {
      var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      var holder = el("n-" + B.node), g = "";
      for (var k = 0; k < 44; k++) {
        noise.push(8 + rnd() * 40); target.push(14 + 26 * Math.abs(Math.sin(k * 0.55) * Math.cos(k * 0.21 + 1)) + rnd() * 5);
        g += '<rect class="bar" x="' + (B.x + k * 6) + '" y="' + B.y + '" width="5" height="0" rx="1.5"/>';
      }
      g += '<line x1="' + B.x + '" x2="' + (B.x + 264) + '" y1="' + B.y + '" y2="' + B.y + '" stroke="var(--rule)"/>' +
        '<text class="t-b bar-cap" x="' + B.x + '" y="' + (B.y + 43) + '" opacity="0">' + B.left + '</text><text class="t-b bar-cap" x="' + (B.x + 264) + '" y="' + (B.y + 43) + '" text-anchor="end" opacity="0">' + B.right + '</text>';
      holder.insertAdjacentHTML("beforeend", g);
      barEls = Array.prototype.slice.call(holder.querySelectorAll(".bar"));
    }
    function setBars(mode, p) {
      if (!B) return;
      barEls.forEach(function (b, i) {
        var h = 0, fill = "var(--soft)", isRef = i < 14, isGap = i >= 14 && i < 16;
        if (mode >= 1 && isRef) h = mode === 1 ? target[i] * Math.min(1, p * 2) : target[i];
        if (mode >= 1 && !isRef && !isGap) {
          if (mode === 1) { h = noise[i] * p; fill = "var(--rule)"; }
          else { var q = mode === 2 ? p : 1; h = noise[i] + (target[i] - noise[i]) * q; fill = q > 0.97 ? "var(--accent)" : "color-mix(in srgb, var(--accent) " + Math.round(q * 100) + "%, var(--rule))"; }
        }
        b.setAttribute("height", h.toFixed(1)); b.setAttribute("y", (B.y - h).toFixed(1)); b.style.fill = fill;
      });
      Array.prototype.forEach.call(scroll.querySelectorAll(".bar-cap"), function (c) { c.setAttribute("opacity", mode >= 1 ? 1 : 0); });
    }
    function setWave(p) {
      var W = cfg.wave; if (!W) return;
      var dd = "", n = Math.round(60 * p);
      for (var i = 0; i < n; i++) { var a = 16 * Math.sin(i * 0.9) * Math.sin(i * 0.11 + 0.4); dd += (i ? "L" : "M") + (W.x + i * 2.4).toFixed(1) + " " + (W.y + a).toFixed(1); }
      el("wave").setAttribute("d", dd);
    }
    function moveDot(i, wireId, p) {
      var dot = el("dot" + i);
      if (!wireId || p <= 0 || p >= 1) { dot.setAttribute("visibility", "hidden"); return; }
      var path = el(wireId), pt = path.getPointAtLength(path.getTotalLength() * p);
      dot.setAttribute("cx", pt.x); dot.setAttribute("cy", pt.y); dot.setAttribute("visibility", "visible");
    }

    /* ----- one frame ----- */
    var shown = -1;
    function render(step, p) {
      var s = cfg.steps[step];
      if (step !== shown) {
        shown = step;
        nowStep.textContent = "Step " + (step + 1) + " of " + cfg.steps.length;
        nowTitle.textContent = s.t; nowText.textContent = s.x;
        Array.prototype.forEach.call(buttons, function (b, i) { if (i === step) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
        var seen = {}, lit = {};
        for (var j = 0; j < step; j++) cfg.steps[j].on.forEach(function (n) { seen[n] = 1; });
        for (var q = 0; q <= step; q++) cfg.steps[q].w.forEach(function (w) { lit[P + w] = 1; });
        cfg.nodes.forEach(function (n) {
          var g = el("n-" + n.id);
          g.classList.toggle("on", s.on.indexOf(n.id) >= 0); g.classList.toggle("done", !!seen[n.id]);
          g.classList.toggle("drop", (s.drop || []).indexOf(n.id) >= 0);
        });
        wires.forEach(function (w) { w.classList.toggle("on", !!lit[w.id]); });
      }
      var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      for (var i = 0; i < maxDots; i++) {
        var w = s.w[i], pp = e;
        if (w && s.seq) { var n = s.w.length; pp = Math.max(0, Math.min(1, p * n - i)); }
        moveDot(i, w, w ? pp : 0);
      }
      if (B) { var m = B.modes[step]; setBars(m, m === 2 ? e : p); }
      if (cfg.counter) el("sub-" + cfg.counter.node).textContent = step === cfg.counter.step ? "sampling step " + Math.max(1, Math.min(32, Math.ceil(p * 32))) + " of 32" : cfg.counter.idle;
      if (cfg.wave) setWave(step === cfg.wave.step ? Math.max(0, p * 1.6 - 0.6) : 0);
    }

    /* ----- clock ----- */
    var step = 0, t0 = null, playing = !REDUCED, visible = false, raf = null;
    function frame(now) {
      if (t0 === null) t0 = now;
      var t = now - t0, d = cfg.steps[step].d;
      render(step, Math.min(1, t / d));
      if (t > d + HOLD) { step = (step + 1) % cfg.steps.length; t0 = now; }
      raf = requestAnimationFrame(frame);
    }
    function sync() {
      if (raf) cancelAnimationFrame(raf); raf = null;
      playBtn.textContent = playing ? "Pause" : "Play";
      if (playing && visible) { t0 = null; raf = requestAnimationFrame(frame); }
    }
    function go(i) { step = (i + cfg.steps.length) % cfg.steps.length; t0 = null; if (!playing || !visible) render(step, 1); }
    playBtn.addEventListener("click", function () { playing = !playing; sync(); if (!playing) render(step, 1); });
    nextBtn.addEventListener("click", function () { go(step + 1); });

    render(0, REDUCED ? 1 : 0);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) {
        var v = en[0].isIntersecting;
        if (v && !visible) step = 0;   /* restart from step 1 each time it scrolls into view */
        visible = v; sync();
      }, { threshold: 0.35 }).observe(scroll);
    } else { visible = true; sync(); }
  }

  /* ---------- small strips showing visible and hidden frames ---------- */
  function strip(x, y, hidden) {
    var s = "";
    for (var i = 0; i < 16; i++) {
      var h = hidden.indexOf(i) >= 0;
      s += '<rect x="' + (x + i * 9) + '" y="' + y + '" width="7" height="12" rx="2" fill="' + (h ? "none" : "var(--soft)") + '" stroke="' + (h ? "var(--soft)" : "none") + '" stroke-dasharray="' + (h ? "2 2" : "") + '"/>';
    }
    return s;
  }

  var FLOWS = {
    stage1: {
      id: "s1", height: 400,
      alt: "Animated diagram of stage 1 training, the audio encoder. The steps are listed below the diagram.",
      nodes: [
        { id: "mel", x: 0, y: 160, w: 170, h: 60, kind: "io", a: "Training clip", b: "mel spectrogram" },
        { id: "masked", x: 220, y: 30, w: 170, h: 80, kind: "io", a: "Masked view", b: "about 40% hidden", extra: strip(234, 88, [3, 4, 5, 9, 10, 11, 12]) },
        { id: "full", x: 220, y: 270, w: 170, h: 80, kind: "io", a: "Full view", b: "nothing hidden", extra: strip(234, 328, []) },
        { id: "enc", x: 440, y: 130, w: 190, h: 120, kind: "train", a: "Audio encoder", b: "19 M, sees audio only", extra: '<text class="t-b" x="535" y="208" text-anchor="middle">latent: 64 numbers</text><text class="t-b" x="535" y="226" text-anchor="middle">per 4 frames</text>' },
        { id: "pred", x: 690, y: 20, w: 170, h: 60, kind: "train", a: "JEPA predictor", b: "guesses hidden latents" },
        { id: "ctc", x: 690, y: 120, w: 170, h: 60, kind: "train", a: "CTC head", b: "reads the bytes" },
        { id: "dec", x: 690, y: 220, w: 170, h: 60, kind: "train", a: "Mel decoder", b: "rebuilds the mel" },
        { id: "sty", x: 690, y: 320, w: 170, h: 60, kind: "train", a: "Style head", b: "voice vector, 256" },
        { id: "ljepa", x: 900, y: 20, w: 140, h: 60, kind: "loss", a: "JEPA loss", b: "+ SIGReg" },
        { id: "lctc", x: 900, y: 120, w: 140, h: 60, kind: "loss", a: "CTC loss", b: "weight 0.3" },
        { id: "ldec", x: 900, y: 220, w: 140, h: 60, kind: "loss", a: "Decoder loss", b: "weight 0.5" },
        { id: "lspk", x: 900, y: 320, w: 140, h: 60, kind: "loss", a: "InfoNCE loss", b: "weight 0.2" }
      ],
      wires: [["a", "M85 160V70H218"], ["b", "M85 220V310H218"], ["c", "M390 70H535V128"], ["d", "M390 310H535V252"],
        ["e", "M630 150H660V50H688"], ["f", "M630 170H660V150H688"], ["g", "M630 210H660V250H688"], ["h", "M630 230H645V350H688"],
        ["i", "M860 50H898"], ["j", "M860 150H898"], ["k", "M860 250H898"], ["l", "M860 350H898"]],
      steps: [
        { t: "Make two views", d: 1600, on: ["mel", "masked", "full"], w: ["a", "b"],
          x: "The mel spectrogram of a training clip is fed in twice: once with about 40% of its frames hidden, once complete." },
        { t: "Encode both", d: 1600, on: ["masked", "full", "enc"], w: ["c", "d"],
          x: "The same encoder reads both views and turns every four frames into a latent of 64 numbers. It never sees text." },
        { t: "Predict what was hidden", d: 1900, on: ["enc", "pred", "ljepa"], w: ["e", "i"], seq: true,
          x: "A predictor guesses the latents of the hidden frames from the visible ones and is scored against the full view. This is the JEPA objective; a Gaussian regulariser (SIGReg) stops the latent from collapsing." },
        { t: "Put the words in the latent", d: 1900, on: ["enc", "ctc", "lctc"], w: ["f", "j"], seq: true,
          x: "A CTC head must read the transcript bytes back from the latent. This makes the latent phonetic, in any script, without phonemes." },
        { t: "Keep the sound and the voice", d: 2200, on: ["enc", "dec", "ldec", "sty", "lspk"], w: ["g", "h", "k", "l"],
          x: "A small flow-matching decoder must rebuild the mel from the latent, which keeps acoustic detail. A style head pools all encoder layers into one voice vector, trained so recordings of one speaker land together." },
        { t: "Freeze what is needed", d: 1800, on: ["enc", "ctc", "sty"], w: [], drop: ["pred", "dec", "ljepa", "ldec", "lctc", "lspk"],
          x: "All four losses train the encoder together for 240k steps. The encoder, CTC head and style head are then frozen and carried forward; the predictor and decoder are discarded." }
      ]
    },

    stage3: {
      id: "s3", height: 400,
      alt: "Animated diagram of stage 3 training, the generator. The steps are listed below the diagram.",
      nodes: [
        { id: "clip", x: 0, y: 20, w: 180, h: 60, kind: "io", a: "Training clips", b: "one speaker, two clips" },
        { id: "fenc", x: 230, y: 20, w: 220, h: 60, kind: "frozen", a: "Frozen audio encoder", b: "from stage 1" },
        { id: "ldur", x: 0, y: 160, w: 180, h: 60, kind: "loss", a: "Duration loss", b: "weight 0.1" },
        { id: "dur", x: 230, y: 160, w: 220, h: 60, kind: "train", a: "Duration predictor", b: "frames for every byte" },
        { id: "text", x: 0, y: 300, w: 180, h: 60, kind: "io", a: "Transcript bytes", b: "+ stage 2 durations" },
        { id: "tenc", x: 230, y: 300, w: 220, h: 60, kind: "train", a: "Text encoder", b: "bytes placed on frames" },
        { id: "gen", x: 500, y: 130, w: 310, h: 160, kind: "train", a: "Flow-matching transformer", b: "128 M, 14 layers" },
        { id: "repa", x: 860, y: 130, w: 180, h: 60, kind: "train", a: "REPA head", b: "after block 5" },
        { id: "lrepa", x: 860, y: 20, w: 180, h: 60, kind: "loss", a: "REPA loss", b: "weight 0.5" },
        { id: "lfm", x: 860, y: 230, w: 180, h: 60, kind: "loss", a: "Flow-matching loss", b: "on the hidden frames" }
      ],
      wires: [["a", "M180 50H228"], ["b", "M450 60H655V128"], ["k", "M340 80V158"], ["c", "M180 330H228"], ["d", "M450 330H655V292"], ["e", "M340 300V222"],
        ["f", "M230 190H182"], ["g", "M810 260H858"], ["h", "M810 160H858"], ["i", "M950 130V82"], ["j", "M450 36H858"]],
      labels: [[462, 78, "voice vector, reference mel"], [660, 28, "latent of the clean target"], [350, 124, "rhythm"], [350, 266, "byte vectors"], [462, 350, "text on every frame"]],
      bars: { node: "gen", x: 523, y: 232, left: "reference, given", right: "hidden span", modes: [0, 0, 0, 1, 2, 3] },
      steps: [
        { t: "Start from aligned data", d: 1600, on: ["clip", "text"], w: ["a", "c"],
          x: "Each example is a target clip with its transcript and the frames-per-byte durations saved in stage 2, plus, most of the time, a second clip by the same speaker to act as the reference." },
        { t: "Ask the frozen encoder", d: 1700, on: ["fenc"], w: ["b", "k"],
          x: "The frozen encoder turns the reference into a voice vector and six rhythm numbers. Nothing about the voice is learned from scratch here; the generator only learns how to use it." },
        { t: "Place the text", d: 2000, on: ["tenc", "dur", "ldur"], w: ["d", "e", "f"], seq: true,
          x: "The text encoder gives each byte a vector and copies it onto the frames where that byte is spoken. The duration predictor learns to predict those frame counts, so inference needs no alignment for new text." },
        { t: "Hide a span, add noise", d: 1700, on: ["gen"], w: [],
          x: "The reference frames are given. The target frames are hidden and replaced by a blend of noise and the real mel, at a random point between the two." },
        { t: "Predict the way back", d: 3000, on: ["gen", "lfm"], w: ["g"],
          x: "The transformer predicts the velocity from noise toward speech on the hidden frames only. This is the flow-matching loss, the main training signal." },
        { t: "Agree with the JEPA encoder", d: 2200, on: ["gen", "repa", "lrepa", "fenc"], w: ["h", "i", "j"], seq: true,
          x: "After block 5 a small head must predict the frozen encoder’s latent of the clean audio. That is REPA, the link back to the JEPA encoder. All three losses train together for 300k steps." }
      ]
    },

    inference: {
      id: "inf", height: 400,
      alt: "Animated diagram of inference. The steps are listed below the diagram.",
      nodes: [
        { id: "ref", x: 0, y: 20, w: 190, h: 60, kind: "io", a: "Reference recording", b: "mel, 8 to 10 s" },
        { id: "enc", x: 240, y: 20, w: 230, h: 60, kind: "frozen", a: "JEPA audio encoder", b: "frozen, with CTC and style heads" },
        { id: "dur", x: 240, y: 160, w: 230, h: 60, kind: "train", a: "Duration predictor", b: "frames for every byte" },
        { id: "txt", x: 0, y: 300, w: 190, h: 60, kind: "io", a: "Text as UTF-8 bytes", b: "any trained script" },
        { id: "tenc", x: 240, y: 300, w: 230, h: 60, kind: "train", a: "Text encoder", b: "a vector for every byte" },
        { id: "gen", x: 520, y: 130, w: 320, h: 160, kind: "train", a: "Flow-matching transformer", b: "14 layers, 32 sampling steps" },
        { id: "voc", x: 870, y: 130, w: 170, h: 60, kind: "frozen", a: "Vocos vocoder", b: "mel to waveform" },
        { id: "out", x: 870, y: 260, w: 170, h: 80, kind: "io", a: "24 kHz speech", top: true, extra: '<path id="inf-wave" d="" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"/>' }
      ],
      wires: [["ref", "M190 50H238"], ["voice", "M470 50H680V128"], ["rhythm", "M355 80V158"], ["txt", "M190 330H238"], ["bytes", "M355 300V222"],
        ["durw", "M470 190H518"], ["place", "M470 330H680V292"], ["vocw", "M840 160H868"], ["outw", "M955 190V258"]],
      labels: [[482, 40, "voice vector, reference mel"], [365, 124, "rhythm"], [365, 266, "byte vectors"], [482, 350, "bytes placed on frames"]],
      bars: { node: "gen", x: 548, y: 232, left: "reference", right: "new speech", modes: [0, 0, 0, 1, 2, 3] },
      counter: { node: "gen", step: 4, idle: "14 layers, 32 sampling steps" },
      wave: { x: 884, y: 314, step: 5 },
      steps: [
        { t: "Hear the reference", d: 1500, on: ["ref", "enc"], w: ["ref"],
          x: "The visitor reads one English sentence aloud. The recording becomes a mel spectrogram and enters the frozen JEPA audio encoder." },
        { t: "Take the voice from it", d: 1700, on: ["enc"], w: ["voice", "rhythm"],
          x: "The encoder gives three things: a 256-number voice vector, six numbers describing the speaker’s rhythm, and the alignment of the reference to its own text." },
        { t: "Read the text as bytes", d: 1700, on: ["txt", "tenc", "dur"], w: ["txt", "bytes"], seq: true,
          x: "The new text enters as raw UTF-8 bytes, in any trained script. A small text encoder gives every byte a vector, and the duration predictor decides how many frames each byte will last, at this speaker’s pace." },
        { t: "Lay out the canvas", d: 1700, on: ["dur", "tenc", "gen"], w: ["durw", "place"],
          x: "Each byte vector is copied onto its frames. The mel canvas holds the reference, a short gap, and pure noise where the new speech will go." },
        { t: "Turn noise into speech", d: 3600, on: ["gen"], w: [],
          x: "The flow-matching transformer refines the noisy frames in 32 steps. Each step runs it three times (no conditions, text, text and voice) so clarity and voice similarity have separate dials." },
        { t: "Make the waveform", d: 1800, on: ["gen", "voc", "out"], w: ["vocw", "outw"], seq: true,
          x: "The Vocos vocoder turns the finished mel into a 24 kHz waveform. The reference part is cut off and only the new sentence is returned." }
      ]
    }
  };

  Array.prototype.forEach.call(document.querySelectorAll("[data-flow]"), function (host) {
    var cfg = FLOWS[host.getAttribute("data-flow")];
    if (cfg) flow(host, cfg);
  });
})();
