(function () {
  "use strict";

  var THEME_MODES = ["auto", "paper", "obsidian"];
  var SEARCH_MAP = {
    "ENAHO": ["datos", "escuela", "sobre"],
    "CEPLAN": ["inicio", "normas", "datos"],
    "PP 0068": ["normas", "datos", "fen"],
    "Easton": ["biblioteca", "sobre"]
  };
  var CASOS_TRADUCCION = {
    medellin: {
      s1Title: "Quejas por avalúos en La Paralela",
      s1Desc: "Malestar vecinal fragmentado frente al desplazamiento involuntario por obra pública urbana.",
      s2Title: "Cruce con DANE y densidad institucional",
      s2Desc: "Contraste con déficit habitacional urbano y redes institucionales sin caer en tautologías.",
      s3Title: "Relevancia empírica y práctica",
      s3Desc: "Delimita responsabilidad causal, competencias estatales y vacío teórico investigable.",
      citation: "Gómez & Mayorga Martínez (2021) · Gestión y Política Pública, 30(1), 31–60."
    },
    zautla: {
      s1Title: "Demandas locales de agua en Zautla",
      s1Desc: "Tensión comunitaria en Puebla ante políticas de agua diseñadas bajo sesgo estrictamente urbano.",
      s2Title: "Censo INEGI y brechas de tiempo",
      s2Desc: "Prueba empírica de cómo el diseño urbanocéntrico excluye usos de traspatio y sobrecarga el trabajo femenino.",
      s3Title: "Enfoque territorial y de género",
      s3Desc: "Justificación científica que articula derechos hídricos rurales, evidencia censal y vacío de diseño estatal.",
      citation: "Soares (2022) · Perfiles Latinoamericanos, 30(59), 1–26."
    },
    tucuman: {
      s1Title: "Fricción en transporte metropolitano",
      s1Desc: "Reclamos dispersos por accesibilidad cotidiana de mujeres y personas cuidadoras en Tucumán.",
      s2Title: "Encuesta Origen-Destino + BID/CEPAL",
      s2Desc: "Evidencia cuantitativa de cómo el trazado radial penaliza la movilidad del cuidado en ciudades intermedias.",
      s3Title: "Política pública informada",
      s3Desc: "Delimita competencia metropolitana y fundamenta rediseño tarifario e intermodal con respaldo regional.",
      citation: "González-Alvo & Czytajlo (2022) · Íconos. Revista de Ciencias Sociales, (73), 35–56."
    }
  };

  var currentSlideIndex = 0;
  var currentThemeMode = "auto";
  var currentLabTab = "overview";
  var currentCaseId = "medellin";
  var activeAnimations = [];
  var activeLoops = [];
  var inkRadius = 0;
  var inkAnim = null;
  var inkOrigin = { x: 740, y: 210 };

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function hasAnime() {
    return typeof window.anime !== "undefined" && typeof window.anime.animate === "function";
  }

  function cancelAndSettleActiveMotion() {
    while (activeLoops.length) {
      var loopItem = activeLoops.pop();
      try {
        if (loopItem && typeof loopItem.cancel === "function") {
          loopItem.cancel();
        }
      } catch (err) {
        /* ignorar si ya fue cancelado */
      }
    }
    while (activeAnimations.length) {
      var item = activeAnimations.pop();
      try {
        if (item && typeof item.complete === "function") {
          item.complete();
        } else if (item && typeof item.cancel === "function") {
          item.cancel();
        }
      } catch (err) {
        /* ignorar si ya finalizó */
      }
    }
  }

  function trackAnim(instance) {
    if (instance) activeAnimations.push(instance);
    return instance;
  }

  function trackLoop(instance) {
    if (instance) activeLoops.push(instance);
    return instance;
  }

  /* ------------------------------------------------------------------------
     1. CHROME CLARO / OSCURO
     ------------------------------------------------------------------------ */
  function syncCanvasChrome(slideEl) {
    if (!slideEl) return;
    var isDark = (slideEl.getAttribute("data-canvas-theme") || "light") === "dark";
    document.body.classList.toggle("slide-is-dark", isDark);
    document.body.classList.toggle("slide-is-light", !isDark);
  }

  /* ------------------------------------------------------------------------
     2. TABS CON CLIP-PATH ANIMADO (TÉCNICA EMIL KOWALSKI)
     ------------------------------------------------------------------------ */
  function updateClipTabsOverlay(shellEl, activeBtn) {
    if (!shellEl || !activeBtn) return;
    var row = shellEl.querySelector(".clip-tabs-row");
    var overlay = shellEl.querySelector(".clip-tabs-overlay");
    if (!row || !overlay) return;

    var rowRect = row.getBoundingClientRect();
    var btnRect = activeBtn.getBoundingClientRect();
    if (!rowRect.width) return;

    var leftPct = Math.max(0, ((btnRect.left - rowRect.left) / rowRect.width) * 100);
    var rightPct = Math.max(0, ((rowRect.right - btnRect.right) / rowRect.width) * 100);
    overlay.style.clipPath = "inset(0 " + rightPct.toFixed(2) + "% 0 " + leftPct.toFixed(2) + "% round 999px)";
  }

  function syncAllClipTabs() {
    var themeShell = document.getElementById("theme-tabs");
    if (themeShell) {
      var activeThemeBtn = themeShell.querySelector('[aria-selected="true"]');
      updateClipTabsOverlay(themeShell, activeThemeBtn);
    }
    var labShell = document.getElementById("lab-tabs");
    if (labShell) {
      var activeLabBtn = labShell.querySelector('[aria-selected="true"]');
      updateClipTabsOverlay(labShell, activeLabBtn);
    }
  }

  /* ------------------------------------------------------------------------
     3. COREOGRAFÍA POR SLIDE CON ANIME.JS V4
     ------------------------------------------------------------------------ */
  function animateCountersIn(slideEl) {
    if (!hasAnime() || prefersReducedMotion() || !slideEl) return;
    var counters = slideEl.querySelectorAll("[data-count-to]");
    counters.forEach(function (el, idx) {
      var target = parseInt(el.getAttribute("data-count-to"), 10);
      if (isNaN(target)) return;
      var obj = { n: Math.max(1, Math.round(target * 0.3)) };
      trackAnim(
        window.anime.animate(obj, {
          n: target,
          duration: 560,
          delay: 90 + idx * 45,
          ease: "outExpo",
          onUpdate: function () {
            el.textContent = String(Math.round(obj.n));
          },
          onComplete: function () {
            el.textContent = String(target);
          }
        })
      );
    });
  }

  function choreographSlide(slideEl) {
    if (!slideEl || !hasAnime() || prefersReducedMotion()) return;

    cancelAndSettleActiveMotion();

    var key = slideEl.getAttribute("data-slide-key") || "";
    var leads = slideEl.querySelectorAll(".anim-lead");
    var supports = slideEl.querySelectorAll(".anim-support");
    var tl = window.anime.createTimeline({
      defaults: { ease: "outExpo", duration: 480 }
    });

    if (leads.length) {
      tl.add(leads, {
        translateY: [14, 0],
        opacity: [0, 1]
      }, 0);
    }

    if (supports.length) {
      tl.add(supports, {
        translateY: [12, 0],
        opacity: [0, 1],
        delay: window.anime.stagger(55, { from: "first", ease: "outQuad" })
      }, 75);
    }

    // Coreografías específicas con propósito por slide
    if (key === "cover" && window.anime.svg && typeof window.anime.svg.createDrawable === "function") {
      var borderPath = slideEl.querySelector("#cover-kene-frame .kene-border-path");
      var colorLines = slideEl.querySelectorAll("#cover-kene-frame .kene-color-line");
      if (borderPath) {
        tl.add(window.anime.svg.createDrawable(borderPath), {
          draw: ["0 0", "0 1"],
          duration: 680,
          ease: "outQuart"
        }, 20);
      }
      if (colorLines.length) {
        var drawables = window.anime.svg.createDrawable(colorLines);
        tl.add(drawables, {
          draw: ["0 0", "0 1"],
          duration: 720,
          ease: "outQuart",
          delay: window.anime.stagger(75),
          onComplete: function () {
            if (currentSlideIndex !== 0 || prefersReducedMotion()) return;
            var loopDrawables = window.anime.svg.createDrawable(colorLines);
            trackLoop(
              window.anime.animate(loopDrawables, {
                draw: ["0 0", "0 1", "1 1"],
                duration: 6800,
                ease: "inOutSine",
                delay: window.anime.stagger(450),
                loop: true
              })
            );
          }
        }, 60);
      }
    }

    if (key === "problem" && window.anime.svg && typeof window.anime.svg.createDrawable === "function") {
      var fractureLines = slideEl.querySelectorAll(".fracture-line");
      if (fractureLines.length) {
        tl.add(window.anime.svg.createDrawable(fractureLines), {
          draw: ["0 0", "0 1"],
          duration: 540,
          ease: "outQuart",
          delay: window.anime.stagger(55)
        }, 140);
      }
    }

    if (key === "turn") {
      var clipTitle = slideEl.querySelector(".anim-clip");
      var triad = slideEl.querySelectorAll(".anim-triad");
      if (clipTitle) {
        tl.add(clipTitle, {
          clipPath: ["inset(0 0 100% 0)", "inset(0 0 0% 0)"],
          opacity: [0, 1],
          duration: 560,
          ease: "outExpo"
        }, 0);
      }
      if (triad.length) {
        tl.add(triad, {
          translateY: [18, 0],
          opacity: [0, 1],
          duration: 460,
          delay: window.anime.stagger(95, { from: "first", ease: "outQuad" })
        }, 210);
      }
    }

    if (key === "inicio") {
      var serviceRows = slideEl.querySelectorAll(".sec-service-row");
      if (serviceRows.length) {
        trackLoop(
          window.anime.animate(serviceRows, {
            borderColor: [
              "rgba(250, 247, 233, 0.16)",
              "rgba(240, 187, 56, 0.42)",
              "rgba(250, 247, 233, 0.16)"
            ],
            duration: 5800,
            ease: "inOutSine",
            delay: window.anime.stagger(750),
            loop: true
          })
        );
      }
    }

    if (key === "normas" && window.anime.svg && typeof window.anime.svg.createDrawable === "function") {
      var pipeLine = slideEl.querySelector(".pipe-draw-line");
      var packetDot = document.getElementById("normas-packet-dot");
      var packetHalo = document.getElementById("normas-packet-halo");
      if (pipeLine) {
        tl.add(window.anime.svg.createDrawable(pipeLine), {
          draw: ["0 0", "0 1"],
          duration: 680,
          ease: "outQuart",
          onComplete: function () {
            if (currentSlideIndex !== 6 || prefersReducedMotion()) return;
            if (packetDot && packetHalo) {
              var pkt = { cx: 60 };
              trackLoop(
                window.anime.animate(pkt, {
                  cx: [60, 940],
                  duration: 18500,
                  ease: "inOutSine",
                  loop: true,
                  onUpdate: function () {
                    var xStr = pkt.cx.toFixed(1);
                    packetDot.setAttribute("cx", xStr);
                    packetHalo.setAttribute("cx", xStr);
                  }
                })
              );
              var haloState = { r: 8, op: 0.25 };
              trackLoop(
                window.anime.animate(haloState, {
                  r: [8, 12.5, 8],
                  op: [0.32, 0.12, 0.32],
                  duration: 3600,
                  ease: "inOutSine",
                  loop: true,
                  onUpdate: function () {
                    packetHalo.setAttribute("r", haloState.r.toFixed(1));
                    packetHalo.setAttribute("fill-opacity", haloState.op.toFixed(2));
                  }
                })
              );
            }
          }
        }, 120);
      }
    }

    if (key === "datos") {
      var datosRows = slideEl.querySelectorAll(".sec-service-row");
      if (datosRows.length) {
        trackLoop(
          window.anime.animate(datosRows, {
            borderColor: [
              "rgba(250, 247, 233, 0.16)",
              "rgba(76, 224, 179, 0.45)",
              "rgba(250, 247, 233, 0.16)"
            ],
            duration: 5800,
            ease: "inOutSine",
            delay: window.anime.stagger(800),
            loop: true
          })
        );
      }
    }

    if (key === "fen") {
      var fenChips = slideEl.querySelectorAll(".fen-chip-light");
      if (fenChips.length) {
        trackLoop(
          window.anime.animate(fenChips, {
            borderColor: [
              "rgba(39, 117, 170, 0.28)",
              "rgba(27, 134, 104, 0.65)",
              "rgba(39, 117, 170, 0.28)"
            ],
            duration: 5200,
            ease: "inOutSine",
            delay: window.anime.stagger(550),
            loop: true
          })
        );
      }
    }

    if (key === "academy") {
      var academyRows = slideEl.querySelectorAll(".academy-ledger-row");
      if (academyRows.length) {
        trackLoop(
          window.anime.animate(academyRows, {
            borderTopColor: [
              "rgba(18, 22, 20, 0.16)",
              "rgba(27, 134, 104, 0.52)",
              "rgba(18, 22, 20, 0.16)"
            ],
            duration: 5800,
            ease: "inOutSine",
            delay: window.anime.stagger(750),
            loop: true
          })
        );
      }
    }

    if (key === "about") {
      var aboutRows = slideEl.querySelectorAll(".about-card-row");
      if (aboutRows.length) {
        trackLoop(
          window.anime.animate(aboutRows, {
            borderColor: [
              "rgba(250, 247, 233, 0.16)",
              "rgba(240, 187, 56, 0.46)",
              "rgba(250, 247, 233, 0.16)"
            ],
            duration: 5600,
            ease: "inOutSine",
            delay: window.anime.stagger(800),
            loop: true
          })
        );
      }
    }

    if (key === "bento") {
      var tiles = slideEl.querySelectorAll(".anim-bento");
      if (tiles.length) {
        tl.add(tiles, {
          scale: [0.96, 1],
          opacity: [0, 1],
          duration: 420,
          delay: window.anime.stagger(34, { from: "center", ease: "outQuad" })
        }, 60);
      }
    }

    if (key === "reto") {
      var retoCards = slideEl.querySelectorAll(".reto-card");
      var retoBars = slideEl.querySelectorAll(".reto-accent-bar");
      if (retoCards.length) {
        trackLoop(
          window.anime.animate(retoCards, {
            translateY: [0, -6, 0],
            duration: 9600,
            ease: "inOutSine",
            delay: window.anime.stagger(1800),
            loop: true
          })
        );
      }
      if (retoBars.length) {
        trackLoop(
          window.anime.animate(retoBars, {
            scaleX: [0.42, 1, 0.42],
            opacity: [0.6, 1, 0.6],
            duration: 11200,
            ease: "inOutSine",
            delay: window.anime.stagger(1800),
            loop: true
          })
        );
      }
    }

    if (key === "dinamica") {
      var mesaCards = slideEl.querySelectorAll(".mesa-card");
      var mesaDots = slideEl.querySelectorAll(".mesa-live-dot");
      if (mesaCards.length) {
        trackLoop(
          window.anime.animate(mesaCards, {
            translateY: [0, -4, 0],
            borderColor: [
              "rgba(250, 247, 233, 0.14)",
              "rgba(76, 224, 179, 0.42)",
              "rgba(250, 247, 233, 0.14)"
            ],
            duration: 11800,
            ease: "inOutSine",
            delay: window.anime.stagger(1100),
            loop: true
          })
        );
      }
      if (mesaDots.length) {
        trackLoop(
          window.anime.animate(mesaDots, {
            scale: [1, 1.45, 1],
            opacity: [0.45, 1, 0.45],
            duration: 7600,
            ease: "inOutSine",
            delay: window.anime.stagger(900),
            loop: true
          })
        );
      }
    }

    trackAnim(tl);
    animateCountersIn(slideEl);
  }

  /* ------------------------------------------------------------------------
     4. SLIDE 5: SELECTOR DE TEMA + TINTA AMAZÓNICA RADIAL DESDE EL SWITCH
     ------------------------------------------------------------------------ */
  function getSystemTheme() {
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "obsidian";
    }
    return "paper";
  }

  function renderInkLayers(radius, cx, cy) {
    var darkLayer = document.getElementById("design-dark-layer");
    var halo = document.getElementById("design-ink-halo");
    var r = Math.max(0, radius);
    if (darkLayer) {
      darkLayer.style.clipPath = "circle(" + r.toFixed(1) + "px at " + cx + "px " + cy + "px)";
    }
    if (halo) {
      var hr = r > 1 ? r + 24 : 0;
      halo.style.clipPath = "circle(" + hr.toFixed(1) + "px at " + cx + "px " + cy + "px)";
    }
  }

  function computeSwitchOrigin(stage, btn) {
    if (!stage || !btn) return { x: 740, y: 210 };
    var stRect = stage.getBoundingClientRect();
    var btnRect = btn.getBoundingClientRect();
    if (!stRect.width || !stRect.height) return { x: 740, y: 210 };
    var scaleX = stRect.width / 1280;
    var scaleY = stRect.height / 720;
    return {
      x: Math.round((btnRect.left + btnRect.width / 2 - stRect.left) / scaleX),
      y: Math.round((btnRect.top + btnRect.height / 2 - stRect.top) / scaleY)
    };
  }

  function applyThemeMode(mode, animateInk) {
    currentThemeMode = mode;
    var stage = document.getElementById("slide-design-stage");
    var shell = document.getElementById("theme-tabs");
    var preview = document.getElementById("apocuna-preview-box");
    var surfaceTag = document.getElementById("pv-surface-tag");
    var readout = document.getElementById("theme-readout-label");
    if (!shell || !preview) return;

    var resolved = mode === "auto" ? getSystemTheme() : mode;
    var toDark = resolved === "obsidian";
    preview.setAttribute("data-demo-theme", "paper");

    var activeBtn = null;
    shell.querySelectorAll("[data-theme-mode]").forEach(function (btn) {
      var match = btn.getAttribute("data-theme-mode") === mode;
      btn.setAttribute("aria-selected", match ? "true" : "false");
      if (match) activeBtn = btn;
    });

    updateClipTabsOverlay(shell, activeBtn);

    if (surfaceTag) {
      surfaceTag.textContent = toDark
        ? "TINTA AMAZÓNICA · #121614"
        : "PAPEL KENÉ · #FAF7E9";
    }

    if (readout) {
      if (mode === "auto") {
        readout.textContent = "Auto (" + (toDark ? "Sistema oscuro" : "Sistema claro") + ")";
      } else if (mode === "obsidian") {
        readout.textContent = "Tinta Amazónica fija";
      } else {
        readout.textContent = "Papel Kené fijo";
      }
    }

    if (stage) {
      var sectionEl = stage.closest("section");
      if (sectionEl) {
        sectionEl.setAttribute("data-canvas-theme", toDark ? "dark" : "light");
      }
      if (currentSlideIndex === 4) {
        document.body.classList.toggle("slide-is-dark", toDark);
        document.body.classList.toggle("slide-is-light", !toDark);
      }

      if (activeBtn) {
        inkOrigin = computeSwitchOrigin(stage, activeBtn);
      }
      var maxR = Math.ceil(
        Math.hypot(Math.max(inkOrigin.x, 1280 - inkOrigin.x), Math.max(inkOrigin.y, 720 - inkOrigin.y))
      ) + 32;
      var targetR = toDark ? maxR : 0;

      if (inkAnim && typeof inkAnim.cancel === "function") {
        inkAnim.cancel();
      }

      if (!animateInk || !hasAnime() || prefersReducedMotion()) {
        inkRadius = targetR;
        renderInkLayers(inkRadius, inkOrigin.x, inkOrigin.y);
        stage.classList.toggle("is-dark-ink", toDark);
      } else {
        if (toDark) {
          stage.classList.add("is-dark-ink");
        }
        var state = { r: inkRadius };
        inkAnim = window.anime.animate(state, {
          r: targetR,
          duration: 4200,
          ease: "inOutSine",
          onUpdate: function () {
            inkRadius = state.r;
            renderInkLayers(inkRadius, inkOrigin.x, inkOrigin.y);
          },
          onComplete: function () {
            inkRadius = targetR;
            renderInkLayers(inkRadius, inkOrigin.x, inkOrigin.y);
            stage.classList.toggle("is-dark-ink", toDark);
            inkAnim = null;
          }
        });
      }
    }
  }

  function initSlide5() {
    var shell = document.getElementById("theme-tabs");
    if (!shell) return;

    shell.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-theme-mode]");
      if (!btn) return;
      e.stopPropagation();
      applyThemeMode(btn.getAttribute("data-theme-mode"), true);
    });

    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      var onChange = function () {
        if (currentThemeMode === "auto") applyThemeMode("auto", true);
      };
      if (typeof mq.addEventListener === "function") {
        mq.addEventListener("change", onChange);
      } else if (typeof mq.addListener === "function") {
        mq.addListener(onChange);
      }
    }

    applyThemeMode("auto", false);
  }

  /* ------------------------------------------------------------------------
     5. SLIDE 6: BUSCADOR GLOBAL TRANSVERSAL INTERACTIVO
     ------------------------------------------------------------------------ */
  function applySearchTerm(term) {
    var hits = SEARCH_MAP[term] || [];
    var termEl = document.getElementById("search-active-term");
    if (termEl) termEl.textContent = '"' + term + '"';

    document.querySelectorAll("[data-search-term]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-search-term") === term ? "true" : "false");
    });

    document.querySelectorAll("#search-modules-row [data-mod]").forEach(function (pill) {
      var mod = pill.getAttribute("data-mod");
      pill.classList.toggle("is-hit", hits.indexOf(mod) !== -1);
    });
  }

  function initSlide6Search() {
    document.querySelectorAll("[data-search-term]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        applySearchTerm(btn.getAttribute("data-search-term"));
      });
    });
    applySearchTerm("ENAHO");
  }

  /* ------------------------------------------------------------------------
     6. SLIDE 10: BIBLIOTECA + MAQUETAS VIVAS (EASTON X-RAY + TRADUCCIÓN)
     ------------------------------------------------------------------------ */
  function setLabTab(tabId, animatePanel) {
    currentLabTab = tabId;
    var shell = document.getElementById("lab-tabs");
    if (!shell) return;

    var activeBtn = null;
    shell.querySelectorAll("[data-lab-tab]").forEach(function (btn) {
      var match = btn.getAttribute("data-lab-tab") === tabId;
      btn.setAttribute("aria-selected", match ? "true" : "false");
      if (match) activeBtn = btn;
    });
    updateClipTabsOverlay(shell, activeBtn);
    requestAnimationFrame(function () {
      updateClipTabsOverlay(shell, activeBtn);
    });

    document.querySelectorAll("[data-lab-panel]").forEach(function (panel) {
      var show = panel.getAttribute("data-lab-panel") === tabId;
      if (show) {
        panel.removeAttribute("hidden");
        if (animatePanel && hasAnime() && !prefersReducedMotion()) {
          window.anime.utils.remove(panel);
          trackAnim(
            window.anime.animate(panel, {
              opacity: [0.35, 1],
              translateY: [6, 0],
              duration: 240,
              ease: "outExpo"
            })
          );
        }
      } else {
        panel.setAttribute("hidden", "");
      }
    });
  }

  function setEastonXray(active, animateTransition) {
    var box = document.getElementById("ed-easton-box");
    var xrayLayer = document.getElementById("ed-easton-xray");
    var btn = document.getElementById("ed-xray-btn");
    var lbl = document.getElementById("ed-xray-label");
    if (!box || !btn) return;

    box.setAttribute("data-xray", active ? "true" : "false");
    btn.setAttribute("aria-pressed", active ? "true" : "false");
    if (lbl) lbl.textContent = active ? "Rayos X activo" : "Abrir caja negra";

    if (animateTransition && xrayLayer && hasAnime() && !prefersReducedMotion()) {
      window.anime.utils.remove(xrayLayer);
      trackAnim(
        window.anime.animate(xrayLayer, {
          clipPath: active ? ["inset(0 0 100% 0)", "inset(0 0 0% 0)"] : ["inset(0 0 0% 0)", "inset(0 0 100% 0)"],
          opacity: active ? [0.4, 1] : [1, 0],
          duration: 360,
          ease: window.anime.spring({ bounce: 0.08, duration: 380 })
        })
      );
    }
  }

  function setCase(caseId) {
    var d = CASOS_TRADUCCION[caseId];
    if (!d) return;
    currentCaseId = caseId;

    var el = function (id) { return document.getElementById(id); };
    if (el("ed-tr-s1-title")) el("ed-tr-s1-title").textContent = d.s1Title;
    if (el("ed-tr-s1-desc")) el("ed-tr-s1-desc").textContent = d.s1Desc;
    if (el("ed-tr-s2-title")) el("ed-tr-s2-title").textContent = d.s2Title;
    if (el("ed-tr-s2-desc")) el("ed-tr-s2-desc").textContent = d.s2Desc;
    if (el("ed-tr-s3-title")) el("ed-tr-s3-title").textContent = d.s3Title;
    if (el("ed-tr-s3-desc")) el("ed-tr-s3-desc").textContent = d.s3Desc;
    if (el("ed-tr-citation")) el("ed-tr-citation").textContent = d.citation;

    document.querySelectorAll("[data-ed-case]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-ed-case") === caseId ? "true" : "false");
    });
  }

  function initSlide10Lab() {
    var shell = document.getElementById("lab-tabs");
    if (shell) {
      shell.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-lab-tab]");
        if (!btn) return;
        e.stopPropagation();
        setLabTab(btn.getAttribute("data-lab-tab"), true);
      });
    }

    var xrayBtn = document.getElementById("ed-xray-btn");
    if (xrayBtn) {
      xrayBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        var next = xrayBtn.getAttribute("aria-pressed") !== "true";
        setEastonXray(next, true);
      });
    }

    document.querySelectorAll("[data-ed-case]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        setCase(btn.getAttribute("data-ed-case"));
      });
    });

    setLabTab("overview", false);
    setEastonXray(true, false);
    setCase("medellin");
  }

  /* ------------------------------------------------------------------------
     7. ATAJOS CONTEXTUALES DE TECLADO
     ------------------------------------------------------------------------ */
  function initShortcuts() {
    document.addEventListener("keydown", function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;

      var key = (e.key || "").toLowerCase();

      if (currentSlideIndex === 4 && key === "t") {
        var nextTheme = THEME_MODES[(THEME_MODES.indexOf(currentThemeMode) + 1) % THEME_MODES.length];
        applyThemeMode(nextTheme, true);
      } else if (currentSlideIndex === 9) {
        if (key === "1") {
          setLabTab("overview", true);
        } else if (key === "2") {
          setLabTab("easton", true);
        } else if (key === "3") {
          setLabTab("traduccion", true);
        } else if (key === "x" && currentLabTab === "easton") {
          var xrayBtn = document.getElementById("ed-xray-btn");
          if (xrayBtn) setEastonXray(xrayBtn.getAttribute("aria-pressed") !== "true", true);
        } else if (key === "c" && currentLabTab === "traduccion") {
          var order = ["medellin", "zautla", "tucuman"];
          setCase(order[(order.indexOf(currentCaseId) + 1) % order.length]);
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     8. FALLBACK OFFLINE (SI REVEAL.JS CDN NO ESTÁ DISPONIBLE)
     ------------------------------------------------------------------------ */
  function initFallbackDeck() {
    document.body.classList.add("fallback-deck-mode");
    var container = document.querySelector(".reveal .slides");
    var sections = Array.prototype.slice.call(document.querySelectorAll(".reveal .slides > section"));
    if (!container || !sections.length) return;

    var fill = document.getElementById("fallback-progress-fill");
    var counter = document.getElementById("fallback-counter");
    var prevBtn = document.getElementById("fallback-prev");
    var nextBtn = document.getElementById("fallback-next");
    var notesBtn = document.getElementById("fallback-notes-btn");
    var drawer = document.getElementById("fallback-notes-drawer");
    var notesSlide = document.getElementById("fallback-notes-slide");
    var notesTimer = document.getElementById("fallback-notes-timer");
    var notesBody = document.getElementById("fallback-notes-body");

    var start = Date.now();
    var idx = 0;

    function parseHash() {
      var m = (window.location.hash || "").match(/^#\/(\d+)/);
      if (m) {
        var n = parseInt(m[1], 10);
        if (!isNaN(n) && n >= 0 && n < sections.length) return n;
      }
      return 0;
    }

    function scale() {
      var s = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
      container.style.transform = "scale(" + s.toFixed(4) + ")";
    }

    function go(next) {
      idx = Math.max(0, Math.min(sections.length - 1, next));
      currentSlideIndex = idx;

      sections.forEach(function (sec, i) {
        sec.classList.toggle("present", i === idx);
      });

      syncCanvasChrome(sections[idx]);
      syncAllClipTabs();
      choreographSlide(sections[idx]);

      if (notesSlide && notesBody) {
        var aside = sections[idx].querySelector("aside.notes");
        notesSlide.textContent = "NOTAS · SLIDE " + (idx + 1) + " / " + sections.length;
        notesBody.innerHTML = aside ? aside.innerHTML : "<em>Sin notas para este slide.</em>";
      }

      if (fill) fill.style.width = (((idx + 1) / sections.length) * 100).toFixed(2) + "%";
      if (counter) counter.textContent = (idx + 1) + " / " + sections.length;

      var h = "#/" + idx;
      if (window.location.hash !== h) {
        try { history.replaceState(null, "", h); } catch (err) { window.location.hash = h; }
      }
    }

    if (prevBtn) prevBtn.addEventListener("click", function () { go(idx - 1); });
    if (nextBtn) nextBtn.addEventListener("click", function () { go(idx + 1); });
    if (notesBtn && drawer) notesBtn.addEventListener("click", function () { drawer.classList.toggle("is-open"); });

    window.addEventListener("resize", function () { scale(); syncAllClipTabs(); });
    window.addEventListener("hashchange", function () { go(parseHash()); });

    document.addEventListener("keydown", function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); go(idx + 1); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(idx - 1); }
      else if (e.key === "Home") { e.preventDefault(); go(0); }
      else if (e.key === "End") { e.preventDefault(); go(sections.length - 1); }
      else if ((e.key || "").toLowerCase() === "s" && drawer) { e.preventDefault(); drawer.classList.toggle("is-open"); }
    });

    setInterval(function () {
      if (!notesTimer) return;
      var sec = Math.floor((Date.now() - start) / 1000);
      notesTimer.textContent = String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
    }, 1000);

    scale();
    go(parseHash());
  }

  /* ------------------------------------------------------------------------
     9. ARRANQUE PRINCIPAL
     ------------------------------------------------------------------------ */
  function bootstrap() {
    initSlide5();
    initSlide6Search();
    initSlide10Lab();
    initShortcuts();

    if (typeof window.Reveal === "undefined") {
      initFallbackDeck();
      return;
    }

    var plugins = [];
    if (typeof window.RevealNotes !== "undefined") plugins.push(window.RevealNotes);

    window.Reveal.initialize({
      width: 1280,
      height: 720,
      margin: 0,
      minScale: 0.2,
      maxScale: 2.0,
      hash: true,
      center: true,
      transition: "fade",
      backgroundTransition: "fade",
      controls: true,
      progress: true,
      slideNumber: "c/t",
      keyboard: true,
      plugins: plugins
    }).then(function () {
      var cur = window.Reveal.getCurrentSlide();
      var ind = window.Reveal.getIndices();
      currentSlideIndex = ind && typeof ind.h === "number" ? ind.h : 0;
      syncCanvasChrome(cur);
      requestAnimationFrame(syncAllClipTabs);
      choreographSlide(cur);
    });

    window.Reveal.on("slidechanged", function (event) {
      currentSlideIndex = typeof event.indexh === "number" ? event.indexh : 0;
      syncCanvasChrome(event.currentSlide);
      requestAnimationFrame(syncAllClipTabs);
      choreographSlide(event.currentSlide);
    });

    window.addEventListener("resize", syncAllClipTabs);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})();
