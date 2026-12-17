// ---- Things you can change -------------------------------------------
// When the installer is ready, put the file in a "downloads" folder next to
// index.html and write its path here, e.g. "downloads/zenox.exe".
var INSTALLER = "downloads/ZeNoX.exe";
// Song played by the top-bar button (the file itself goes in audio/ambient.mp3).
// ----------------------------------------------------------------------
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Shared helpers (used by the search palette too — do not remove).
  var toast = document.getElementById("toast"),
    toastTimer;
  function say(msg) {
    toast.textContent = msg;
    toast.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove("on");
    }, 1400);
  }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  // Dark / light: the moon/sun button in the top bar. Discord blue in both.
  var modeBtn = document.getElementById("mode-btn");
  function applyMode(light) {
    if (light) root.setAttribute("data-mode", "light");
    else root.removeAttribute("data-mode");
    try {
      localStorage.setItem("zw-mode", light ? "light" : "dark");
    } catch (e) {}
    if (window.__zwRedraw) window.__zwRedraw();
    if (modeBtn) {
      modeBtn.setAttribute("aria-label", light ? "Switch to dark mode" : "Switch to light mode");
      modeBtn.setAttribute("title", light ? "Switch to dark mode" : "Switch to light mode");
    }
    say(light ? "Light mode" : "Dark mode");
  }
  var waving = false;
  function setMode(light) {
    if (waving) return;
    var r = modeBtn.getBoundingClientRect();
    var x = r.left + r.width / 2,
      y = r.top + r.height / 2;
    var endR = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    // Icon morph: the disc shrinks, then the new shape grows back bigger.
    var disc = document.querySelector("#mode-btn .disc");
    if (disc && disc.animate)
      disc.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(0.75)", offset: 0.45 },
          { transform: "scale(1)" },
        ],
        { duration: 500, easing: "ease-in-out" },
      );
    if (reduce) {
      applyMode(light);
      return;
    }
    // Best case (Chrome/Edge): the new theme is revealed inside the growing
    // circle, so text and pixel field change at the same time as the wave.
    if (document.startViewTransition) {
      waving = true;
      var transition = document.startViewTransition(function () {
        applyMode(light);
      });
      transition.ready.then(function () {
        document.documentElement.animate(
          [
            { clipPath: "circle(0px at " + x + "px " + y + "px)" },
            { clipPath: "circle(" + endR + "px at " + x + "px " + y + "px)" },
          ],
          { duration: 700, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" },
        );
      });
      transition.finished.catch(function () {});
      setTimeout(function () {
        waving = false;
      }, 750);
      return;
    }
    if (!document.body.animate) {
      applyMode(light);
      return;
    }
    // Fallback (Firefox etc.): switch first, then a disc of the old colour
    // shrinks away from the button, revealing the new theme underneath.
    waving = true;
    applyMode(light);
    var wave = document.createElement("div");
    wave.className = "theme-wave";
    wave.style.background = light ? "#0e0e14" : "#f4f1ea";
    wave.style.left = x + "px";
    wave.style.top = y + "px";
    wave.style.width = wave.style.height = endR * 2 + "px";
    wave.style.transform = "translate(-50%,-50%) scale(1)";
    document.body.appendChild(wave);
    var shrink = wave.animate(
      [
        { transform: "translate(-50%,-50%) scale(1)" },
        { transform: "translate(-50%,-50%) scale(0)" },
      ],
      { duration: 700, easing: "ease-in-out", fill: "forwards" },
    );
    shrink.onfinish = function () {
      wave.remove();
      waving = false;
    };
  }
  if (modeBtn)
    modeBtn.addEventListener("click", function () {
      setMode(root.getAttribute("data-mode") !== "light");
    });

  // Pop-up layer (search). Esc or a click outside closes it.
  var openOv = null,
    lastFocus = null;
  function show(ov, focusEl) {
    if (openOv) hide(true);
    lastFocus = document.activeElement;
    ov.classList.add("on");
    openOv = ov;
    document.body.style.overflow = "hidden";
    if (focusEl) focusEl.focus();
  }
  function hide(quiet) {
    if (!openOv) return;
    openOv.classList.remove("on");
    openOv = null;
    document.body.style.overflow = "";
    if (!quiet && lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function layer(cls, label, html) {
    var ov = el("div", cls, html);
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-label", label);
    ov.addEventListener("mousedown", function (e) {
      if (e.target === ov) hide();
    });
    document.body.appendChild(ov);
    return ov;
  }

  // Search: jump to any part of the page. Opens with the button, "/" or Ctrl+K.
  var places = [
    ["Home", "#top"],
    ["Features", "#features"],
    ["How it works", "#how-it-works"],
    ["Technology", "#technology"],
    ["Download", "#download"],
    ["About", "#about"],
  ];
  var pal = layer(
    "ov top",
    "Search this page",
    '<div class="pal"><input type="text" placeholder="Go\u2026" aria-label="Go to a section" autocomplete="off" spellcheck="false"><ul></ul></div>',
  );
  var pin = pal.querySelector("input"),
    pul = pal.querySelector("ul"),
    psel = 0,
    pshown = [];
  function go(it) {
    hide(true);
    var t = document.querySelector(it[1]);
    if (t) t.scrollIntoView();
  }
  function palDraw() {
    var q = pin.value.trim().toLowerCase();
    pshown = places.filter(function (it) {
      return it[0].toLowerCase().indexOf(q) >= 0;
    });
    if (psel >= pshown.length) psel = 0;
    pul.innerHTML = "";
    pshown.forEach(function (it, k) {
      var li = el("li"),
        b = el("button", k === psel ? "sel" : "");
      b.type = "button";
      b.tabIndex = -1;
      b.textContent = it[0];
      b.addEventListener("click", function () {
        go(it);
      });
      li.appendChild(b);
      pul.appendChild(li);
    });
    if (!pshown.length) pul.appendChild(el("li", "none", "Nothing found"));
  }
  function openPal() {
    pin.value = "";
    psel = 0;
    palDraw();
    show(pal, pin);
  }
  pin.addEventListener("input", function () {
    psel = 0;
    palDraw();
  });
  var sbtn = document.getElementById("search-btn");
  if (sbtn) sbtn.addEventListener("click", openPal);

  document.addEventListener("keydown", function (e) {
    if (openOv) {
      if (e.key === "Escape") {
        hide();
        return;
      }
      if (pshown.length) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          psel = (psel + 1) % pshown.length;
          palDraw();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          psel = (psel + pshown.length - 1) % pshown.length;
          palDraw();
        } else if (e.key === "Enter") {
          e.preventDefault();
          go(pshown[psel]);
        }
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
      e.preventDefault();
      openPal();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target && e.target.tagName;
    if (t === "INPUT" || t === "TEXTAREA") return;
    if (e.key === "/") {
      e.preventDefault();
      openPal();
    }
  });

  // Looping typewriter heading: types a word, waits, deletes it, types the next.
  var h = document.getElementById("type-title");
  if (h && !reduce && "IntersectionObserver" in window) {
    var prefix = h.getAttribute("data-prefix"),
      words = h.getAttribute("data-words").split("|");
    h.setAttribute("aria-label", prefix + words[0]);
    h.innerHTML = '<span aria-hidden="true"></span><span class="caret" aria-hidden="true"></span>';
    var out = h.firstChild,
      timer = null,
      wi = 0;
    out.textContent = prefix + words[0];
    function typeWord(n) {
      var w = words[wi];
      out.textContent = prefix + w.slice(0, n);
      if (n < w.length)
        timer = setTimeout(function () {
          typeWord(n + 1);
        }, 55);
      else
        timer = setTimeout(function () {
          eraseWord(w.length);
        }, 1800);
    }
    function eraseWord(n) {
      out.textContent = prefix + words[wi].slice(0, n);
      if (n > 0)
        timer = setTimeout(function () {
          eraseWord(n - 1);
        }, 30);
      else {
        wi = (wi + 1) % words.length;
        timer = setTimeout(function () {
          typeWord(1);
        }, 200);
      }
    }
    new IntersectionObserver(
      function (es) {
        clearTimeout(timer);
        if (es[0].isIntersecting) {
          wi = 0;
          out.textContent = prefix;
          typeWord(1);
        }
      },
      { threshold: 0.4 },
    ).observe(h);
  }

  // Hero pixel field inspired by Omarchy's open-source 8-bit pattern
  // (github.com/omacom/omarchy-site, src/components/HeroPixelField.tsx and
  // src/lib/music.ts), ported to plain JS. One grid anchored on the wordmark:
  // a Bayer-dithered field of drifting noise blobs, densest at the edges,
  // with a cursor glow, a sprite that flies around stamping the Z, and 32
  // music bands rising from the bottom. The song is heard live through an
  // analyser while it plays; before that the field dances to a timeline of
  // the track (scripts/analyse-track.mjs on audio/ambient.mp3), exactly as
  // omarchy does. The wordmark is drawn by the canvas; the SVG underneath
  // is only the slot it anchors on, and steps aside once the canvas paints.
  var hero = document.getElementById("hero");
  var fieldCanvas = document.getElementById("field");
  var audio = document.getElementById("song-audio");

  // The track's timeline: sixteen bands, fifteen frames a second, and its
  // beats. Baked in at build time from audio/ambient.mp3.
  var TRACK = {
    duration: 167.03,
    fps: 15,
    bands: 16,
    spectrum:
      "aiMAAAAEpwCkCAAACCwqIwAAAAAAALkgLgAAAAAABgIAAAAAAADUT5VQCQAAAQQCAAAAAAAWvRgpGx0AAAMEAwAAAAAAANoamjtEAAACBwUAAAAAAAD5EIQOKwAABggHAAAAAAAAwwB8PAAAAAgPCwAAAAAAAJoMhEFuZygWGRcAAAAAAABdH58tiJSaMRohAAAAAAAAtgArAK2moVkwLQAAAAAAAKtSF4cphGliNzkAAAAAAAC3TQDFSJt9izlLAAAAAAAAulEWPBekfolQVwAAAAAAD8VHLYZApFtnWF8AAAAAAACcaibTEnZkg2N6AAAAAAAMrUKPUoeexLqTggAAAAAAGcsAanqJgKmUiY4AAAAAABK+F5kWYoexi42UAAAAAAA77jKKTGiScJahlQAAAAAAJfgXdzFpiZKMk6bt///+ozZROi0fZ9ni5cjL/XkAGQAAnxQAGTl/b4KAltiFJ2dAJvxWilSIpZinn63NsUkXk3//lfq2rbisqJ2ywbA2j2SR5oLTaWV9kZiDnsu7X3R9yNax2OflzPLa7PrJvUFknbvUoGp1rYXLrJ2ryq5Yj6HC+5e/oau3x8Cnrcu1S3agzbax5cPQ5s25lqTHpiVzocTdq6K1eJCTtYSS7Pjw5/m+nYxXYZDu/fn5/fF/PooAAMVGIng3m9f1///QkkixRjutZoOOa5Cwr6qgz6CD5ree8oWs+re/u6SMhsSXfM6Ri+BwSrBbfJaWf23StGBfBgCjWoLpVdOz2+L3yqlcGgAAgYVm12ivuL+IjL2iVABHUomljda6ws69mY/Qw3ODfcbn9qPJstK3qX9ryrZkmFHD3OtpY2VtgpFoW+///PeJCkg6AURdzuHlvKX+fwAAACiiLjMuRnlxg29U3IwgADqUymJ7h4OVqp6De8uvmzKGfNV4vfXNw7mdeGXHsqcatXTwW4C0hHeQhWRL0LdztLu8x47k49306eLi+si2c6i4vcieu2R4lZaHbWXLum9+v8KvqW6bv6zCs5J/y68mkomczrzKt8PmsL+KccakRp5TiO+epmm0k8+nW0Pq9u/p+biNe0p0lP//+vb+8n1BhwoAwEERR16z4vf//tGKLL5rXt9jb56Ppby0q5vQnFzgunSezK3AytDAqIlcyJs+1dKNpqKxrpGjlZVpOtOqsJqEleOo39b/9u/c4//KqKZ2rI7NqLGau9WonHRovayZuLqExabHv6/EzKqegc+6gf5hp5nY2c3Wxq6SbE7Is33/gMXHpKaCjpqKdlMt6vr8/JJSQzlHUoPq7Ou9o/9+CAAFHZY/VGUzb4GDRS3bmCkxKTTNYKdijZukjXZc6nRugW2R25/6zbjGsZxrTeeKi6NrkeOHxoVmp46EUzDpkqM9bbnmtPHh7vL4/tr96JWeaLjXzJjYvaGmxI53auKGhpyrwuCIqre+5tejn3zsRCSG1Iv/y7iuzfnJsYhy5B4AWrfM7qvE2my5lK5iN+348Ov/tmqfVniT8Pj59vnuakCVSxCNRkSFUqPY+Pz/7YpP1mGT34JU3JO9sa2hkumDiq3ZpP/M79afs8ihf2nmhI6Y9K7/nZSjf3CRe1pA7pyShBlJve6J5GKcuNTq9uuPkYAAG7KkiMCBrre3g3LjhodFQGKu33zAwtW8w4lr66i0qa672NS47rvZvphwRuqYpMDJ7PLNgOhmeJBlRCr0////k3VSQDlGgebo7r2k/4cAAAAKa1BBA2I9e3g6LN6hOS9Ckud7iH25oLGec2Lskpih2dXn3cXaycTHqHtQ5J6igsy236aPgHKUmXJEMuqix6S2otvf4+L96uPV6P7os8jP3c7guraihqWGb2Jc4a3J3MPo33qej8a9wrCPdOuHkqCclsW4qc7e4dHRhmPkdoOWZb7ry5uKfK6FplEu7fv17/e6gmpFhY3y+f/z7vJzSoo/MCWNJTxtnN/3//runGStkX+Gsoyvm5OluKWc6XRugZrPs/6E0sPfvZxtXOZ7eGR0ktn/iWNOnYh9VTXupbyOk7S04//0///v9+//6Km2pKurnZ/9muaduMqww+OltqmTt8ew9pbUwdLUq6jtmJZYy7e5v9vm58/Ot4KK6HxoetbEsqn/p8SVn6eLbe7+//+BP2g3QUCV0ufZvJ3/hQAALQNscWElWIVzej8h1ZRbTXiSab2tYrPCp5h7YvF7o5VutLWX8MLq0qemdFb0ecRBqfGBnpRrpF+PhEUu94F3p5zK8O7J2//15dTm9PZ3ALtyxNiLsJ6xjqmYdV73elrEptLne8uU47TBsJaA+4PK1H/7sLfn7dTOs7GEbPN1suSryrp/git6wIakYDHu+vTw+cuMf1xwifH0+fP3+GhUkyw2pk5CU0qm3fX9/OmBjbFkdt14dHVyu6mzqZT5fXaqnJes66jM28zClHpj93qOzmiBy7+WpXiCjIlgNfuJsowAA5ebjfqAmNPW5fv6gqhNADesiFnvUb6axHtx9nykiY6IlLq517+4xK6Fc/l7uJqks7/qkcvByrOOaUv2eq7CqduY/arKh6KKkDok8////pVQMEwRUYvl8Ou7o/6AADIAF2Rpd2BrdniJRSjXm2dwFkzYnL5ymqapoYVj8HZ7mUjW97Tq1NbNoJp7XfF2dfCE3tyv6LBakpOWTyb7haegktrYsNjs5fHr1eH3+HureHXkn8a5waylhXJaWfZyg69b7d6104evusDHoHX4fVnnjOu1xqa46uewzYVe9Xxnuoa/wn7ZcHyvtJ1VNe/88+z1vJePbW+Y+Pj++P74ZFaBAACDUxaqVbzd8fz754eMhXVyyXSHTY67r7Olmfd6o6o92LfeueHIu8Cefmf2eamVcdN9on2SdJqJjWM0+oyB2lD9uZH52P//4t/m8PV3pMEA//y1zp3Vsqekfmb0dqiyMM7gv7W05tHJqZJt930A55yU97HGxdLWxat1VvN2S+CiguWTrpuknIqKTiTu////mEMxOhtOfNvq4byg/3sAAAACbwB3Tk19fmlMJ9l4D3QkULGNuYqAq52Ae3KCnF+imZrNmM3LzaunjmhKkKh2mrbl/2ercaCTbXhLK7q+Ys+qrv+e483/1u7T6vuytGGfvpvsls+Gh52pn2xsn7OWjrx24Y3SiqTOxsaafY6dd6y1q8uoyay8zri3jl+gk3Wlx4DMe6VXkNmVnmJB7Pvx6f+2eY5DdIfy/v/1/fRjTZoWAKRgJ4NUotfq+/7SYDLIdGjopoxucK6voaSRgqSX7MKw5LLjxrPEqJSAY4aljMbUz6+Bq9lClodzZzi2r3YwZH+VjVzlg73U2N31pbRYLywApaQzzGfGrdh/ZJOqXSMAM5j/wdqqzrypknWsqM/gjbuT+qDLs8C3kGJMlabDy7vK1Iyzq2Znf5ZRIfP//vaRUnQ6FkmT6O7ovp39hAAsKgt/TQB4PIRme0En2XwwWHR6tZRPbIuYjpSGY4Gfjeel1Linu8TGw7OJbV6SqKr7sNOosWuHZKCBdE0prrtSs2+zsNa47///7N7d+bS3Nc6TuuG4z5WYvHWBVludr1XAgpbglJWv2cK3oI2JnKBhnoGj2JzUxtzVs7iBZKWidcObePOSpo6TqWurWizr+/Ln+rt5f4J1lPX//PP093lQfwAUOSSPR2Cf1PX+9eGyJrtKjK/A/5W6mcK2pZ6uqH11oLG6vMzzxujUuotyr7uGxJmgmvd2un26tJNtP7m9lLptv8v/zf/s/P//7fyrrYSqlZrE0pGcrLSup4V4sqVpsatYqLN73arizMmqo6+cAOyQ1727ufnd8vXUvMK2kgDdr8qWpJ34cM+womtF7vj8/5MqQX5Xb33a6+jBt/96AAAAGY+URVVbbISGg4TcjjpkS2OTmHqotJulqZuhzZdTnYDCsrDfucKxv6aVo8iBZcNuwP1/zsFqm5mkhZ3MqH2bc7PcjNPp/+jz2Ob6y7iYVoNgm4G60Ly8qLZ7lMuvYYaFfYepyOO708zOoabPfamBXsjw5cru0OrHyYyEx32knFzG/9Tw2H7UqKmBc+r59+T/zmh9RHSC8/P58fTxezeSOyCLQzGScJ7V9Pv60Zc6j4RQuZmGyn+1tranl9CbRqaFa+y2yP/Au7epfWbIjD47no7px2OjfK6PpmhW2qx5Lk1io+WM63nY2ujj+NOtazAVYZamOcWTp7Grh3XHq2IxS5uN4lL3vM3OxJl60LmpuLXO59jE6abNzpZtXM23mbKprdq/j4Z5hJ+LSTfx////q1pXVUBThOXw5rqh/38AJQAMjWqAN2R4c45MM96OQWMzUoS2cI6MlKChfm/LtKBPO4zrwsO21crJp3FXxrG0nJbI7Zrki3eAjIZUN86fZIu0tO3b4Pfo/N/P4/bJlQmK0s/mxMHAmJmZiWBazZgAkI3q/Jm0pK/DwrOMes2wlsuf6OnF0Ljl5sy+g27HrJ7XxuLhe9JglZm8qV5I6vf16/3PfWtXdZLx+/z29vF1UpAdALFZDnNiv9nw/fjTikG4VlXimF/FhqKvraiZ0pMih1+m+sSqx7rZxZ59X8OCFZ+Y1MV+YXFRt6yAVjLTqFPQgWW8u6vx5ebo4efxyrEs05p5zdajuKSVx5xxWsK9PcOBvrytlZ2+mcqniW7Rso3/rNvEwv/Kv8msk3FSyKNk/4vYs5nUbmKCe4JKK+r8/v+aTlM6QEx76Onku5z/ew4MEQ1lGaZmTXhkd0Yg25Yma2RqiVnYZ42smoh1aOuOnN0FtrK86tXU0qyWbVrpnazAF5SMo52JlJ2KfU4m6Ku5y82wl8P64/zp5uDf+uWqvorPodHHqIfHmaKPbF7nqK9by9L/yNi61svDspmV6mhtqed84si62L7W0Ll1aeVrcbvls+uQjY2EwYqPYznu+vP1/7mljHGUgPT6/ff38XZGhAAAakceuzyc3PP9+uuQXJmibZx6apKfi6OypJHkcWqFVbTux9fZwdmtk3hd5WhZYVu0/6fKx1mKiXthMPGPipMAEp+weHxlo8HJ4PvrjZB9ABGllHvyZ8HBu4Ji54CJgEJ8vtGut8PLxrSIfOmiuOnMwffoluPAyr+jaVLrqr/OzaSv8LzwfZx7fEQo9P///49IQGcrYIzi6um8qP16CQIAADtzhjkvhXl3VyPalUh2KGx0f96yk62nmXx26qavjtlu/7iqzqrTra1jXOapt5jzkdqSjoyMhod2TiPvtLnLtZn/qJbw8//z0+L65rTF6MjY1+acoox+g3tkWeakw9+4yfK1mKautcW3lHrnnqW1nuHgwq7V5uXDs4Fe5Zmky7Sy1aT/ooOpnZxeM/D69e/2v3iIYYCG+/v89/zudViZHxwuvyGAc6Dg9P777I9hv5RMjKQyloXEt7GjkOibqr/if538mbLPxL2jdWLljaCr0oC1vYmZY2mhj1kz7qGbh7+9maH07+3z9fbs/uiWl3213s6IrK/qwM/Rw8HjdIaJprTTqc6z/7nh2aia65qgWDSp4tD48/bGw8WTluibpSBAy3mr3pquoJ2qh3Ty/P7/oTMuPThheuHp6b+i/4EJABoWtoxMYkVDVnJGKNqeUSY6g+dnk5lPiqyJcGLxfcymBD7/qfTKwde3lmJQ8nq7uHac2XDBh4CLcHlVKvV+3b+pjpmnxe7/+fnW3PTyee2SnWhW2uHcpaDKrHBi83XohZavp7KduM7BuayKfPiAOd+BwurhytDd6be9i2fwblbyfZju06dvrNt9sFw17/rw6//JknxUg33w9fvw9/VbTocKAGouRmBSptvv/PrmeZa4L2lUUpOiha6vrp+Y+HvTeJ15yZbu6LvcrJh0YvZ83M2XmvOw4Jl+jnx/UjP5hbupAA21rI/UjrrW3dn2+YCmTgA2xf9htVehrcZtafd6pDYydMDzspHHt8fFk3v4eWpYOYTFy8Plv920rG818nWYkZllqNyYl12NjXdII/P///+OMWRKJEyE6OzsvKP9gQAAAQC9OqJkO1yFllMj1pwALVZP25XLkamMkKJ5d/J8kpR8zMmr4OK7x7ihbFbzdq9vk+LQrr1JdpiVjFEj+YLAUKW6zs296OD67tPk+fV0rUqYxfLDoMuEro51W1P0dptUjMj7r76Twbe8tJOJ+HwXbW/Tza7YxtrX1L2QXfV3hKx17Lykm3WWmp/HYjXv+/Tr/LigglqFfPb///f89l5NiRUVkVkAbSmo4vL/+OeDeoxyH5yEY5N3o52uopT3eqamAIa1kbu5tfmnlYBb83SZKgC9x1tvdYSZh31pOvmLuGWambtz/97///HY4Pr1fuJzrq2fg++aqJXGrHlm9orjd5XGmG3bsdDJsqWFevl9aZqYv6qy/7Xlz8GgbF31dpiopNrJpvdufap9hlIo7P7//JQwMTYxVInc6uW7nv+AAAAAKn5FQD89gGqBQx7chwNYPkTWXr2Wka+Tmn55kKVEn4Su6Y7K5qLSuZVmUYukR6+vith47Iadgn+JRye5t1agscWiwvXE+/z/6vP4qKJQqLPHyWzymn6c3KdzaYykT5CkruKNuqrMzNCpkYKst5G1lmv1k5K1z8rSyYhmsLGR259L7rCax2DOrKJZNu378vL/xHt5VXWN9P/89fjyZVWhJBi6SwCHSLLg+v350V9KxKCP6Ihoyoi3qaihlIiittkDqejVzs3Cq7CPe12Kpau4Z56xlri4YoJ9emA1wbR7NxMA0dxdjYPGzs3i9aCvXwAAALHncetmjbHJcWl+rWUaMFfWzHTAxMK9uIR0q6+UuomntbOuzbzIspVlRKeoXL+srbLmsrxXioR1RyL0///8lEBpT19BieTo7L2g/n4ADgAP30+Aa1FkWn5II9p6N30/YPCln3SNuY2bf2qJqpi6P7ng3frFsdCsnm9Vka+nr0HIzIHtlIGXcaFJMZimi9f206+eu93w9N/a7PylqZ7g3s+lh5mqhaGCcF5akqKp0dff1LSfr7TGxsW7qaK3naD43p2xt6nS1dWkh2musZTJ+dezdJWTjJRtpmhX6fbt5//IjIFohKL9+v708vBqRIodADdLqWRopd35//fSZEWrnmOYtv+h3rLKxr68hJhUuOu148S96sHsybShl4+bec9rpKHSdZF4mrmljpa4tKL/sfHK6LXx/f////n/pbOBj6vSvM2Wwrin5vX8/5mweKre1aG1fPO6+P313/Kiq6jjgMC/rbzBpvX7////mKOXzVj22pjE3ne6xc7E0/H+/POVJChNGiyB4OTgw7P/fA8AVQF2T1EEHGeInoSS0ZosiY9f3a2ng0pzj6GNovB6tLPEr8p35r6hmaKckJfye8ZHwpd3q8yjdoGYmI6X+o/IhptexvHx4ci7qavW6/V815O2pNSpw8Zdh46ThY/0ccbEyMBBxIq+ineUoICL93zEzpqouPLRs4KCiIh2dvJ0sr2kwtG0ipE5f5CFc3Pw9/Lp/7t5c3GRhfr4+u7x9GVThUkVDT8AZE6c1uv48eh+c3pzX4qXgntja4+ao5j4dXfVUNK76+vXfYiUl4d183RXoIzFycrgpkFuh3xoU/6QoqEsSFKRdqJEcam+2ez3fJ9wEhyaiIGgMlRhcGNs93umU2JdUqCnqZ10d3RqbfmE6ISz2Jn3ybi1im9dVU7zctARmN9wwsp4Vj1nakZI8P/+9KooKy8mRZLu4t6vnP+EAACbB0hFKUMTAzA8ODLRlQ92zjBfX06bWVFYXGNl8HlLF7RrrceO88d6U1VNSfJ0ADLNk8m6f6tdLUxPODP2eZLenLzAt+T/+NfP3On99XhV0KW8xJ7ZvH1salVgYfJreued2MSzireniZudloT4eEiVAPaIx6bMyNC1tauv8nN9kgP5nKJ3p2U2Rj47Ke367ev7r32IVnaU+v//8+nzZV6GihMSHwBCVJvi9P785Yh6srJ8REN1cntYhJ2bj/Z0q2XYtJDO7OGye3x9bVr0dZiT576iqJ53fCtdalot93ql/n+ly/yr/97Pnb7Y9vd+39Am2rXE1puVbFJIT0z1feLDK9ufx4SkqnR9h5uR9Xevyg39yvXxwsCiqKnG3PFzhcMv3byplYR1a5O1p6Tx//z3iCIeKhhLfujq4bOd/4QAK4waAAAAJh4EAA4MCNWdFWzFVHJQFHqCbzZBZU/wfLkvw7vCw63Yxp1TMjYl727DjtmlwJ1ncXpCGRkNCPN4uufRtKCy4uzQx7LD4/n0dcG/sUVosNa7omY8JTpO8mrErK/CcoGXpqWRV1lpVfZ4KcKm/8zHrcXtoFsxLSnvbU3Fl/+yesBT02ARFAsH7Pjv5+60eoJUeZb////39fRaUIIAAD9mGVlhouD2//zkfH2kb1aegHGhf2eSnpqL9XiO4XqO5cnUzKGpkmZkQfFweLVfy9ideoyDgFNNSCH6iaKJMiBIMIaIiJqQtNb59XmbTAAAhy48V4l4SEdHR/N0mFsIWWtpn7a8lnhmeVX2eYJLN7Gtw7m93MF8PkMq8XOAbHvRw5uqe8SBSxYSBfP//fmRIxM3KUF/3eXju53/ggAAfABCXQAzN0s0BgUC1JNPe5o7YZssinqHT0leWe53vKm2jaGSoMett5A0MSjua75xsKmOrMSMnIcgBQMD+H/QjoeRyafs9OzZ0tH0/PV5xSdvq8Sf5+Ca3puyur7vZLJ4m7mnoMa0rrqJvqWb+HoPn5HH0PiD6t3Mqap5i/J1KbWt6cu2il+Nln+cf3Tr9une37hwbkJklvf///Dx82NGiVkiOEMAAEef4/X/9+Z6aoqZaotaVHeOhZWfoIzzcIdqtrfSpujlrbKbfGVA83RkmNHYmKyvlbmLdGZPHPmJwdS5z+GY4dv/2M+32ubzdda8ha23i52rh6qsRU5I8nTPn6PVorecnsbRo7qAivh7h6ib/a3JzMm66KlXPC30d4RYhvuatIpmkLmTIxME8f///JwfFTgdJnvg7u66nv97GAByAAA7FzkxcmMRCALXnjgtbhRDcDJxbpJlXGRX73VhtZGdlr+J2qnDqUs6K/FxasO6yVJ8gYOLloUiBQL3eYa6uPeYl+fp4evNuej283KorsD/nNKuvpGWlT5CVu9pt5Kyz4qqi9KyvJxybGD4fcGw1NXIxu/jyc7feDQs8XfLcsr7vaOHh3F8mC4FAuv47+T4uoKNUWiO9//+9fr1W0eTeQAzAAAkMLLe+P//5YJyr7trSG15kHiPkZ2akvFxvqq22Y7QsLHRucSFZULvbLV9rcWLuYh1snOEdFcj+4a0daYsHGl1PXGnzLfh9fV3n1GaS0hQb1FrrJJqPVPzb5RqlJKIjXyVu6Oxhm1Y+X1MhZnujq+98djbyH0+I/R2V5Zw5XfTpXNsao5LEgTx//35jhIUPSg3huLt6bqg/oAAADcUGR0AIiNAekQKAdCOPkF/fFaRWYFohIBoZVPvd62/xtnMvdjls8qykDku8HWz0dirx26VfqyOil0LAveFvlJk7cCm1//+8vDj6/31fMUAgtG71ZCqn8WkfmJe8m2ndH6enrJ8vt7Ktb6Vjvd6bHGf53v/z8nl9eW3srjydFSMifSG7oGMYoWWbywZ6/bu5/+1e4tbXIP3/P/39/hgV4qAIQBDABJumuL4//rjeYqpyWBiXU97knmcoKGV9XNb1GeotL/h4M3Gy6FmSPFrRLOZm6i5b3yLjn1sTSL3iKqojfx15MC+7Pjjy9r09Xe6oXnJscbXxY+gon9NU/V5ro+fuLyVwsXDzbetlpL0dTLDycDDo9fYzdbNzsre8HI+ztTTvqrIgI2jlsOonfH//fWHLww/KTeA6Ojltqb/hAAARgA2GCgAQHZoShoB3osjN49neYB1SIh8m4N4TMykVd66d6m6xOq9q6mVUi7FnD/r0Gyap0eBgHWBVyMBy6x7uMzB18Pf+ej17Mzk+cmnhNmOquGvyLmjkpBxSUzJnI3SYabBmH6ivcC9m3xi0LZOwsu2hdDC6bzDw6dkMcaqgc2+yqOlbVx9qY1gJAPs+PDi87p0jl12lPb9/vb48HhAlB4AIB+DGEig4vP//dSKOKZzRnJymJF8lbGnqJHQvmKtxqaN68jPyqvBp3dIxr1Ks73ifbqfgJKLiHpaHtW4X1BrPx4EMF5WlsXS5vbQq1kQXRcyFzZCj6OhgVFXxKZSdH5+h2+Tr7G6r5V/asuoFfKlheu32tTY0r2QajzLlAX/kMOzgnxrgnKUVjEH8f///4cvECEVPYnh5+u6nv58FAAsAGAjJE9DfmFTIgTZmC4iklZ+YWJnoY2VinFg6Jaegr3Bu72Uysa4xpRVNOemsnyntda0pWl4cV1VKwbplpNrsOm+sPvn8v/m0PX/432HqaSizOeuwqa3wMKzv+OQiLm/i7yrlbqwucPFqq7pZ2WdldLOvo3Uws7In5SN5HZvo472sJyToqaYqp+Jb+v17en2uoWQWHaJ9P397unvdFCcLBcADwAUjara9fz364xfy62rVHVSkaegvb3CtudvbqLmetrK3rqu3c2cflDkamx46pzZw518i5uGeWAq6ZOb///fuObZ9+P//////+SOlZJvy4G+pqGt4Orv8+7jhYq4rvOdx7XPtez//93e6Ke824i1rL3Mo8jf+v/8/+OisbGpc8TRllmQnqu5uazx////kTYwQy9BcN/n57i3/YQANwAAghgAHgAzY3R5etCSAGdoY5JuMX9hO3aUjpbxfIQWnbZ7w6bLl2tvhIWO9HeVjqTYiLqJaURDVodwh/h/wG6QyVfp4OCUu6K04OT4fNNntupowdKAQH1hdnGH9HXOf2SdecaVs4tlZIWDhfh8cHFPxbvX39yvh2B7W3P0eEdzpcDQyLlsNSxDZ21h7/rz7v/BiYZYdJj99vnx9PlnYH1zACwLAAAkldvv+vXnhpWnxko5jEx/ZlF4pZuS93WNf8tbyLXcyZhvan52ZfV0YEXPlqykangfK15wWkj9jJ2Mt56yiE91GU9+r9nw+X6gWr57mWVyowkWOlZTXfV1ol+2eHR4oLSJY2RkaWP6frWBTb8//Za6oYBCSkY59Xqbyj7fbuuKdDcAIDIyIu79//2MIDo2JTaU7ezps53+fREpAAAISgAdAAAALRoU05c5KGRwcJ2UVmggLFFgUfB8kqKwyn7Vy8+wiEUwMy/wdJ6FpM2EwYZ0NAAAIB4S83bItcquhsXL5+3f5dro/vN3vsK2mpah1a14X0xYVmHwasPCXcCznZe3o4CYiZGO93rLcCzUjsZarrfHvLGtp/J2wTQU3GLTW29cRzQxKRjr9u7n+8GGhUxtjv7/+/L19mJWgGEADUwAM1OV5fL/++J5g7uvNV5xYrhka4SYnIzzcr+jnNtcm7i3oXFzcmJF8HDDhsHmZ6vGf2MtUl5RH/eGrG+Kxrrm4M7Vua253fL1dmegi8jBz86cpllGRENF8nNiwZSaiMqkpbuMcoWOivd+zH6V/5z/6N3fsZewwNHyd8uCsf9cpsdzpluEuqGa8v/78Y8hGyYkSI7k7ua1nf97AABdADQAAD0vAAABBwHPkTAmtE9xfll7fS8yOF9M8XrClN/C2MHQ06SUSx0wJfF0ucHjoYWHnKG1KgABBAH5f9R6ge+Sztj/8M6osOXx9HmsrnnWkLrTv6V4KyE+RfZ8Xc6ZwcCWoLy/mXBJbFr3eqSJVr20pcbWr6BmLTQn83igfXvJkrGokKCWAQADAuz47uburXqBU3GM+vz/9/T1Yk19FgCMNlcrWpPi9P35536LlGRdxoiIgXhvg6KhjvZ2i8mVxe+24tOuoXtwZ0vxcV+unLXHnWJqqnpZYlAh+X+WmHtZRAB8TICxfrLc8PV3m2eiPDoqsmRvkmA6P0b0bpdPgapcf6i/taNuXGRL+XwAbjz4yXHY0dHBe1A/LPJ2O217/8GWqoaWljEdGQPx///5khYEPzBGi+zu7r6e/4MAAAEABxoADlBbEQAFAdKXKRwhW0leWmabhFdNWlXud2mqouS8t9z51clvLDEl7m1NzLTbmaOJiJJtKgACAfR1j4bc0ZC64//V6cjF7//ycaVzw7iNyrukkZeFr7vD7G26l7jPc7yctMqinrapmvR0S8Qz36qvofLkvKCngIXwbQC3NbaHv6OYfKJ7p4Rt6/bt5PKxb4plbInw///z7vRoVIxpACUdKAJKrd/0/vPmeo+BvzdceVZdlZ+RnJqG824RvYi7rrmwtL/DoHhuQ/N0Lq2LzJ6koWamhWxkTB/3hrjuX/S+v8T4/+nFvdfj8nPK2KH52L+wnKTAgUJCP/JsrtaVvtWLpbr80pK3gov4fVnNfNSOxtHb1+i7TDgr8nIEzo3KY6KNg5W4mSQTBO///vWkFCY4KEaA4+rqup3/exAAKgCRHAcAME1pDQYB05lafX1BkWxWWnt3bFJlTfF7iczMVz3K4bG7tqVcMyLyd66m6lRZroRqYZqSIAwM94ai07q005Hd0e7mzrvf9fV0qJ6wmNXF6t62w7Q+O1LxddBKrrKQzMXGzbC2VW5c93q6pRipgvPX09fZw3g1L/J2sqo4nJyXv2aJgYpHAwLr+O/f9r53h15tiPn+//X79V5Fe6QANBAAADyc5fP//+V/ZaLbAFpjW22GlqmhpIz0duXMGp58pe7Nz8zBiGpR8Xjk1kHFhnBpWX6IiV9NHfiDwlmTU28yWFNyoLq13Pj2dpo0hBt4JyduVLyqcUdK8meobl+pa2elqcHBnXRlVPmB62UA/3qk1sevxLeQQTXzduSsc/9xh4aJhKOfOxsF8f///XJPAB4bQIrm6+i6of+CAABIJgAFLx5JOXc1CwPTkxc6X1Vhe3F/bpyNbWNT8Xm+j2ydztD7ude5pYU2LfB1zjCn076+eYJ/qYxcEQP6jreNrMuUqvzm//z02uP/8nPJfqjghZnKoqrCr3pcYvBw2nWxzWCWksHgtM+umIv0dZbBs6yUwKfq1NDXtre08nOluraam5t1i6t6jm4nFev27eX6wZGNW2ub+f378/D1Y02DTQBBLQBJT6Tq+f//5n0jkL1snWdVeo2dpqmblPJwcuDa1KDC1NC3taGSdE3va2rD5byprI6SpXJ7el4k+42UoYGpz6P+6P/+3dDb9/V3q5esusfEs5udw519WFzzea51sfmbt5rH16m+ppaa83QYj1T+jtHF1cfL1c7F1/R9AJZY/57Ad07Il5+7q53v//z0iSELMh0lgN3m57in/4EAInQALDUADF5pbksnDNuQC2CUeX9dSnmSipKDalHLjmtrq5q7toXQsrCrkmwnxoRej+Ohj5SWn4V8elgpD8ujfZ95p8zUvuvn+OvV4O/InHeitpeYv52hjaeGaVJQxZtirIXggJqMubm/t5yKW8yFerF3+6LHv9zKuKiQYzzJgHajkP9pqleBl42NZigZ6/jv2PW8go5bco35+//4+/GDOoEMAGxFEQRHqtjy//bRnji8VDOWaDaKf5iospuI0a56z+rIwLm72MLHxLB6U8Wogb2k0tHLZmKmjZVyUDDXr2cLFRN+MZFIUZW2xNr50KtXCAAGmksdWIWZr3VTUcCjXgBxraWDdbTA0rGUhW/LrY+wTN3Mnbvku9zCgm5KyaVkuEWzrKVtd2C4kWQ4JfH//PKMBAsxLkCO3uTuuaH/hQAATQAAaiMtK0p4USwi2JIpVJdvhZ16aneMjn5wY+eeo5ThuvPRy8+xyqWCalPjlJ20uO23yLNqoJp5UjYt56Orur203NXm8fLy6t3q/+WWla7N1dPGoZ/GrrnIt8Xfd5OXvrSxsofKvsOzxrSl6JGfzjjRt77Ct8LW2LmWlOSJoO9v0YSyrI2uc4ymhojt9u7w97p8gV5mg/b7+fTz73VNkkwxTCEANHSW4vf++OqWarGvnHxze56FpbG5wb/mfYTR/6mrsbnKvry1rnhx5nGA0//fq5x+i4aVlHhvXOuHbIfglKjDzeri4dzFsrfniZFKuMnD86uanq+dhGlh43GRovzqmdCPs8/Lvcm0p+h2jeX/zIPmm+LFxdWmgG3kkp7yptFyt2OgiLSYfG9zr41xclsFBS4COyxHYnVwdEZyFgMxAAURCT5GLlFyY2g0fCsARQAtHQA+LipZamRuNoI0XF4FIgA+MgpTYXhlYgCDNHFeDQ0AGT4rMGJwZWQLiDV+PSMAUCMzGjpoZ2FgFIgxhUEzAFklMQ1FalphYxSILogZAAA+AAArQkhcVl87hid/CB4hIgoAGDxxcV9aD4MdZiIUHCkyFiNnWWNTVyJ8DkA3LgAAABQADUNSSVYqdwAsXjsAAAAADAA+K0tMC3AAJF9GAAAAFQgUO0JMUiBrADZQABICAAYAHUBNRkwBZgBKQRs0AEIVACYzQUQ7I2kASF4sAAA+RQMgNT0+QCRxADpuRBsAABQADUE6ND0EeAAkYjgOAwAvACkpPTg+KYMAAEg8AAAAPwAYNzYxNDmLCQBvSQAAAFUAASAlOjobkxgAlDoAAAAvAAAcMi83MJopAJlXEQBSEAAxJi4yL0GhNAidbgAAIE0IDx0vKTFQozYar3IAAAAGADUNJy8rKaIvJp9oAAAAFgAIECEnMAmkLS07QgAAACk+EhshJigspi9DTjBGMR09AQAlKh4pDKMjWItEOg0fUAYAEh4fIjieH2KSRxIACFsbCSQbGyFEnB5hhhoAADU4EhMaHhcaNJQaYncABQB5DRoTJRkdHAyME2SIK1INR1I0NRMRFxoGgxNnfh15GIEMOwcOGhgYKXcQbHkvIgAAVU9YDxUWFABqEHGSHEAQAGUlGwcdExYKVA9qlh5HMAxfAAMYDBMTAEMCaGIKLA09cQEAGAwWEQA6AE1fM34pN0kAHBkdFBIARwAOZCtWJgBqYBweDhAQAFcAAFEhaylpaQoWKAoMDQBmAAlndSkAZi5pIQcPDAwBbS0rW5peABhANy8bCw4MKmpcAJFqCSBhcgAnCwcQCABqXwiWQVsMAGEIGhgGCg0Ab2YmmDg5AABuFQARCQoNGXJqJp8oCgBiQENDIAcKCwBvZjOOFB0AJH1iBhEHBgkAa14+hV53FDRXDxwTBwcJAGVXQXVRewCHUEwAAgIHCAVeS0GBQGoAAiUNJRIEBQYGWD47nzxCTg8aADILAAYFAFc9PqhLgxULQwADEgIEBwBZQS5xQwAAAjYuBg0ECAYRYk4lXwAmHh4VCQADAAQFAm1hB4QpXw8AKgAACwAEBRJ1bQCBR4kEYQAAGAEAAwQAencATSVWAAApGAEBAAEEKH97AD8YZCF3HAAAAAADBACBfwBpPl8AIS8AEgAAAwMAgoQUhEwAAzkABBAAAAIDHYGAKo1yEQAAAAAcAAACAyt8ezx9egAAAAAAAAAAAQMjd3NGeWMAAA8mAAAFAAECNW1mSYRQAAAAAAAAAAACAgBiXEqZTz8qHQAAAAAAAQIAVUpLkz8cABUPAAAAAAICAEg+RJ44YyoAAAAAAAAAAgBBNEuZWQBaAxkAAAAAAAIARDZDiEQdMBoVAAAAAAABAEk7O28qAAA1AAAAAAAAAQ5TRCphRjIALgAAAAAAAAEKV0gPRSdFUAkCAAAAAAABAFlJAA8vCwAAAAAAAAAAAQBYRQAVOAAyFSkAAAAAAAEAUj0ANQAAACkAAAAAAAABAEYsAF0AAT02GwAAAAAAAQA1FBFzRBRQMh4AAAAAAAEAGQAhd00AVU0AAAAAAAABAAAALHBWAA8TAAAMAAAAAAABACVagwAjhjEqAAAAAAEAGQEQR38ANQAPAAEAAAAAAAM0AEJlAwMlAAAAAAAAAAAAUQAgiwBAbAEsAAAAAAAAAGAAAGARUH0ADAAAAAAAAABmADtlADY1ACMSAAAAAAAAZw5MjgBRAAA1FwAAAAAAAGEUAngABwAAIA4CAAEAAABSDwCtAIIYAAAXAgABAAAAOQAPxQAuAAAADA8BAQAAABkAObcAcgAREikNAAAAAAAAADK/AEYUNUAZBwEBAAAAAAgtsAB3TE0kCRYNAgAAACU4K2cAYWBRC04gAAAAAABCUQ03AFeOEmQtAAYCAAAAVFsAewArHSEAPwYCAgAAAF5cC8sAgDMnGx8AAQEACABiXC65ADUAAGsYDg8CAAIAYUs8lgCVAD8NOhUJAAAAAFozRWIAaQAvQEMbBwEAAABMH1VnABmnABkeCQQBAAAAOhMwqgAdRGQZQwsHAgAAAB0AEtkAFqQ3WS8CDAIAAAAABhGmAAEmABA6KQABAAAAAAshkAB2QgAAIgwQAQAAAAAfG1cASiUpTQwHCgEAAAAAKhqhAF8ENVM4JAQAAAAABjoGsggTiwA3IQ0HAQAAAAs5Ja0RABVNSjkIAgEAAAAIOByhADNFYzgbEQgAAAAAAygAyQAApgkULhcBAQAAAAsMAK4IKT4HACQRBwAAAAAdACqcBQAAIgUtEgAAAAAAOQAwkgAWbis8IRMJAAAAAFEAH3kAZj0ASEQXAAAAAABqACgDAEsKDDomDwAAAAAAegAnTAAwH0cPMRQAAAAAAIcAL0IAEk4XFhoOAAAAAACSADasAB8yAA4ACAAAAAAAlwAzyQAnAFUSKAYAAAAAB58APbYAbDsfDw4AAAAAAACeNFKPAFAYAAACEwAAAAQAokpgbABTIQAAIQAAAAAACKBcVwMAcwAeFQAJAAAAAACbaUEAGABTAAAAAAAAAAAAlGgzERkDAAAdAAcAAAAJAJBpSXwVJQoAAAAAAAAAAACIYGxWBg0cLgoIAAAAAAAAfVB6lgA1F0QHAwAAAAAJAHlDkXgAITIAABoFAAAAAABzPqA7ADUpBwAABAAAAAAAdC2iMwBhagAOAAAAAAAAAHsfomUAHgcADwAAAAAAAACBBIRgGBMXAAAAAAAAAAAAjABLY0EfCAAAAAAAAAAAAJUAK0VaHAAAAAAAAAAAAQCaACYfJxULAAAGAAAAAAIDoiYxGwAAAAAAAAAAAAABBKJCRz8PS0MACQAAAAAAAACeQ1FnDyMVFwAAAAAAAAYAnVdpZxgARgAKAAAAAAAAAJNHRjoABUsAAgAAAAAAGACKP2pDAA0AAAAAAAAAAAAAfSeQKwA4FCcEAAAAAAAAAGsdnwAAFQAMBwAAAAAAAABRHJtpAEosLj0AAAAAAAMAOSWCEkNCMy0AAAABAAAAABAygkM5I2EAABMCAAAAAAAAO39JQTJAAVsAAggAAAAAAEByHCsAKRUABgADAAAAAAA6eRQxDi0CACAAAwAAAAAAKXNQL0lgAAkAAAwAAAAAABNoTQ1GUgAQAAADAQAAAAcAf3QAHjoEIQcJCgEAAAAOAHOUBDcANQkjBwIBAAAAFQA2eEE6AAobGh0GAAAAABwAOg0VQV9PHgMaAgAAAAAmAFgCQgBiACoRDAUBAAAALhRtNnUkOAAaKgcHAQAAADkrdwsHIzkAAxQEBQAAAAA+NlsANDoIAD8ICwcAAAACPD9hAAAkAAAOAAABAAAATiRDchYCGQAAAAAGAQAABFsKNUQBOzkAAAASBQkAAAteBwAwDAMNRwAAAAMAAAAAXQAALhYoLC8ALxUAAAAACl8AERxjJCwACgAADQAAAAdfADABjAAQAAAAAAAAAAAAYAA9DXsASQgAAAAAAAAAHGEANyJ9AAMWAA0ABgAAAABhACsEawBDABIBAAAAAAAdXwAlEE0jRgAAAAIAAAAAD10AMiJSGmpRAAYAAAAAAABeAEMVexhDAAAABgAAAAAAXgVdU7sgWAwAAAAAAAAAAFkOaXvfFQsAAAAAAAAAAABeFWtu9CUoDwANAQAAAAAUYhZhH/IAS2UAAAAAAAAAEmcUThrfGBkbAAAAAAAAABhuFiIykhdOBjETAAAAAAAhdRUAMmYiVw42AAAAAAAAAHkRFh17AAE/BQAAAAAAABx/DkEQcQAeHAAvBgACAAAwhBFnAXcAHU4cAAAAAAAAAIUJfwBJAFMoAAACAAAAACyIBoQAUwBAAAAAAAAAAAAUhQB/R30AkgAAHAAAAQAAKIIAeFBRAFcGACUAAAcAAACAAFwCbhs5AAAAAAACAAAAegA/AJQANwAOAAAKCgEAAHIAKgB7ACsJAAAAAA0BAA9tACsAQQAeRRklHwAKAQAJZQBGAEcAADINLBkLCwEACmQAUx9gAEtuAAUVCQUBAA1nAFczbwB+KQBeGQogAQAMcQBHJTAAgQAxHQAPCAIAI3wAJws6AF45RzQAAxABACeGAAAANgAWAAASAC8aAQApjgAAAHwAIBEAKxMSDQAANZYEAAB7AAA4ABkAIg8BADidDwMAjgAyAAA0KwkcAQAAnzIRGa4AJygAACgPCwEACpluGADAABc9G0EhIBYAAACOkBcPcgB+J1QtACMGAAAAi40ACVkAJEo6JgMUEgEAH4iJEyI4AAAOLioZGwUBAA6GiAAoKQBnaR4cHREHAAAvg4MAOU4AOhEAJBEOCQAAAHt3AD07ACUAACkHEgsAAAV0bRlGOABJHQkzHQAMAAAIaV45TTIAAA8+FQAYBgAAAF1NSlJ4AFFSJioNAAgAABVKM1RiZABNAA4WBBwBAAAKOBlaWA0AczsAOQMIAAAAACsFVUwGABGEHQAnAAMAAAYuDEgvZwAAAAMYAAABAAAAQSQ7F20AMQoFBRgAAQAAAFI9LQZYAJMAHxIAAgAAAA9fTR8pfwBgaRwZAAYAAAABZlgbXV8AUCsAAAAAAAAAAGxiIndlACgAAAAAAAAAAABvZix/QwAaGAAAAAAAAAAAb2QsjWIAHAAAAAAAAAAADWxhMYJYAAALAAAAAAAAAABpXDZ9OQALAAARAAAAAAAAYVA8bm0FdQoAAAAAAAAACVtHOVy1RwAAAAAAAAAAAABWPDtEbnAQAAAAAAAAAAAAVDcsMAB9OQAAAAAAAAAAAFlALRxHWgAUAwAAAAAAACBjTw4NRAAABwAJAAAAAAAcbmEAIyhTSQAAAAAAAAAAEXVsADsAawAMAAAAAAAAAAV8dwAqGIAAGQAAAAAAAAAZgX4AOT2GABsfAAAAAAAAAISFAEE5ZwBHAQAAAAAAABmHhwNjABEAUCgAAAAAAAAAg4QCaQgAAAAWAAAAAAAABX+AAXMAWBVWAAAAAAAAAAB5dQh9AEUAGwAyAAAAAAAIcWsIhBNrAC0SAAAAAAAAAllkIoUwWxpFHgAAAAAAAAAYWzuTJlgAI00AAAAAAAAAAE1Yd1lnAAAWJwAAAAAAAABCY28zAAB5YAAAAAAAAAAARGdPADwAAC80AAAAAAAAAE9mNjReACRwVRoOAAAAAABaXzcvsACRcjIAAAMAAAMAYFxLP44ASVYJDAABAQAAAGBWSU6kAF4ABgAACAIAAABUQEMSWjEdUwAZAAUAAAAAREFNGzQAETMxExwTAwAAACIyXQAAEVFANQcaCQIAAAAAEmUAAABQPz4AAg0DAAAAAABbPyYAKQAxGgwUAAAAAAAAQl00AAApMwcIDAEAAAAqABBoEQAKAz4MAQ8CAAAASQYAaJYAOQA9DhQXBAAAAFkxCi8vABxnZgcAFAMAAABhSS9IggAAOlIOECYDAAAAZlInHxEMJ59ZEwQDAgAAAGJSCwAvAJJbAQAADgMAAABVRxIYdQA8O1UNGRUFAQAARDolHSoAAAcmExcIAgAAACQnKQQ9AIFWFhIUFQMAAAAAERAbZwAhTHMnIRYDAAAAABsfNWIAKwBQCRwRAgAAABkmIyF3AACDfjoeIgEAAAA4NAwARgBxlEUrAg4CAAAASzgAAFcAxR9uETANAgAAAFw3HwAMAFowPBcMDgEAAABhMz43YQCINocvFhIBAAAAYhVNQH0AQn9PAAkVAgAAAGABSjlKAAAmOzYFEQIAAABWACxuBABKGzEABRQCAAAAQgAAfgAAQ1hXRA4YAQAAADAAADsTAGdFMAUVCAEAAAARAAUAJAB9AGwWFQoCAAAAAAQGPVsAbFh4EAgNAQAAAAAkAEyJAAABNRsNEAIAAAAAMg01aQBedQ0PCgsBAAAAADgcOLcALwA/EBIGAQAAAAA/AADAB6MJVAQBDQEAAAAAOQAAYgBPGShACwwAAAAAADwAAAAANQkoRBEOAAAAAAApGgAAAH9YQwoQDAAAAAAACDEAFQAAJC4hEggAAAAAJAAyALoAa480CQAHAAAAAEUAIQDKAAZePggQAAAAAABbACwAoACAFAgACQAAAAAAbwcvD5AAHCdaAAADAQAAAIIlMSK0AC0ALQAABAAAAACOPkgVsAAKQT0eCQYAAAAAkjpUAMAAT2EfDAgAAAAAAJpQVy6rDH5mDTUAAAAAAACdQjIyiQ85WR8ACQAAAAgEoEMMBQMAACk8AAAAAAAZAp8uASdwAC0ABwAAAAAAAAWiNiE0oAAcNC4AAAAAAAAAmyQdFJ8AAGMKAAAAAAAAAJQPAACsAAQBAAQAAAABFwCNAAAAiAAtOwAAAAACAQAAhQAAJzYAaykAAAAAAQIAAHwALwhXAEg3CgAAAQMDCQB1AGMeaQAAITAAAAAFBAAAdABzQlAAADwAAAAABwgAAHgAbktkdkFOFQAAAwoHAAB7BGBHJVsNSAAAAAINDAAAhg1IMFlcYl8FAAAOEhIAAI8SMDdQFMIsRAACDBgZAACYABdKCQ++AVAAABMgIQAAmwAFBlgsSZ0tAAUdLCsEAqAAAAAfDjlQRwAIKi88AACeAABENlkSpSE2DTRBRAwAnRAAQhs+BWdcCCYyP1EUAJYVGENTEiNcUSYmSkVlGQCNFU8XKyShMGRPK1FWbx0AggRLIB4/bCKFVD1SZnoAAHUAR0UARM0Bj0VaWHJ8FgBbAEU3IDuhAKJKVGqCgAMAQgBTFQAHlQBSOVhlfIbi9fr5eEw3IAAACBQlREg594AHYkcACTVNPwAJFSQwIMFkLmYuLUEqIABTCRooLil5bU9/cj8CdAADOwAeKzggTHlgh6BsLXQXIxcQGiUvHlJPACqLfSJFWAAXEBspMhscJABYsYWCLmUAJxkbLScaVEACPJ+MPQ8qATgBGCIhGkBDYl+wd1QXXQA2Ax8gIhQliF5FtHJKC2kARxoeISIP4enV0fm/nIE5AgAADxsdEOxzKH15PBoHYAQCABIZGw7GcAB3cCUCAGwAIwALHRgJakYuHGpvbAEIACwGDhIWDh0RR4uOX4o9HwAWEgsRFAtySRRRTAA8DjcAAAAIFxgJADwAVAAAACEQAAABCxURBgA7CV8ZWBAVAAIdABEOEAcAPUQcnF5GOjAAAAAEDxIFCzoATJ6hWDBTBhwSBhAQBOfr6OOPQh4AEgclIQMKDgT2gwAARkMAAABQAAACCAoCwX0CATlmTgAAFgwACw4KA3wial+SjGVBAAoIAAAHCQIeKEifmollHQA/JBMQDgkCX3ZdUdPiqmYrDQAaAgoHAiaDP0uXzmk0ACMAABEXCQJad0SKXaJVLRJ7AQ4PCQcBPWptiY+EmDVJUQErFQ8GAiBudqmAkYlPV0sWFAsUBgHe5tLf36h4glkvABMGCAUB6nUofCYfAAAEFBQWDxQHAcmIF31gU0kAcgAAIQoVBAFzOCKjb1JaQQ8mABUZEwYALz4ArmttRE8AWCcXERgEABFmOICjkJFDGxspJBsIAwAdYFO7uX6vMB9sKA0fCgUBHWJqtL6jckEccx0iEgYFABEtRXK2ta9VMj1BIRoNAwEANkJ0n3mkUkgaGyQRCgMA5+np6YsvCRBTQiAfGgUEAPRjMi1MOAAiAEgACSELAgDGglNPKycHCwAbDC8XCgIAfo+QT2apbYZLQkEzFQYCADucmABj15FjXlsAABICAgBHbXiJpoTSgjCAKEQZAwEADE1IiJyZyVlkAywiHAoBACBtWYugqYxXIwIIKhAAAQAAHSOOwtOfUwAgDyAJAAEAACUNb7HuoghNUA4AGQgBAOLm19bioXeIeks+GxUAAQDsT0x6CjMQAABOCxMOAAAAxmU6oTZiVSEvYRQQCwIAAH5pUmKFRrCAXFcFOQAAAABKYFFsw4CVN1krEhEOAgAAMlBfTiEnAwEANwAxAAIAAA11bh8dAwAADCYADwAAAAAMd4AvXk8zSTwAAAAPAAAAK4aDg8QktXt3JQkPAAEAAAB9fH2mTrBbBjQAEAAAAADf6+jKTAAWGzZFFxUBAAAA9Hh0KyIAAAAAAAAJAAAAAMSEc0c8YyorGgAAAwAAAAB+ipB8Z/asgB0HAAAAAAAAM4eMe33/Xk4vAAAAAAAAAFJml6PNlHawhkIAAQAAAAAHXFeZto2BnWoDAAAAAAAAJE0ula5vfpEYAAAFAwAAABhjXqa8QYOoeRoAAQAAAAAdTEGVwChXbB4IAAMAAAAA3+PT0ubCgoJwfUI0CQAAAO1JLG4AgxYAABUAAAAAAADIYgt5FKw1IAAAAAAAAAAAgHFjbnqWoa8ASQoCAAAAAE2AbTqcxH6dIkUAAAAAAABmiG0maeO6tpVjFxIAAAAAHHlvRaG0iplWIAAAAAAAAGRbV3KsumyQIz0NAAAAAAApb3CHlcF4s4pOEQUAAAAAIXBlTa2kiXVYDhQAAAAAAOTs69uHLwI2GkZkTBYAAAD0aS4nGwAAJQA2AAAAAAAAx3N9VR8oFEwUGQgAAAAAAIUhcbaWQ05sfEgTAAAAAABWAHPRgXd8f2EAHiAHAAAAaEBDnA2WbqjcdzUgAAAAAE4Afrckb6yxWF0iUxYFAABhP5O/XJB4l2FDPzMKCQAAVQGcwkDErqWYZhskEwIBAEcAiaZQwJ6MTjpHIQUIAQDg5uzLxo10jHWbj4s/DwIA6mN5bE14ACg1nmBkLBIDAMhrYYd9oBOLKD1BRCQIAgB/K4CeV8J3gcGGQjopBwIAVA1qgCTWbp5qUhxNNQYBAFwNKmFVmAY/ClcAXSAUAwAAADIdVlkAKhhDJHUtEgMAHgAsPVeFcIqBhlZPKAcCAE0BssYAzafCmZl8TDcNAgBLBZ2+dIxorJteUDsrFgIA4+7o5F9NAFAjV42fSRUDAPZ0RAAAFgAAABBUPw8JAgDEZHJIOHY0YkkUP0EuCAIAfiaIUZSPg7SjeGQ1GAACAFMVhD58kHmWmTAUbSQKAQAmACdnWL6UxqTej14qFwQAUABIaH/KupuUbC1QIRYCADsAGqCDtYSFXYRYRCkRAQBSGZDMx5uQpbu/d1keEAEAMg+Iva12q4VcXTVHMA0DAOTt1t7ms3NxTouq3YMtCAHuWlNmFQAAazdPSG9YIwkByGxTjSR9YZJmR2JdKg8BAHsrh6xXtY/gjM5ZQSQFAQBFFZJ5PNVugG5dK0clAgAAdD9rz8aTU7DQrpZ+OQUDAFMAjYDCm1FNiJt6Ph8BAAAUEYOFmK1khGpid0UgAQAATwZ3bVW0aLG6rFw+EgUBAFwAV5gfYU28kVIgLx4FAADq8ebnlykAQ0dSotmHMwYA92IVYAA2AEoAAAARBQAAAMmJAAAefjd3NEY3KRQAAACUb0aQcbacjLaLWzoJAAAAZmc1nZDEmVhqSTwWHgAAAIBkemFVyJqxyr2SgSwUBgFmYahOk9NphZpxORYDAAAAanChg3zdZYpomXQpEQAAAHt3RXJy0Z2nj7dxSRMAAAB3cD52S890fXprGysJAAAA3+7ezeveeZRQjKT/yGMaAexoXa9ekwBbIQ8vj5RKHAHKhHjVcY5mWSNbVFQ7EwMAlWxbnxixvqXOtHE9QQ0BAHVpbYYVmKmTWWY5JC0IAABnVBlABZQAdlQVF0I6IA4CSicAIDGYAAdCGA0jFwkAAEsiAE1/3B9hdICZbBoGAAAiAEayxe17xNvUeG8ZAAAAOxVIt7ryknRncEEAAgEAAOr06eqSVBE4MjyQ6b9wEAH2eUdTAFgAOUUAAAYKAQAAyXVdVQhiP3YfRlIqAQAAAHoAHpdPqWOjx7mqVhIJAABdIlOTerN8a19COxIADQAAWUFPmXbKYLjOyNKmbTkbBFUpdJJtn4qmkJlvLwUGAQBYS4Gnc6iWfHCKoFkuDAEAEwAul5mvqNumvKyGLBkBADAANp+Jq1aEdjRJLQoVAQDl7uHk7uSBm0ymtf/vpksK8GtGmADMAJAkamGgxZJUCcx0JqJMdiV4H2KCYHBMEQFmO1a/fdJLw6y+mYZrOgkAclBgtHW5eLp7ZGNLYzQKAGFmQmCHgbi399PjzZJdNQ6DenFdYb6cyI6RjGhQQwUBkoZjf26goK3GnqF1ZyYIAHZ1CKeMr5Lx5KHCoEsqBACDgCKmieF2t7lcXVlPIgYA7PP06n1cH0xrX4rm3qk9BPegAEoMVwBXdiscLBUNAgDNoy15LVdOeTtRWEZDHgIAgHJURKq7h8Tao5uIRw8CACyDekOipXywKF9eDxwOAQBshmSjgtHRv+HJ8MGObVMZAIdrv6y6x3h3noZOJhoGASSJebea6JWSaX6piFcgBABCmWDAeYrJ0LXRoaVTGQEAF590t2i2onmXe0VOGgUAAOv06+zvyYyDaWqZ///iiiLwb2CMD4QOKAEnSZbcyZUkzXJAqE9/b2N6anBmfm04Bn06e4ufnsaoktKlm31MIAEqRW/ApJC2WopcTS1SSREAGWgAogBCKBd1DS1QeINsLTV5AIoAACwvbggWMDErDwIyc0SJTiN+kaa8vZd2NQoASHaVsblqqq6l1Mq6bycGAANSfpeso3dAqHo8HRAOAgDl++7vkFMmTVszhdrl02YS+5kRMgAWDwZEAAAHAAIAAM2uVpUtSUhOWExsZzcOAQCBlEpLy4d2q7+TrJtfEgIAKJora82ce6xjkkw1DwkBAB6ZS6KLwKvZzsvF16OWhk4FpTiqj9+Hd8OfeWgwHxAEMJc2trPCYqp6sq+XcDMNAQxnaOyx4JTJ9rnFv3osBgAOYlTzxsKqi4RrYjgqDAEA6vPpyefDlIVrfof+//7HXvNdSZAAKVIAB1FSkNrozWDQeQmMcIqSLi1ZbJN9imcZgHtfzVGIjZKV0qWYfGE5BEODeNJwU2KAYmVeIFhZKQQkRT+yVFXZtvvs6OG8pKlrB1Bh6GuC3s7lt5OLVkUuCE1JasuC2tCoe8y0n4BLHQJAeivK4a28xdq5x6KLNRQBI3ZQqMaiqqScME1NMR0OAe33+feZZlpAaEqE3e7opTf/dgBZQSVsAF8WIQMADwYBznoZTz5x4Ud6NWNWbCgJAYU4MZ634//F26OtuYc2BwA5AC+eo//uoJeleiwoEwUCYC0/xLq65dLdzu7vyqO6iTksLny/tdCcj62OkUYvLBQdFi5848qRg4yTycCjWhwFITc5k6K31q7R9bm2m1IQAT1UYb/Q4eSWZYxKSCwOAgHr9+zv69W+jneFoPP///Gl83FQmnQsqgAyaWmI1vXxnNCEObh0UIxegGxlhJGQh0CBVzWRfuj/sMnJzbGVaFoQACoAdK7//72wQFc4Y2hKCmk7AD86Oj4YYloyXGqgy6sHQiYPEApQBz9GVDIyRUAhFE03PECajk/LpJ2bnGs0CTlrbadV3NbK6sHLy59YKQRIe3+Rj7bolqeQTy4tHRAD6/v2+IA4iD4rhX7j6+e4bP+FASYYQXMAIxcVAAACBAHOfy2JXlSWYFNadl9jORUCenl7qZXgyKPi1butnkYNATt5gcbJwmWigWkzOiALAgFJKl18y5LGusDZ6u7dsdvHNF1Ec95onMvBno99WCVALwBVO1y0tI58qqXBsKpeNAwTQiY1lrbZms7RvtmqYhQFOlFKmdBetqN6cUo7MA0EBOn48dzvvHR2OHuJ8f3/+9byZHSlPCM3FSwKOYjS7v/Z04BoyJV3c2ZyWXGHk5CXcHkkEpjlr6bCu6nCvpJ3ZSk8FSub87CWqZM6WURaYEgWZ39nPKmgxdbJ2+jp5LnS2CGTjQGXhLjQxYiFfVg8SkNHiJSOfqOduJqzsJKjhj8VAF1fc8y+/7zFxNTIpXg5DTRwZ1LJfdt4dHpBTjMlGAvs+///qUs9N0JKfOTo5ryV/X5qHEoDPQBDBQAUAwUIAtCAgFNXPptWrFdxe2hPIQWLInG0pfG4s/Dgw7WjZSIGWAOXrNDVvYa3t1Q3LRoJBloAtL2/ku687vb2+dy84e1aAG7pn170q+Klm3lgPUJNXlKl0Jm3p7GSss+7pZNdGlwLkprHkYK/0tzYv7B4PRxsD2vWoK6El4lvamdRPRkT7Pf/3//ZmY+vcI/3+////fF0pYxcPJoAlmpQidDu/vfTf6Sab1uWak9ZZ4CZnpqCfyCKwzDbyq3Iv8PNpoZoN0AActhL/sBhUHhWjGFhUyU9EkoxVk4sKy8tZ1OCsdjwAABBOVgbnA8AGQBsWEZJSy0NNbODar9mpLq2t7V3ZC8iAF7nou3S4P/d1NC6hEMoSwAq1KftubGSlYCMZFM0I+r89/CdiAUyQpaB4erlvqL/f3gBAIYAAHMAFRgiIQ8Kz3p8gTiMfFtaYl+FbGU3FX8ZUsV4wTfLwsa7hqZ0MxM2AD7bUZb+mHGcSGZqOCYWSDWxedOM/8y5///p3NHm+zY3x6jttfKiwr6ngW1XT11nQMzn5oKslaW5zNK2mGw/ZgKjsG3Jnt/5yLjayJNgTGUWn7Ok44a7vmByWXN9VD7p9vjk6sG4j11ygeP6/fj482lohk0AFAAAXVeY3vH9/9J4kJyRcqk9dHhkipikl4l/HEWGj+Hox/LBsteyg2ZHXwZx2Gng2piFlVZ6dnVYN4JDk8qY1OS5/cLr9dbM4flJAIqLtaTDiP+jYnOEbWtfcimhopSmxpeFraK2ppSCTywxz4WX7s7V+PDT57SldV4ANL5hndbdvq6ialFme29i8f/z+8M+ITw6R5vr6+u9qP94iQBsIWYAGkEMACwnJBPTfnwAanprbG5ojIZxS042ckGnPZKLcuHXx7vJrXJQOlQdmmO07Gy7uWgrTDxISTVnIHHAzMbcvNbJ+/PzyOT/cBCYxabLyGq2u4yLaXBlYWgykKSlylmShIa5p7ufhndlMMpgq9V00drfy7Sih4l9Vi7OmJTqcaqAaERHZFF6Zuz66+z/xb2DWWuE8fn7+Pz2bVqOJEh+ESkTL43V7//+1XlVqTVrj1iCPVp7oZ+cjYMdZYesrX/867y9zqmOcmMAAFbGmpnB7Yx7Pktcb2FZYRsKXmpXKhuIP0GLnsPt/AAAAAA3YkwALzM+UYmztL0/ADiUX7Gmea+bspanyLClOAOC2pWGur7p1uLYrq2eoUEAg7XAqpuIrltVSX2Sj4QSAAAA798xAJUMAGBpjp2cAAAAAM0AmA3RAGAAABEZEwAAAACZFPoAoQA7AAAPDwoAAAAAfAznALUAjRANDQ0GAAAAACISsgCqAFEDBAkQBwgAADn5e3ohTChsRG6XoZgAAAAI7gMwHT4AUxcNHiEXBwAAYcleqTeLAIemiLW1lgAAAHTrAOslPQCWjJtTPC4AAADUfQDxAP8AmZbQVSIdAAAAwiAApj80ew1vWWcoIAAAAJwAAIEKiTZebJiQLSoAAABDmHmtPFUYbbyfv6ulCgAAee4AzWEuZBtwjJlLRgAAANltAKpXhqkcpneHUFM+AADFyFXpY4U8qeC217aqDQAA9BUA4RaASx95n7CBakYAGdqIAt9clFV+ZtTNqZQAAAD9AAC7PepMsG+NlY52FQBQ5AAAHwDpAFOGYYx4fe/+//+fPCEze0CT4Ojv0Mj9ewAAAAw7AbAQTF9wkZOc2IsZLQBDo16cWKGvn6inq8umcw+Dk9yN3s/Cw6mwm7XGsFd2bonlVM9xlJeOoJGozrRVpZd/7LjW3eX/+uDm/8OxIFVrTt242LTBuLiqpq7EryhLdtWLjNCt1r7YvqqszLtGl4J5tIK+/9j2w9ijqsO1TJlwla1xnb2dwZKeipLq9vDo+Lull1dglPH79vT98ntHmxYcxlwjHVKx5vT//8+BNY0jWf+UZs6BjKSzoaLRrF3csb3/pOn/vLupm5mJwqE09bDM26af0ESFlIyAddSyZ1pLK5f+Z7Rev7rO4/7JqkUAOABy7IGjbaWprYyGu6JSTixXx+BY1pjM29aXiMyvlEeIx+vvm8ioxcSkjXHJs1BtuNG7xUvKXGyTnXNe6P799JJqNT42SXrV59+6qf15AB0iLtFabWFqcn+GbVLajEmOg075daSaxZWmn4txzLiTlp+I7J+Xy6PNxp56Y8iuZLzEpNKqbqBMkYWeYkrLp4nARsSYs5Df7//n3t38zKyX1ymN272mtXyMi5JzcMawddKSkNuao765xs2zkYTNpy9ctkDvbObg4sfFspl1x6A9V6p9/4Wkqr6Pm8hkT+z57enyuo1lYGqj8P389v7wekiQLwCvYjAtWbva/f/80pVExmB0wmxBnoPMs7Shlc6wbtyyp8+3somy3Lyfc1rCsWHGzK7Em4e8epiXjW1E1bJNhn6s+pvw/uX/7d3i9syyYZcXw/+lvaPP1cGmfGm/tYB/N7DPu6WLyaK7rZF+zL5Hk1138oK5o8W/wJ91VMa3SKOPc8FhiXFxvJKDTi3s/P36igBATT5Vgebo6bqi/38ABw0AjiJlFDKScYJNOdiOO4tNVtM13Z+dsqGZeWTroaOQ0Knmpu7G0c29n3ZJ5J6ft91UycLCkV6idY5QMOyRrpZ61P/CrsH/9vzW6u/pipy+yK3cnMKw0Je5kHBm4qClo9fE04ypmLbFvqufhOp0kOPWwaW0m93i9tm8hG3nfYrN7qq3sH/1ZfOBl1FB7vjy7ve/gZ9al4j3/f/2/O1zOoUWLX4oGH5Mptzw+/vtjUWufoGuZ529iKW4pqKT5o6Mh6O20NjT3aTJtKR6ZeaHh5be0MWuX7V+lo17ZjHukKZ7S0aou369frrJ1d/w6pKUhQBivv9atXCRqap3a+aBjXsKS/Dsz825y7jGhHDrc4rcdqLAq83kvuCulmtR6Xh2yJ3V3uJQi2GDiYxELvP//fuZYFw9TlCE7OzlvKf/gwAIADK+Q6F2PndnnkMv3JcXVwBzrqGZmHibp519Z+pgTFyJtujrrLzVxMeZclflQVqklrbXqqO1iZh9b1cm6X+ay6Dj1q7U9fDl5tvl++iSl26g/tPLrMmjlI5zZ1/hk549nt27sruasMDCt49y6pGSVJbHhWnq6MjNxLuKZ+ScoIW7jJ1/465xu5maVjTw+/Xs96t4gkp+jvb3+vTz725Ln0UAN5FRojue3vP/9+uFTcxOTlXhZMFwlqi6ppfmgYa1wbul86Dovr3Fon1r53t/yuXds/+ruWNvc5RgPOiGoY22mdSZ//f/+//47v3piIlnxKrttJq3/8zXw8LK5oiNleHF17qppuzGz9C6qepqZKS0lbvd/87/3ca9jojpb2+4upuGzapwfXCwrodx8P3//4JZPi9eRIDc5uq7rf+EAAAAAwArjjMdZF1/SR7WlwBTKWqhseStnqqgmXRo8Hyejy6xhePcxdbQto51VPBxqH9WqbaO7XmpfZCKUyX4fbTJsKCjuf/v9Prp2uXt+n+ozmpjl7n/srm3xJVvW/Z7qNqCruy04arm4MWykoL5gMmto6DZy8DivdPFxIVt83ao0aa347aHkoSxqapdM+388+7/wYt4WXWB8fr59PX4Y1iSKCOiUFpfYKjb8/355oB9l0ZtyXFqzISdsK2omvZ0azqlofzGmfLLu8SQfGD2dzBjVJzYtoN+o6WQimA6/Y+cnABpwJF1uZ6xws/m+fqBpVIAGJ/d5sRpgrfZfWv4eaJOHGOV8XyqtsrnvY+B+XyaH7LL2vGz0s3VzK1qSvh8n7m90+acnLqMaaF5Ryrz///8nDU9Kx5VjO7w7L6m/YAAAAArQhysNDBDsXpBJdWVRFk8gayH3WOQl7KYd2Txepyspc3KsdnhzcK0nW5T83mxrbva/qunh2ebpYJQKfmDqKBW1MHjwe///+3Y4Pf1dKuNAKCrtmvImIOAemNc83W+n5PDocqPvMS6wsOHffh4zXxnx8el5Mq91N6+gmf1fMZ+Stuqb2JdqYqvm2g47frz5//Fk4pnf6D4/fv6+vRiQo0qFIhJOVtZntzu/ffohUOHQWyUlZLXgsjCrKOc9nXC4FGvrb7J/NjvvZd/YfZ8vsChjd6XgKaDqqt8Uzb5gq50nter5rnb9/LpzOL1+YC8VaLhx8PUuaOQqZV+a/Z1q4xb5PWP4r7S1Maui2z6gcWckaTw1bS31NG/kmtP9HasvKau176TaI+Rd4Y+JPD///+dSVVdFl183+TmuKP/cwAAECq5MSRBPGl8bkYl3YoKdT1r9JqieW6mmpiEYHmYRbes1v+2x8S8y6yVe0eNonSvssDSibOIlH9+ckons7iPiH7v/8XW2uTw7tnj+qysrZKutuShz4XJoLSgdGiLp6Srj6DLm6KYvNC+sZWDprd22XmGyMCQ77vty718bbi2h9FPivXQiNJs3aGyXz7n+PHo/7uEe2VuhvL5+/X982dHkC4Ay2BNml6m2PH+/M9aRZx4QN9xjcSVpKOxoZagrUSwjGWvra+7vc2ni3JTorZevLpx53mHe4OThHpePLy8UEc2IMD+e/+L5dG/5fmisF0vCyTc/0zbipq723hthapuNx9epv94/6W9z6CGcKeihsy/hc7sq/+r07CbaU+hopnL0HCQ9WrSZMB8ik8r7vz//ZkoYV8zX4Dm7uq7m/2BAAsAAIsOAmU1hoGDUh3fgiJyN1HGaVphmseqonxkiaROna/AtcS979XLqpVqT4upabXTy6qpfqCRhXaDPiK0tneRrtXI1LvD9f/W0OP1pqk4jLDWy9ao3KKtdm5aUoylFqqPs82xj5e0usipmHKwtaC+fZLSybnbvPHEuoVhrbOsu3mFwpDLc2mHfKFXN+v78+j8sWRvZHKG+Pv99v70fD6NLAORFTsVro/h9fv62KUrwGcsqT9metW4tcmqma+teq5ClY3ilerG2NachWqvukthWPFz527FfKilnmNFwbdmgoploPDF5v/2/frv+7KskWSlZbzVo6qrq4O9gnitr4tLeIattaCprfLNzKmgubM4Zxx+vbHC39nj3ebEx6qolFy0serUsP2Hqo2vZknt/Pr9jkJWQkBaiuDr77+6/YAANQ8hohVjXz10c6mCdt2VDo5nZ59vZcKjqp66oafNqT7PYbnEx//Zv9aurJmlza8x7XnAmKGtcW63kp1/ncu8ZuWbl8n/kOLa7vPU4fjLwXj0oIzBoKisnrS9poSRybds0IG24a28tbvRxLqqnc2pj8Kjpf7FveXDzr3Fm4fGtIeE0ojmpaR9dLuXtoB17ffy9f+3fYxJmJPw/Pn3+PFsQZosBaF2hHdwrdz2+fbWgUGdZFPhm5ucZquwsaiX0r6ET4+u256quZrKs6R+bcO+dbG4qKiwVME9n46Nak3WtYZfOy5u2Xt5hZO51uL3zqxpIwsDg+h6vG6twbOGecOrV1UlS5/6fO+4xbOtjYDKtGLPW+On/7T/wtS8l3RTyrNIxzTZof9ujEifgI1WOO7+//+WTU9MC1+K4ujquKH+eg4AAB2GUgAbozZ5dlA2244mTkxXzntMl5mxn7R6cM+aolam3p+4xbHIx8KLcV3LmqR5sObNwcuJlI2LmVswxqhs20DE3p7H9c/g59bf9MiwZPZ2wdS1prmijo6DZl3Kp17b1b/e8K2xrdW2u5yCzcNFvw7NxIHN0c3Avq2GccW2Q6Jm46J4xYxRbs2VWjrs+vXo/8qVd2WMmfT///nz8XZckEMAa0ojjlGj0/X8+dGATsVIeeN3Zsxnw66xopPPsl61jpj0z7z1uL2ol4Fcyqtvl6HIwrx50mSOkYRkNtKtcf96nvzB/9b///Ll5fvIplPyw5/t1fyWuqm/oXxyu6uB1Mmk3JjGlcbgzKyLiM67c93XmqyovLOvusGdbFnKulPv6bLJgtR2lIyXfU0s8v///6hWXTRAP5Dj6eW6n/9+CBEyAJxNRU87e3l/RCDcnjxPkmmVh86boraXkHRh6o6NeZvT2ML/0sizsY9mWuWLjHWX2fOampN/koF7ODLro6+kt9ez2LrM///p5+f/56qvRsvQzL/ansOxuqJkaeWrvpTEtcCr/7/O0dC9lIfreYKfzm+/gcfQ0O22uXxt5X17jqhTp7tO64fBlKBlPev48u//t3qHX3KN9//79v3yeUKDKhSBAFpjQ6bX8f//65RgpX5mf2+YgYWfvZ+mleaNmtW30Lq07tSu1MCUg2Hki4qCw97Dp36YfJCmfGo1646lmyUru1Vs6IWRzfDm9+qPlIwAJJ++ZM+Co8KydWjmkYpTKJ7C+ZeUxdjRt4Fu65mhrpHrztrh57vgwbBxX+eYmJdC6dH/mLxZoIKFRCny/v36gDY9YDlRi+Lr67mg/3UAAABDXkgmKHl5ZIBLI9ubIwFXgbuosE6SmqKkf2vreGhRhru8majbyrvAm2tY5o6UjLKmo5WgsHx2johDJu2dqj14/+vPp/n1//LQ5f3ngYSMadzI2pabjKWQfF9U44N1mJ2RxId2kMe60LageumXrMrHq7HQwdTV1cS8jmDliZ7oyqmooIajf7WPsl4w7/r18/Krb3BEe4z3//339fF0SIEKAFMxAHk9n+Pw/vXunGebqlq4plCRcKqlxKKU5q214aF7w+GMnbq7qZh8Weauveusf4a+c6FTmY55YjPqkrahhufX3Nvh///9+vL+55Wcup/RqbWcsumtusm4uuaEl621tp2X/5rUr9rYrajphYyg9a/Ni7u17s/GvY6F6YF6w//Eqp3oT7SBs6qId/P//vynMjtTUFeO3uXivJr/fwAAACbMcIkcSX98gjEf15saHUdf/2Sjc3+wlKZ5V/J5nAAgYtjRyr7G1Libbj/0eZseRcHcrbmCdZV/oE8t9oKxUn//4tnd4/r68tHc9/h8q5yt77nJ27aOr6qpe2f0d7qmrq/EtvrL0cbWtYx79nyYYGKaxcvm4sbXxbCHbfBsUjlvqr60scVC0qCbYi7u+fLp/7uQnlNth/b6/fP4+WJojSAZYFWNi0aX3e36+OeIqphgcoUwuZ+QqbOup5b3eZCeAIzOqbSkw+HFknJf83GgOS+KxZu18W6OmYdgMf6NoowSOl3vrveS08/g4vr6gKVQADa95om5eKee4n9o93ylayQMquaFuMLx0LaNd/h/65yOlI/Vx+rS57Oeakv0d+OIr4K35k+WcGmQi0Aj8v///58qXW0nXYro7e65ov6FADAAIIk7QjVdXY9/SSbSmSBiR5WQnKF7qJ+/oXly8X2xRZ3sn7nsxLfUvJxvVfR3Vy3S2oqj0JmRjIJzUS34hdnrw8GxhuTZ6N7q2+j79Hfmx8DMt5SzmXCOjYNgW/Jv0qi32Laxwa/HyMK3k2P4fMlrQKLps8/B8ube3IZs9Xi4dhGYzqqKuM6El6tvL+z57+f9pXp5Vm+Q9/3++v71Z1CXEi51FypHYcjX+P356YJ9njZGwJaMZJy9rbWmmfZ8yJOshti+rsHMzcGgfFX0fc5yk7nmnHP0en2Fh2Ay+YK+l4Wcpsf6////7urZ9/iFlUSJqMGluajUvbaqeGP0a2Uim2G2s56mqLLCtJR1+HuEZn3I7rekvdbhq6doVfN7qE9uc+FonWGroo93Rybw////l1VVLBdMhNrq6byf/3YAFgAIvk+OaDCCe3FHKN1/MlwAdf9Xw51kjZWOd2GHnIHbmbjnZLeUssarpmVUjp9uy7l7vXqKnpJzcXRPKbquKlDAv8C+ktX14fvY5P+vp02Wxdnmm4mGodarnH1jgaVtn5rL+5WxuMbar7OIgKSxobV4ueFnuMHD18/DgV+vpK6jtKP/eXPca5mgrl4m6vjx5v/Aa4BDfpD5/P71/O9qR4MgLJJHYqJNpuLv+fvRfXG6KnzkX4CKk6WtqpyOc5UAlYyd38C51p/OuolzU4SXG5yInP+Ze8GOkoddQiK2rFUA2+DP52+8Op3Cxuf3prFWINAYzrNgnEWYfWNWVpyvW46UX8rDg+Gwx5+kqqeztW+9/+PD/8T/xa6geGBLqq+Gr/+33us/nyo6MDciEPT//viKDl1RNkiC4e3puJ/9gAArADK3b59KKwAAGRIK3IkWPKNk2WnCiIqOhqWxopmqbZvT1/yY57PIuJx2YVqfrW6x0O70oYlTfFoxKiUVvbR5q/urvdTV8O7s6ODm+6Geo9Dqf9e7muCEk2hXUVWMpJCr5re4x3Onuq3DtragoK+ltqbU0aG4x+LYtJBqWJymj+Z7scuZ9JmQs3ZkLyfr+u3j/LWFe4yDl/P///Pw83VYlCVOtE1UQqCe5fP7+N2bUqFfk+e2vZiqutjVtrevjSznkKbk853SvMnLqoBwt4sP3Z7Msap2+m2ez6N9bMOntP/e1rD75eb//f//8PutrpyBOaK8/7riqun38vj9raSPc9bQwf+U5bXi9Pzd47Ccl//B69G5pPjA8f3///+1lXi3vdv/wXf/gMe6zMHH7/75/HMhOEpLRHnW7N+2w/5+ABEAAKlAM0s3p3WPjpTdjBlfN3HmZoyCkrPEraWwyLKkfrCv/8CXmsHFtKWbp8ixr7Gjq7GSUJp5raGllKfJuG1jp8DMw7jj///l9+D2ybZuumu45J+Uxaa3vbmVpcutW6BxxPnly6jm5tXEo6/NnJeUtaaeyebXy/PXvZeiyKhyda2SlMShzbq9x6mUjuv48vP5xY6QV4OC8ff47PLyeECYJg1Gn2FUQKLZ8/v2yIo+n2RVirx8jnWhsK+pqtCYSuD6buHPov+lxbuujYjIkV3/9pKz0oCuhaqjl4R916NzT4dM0OChkZ7W287e8c+tYwWOJYX/j9mcxLjMh4q+pU0AhEiO81/G0cTZupyT0Lmjf2yUxPGi2MbYv7SLgcm5q8mJn73m6bCevKWheGjq/P/xiU9NVCRhdtni4buo/38AAAAKpqdDiCRSmoh8WOCTCCxPhvG+Utx9o7WlhnzItWN/qezP4F/xvdy4r35uxqlZs5qwfYqTvIKkkatrTtKueJ+IrsHZxu/x///t5fXKraiVstHVutKwscHKsn1+zLOjvLrjt9S9u8fK0cChlsnEhKG3s9/hn9HQ/r/VmX7GvFWHuKf/73rakbrHrW9U7Pbv5v+ok3RXcor2/vjy+PNuQ5IXMXxIAJdBpNn1/P3OhR7Hqlq3qWa4j661saiY06YsrZOH+Kum/r6yvqN9aMysWMPLt/+2rsKItaSTZ0PTx3p34KbvxNba7//a2OX3y7OHgu+/7+Fo1am3r4hzbsSmhpzDwv+8y97U2MWyk3rMqZhnvVfky7DD78u2lXRdzqN/l9Nz2aXSmrG2lpNgN+v6/P+JOkxUQlWI6ebnuZ//hQAAAACSN3leNYBqnEku2pIgFloznIbRppypoJx4beqMiWqeK6+N/9zX27eneFjkjISOrWT/uOmsnLubi18852mp77zN6qyq+fv48vLj+eWDluCnsbHN1brY1LaseXHikpPZoajUyYCyxd7Ut6aD6Yqx/Izm3vuc59XpzcGDceOUq+1PvtfYm6eW2M2eakXs9+z0/7OGhFpvifD++/P88HlEgh4Zc3YAFVeU4PP+/uqbdphba8mQe7WOl7esp4/morCaWpjUu/C9wtavpn9t56/BYnLNtK65cqmml5drPvKmqoB1R6vmj//GrdX25f3skJOEhCXX/7/XqqefwYhv5YeNbLW05eS21NLQu7mSeu2LldDG/+DzrczI38aYblzlbnrIuOzL3oiauLeRhU8t8f///4JPVloWVnfg5+e5of96AAAMALWMJoQdlWOBTSjYmQpWO3OtslzGoJCdnXdt6IeFZqfSy8af5MzdyaZxWuN1foW4yuyxqK23vZiWTyrtkoJ0zrji277c7+rp2uT/5oGHj8zNx9azzKSthYFgXeSSnIDBpO+vqtTeyL68g4fpjJnFgPa0utPM18Hjvot14omfxufVmbnjnIurq59XMvD69O35wH+JSX+M9Pr/9vXuc0aKGAAwvACbPLfX/P/+64pJro1PW/81w5W3v76mn+aJkrTVhsjkj9HV0cSsdFroeHZ6/7W56XaXkKSmmGc87myU2qPq+c7/1fH///j2/+V+lfiK9d3V/6fbqNDLv8njnZvg2vDGxP+f5sfN1Kus7JKWgdm1tua3usvG0cObmOd2d4/vxMzt1nmYlaywiHrw/v/8kjgTeE5WjOPq476j/n8AEQUmJ6eiZixmcYw5I9WYBXRUXZu7XGeYvaSaiGvxfMikrLnRmuf8vdXHs3NT83nf2NPlw7uytN+uoqZSNvqLwMiRzpik5tzv7/vj5fDzd6jFruu1zfm3usSxqXdm8227yF7BvbTS1tPX2rqQhfZzue9ypNPMkvjS6uC9iXLze9DXYp505NOQkNbXl2k67Pjy5v+skqBQdof0/Pj1+fReR4oFH4etIZtYlNLz/PbmeFqSYHS91Mq1hKqiraiX93aNfJDOmv/Wyr7kt6N6Z/Z7xo2St5r/yKuztZ6rYjn4hqyciD1y6an9rtnW9OP2+X+kW2lM0f/0vpDN07CIffd4qEJxe3n/1fDM6OS3nHj6f6BIsaKJluPuudvLi3Zk9XeUdbCpn6vCuIq2mYxVKfP+/viDHltLLm+J3+vnwaD9gR0MABC6mBeQKJhyckgn1JpykTpa452Jt2O7pKd6eO957N2LwbjN2tbNvseia131fPK/ktbLqs7pe7idkFcp+o3gkKe+o6r/3P/87+rq//Z80XqjqNG636TAzJnCfnDzb794qoTpm+C7zubXu5aH+YG1+8nPnci2/9PSz7uRfPF0rv6cX//Nl/+vp5ejZz3s+u7q9MF2fkh7kvT//Pbw+GBVhwgAuHg8dzmb2fH/9eiDhawwXpiNM5Z8rK6xqZL0dMjWt9jf5eTw1eC+oIRq83TIrbzf2etfr2fBlopgO/qCsJubatLX4/j//Pvf6v/1ebywspa5nti1qsusoHVl9X60jb6eqrXwxtXbxbOMg/l5ypHB2cOE6s7t1cSUdWXzeNK+zfbGk5eUiIyKbEUo6/v+/5M4GD4mLH7j6+m6o/+EAAAAJMZkgFJDiXiFSSLdhARaN43Xn0p+t66uj31xaIyDvlX36bL/vafxqpZsUYOUqNldobKplGqKm5OMSy2lqzm0lLq25dnh3v/t6+z2oaB4s6P0p6z51bjeubiAY4Wggqmj7nOB5+vAzNjGmpKcramKjuqbxdnCy93Ys5ttqaOmfmfztfK0dLW/v45eQer58/L/r2yXV3yT+vz/+fnyZUeMF1JNo16TQa/g9f750GcjqFKilJKWsJKsp7GllpWpbF+14vD/57XHxMScfmKCqJFy5NjctK6Le6SvkWU9ubpuAEhSmP+d/6DBy+Lr/K2vXBY3bTvLn8i2vrSuhmmSq1wdCbqZ/8LK1L/JvpJ4tbqCZJnspP/r0NXsx51yUauub2Kx0tXve92wu6CFSzHy/vz1pEcyXA5dg+ny7ryh/38LCSsAUIsJRCCBfptCKt6FOCdpkqnBrYaPrK6efGyUoSWDjvFs+//Guci8o3NYlqlKlKH/nZDUr4qmm4NSL8Kubo5l5sHey/X//v/m4/+vsIqlibmezaB7ucycfWBYd6p0nar4rLKwnuDPx62Xi3ini79a09S4tbnH677IgXGyrq7Slru2w+egjsWuoV477Pvz7fe6cHdfaJL4+v/29vRuPXoKQodDsjtFodjz+/nbnDDZN5+dqdOXyaG1taifq7FVTGLXwPbaweDj17mZebC4N4pt96TFlMays82tajy7vJa4xd61w9v//+n9/+78t7OrkNCrudZr7N7G1rt+fKylnobL3br/xMjP1NbYpamztbp0z77o2vToxfHq6MPBsK26ttXtscZ6yrzYw7lqR+/+//2FJnY+T2N/4OnovL3/fQBOIwCBX44+bYmHjoiB3YsWn3tI5H1Op6Ojl7qgos21cLPZksTB/MS7zbm3nKTEsCOwaXq3zf/JzKq+qIqdy6SAeXup77rr0f/u+O7r/8yIel9WN9K3tKqux6e3jqHCfmRLUK3EmYOc197Yy46pzbqGxnXaqeCkr9/l7beVn8S4jOmlzNP/wtOCyLmwg3Xp9+7z/8J8lHJ8ke/7/vb983dPqUMUTb8oWzGp2/f++9KbSLV+QrH0Xb+Gp7q6qpvOszTCsmHT8Y7gysa0vIh+ybpLmbh9rNDEuqiswJlvXtW6X1K9Rqrj1dOmt83e5PrOrWUKkC1i1r2kpZ2rvox4u6VbRIdLe3DH1cm4v9OTjMuqL6t5aufbqsHK2smkfWXHnzCnhWigxjzuc5Woflk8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mAAAAAAAAAAAAAAAAAAAAJMAAAAAAAAAAAAAAAAAAACPAAAAAAAAAAAAAAAAAAAAkgACAAAAAAAAAAAAAAAAAIcAAAAAAAAAAAAAAAAAAACFYRoAAAAAAAAAAAAAAAAAkgAAAAAAAAAAAAAAAAAAAGIAAAAAAAAAAAAAAAAAAAB8AAAAAAAAAAAAAAAAAAAAeQAAAAAAAAAAAAAAAAAAAH4AAAAAAAAAAAAAAAAAAAB1AAAAAAAAAAAAAAAAAAAAbAAAAAAAAAAAAAAAAAAAAG4AAAAAAAAAAAAAAAAAAABjAAAAAAAAAAAAAAAAAAAAXCEAAAAAAAAAAAAAAAAAAF4AAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAATAAAAAAAAAAAAAAAAAAAAEIAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAMQAAAAAAAAAAAAAAAAAAACEAAAAAAAAAAAAAAAAAAAAVAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
    beats: [
      [1.38, 1],
      [2.05, 0.23],
      [2.58, 0.14],
      [3.38, 0.23],
      [4.05, 0.12],
      [4.71, 0.3],
      [5.25, 0.14],
      [5.58, 0.15],
      [6.05, 0.2],
      [6.71, 0.18],
      [7.38, 0.13],
      [8.05, 0.13],
      [8.71, 0.18],
      [9.38, 0.16],
      [10.05, 0.23],
      [10.58, 0.22],
      [10.91, 0.15],
      [11.38, 0.22],
      [12.05, 0.24],
      [12.71, 0.21],
      [13.25, 0.14],
      [14.05, 0.13],
      [14.71, 0.14],
      [15.38, 0.17],
      [15.91, 0.14],
      [16.18, 0.15],
      [16.71, 0.13],
      [17.38, 0.21],
      [18.05, 0.2],
      [18.71, 0.16],
      [19.38, 0.18],
      [20.05, 0.15],
      [20.71, 0.2],
      [21.25, 0.16],
      [22.05, 0.14],
      [22.38, 0.13],
      [22.71, 0.2],
      [23.38, 0.14],
      [24.05, 0.18],
      [24.38, 0.15],
      [24.71, 0.23],
      [25.38, 0.17],
      [26.05, 0.18],
      [26.71, 0.19],
      [27.38, 0.18],
      [28.05, 0.19],
      [28.71, 0.14],
      [29.38, 0.19],
      [30.05, 0.2],
      [30.71, 0.17],
      [31.38, 0.14],
      [32.05, 0.19],
      [32.71, 0.18],
      [33.05, 0.13],
      [33.38, 0.12],
      [34.05, 0.21],
      [34.71, 0.15],
      [35.38, 0.22],
      [36.05, 0.13],
      [36.71, 0.17],
      [37.38, 0.21],
      [38.05, 0.24],
      [38.71, 0.2],
      [39.38, 0.18],
      [40.25, 0.14],
      [40.71, 0.15],
      [41.38, 0.22],
      [42.05, 0.19],
      [42.58, 0.12],
      [42.85, 0.13],
      [43.38, 0.14],
      [65.38, 0.55],
      [66.05, 0.35],
      [66.71, 0.43],
      [67.05, 0.15],
      [67.38, 0.32],
      [68.05, 0.4],
      [68.71, 0.45],
      [69.38, 0.33],
      [70.05, 0.38],
      [70.71, 0.34],
      [71.38, 0.36],
      [71.91, 0.2],
      [72.71, 0.35],
      [73.05, 0.13],
      [73.38, 0.39],
      [74.05, 0.31],
      [74.71, 0.35],
      [75.38, 0.43],
      [76.05, 0.26],
      [76.71, 0.34],
      [77.38, 0.36],
      [78.05, 0.34],
      [78.71, 0.34],
      [79.38, 0.32],
      [79.91, 0.13],
      [80.71, 0.37],
      [81.38, 0.36],
      [81.85, 0.15],
      [82.51, 0.2],
      [83.05, 0.16],
      [83.38, 0.31],
      [84.05, 0.44],
      [84.71, 0.32],
      [85.05, 0.14],
      [85.71, 0.32],
      [86.18, 0.17],
      [86.51, 0.15],
      [87.38, 0.21],
      [88.05, 0.18],
      [88.71, 0.24],
      [89.38, 0.17],
      [90.05, 0.14],
      [90.71, 0.16],
      [91.38, 0.16],
      [92.05, 0.17],
      [92.71, 0.15],
      [93.38, 0.14],
      [94.05, 0.18],
      [94.71, 0.14],
      [95.38, 0.19],
      [95.91, 0.15],
      [96.71, 0.19],
      [97.38, 0.2],
      [98.05, 0.18],
      [98.71, 0.2],
      [99.38, 0.21],
      [100.05, 0.15],
      [100.71, 0.21],
      [101.38, 0.16],
      [102.05, 0.12],
      [102.71, 0.15],
      [103.38, 0.26],
      [104.05, 0.13],
      [104.38, 0.13],
      [104.71, 0.21],
      [105.38, 0.19],
      [106.05, 0.18],
      [106.38, 0.12],
      [106.71, 0.18],
      [107.38, 0.19],
      [107.71, 0.14],
      [108.05, 0.18],
      [108.71, 0.21],
      [109.25, 0.13],
      [109.58, 0.14],
      [110.05, 0.18],
      [110.71, 0.16],
      [111.38, 0.14],
      [112.05, 0.17],
      [112.71, 0.13],
      [113.38, 0.18],
      [114.05, 0.14],
      [114.71, 0.16],
      [115.38, 0.15],
      [116.25, 0.13],
      [116.71, 0.22],
      [117.25, 0.13],
      [118.05, 0.16],
      [118.71, 0.15],
      [119.25, 0.12],
      [120.05, 0.2],
      [120.71, 0.21],
      [121.38, 0.14],
      [122.05, 0.21],
      [122.71, 0.13],
      [123.38, 0.25],
      [124.05, 0.14],
      [124.71, 0.16],
      [125.38, 0.14],
      [126.05, 0.13],
      [126.71, 0.17],
      [127.05, 0.12],
      [127.38, 0.21],
      [128.05, 0.22],
      [128.38, 0.13],
      [128.71, 0.21],
      [129.38, 0.15],
      [130.05, 0.14],
      [130.71, 0.15],
      [131.38, 0.15],
      [132.05, 0.17],
      [132.71, 0.15],
      [133.38, 0.17],
      [134.05, 0.17],
      [134.71, 0.19],
      [135.38, 0.15],
      [136.05, 0.14],
      [136.71, 0.13],
      [138.05, 0.2],
      [138.58, 0.12],
      [139.38, 0.18],
      [140.25, 0.17],
      [140.71, 0.2],
      [141.38, 0.13],
      [142.05, 0.21],
      [142.71, 0.19],
      [143.38, 0.18],
      [144.05, 0.15],
      [144.71, 0.12],
      [145.38, 0.18],
      [146.05, 0.15],
      [146.71, 0.16],
      [147.38, 0.15],
      [148.05, 0.18],
      [148.71, 0.15],
      [149.38, 0.17],
      [150.05, 0.14],
      [150.71, 0.22],
      [151.38, 0.19],
      [152.05, 0.17],
      [152.71, 0.23],
      [154.05, 0.16],
      [154.71, 0.13],
      [155.38, 0.13],
      [156.05, 0.16],
      [156.71, 0.24],
      [157.38, 0.13],
      [158.05, 0.17],
      [158.71, 0.24],
      [159.38, 0.22],
      [160.25, 0.19],
      [160.71, 0.17],
      [161.05, 0.17],
      [161.38, 0.15],
      [162.05, 0.16],
      [162.71, 0.13],
      [163.38, 0.26],
      [164.05, 0.18],
      [164.71, 0.21],
      [165.38, 0.17],
      [166.05, 0.19],
    ],
  };

  // Original 11x15 pixel letters with broad strokes and rounded corners.
  // The finer grid and silhouette take cues from Omarchy's 81x19 wordmark.
  var WORDMARK_GLYPHS = [
    [
      "01111111110", "11111111111", "11111111111", "00000000111", "00000001110",
      "00000011100", "00000111000", "00001110000", "00011100000", "00111000000",
      "01110000000", "11100000000", "11111111111", "11111111111", "01111111110",
    ],
    [
      "01111111111", "11111111111", "11111111111", "11100000000", "11100000000",
      "11100000000", "11111111100", "11111111110", "11111111100", "11100000000",
      "11100000000", "11100000000", "11111111111", "11111111111", "01111111111",
    ],
    [
      "11100000111", "11110000111", "11111000111", "11111100111", "11111110111",
      "11111111111", "11111111111", "11101111111", "11100111111", "11100011111",
      "11100001111", "11100000111", "11100000111", "11100000111", "11100000111",
    ],
    [
      "00111111100", "01111111110", "11111111111", "11100000111", "11100000111",
      "11100000111", "11100000111", "11100000111", "11100000111", "11100000111",
      "11100000111", "11100000111", "11111111111", "01111111110", "00111111100",
    ],
    [
      "11100000111", "11100000111", "01110001110", "00111011100", "00011111000",
      "00001110000", "00011111000", "00111111100", "00011111000", "00001110000",
      "00011111000", "00111011100", "01110001110", "11100000111", "11100000111",
    ],
  ];
  var WORDMARK_HEIGHT = WORDMARK_GLYPHS[0].length;
  // Keep the original canvas grid and interaction bounds. The supplied
  // script image now provides a silhouette for the animated digit lettering.
  var WORDMARK_ROWS = Array.from({ length: WORDMARK_HEIGHT }, function () {
    return "0".repeat(WORDMARK_GLYPHS.map(function (letter) { return letter[0]; }).join("00").length);
  });
  var WORDMARK_WIDTH = WORDMARK_ROWS[0].length;
  // Slim Z with detached top and bottom bars, matching the header logo.
  var STAMP_ROWS = ["111111", "000000", "000011", "000110", "001100", "011000", "000000", "111111"];
  var STAMP_WIDTH = 6;
  var STAMP_HEIGHT = 8;

  /** Classic 8x8 ordered dither matrix, 0..63. */
  var BAYER = [
    0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60,
    28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47,
    7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
  ];
  var NOISE_SIZE = 128;
  /** Grid cells per unit of noise: how big the drifting blobs read. */
  var CELLS_PER_NOISE = 9;
  // Keep the background grid at its current size as the wordmark changes.
  // Four times the original logo-field density, with near-square cells.
  var FIELD_COLUMNS_ACROSS_WORD = 114;
  var FIELD_ROWS_ACROSS_WORD = 38;
  /** Cursor reach, in grid cells. */
  var CURSOR_CELLS = 12;
  /** How much of the field's height the loudest band may climb. */
  var SPECTRUM_REACH = 0.92;
  /** How dense a column gets, and how much of it wears the main ink. */
  var SPECTRUM_DENSITY = 0.7;
  var SPECTRUM_HEAT = 0.5;
  /** Below this a band is resting and its column shows nothing extra. */
  var SPECTRUM_FLOOR = 0.08;
  /** How bright the sprite's glow is, against the pointer's. */
  var SPRITE_STRENGTH = 0.7;
  /** Keep the roaming orb compact relative to the pointer glow. */
  var SPRITE_GLOW_REACH = 0.8;
  /** Scale the roaming Z independently of click stamps. */
  var SPRITE_STAMP_SCALE = 0.75;
  /** Seconds the sprite flies before its first stamp, and between stamps. */
  var SPRITE_FIRST_STAMP_WAIT = [1, 2];
  var SPRITE_STAMP_WAIT = [2, 3];
  /** How far the sprite charges a stamp, as a share of a full hold. */
  var SPRITE_STAMP_CHARGE = [0, 0.2];
  /** How much of a band's height a beat adds, and how fast that fades. */
  var BEAT_REACH = 0.8;
  var BEAT_DECAY = 0.84;
  var CHARGE_TIME = 1.1;
  var CHARGE_FROM = 0.45;
  var CHARGE_GROWTH = 1.6;
  var SLOT_INSET = 48;
  var SLOT_FRACTION = 0.88;
  var SLOT_MAX = 896;
  var HUSH_REACH = 96;
  var CLEAR_CURVE = 3;
  var BANDS = 32;
  var LASER_BANDS = [
    "crest",
    "crest",
    "crest",
    "crest",
    "crest",
    "hover",
    "hover",
    "lit",
    "lit",
    "lit",
    "lit",
    "mid",
    "mid",
    "mid",
    "dim",
    "dim",
    "dim",
    "dim",
    "dim",
  ];

  function buildNoise(seed) {
    var size = NOISE_SIZE;
    var state = seed >>> 0;
    function random() {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    }
    var field = new Float32Array(size * size);
    for (var i = 0; i < field.length; i++) field[i] = random();
    // A couple of box passes turn white noise into soft blobs.
    for (var pass = 0; pass < 2; pass++) {
      var next = new Float32Array(size * size);
      for (var y = 0; y < size; y++) {
        for (var x = 0; x < size; x++) {
          var sum = 0;
          for (var dy = -1; dy <= 1; dy++) {
            for (var dx = -1; dx <= 1; dx++) {
              var sx = (x + dx + size) % size;
              var sy = (y + dy + size) % size;
              sum += field[sy * size + sx];
            }
          }
          next[y * size + x] = sum / 9;
        }
      }
      field = next;
    }
    // Box blurring collapses the range, so stretch it back out.
    var min = Infinity;
    var max = -Infinity;
    for (var k = 0; k < field.length; k++) {
      if (field[k] < min) min = field[k];
      if (field[k] > max) max = field[k];
    }
    var span = max - min || 1;
    for (var j = 0; j < field.length; j++) field[j] = (field[j] - min) / span;
    return field;
  }

  /** A fixed 64x64 tile of per-cell threshold offsets, tiled over the grid. */
  function buildJitter(seed) {
    var state = seed >>> 0;
    var tile = new Float32Array(64 * 64);
    for (var i = 0; i < tile.length; i++) {
      state = (state * 1664525 + 1013904223) >>> 0;
      tile[i] = state / 4294967296;
    }
    return tile;
  }

  function sampleNoise(field, x, y) {
    var size = NOISE_SIZE;
    var xi = Math.floor(x);
    var yi = Math.floor(y);
    var fx = x - xi;
    var fy = y - yi;
    var x0 = ((xi % size) + size) % size;
    var y0 = ((yi % size) + size) % size;
    var x1 = (x0 + 1) % size;
    var y1 = (y0 + 1) % size;
    var sx = fx * fx * (3 - 2 * fx);
    var sy = fy * fy * (3 - 2 * fy);
    var a = field[y0 * size + x0];
    var b = field[y0 * size + x1];
    var c = field[y1 * size + x0];
    var d = field[y1 * size + x1];
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  }

  // ---- music: the analyser while the song plays, the timeline before that
  var LOW_HZ = 50;
  var HIGH_HZ = 10000;
  var FFT_SIZE = 2048;
  var LOW_BANDS = 12;
  var DB_FLOOR = -90;
  var LIVE_GAIN = 0.9;
  var MUTED_GAIN = 0.6;
  var BEAT_RATIO = 1.6;
  var BEAT_FLOOR = 0.3;
  var PEAK_MEMORY = 0.996;
  var BEAT_GAP_MS = 220;
  var HISTORY = 48;
  var analyser = null;
  var analyserContext = null;
  var freq = null;
  var bins = null;
  var musicFloor = new Float32Array(BANDS);
  var musicPeak = new Float32Array(BANDS);
  var musicRawNow = new Float32Array(BANDS);
  var musicPrevious = new Float32Array(BANDS);
  var musicHistory = new Float32Array(HISTORY);
  var musicHistoryAt = 0;
  var musicFluxPeak = 1;
  var musicLastFlux = 0;
  var musicLastFluxMean = 0;
  var musicLastBeatAt = -1e9;
  var musicLastSampleAt = -1;
  var musicBands = new Float32Array(BANDS);
  var timelineFrames = null;
  var timelineAt = -1;
  var clockZero = performance.now();
  for (var pb = 0; pb < BANDS; pb++) musicPeak[pb] = 0.3;

  // Decode the timeline's spectrum bytes once.
  if (TRACK && TRACK.spectrum) {
    var raw = atob(TRACK.spectrum);
    timelineFrames = new Uint8Array(raw.length);
    for (var bi = 0; bi < raw.length; bi++) {
      timelineFrames[bi] = raw.charCodeAt(bi);
    }
  }

  // The analyser must be built on a gesture, so it is attached on the
  // song button press and resumed on later plays when needed. The song
  // is only routed through the analyser once its context is actually
  // running. Routing it through a suspended context would make the song
  // silent while the button still shows "playing" — once the element is
  // handed to a MediaElementSource there is no way back to its direct
  // output. If the context never runs (no audio device, autoplay policy),
  // the analyser simply never attaches: the song keeps playing through the
  // element itself and the timeline keeps driving the field.
  function attachAnalyser() {
    if (!audio) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!analyserContext) {
      try {
        analyserContext = new AC();
      } catch (e) {
        analyserContext = null;
        return;
      }
    }
    var context = analyserContext;
    if (context.state === "running") {
      connectAnalyser(context);
      return;
    }
    var done = null;
    try {
      done = context.resume();
    } catch (e) {
      return;
    }
    if (done && done.then) {
      done.then(function () {
        if (context.state === "running") connectAnalyser(context);
      }).catch(function () {
        // Keep native playback available if the visualizer cannot start.
      });
    }
    setTimeout(function () {
      if (context.state === "running") connectAnalyser(context);
    }, 500);
  }
  function connectAnalyser(context) {
    if (analyser) return;
    try {
      var source = context.createMediaElementSource(audio);
      analyser = context.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      // No smoothing in the analyser: a kick's attack must arrive whole.
      analyser.smoothingTimeConstant = 0;
      freq = new Float32Array(analyser.frequencyBinCount);
      var volume = context.createGain();
      source.connect(analyser);
      analyser.connect(volume);
      volume.connect(context.destination);
      var binHz = context.sampleRate / FFT_SIZE;
      bins = [];
      for (var b = 0; b < BANDS; b++) {
        var lo = LOW_HZ * Math.pow(HIGH_HZ / LOW_HZ, b / BANDS);
        var hi = LOW_HZ * Math.pow(HIGH_HZ / LOW_HZ, (b + 1) / BANDS);
        bins.push([
          Math.min(FFT_SIZE / 2 - 1, Math.max(1, Math.round(lo / binHz))),
          Math.min(FFT_SIZE / 2 - 1, Math.max(1, Math.round(hi / binHz))),
        ]);
      }
    } catch (e) {
      analyser = null;
    }
  }

  /** A band's level from the analyser's current frame, auto-ranged. */
  function liveBand(b) {
    var range = bins[b];
    var from = range[0];
    var to = range[1];
    var power = 0;
    for (var k = from; k < to; k++) {
      if (freq[k] > DB_FLOOR) power += Math.pow(10, freq[k] / 10);
    }
    var db = power > 0 ? 10 * Math.log10(power / (to - from)) : DB_FLOOR;
    var raw = Math.max(0, Math.min(1, (db - DB_FLOOR) / -DB_FLOOR));
    return {
      raw: raw,
      level: (raw - musicFloor[b]) / Math.max(0.15, musicPeak[b] - musicFloor[b]),
    };
  }

  /** Seconds into the track by the silent clock, looping. */
  function clockPosition(now) {
    if (!TRACK) return 0;
    return ((now - clockZero) / 1000) % TRACK.duration;
  }

  /** The timeline's bands at a position, spread from sixteen to thirty-two. */
  function timelineBands(position, out) {
    if (!TRACK || !timelineFrames) {
      out.fill(0);
      return;
    }
    var n = TRACK.bands;
    var total = timelineFrames.length / n;
    var f = position * TRACK.fps;
    var a = Math.floor(f) % total;
    var b = (a + 1) % total;
    var mix = f - Math.floor(f);
    for (var i = 0; i < BANDS; i++) {
      // Each output band sits between two timeline bands.
      var at = ((i + 0.5) / BANDS) * n - 0.5;
      var lo = Math.max(0, Math.min(n - 1, Math.floor(at)));
      var hi = Math.min(n - 1, lo + 1);
      var t = Math.max(0, Math.min(1, at - lo));
      var early = timelineFrames[a * n + lo] * (1 - t) + timelineFrames[a * n + hi] * t;
      var late = timelineFrames[b * n + lo] * (1 - t) + timelineFrames[b * n + hi] * t;
      out[i] = ((early * (1 - mix) + late * mix) / 255) * MUTED_GAIN;
    }
  }

  /** The strongest timeline beat in (from, to], or 0. Handles the loop. */
  function timelineBeat(from, to) {
    if (!TRACK) return 0;
    var best = 0;
    var beats = TRACK.beats;
    function hit(lo, hi) {
      for (var i = 0; i < beats.length; i++) {
        if (beats[i][0] > hi) break;
        if (beats[i][0] > lo && beats[i][1] > best) best = beats[i][1];
      }
    }
    if (to >= from) hit(from, to);
    else {
      hit(from, TRACK.duration);
      hit(-1, to);
    }
    return best;
  }

  /**
   * What the track is doing this frame: heard live when the sound is on,
   * read from the timeline when it is not. Fills musicBands and returns
   * the beat that landed this frame, 0..1. Call once per frame; the beat
   * detector keeps state between calls.
   */
  function sampleMusic(now) {
    var live = analyser && audio && !audio.paused;
    if (!live) {
      var position = clockPosition(now);
      timelineBands(position, musicBands);
      var tb = timelineAt < 0 ? 0 : timelineBeat(timelineAt, position);
      timelineAt = position;
      musicLastSampleAt = -1;
      return tb;
    }
    timelineAt = -1;
    // Exact decibels per bin, so a loud bass never clips flat.
    analyser.getFloatFrequencyData(freq);
    // Each band: the loudness of its bins in dB, placed between the
    // quietest and the loudest the band has recently been, so a bass-heavy
    // mix still shows its treble and a dense master leaves room to move.
    for (var b = 0; b < BANDS; b++) {
      var band = liveBand(b);
      musicRawNow[b] = band.raw;
      musicPeak[b] = Math.max(musicPeak[b] * 0.9993, band.raw, 0.2);
      musicFloor[b] = Math.min(band.raw, musicFloor[b] + (musicPeak[b] - musicFloor[b]) * 0.003);
      var span = Math.max(0.15, musicPeak[b] - musicFloor[b]);
      musicBands[b] = Math.max(0, Math.min(1, (band.raw - musicFloor[b]) / span)) * LIVE_GAIN;
    }
    // A beat: the low end got louder since last frame by more than it has
    // been doing lately. After a gap in sampling the memory is stale, so
    // it is rebuilt first.
    var beat = 0;
    var stale = musicLastSampleAt < 0 || now - musicLastSampleAt > 200;
    var flux = 0;
    for (var lb = 0; lb < LOW_BANDS; lb++) {
      flux += Math.max(0, musicRawNow[lb] - musicPrevious[lb]);
      musicPrevious[lb] = musicRawNow[lb];
    }
    flux /= LOW_BANDS;
    if (stale) {
      musicHistory.fill(0);
      flux = 0;
      musicLastFlux = 0;
    }
    var mean = 0;
    for (var hi = 0; hi < HISTORY; hi++) mean += musicHistory[hi];
    mean /= HISTORY;
    musicHistory[musicHistoryAt] = flux;
    musicHistoryAt = (musicHistoryAt + 1) % HISTORY;
    musicFluxPeak = Math.max(musicFluxPeak * PEAK_MEMORY, flux, 0.01);
    // Last frame's rise was a peak if this frame's is smaller. A peak that
    // stands well above the recent run, and is a real hit, is a beat.
    if (
      !stale &&
      musicLastFlux > flux &&
      musicLastFlux > musicLastFluxMean * BEAT_RATIO &&
      musicLastFlux > musicFluxPeak * BEAT_FLOOR &&
      now - musicLastBeatAt >= BEAT_GAP_MS
    ) {
      beat = Math.min(1, musicLastFlux / musicFluxPeak);
      musicLastBeatAt = now;
    }
    musicLastFlux = flux;
    musicLastFluxMean = mean;
    musicLastSampleAt = now;
    return beat;
  }

  // ---- the field itself
  if (hero && fieldCanvas && fieldCanvas.getContext) {
    var ctx = fieldCanvas.getContext("2d", { alpha: false });
    var reducedMotion =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var finePointer =
      window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    var noise = buildNoise(0x9ece6a);
    var jitter = buildJitter(0x0a1f14);
    var palette = readPalette();
    // Each field cell keeps its own digit and changes it on a slow,
    // staggered schedule, so the number pattern visibly travels around.
    var digitSeed = ((Date.now() >>> 0) ^ 0x5e10a) >>> 0;
    function nextDigitRandom() {
      digitSeed = (digitSeed * 1664525 + 1013904223) >>> 0;
      return digitSeed / 4294967296;
    }
    var digitField = [];
    var nextDigitShuffle = 0;
    function digitAt(row, col, index, time) {
      while (time >= nextDigitShuffle) {
        // Shuffle a few cells each beat of the timer instead of swapping
        // the whole field at once; new digits jump to different positions.
        var changes = Math.max(8, Math.floor(cols * rows * 0.035));
        for (var i = 0; i < changes; i++) {
          var target = Math.floor(nextDigitRandom() * digitField.length);
          digitField[target] = Math.floor(nextDigitRandom() * 10);
        }
        nextDigitShuffle += 1150 + nextDigitRandom() * 1050;
      }
      if (digitField.length !== cols * rows) {
        digitField = Array.from({ length: cols * rows }, function () {
          return Math.floor(nextDigitRandom() * 10);
        });
      }
      return digitField[index];
    }

    // A precomputed silhouette keeps the script readable even from file://.
    var logoDigitCanvas = document.querySelector(".hero-digit-logo");
    var logoDigitCtx = logoDigitCanvas && logoDigitCanvas.getContext("2d");
    var logoMaskRows = window.ZENOX_LOGO_MASK || [];
    var logoActiveCells = [];
    var logoDigitValues = [];
    for (var logoY = 0; logoY < FIELD_ROWS_ACROSS_WORD; logoY++) {
      for (var logoX = 0; logoX < FIELD_COLUMNS_ACROSS_WORD; logoX++) {
        var logoIndex = logoY * FIELD_COLUMNS_ACROSS_WORD + logoX;
        logoDigitValues[logoIndex] = Math.floor(nextDigitRandom() * 10);
        if (logoMaskRows[logoY] && logoMaskRows[logoY][logoX] === "1") {
          logoActiveCells.push(logoIndex);
        }
      }
    }
    var nextLogoDigitShuffle = 0;
    var nextLogoHoverShuffle = 0;

    function cssVar(name) {
      return getComputedStyle(root).getPropertyValue(name).trim();
    }
    /** The field's colors come from the active theme's --zw-field-* tokens. */
    function readPalette() {
      return {
        bg: cssVar("--zw-field-bg") || "#0e0e14",
        dim: cssVar("--zw-field-dim") || "#2c3380",
        mid: cssVar("--zw-field-mid") || "#4752c4",
        lit: cssVar("--zw-field-lit") || "#5865f2",
        hover: cssVar("--zw-field-hover") || "#8b93f8",
        crest: cssVar("--zw-field-crest") || "#d5d9ff",
      };
    }
    // The resting ink of each cell of the word, in this theme: its bands.
    var restInks = [];
    function buildRestInks() {
      restInks = [];
      for (var row = 0; row < WORDMARK_HEIGHT; row++) {
        var band = Math.floor((row / WORDMARK_HEIGHT) * LASER_BANDS.length);
        restInks.push(
          Array.from({ length: WORDMARK_WIDTH }, function () {
            return palette[LASER_BANDS[band]];
          }),
        );
      }
    }
    buildRestInks();
    /** The resting ink at a device-px point within the word. */
    function restInkAt(cx, cy) {
      function clamp(n, length) {
        return Math.max(0, Math.min(length - 1, n));
      }
      var line = restInks[clamp(Math.floor((cy - wmY) / wmCH), WORDMARK_HEIGHT)];
      return line[clamp(Math.floor((cx - wmX) / wmCW), WORDMARK_WIDTH)];
    }

    // Device-pixel geometry, recomputed on resize. Everything is drawn on
    // whole device pixels so cell edges stay razor sharp at any DPR.
    var dpr = 1;
    var width = 0;
    var height = 0;
    var cols = 0;
    var rows = 0;
    // The field uses a finer grid aligned to the wordmark. Every edge rounds
    // to device pixels, so adjacent field cells meet without seams.
    var wmX = 0;
    var wmY = 0;
    var wmCW = 10;
    var wmCH = 10;
    var fieldCW = 5;
    var fieldCH = 5;
    var headerClear = 84;
    var cMin = 0;
    var rMin = 0;
    var ramp = new Float32Array(0);
    var host = fieldCanvas.parentElement;
    var sectionEl = host.closest("section, main");
    var slot = document.querySelector("[data-hero-wordmark]");

    // Everything the field should stand clear of: the bar's controls and
    // every line the hero itself puts on the page. The wordmark itself is
    // not quiet — the glow is meant to reach it.
    var quietElements = [];
    document.querySelectorAll("header a, header button").forEach(function (el) {
      quietElements.push(el);
    });
    document.querySelectorAll("[data-hero-quiet]").forEach(function (el) {
      quietElements.push(el);
      Array.prototype.forEach.call(el.children, function (child) {
        quietElements.push(child);
      });
    });

    var pointer = { x: -1e4, y: -1e4 };
    /** The sprite: where it is and how brightly it glows this frame. */
    var sprite = { x: -1e4, y: -1e4, strength: 0 };
    var visible = true;
    var strength = 0;
    var targetStrength = 0;
    var pings = [];
    var holding = null;
    /** A stamp the sprite is charging: where, since when, and how far. */
    var spriteHold = null;
    /** When the sprite next starts charging a stamp. */
    var spriteStampAt = Infinity;
    var logoPending = false;
    var painted = false;
    // The wordmark dissolves in through the Bayer order on load and on
    // every theme change, the way omarchy's laser etch cuts it in.
    var etchStart = 0;
    var etchT = 1;
    var bandsNow = new Float32Array(BANDS);
    var beatPulse = 0;
    var lastDraw = 0;

    /** Test the whole wordmark box to avoid hover flicker between letters. */
    function onLogoAt(px, py) {
      return (
        px >= wmX &&
        py >= wmY &&
        px < wmX + WORDMARK_WIDTH * wmCW &&
        py < wmY + WORDMARK_HEIGHT * wmCH
      );
    }
    /** Exclude interactive controls from field press handling. */
    function onControl(target) {
      return (
        target instanceof Element &&
        target.closest(
          "a, button, input, select, textarea, label, [role='button'], header, [data-no-stamp]",
        ) !== null
      );
    }
    /** 0..1: how far a held press has charged. */
    function chargeOf(now, start) {
      return Math.min((now - start) / 1000 / CHARGE_TIME, 1);
    }
    function launch(x, y, charge, now, scale) {
      scale = scale || 1;
      var from = CHARGE_FROM + CHARGE_GROWTH * charge;
      pings = pings.slice(-3).concat([
        {
          x: x,
          y: y,
          born: now,
          from: from * scale,
          to: (from + 1.0 + 3.2 * charge) * scale * (0.92 + Math.random() * 0.16),
          life: (0.65 + 0.55 * charge) * (0.92 + Math.random() * 0.16),
        },
      ]);
    }
    function between(pair) {
      return pair[0] + Math.random() * (pair[1] - pair[0]);
    }
    function replayEntrance() {
      etchStart = performance.now();
      etchT = 0;
    }

    function measure() {
      var box = host.getBoundingClientRect();
      if (box.width < 1 || box.height < 1) return false;
      // Render the hero pixel field at up to 4x device resolution for crisp
      // 8-bit edges on high-density displays.
      dpr = Math.min(window.devicePixelRatio || 1, 4);
      var nextWidth = Math.round(box.width * dpr);
      var nextHeight = Math.round(box.height * dpr);
      // Assigning canvas.width wipes the buffer, so only do it when the
      // size has actually changed.
      if (nextWidth !== width || nextHeight !== height) {
        width = nextWidth;
        height = nextHeight;
        fieldCanvas.width = width;
        fieldCanvas.height = height;
      }
      fieldCanvas.style.width = box.width + "px";
      fieldCanvas.style.height = box.height + "px";
      var slotBox = slot ? slot.getBoundingClientRect() : null;
      var slotWidth =
        (slotBox ? slotBox.width : Math.min(SLOT_FRACTION * (box.width - SLOT_INSET), SLOT_MAX)) *
        dpr;
      wmX = slotBox ? (slotBox.left - box.left) * dpr : (width - slotWidth) / 2;
      wmY = ((slotBox ? slotBox.top : box.top) - box.top) * dpr;
      wmCW = (slotBox ? slotBox.width * dpr : slotWidth) / WORDMARK_WIDTH;
      wmCH =
        (slotBox ? slotBox.height * dpr : (slotWidth * WORDMARK_HEIGHT) / WORDMARK_WIDTH) /
        WORDMARK_HEIGHT;
      // Keep the side digits readable on short laptop viewports. Their grid
      // can scale independently of the finer grid used for the logo mask.
      fieldCW = Math.max(12 * dpr, (wmCW * WORDMARK_WIDTH) / FIELD_COLUMNS_ACROSS_WORD);
      fieldCH = Math.max(12 * dpr, (wmCH * WORDMARK_HEIGHT) / FIELD_ROWS_ACROSS_WORD);
      var headerBox = document.querySelector('.header').getBoundingClientRect();
      headerClear = (headerBox.bottom - box.top + 8) * dpr;
      var logoPixelWidth = Math.max(1, Math.round(WORDMARK_WIDTH * wmCW));
      var logoPixelHeight = Math.max(1, Math.round(WORDMARK_HEIGHT * wmCH));
      if (logoDigitCanvas &&
          (logoDigitCanvas.width !== logoPixelWidth || logoDigitCanvas.height !== logoPixelHeight)) {
        logoDigitCanvas.width = logoPixelWidth;
        logoDigitCanvas.height = logoPixelHeight;
      }
      cMin = -Math.ceil(wmX / fieldCW) - 1;
      rMin = -Math.ceil(wmY / fieldCH) - 1;
      cols = Math.ceil((width - wmX) / fieldCW) - cMin + 1;
      rows = Math.ceil((height - wmY) / fieldCH) - rMin + 1;
      ramp = new Float32Array(cols * rows);
      for (var r = 0; r < rows; r++) {
        var y = wmY + (rMin + r + 0.5) * fieldCH;
        var ny = (y / height) * 2 - 1;
        var clear = Math.min(1, Math.max(0.16, (y / dpr - 24) / 130));
        for (var c = 0; c < cols; c++) {
          var x = wmX + (cMin + c + 0.5) * fieldCW;
          var nx = (x / width) * 2 - 1;
          var rr = Math.sqrt(nx * nx + ny * ny * 0.82);
          var eased = Math.min(1, Math.max(0, (rr - 0.42) / 0.85));
          ramp[r * cols + c] = eased * eased * clear;
        }
      }
      return true;
    }

    /** Distance to the nearest text or control, used to hush the glow. */
    function nearestTo(list, clientX, clientY) {
      var nearest = Infinity;
      for (var i = 0; i < list.length; i++) {
        var rect = list[i].getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) continue;
        var dx = Math.max(rect.left - clientX, 0, clientX - rect.right);
        var dy = Math.max(rect.top - clientY, 0, clientY - rect.bottom);
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < nearest) nearest = dist;
      }
      return nearest;
    }
    function strengthAt(clientX, clientY) {
      var dist = nearestTo(quietElements, clientX, clientY);
      return dist >= HUSH_REACH ? 1 : Math.pow(dist / HUSH_REACH, CLEAR_CURVE);
    }

    function draw(time) {
      if (!draw.motionTime) draw.motionTime = time;
      var musicPlaying = !!(audio && !audio.paused);
      var motionScale = musicPlaying ? 1 : 0.28;
      draw.motionTime += (time - (draw.lastTime || time)) * motionScale;
      draw.lastTime = time;
      var t = reducedMotion ? 0 : draw.motionTime / 1000;
      var idleWaveTime = reducedMotion ? 0 : time / 3000;
      var breathingHalfWidth = 0.45 + 0.035 * Math.sin(idleWaveTime * 0.55);
      if (etchT < 1) etchT = Math.min(1, (time - etchStart) / 1200);
      var etching = etchT < 1;

      var spriteGoal = 0;
      if (!reducedMotion) {
        var ts = draw.motionTime / 1000;
        var rx = 0.44 * (1 + 0.1 * Math.sin(ts * 0.11));
        var ry = 0.38 * (1 + 0.1 * Math.sin(ts * 0.09 + 2));
        sprite.x = width * (0.5 + rx * Math.sin(ts * 0.65));
        sprite.y = height * (0.48 + ry * Math.sin(ts * 0.39 + 1.1));
        var box = host.getBoundingClientRect();
        var spriteClearance = strengthAt(box.left + sprite.x / dpr, box.top + sprite.y / dpr);
        // Keep the circular orb visible while the Z is between appearances.
        spriteGoal = (0.5 + 0.5 * spriteClearance) * SPRITE_STRENGTH;
        var wordBusy = etching;
        if (wordBusy) {
          spriteHold = null;
          spriteStampAt = Infinity;
        } else if (spriteStampAt === Infinity) {
          spriteStampAt = time + between(SPRITE_FIRST_STAMP_WAIT) * 1000;
        }
        if (!wordBusy && !spriteHold && time >= spriteStampAt) {
          spriteHold = {
            x: sprite.x,
            y: sprite.y,
            start: time,
            charge: between(SPRITE_STAMP_CHARGE),
          };
        }
        if (spriteHold) {
          spriteHold.x = sprite.x;
          spriteHold.y = sprite.y;
          if (chargeOf(time, spriteHold.start) >= spriteHold.charge) {
            launch(spriteHold.x, spriteHold.y, spriteHold.charge, time, SPRITE_STAMP_SCALE);
            spriteHold = null;
            spriteStampAt = time + between(SPRITE_STAMP_WAIT) * 1000;
          }
        }
      }
      sprite.strength += (spriteGoal - sprite.strength) * 0.08;

      // The pointer itself is never smoothed: the cells under the cursor
      // are the cells that light. Only the fade in and out of the field's
      // response is eased.
      strength += (targetStrength - strength) * 0.3;

      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, width, height);

      var beatNow = 0;
      var listening = false;
      if (!reducedMotion) {
        beatNow = sampleMusic(time);
        for (var i = 0; i < BANDS; i++) {
          var rise = musicBands[i] > bandsNow[i];
          bandsNow[i] += (musicBands[i] - bandsNow[i]) * (rise ? 0.7 : 0.14);
          if (bandsNow[i] > 0.01) listening = true;
        }
        beatPulse = Math.max(beatPulse * BEAT_DECAY, beatNow);
        if (beatPulse < 0.005) beatPulse = 0;
      }

      function reachOf(level) {
        return CURSOR_CELLS * wmCW * (0.45 + 0.55 * level) * (1 + BEAT_REACH * beatPulse);
      }
      /** The glows alive this frame: the pointer's and the sprite's. */
      var glows = [];
      if (strength > 0.01) {
        glows.push({
          cursor: true,
          x: pointer.x,
          y: pointer.y,
          strength: strength,
          reach: reachOf(strength),
        });
      }
      if (sprite.strength > 0.01) {
        glows.push({
          x: sprite.x,
          y: sprite.y,
          strength: sprite.strength,
          reach: reachOf(sprite.strength) * SPRITE_GLOW_REACH,
        });
      }

      // Resolve each live click stamp once per frame, not once per cell.
      var stamps = [];
      if (pings.length > 0) {
        pings = pings.filter(function (ping) {
          return (time - ping.born) / 1000 < ping.life;
        });
        for (var pi = 0; pi < pings.length; pi++) {
          var ping = pings[pi];
          var age = (time - ping.born) / 1000 / ping.life;
          var grow = 1 - Math.pow(1 - age, 3);
          stamps.push({
            x: ping.x,
            y: ping.y,
            cellPx: wmCW * (ping.from + (ping.to - ping.from) * grow),
            amp: Math.pow(1 - age, 1.7),
          });
        }
      }
      [holding, spriteHold].forEach(function (charging) {
        if (!charging) return;
        stamps.push({
          x: charging.x,
          y: charging.y,
          cellPx: wmCW * (CHARGE_FROM + CHARGE_GROWTH * chargeOf(time, charging.start)) *
            (charging === spriteHold ? SPRITE_STAMP_SCALE : 1),
          amp: 0.9,
        });
      });

      /** The strongest live stamp covering a device-px point, if any. */
      function stampAt(cx, cy) {
        var amp = 0;
        for (var si = 0; si < stamps.length; si++) {
          var stamp = stamps[si];
          var lx = Math.floor((cx - stamp.x) / stamp.cellPx + STAMP_WIDTH / 2);
          var ly = Math.floor((cy - stamp.y) / stamp.cellPx + STAMP_HEIGHT / 2);
          if (lx < 0 || ly < 0 || lx >= STAMP_WIDTH || ly >= STAMP_HEIGHT) {
            continue;
          }
          if (STAMP_ROWS[ly][lx] === "1" && stamp.amp > amp) amp = stamp.amp;
        }
        return amp;
      }

      for (var r = 0; r < rows; r++) {
        var row = rMin + r;
        var yTop = wmY + row * fieldCH;
        var y = Math.round(yTop);
        var cellH = Math.round(yTop + fieldCH) - y;
        var cy = yTop + fieldCH / 2;
        for (var c = 0; c < cols; c++) {
          var col = cMin + c;
          var xLeft = wmX + col * fieldCW;
          var cx = xLeft + fieldCW / 2;
          // The fixed navigation covers this strip; don't let digits peek
          // through above or beside it at the top of the page.
          if (cy < headerClear) continue;
          // Reserve the entire wordmark rectangle. Field stamps drawn in
          // empty letter cells make the lettering look scrambled.
          if (cx >= wmX && cx < wmX + WORDMARK_WIDTH * wmCW &&
              cy >= wmY && cy < wmY + WORDMARK_HEIGHT * wmCH) {
            continue;
          }
          var shade = ramp[r * cols + c];
          var lum = 0;
          if (shade > 0.002) {
            var u = col / CELLS_PER_NOISE;
            var v = row / CELLS_PER_NOISE;
            var base =
              0.6 * sampleNoise(noise, u + t * 0.14, v - t * 0.055) +
              0.4 * sampleNoise(noise, u * 0.55 - t * 0.08, v * 0.55 + t * 0.06);
            if (musicPlaying) {
              var twinkle =
                0.5 + 0.5 * Math.sin(t * 1.1 + jitter[(row * 37 + col * 11) & 4095] * 6.283);
              lum = shade * (0.3 + 0.52 * base * base + 0.18 * twinkle) * 0.62;
            } else {
              var acrossWater = cx / width;
              var downWater = cy / height;
              var surface =
                0.76 +
                0.026 * Math.sin(acrossWater * 11 - idleWaveTime * 0.65) +
                0.013 * Math.sin(acrossWater * 19 + idleWaveTime * 0.38);
              var depth = downWater - surface;
              var waterBody = Math.max(0, Math.min(1, depth / 0.23));
              var softCrest = Math.exp(-Math.pow(depth / 0.055, 2));
              var breathingDistance = Math.abs(cx - width / 2) / (width / 2);
              var clearCenter = Math.max(
                0,
                Math.min(1, (breathingDistance - breathingHalfWidth) / 0.13),
              );
              lum =
                shade *
                ((0.2 + 0.32 * base * base) * 0.62 + 0.12 * waterBody + 0.1 * softCrest) *
                clearCenter * clearCenter;
            }
          }
          var glowAmount = 0;
          for (var gi = 0; gi < glows.length; gi++) {
            var glow = glows[gi];
            var dx = cx - glow.x;
            var dy = cy - glow.y;
            var dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < glow.reach) {
              var falloff = 1 - dist / glow.reach;
              var amount = falloff * falloff * glow.strength;
              if (glow.cursor && musicPlaying && listening) {
                var hoverBand = Math.max(0, Math.min(
                  BANDS - 1, Math.floor(((dx / glow.reach) + 1) * BANDS / 2)
                ));
                var bandLevel = bandsNow[hoverBand];
                var barHeight = glow.reach * (0.15 + 0.85 * bandLevel);
                var barShape = Math.max(0, 1 - Math.abs(dy) / barHeight);
                amount *= 0.45 + 1.3 * bandLevel * barShape;
              }
              if (amount > glowAmount) glowAmount = amount;
            }
          }
          lum += glowAmount * 0.6;
          var waveAmount = 0;
          if (stamps.length > 0) {
            waveAmount = stampAt(cx, cy);
            lum += waveAmount * 1.15;
          }
          var specAmount = 0;
          if (listening && shade > 0.002) {
            var across = (c + 0.5) / cols;
            var side = Math.abs(across - 0.5) * 2;
            var bandPos = (1 - side) * BANDS - 0.5;
            var b0 = Math.max(0, Math.min(BANDS - 1, Math.floor(bandPos)));
            var b1 = Math.min(BANDS - 1, b0 + 1);
            var mixB = Math.max(0, Math.min(1, bandPos - b0));
            var raw = musicBands[b0] * (1 - mixB) + musicBands[b1] * mixB;
            var level = Math.max(0, (raw - SPECTRUM_FLOOR) / (1 - SPECTRUM_FLOOR));
            var fromBottom = rows - 1 - r;
            var tall = level * rows * SPECTRUM_REACH;
            if (level > 0 && fromBottom < tall) {
              specAmount = level * Math.pow(1 - fromBottom / tall, 0.85);
              lum += specAmount * SPECTRUM_DENSITY * Math.min(1, shade * 3);
            }
          }
          // Pure Bayer would light the same low-index cells everywhere and
          // read as a regular lattice at this density, so a fixed per-cell
          // offset scatters the resting field while the ordered structure
          // still shows up where the cursor pushes luminance high.
          var threshold =
            0.78 * ((BAYER[(row & 7) * 8 + (col & 7)] + 0.5) / 64) +
            0.22 * jitter[(row & 63) * 64 + (col & 63)];
          // Add some edge detail without turning the sides into solid walls.
          var fromCenter = Math.abs(cx - width / 2) / (width / 2);
          var sideDensity = Math.min(1, Math.max(0, (fromCenter - 0.35) / 0.35));
          var densityMultiplier = 1 + 1.2 * sideDensity;
          if (lum * densityMultiplier <= threshold) continue;
          var heat = Math.max(glowAmount, waveAmount, specAmount * SPECTRUM_HEAT);
          ctx.fillStyle = heat > 0.34 ? palette.lit : heat > 0.1 ? palette.mid : palette.hover;
          var x = Math.round(xLeft);
          var cellWidth = Math.max(1, Math.round(xLeft + fieldCW) - x);
          // Keep digits readable after the grid was made four times denser.
          var digitSize = Math.max(8 * dpr, Math.min(cellWidth, cellH) * 0.88);
          ctx.font = "600 " + digitSize + "px monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(digitAt(row, col, r * cols + c, draw.motionTime)), x + cellWidth / 2, y + cellH / 2);
        }
      }

      var glowsOnWordmark = glows.filter(function (glow) {
        return (
          glow.x > wmX - glow.reach &&
          glow.x < wmX + WORDMARK_WIDTH * wmCW + glow.reach &&
          glow.y > wmY - glow.reach &&
          glow.y < wmY + WORDMARK_HEIGHT * wmCH + glow.reach
        );
      });
      var cursorOnWordmark = glowsOnWordmark.length > 0;

      /**
       * The ink a wordmark cell takes at a device-px centre: lit at rest,
       * lifted by a stamp washing over it or the cursor passing near it.
       */
      function wordmarkInk(cx, cy) {
        var crest = stamps.length > 0 ? stampAt(cx, cy) : 0;
        for (var gi = 0; gi < glowsOnWordmark.length; gi++) {
          var glow = glowsOnWordmark[gi];
          var dx = cx - glow.x;
          var dy = cy - glow.y;
          var dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < glow.reach) {
            var falloff = 1 - dist / glow.reach;
            var hit = falloff * falloff * glow.strength;
            if (hit > crest) crest = hit;
          }
        }
        return crest > 0.45 ? palette.crest : crest > 0.12 ? palette.hover : restInkAt(cx, cy);
      }

      // Cell edges snap to whole device px with rounding against the shared
      // fractional grid, so adjacent cells always meet exactly: no seams
      // inside letters, and the outer edge lands on the same pixels as the
      // SVG the canvas replaces.
      for (var wrow = 0; wrow < WORDMARK_HEIGHT; wrow++) {
        var bits = WORDMARK_ROWS[wrow];
        var wyTop = wmY + wrow * wmCH;
        var wy = Math.round(wyTop);
        var rowHeight = Math.round(wyTop + wmCH) - wy;
        if (stamps.length === 0 && !cursorOnWordmark && !etching) {
          // Runs of lit cells in one ink, each drawn as one rect.
          var inks = restInks[wrow];
          var run = 0;
          for (var wcol = 0; wcol <= WORDMARK_WIDTH; wcol++) {
            if (bits[wcol] === "1" && (run === 0 || inks[wcol] === inks[wcol - 1])) {
              run++;
              continue;
            }
            if (run > 0) {
              ctx.fillStyle = inks[wcol - 1];
              var rx2 = Math.round(wmX + (wcol - run) * wmCW);
              ctx.fillRect(
                rx2,
                wy,
                Math.round(wmX + wcol * wmCW) - rx2,
                rowHeight,
              );
              run = 0;
            }
            if (bits[wcol] === "1") run = 1;
          }
          continue;
        }
        for (var wcol2 = 0; wcol2 < WORDMARK_WIDTH; wcol2++) {
          if (bits[wcol2] !== "1") continue;
          // While the word is dissolving in, each cell appears in Bayer order.
          if (etching && BAYER[(wrow & 7) * 8 + (wcol2 & 7)] / 64 >= etchT) {
            continue;
          }
          var wxLeft = wmX + wcol2 * wmCW;
          var wx = Math.round(wxLeft);
          var wcx = wxLeft + wmCW / 2;
          var wcy = wyTop + wmCH / 2;
          ctx.fillStyle = wordmarkInk(wcx, wcy);
          ctx.fillRect(wx, wy, Math.round(wxLeft + wmCW) - wx, rowHeight);
        }
      }

      if (logoDigitCtx && logoDigitCanvas.width && logoDigitCanvas.height) {
        var logoCellWidth = logoDigitCanvas.width / FIELD_COLUMNS_ACROSS_WORD;
        var logoCellHeight = logoDigitCanvas.height / FIELD_ROWS_ACROSS_WORD;
        var logoColorReach = Math.max(30 * dpr, logoDigitCanvas.width * 0.0625);
        var logoNearestX = Math.max(wmX, Math.min(pointer.x, wmX + logoDigitCanvas.width));
        var logoNearestY = Math.max(wmY, Math.min(pointer.y, wmY + logoDigitCanvas.height));
        var logoNear = targetStrength > 0.01 &&
          Math.max(Math.abs(pointer.x - logoNearestX), Math.abs(pointer.y - logoNearestY)) < 30 * dpr;
        if (logoNear && (!nextLogoHoverShuffle || time >= nextLogoHoverShuffle)) {
          for (var hoverChange = 0; hoverChange < logoActiveCells.length; hoverChange++) {
            var hoveredCell = logoActiveCells[hoverChange];
            var hoveredRow = Math.floor(hoveredCell / FIELD_COLUMNS_ACROSS_WORD);
            var hoveredCol = hoveredCell % FIELD_COLUMNS_ACROSS_WORD;
            var hoverDistance = Math.max(
              Math.abs(wmX + (hoveredCol + 0.5) * logoCellWidth - pointer.x),
              Math.abs(wmY + (hoveredRow + 0.5) * logoCellHeight - pointer.y)
            );
            if (hoverDistance >= logoColorReach * 0.88) continue;
            logoDigitValues[hoveredCell] =
              (logoDigitValues[hoveredCell] + 1 + Math.floor(nextDigitRandom() * 9)) % 10;
          }
          nextLogoHoverShuffle = time + 100;
        } else if (!logoNear) {
          nextLogoHoverShuffle = 0;
        }
        if (!nextLogoDigitShuffle) nextLogoDigitShuffle = time + 5000;
        if (time >= nextLogoDigitShuffle) {
          for (var change = 0; change < logoActiveCells.length; change++) {
            var movingCell = logoActiveCells[change];
            logoDigitValues[movingCell] =
              (logoDigitValues[movingCell] + 1 + Math.floor(nextDigitRandom() * 9)) % 10;
          }
          nextLogoDigitShuffle = time + 5000;
        }
        var logoBaseColor = root.getAttribute("data-mode") === "light" ? "#1c1b22" : "#ffffff";
        logoDigitCtx.clearRect(0, 0, logoDigitCanvas.width, logoDigitCanvas.height);
        logoDigitCtx.textAlign = "center";
        logoDigitCtx.textBaseline = "middle";
        logoDigitCtx.font =
          "700 " + Math.max(12 * dpr, Math.min(logoCellWidth, logoCellHeight) * 1.4) + "px monospace";
        for (var logoRow = 0; logoRow < FIELD_ROWS_ACROSS_WORD; logoRow++) {
          for (var logoCol = 0; logoCol < FIELD_COLUMNS_ACROSS_WORD; logoCol++) {
            var logoCellIndex = logoRow * FIELD_COLUMNS_ACROSS_WORD + logoCol;
            if (!logoMaskRows[logoRow] || logoMaskRows[logoRow][logoCol] !== "1") continue;
            var logoCellX = (logoCol + 0.5) * logoCellWidth;
            var logoCellY = (logoRow + 0.5) * logoCellHeight;
            var logoHoverAmount = logoNear ? Math.max(0, 1 - Math.max(
              Math.abs(wmX + logoCellX - pointer.x), Math.abs(wmY + logoCellY - pointer.y)
            ) / logoColorReach) : 0;
            if (logoHoverAmount && musicPlaying && listening) {
              var logoBand = Math.min(BANDS - 1, Math.floor(
                Math.abs(wmX + logoCellX - pointer.x) / logoColorReach * BANDS
              ));
              logoHoverAmount *= 0.55 + 1.25 * bandsNow[logoBand];
            }
            logoDigitCtx.fillStyle = logoHoverAmount > 0.6 ? palette.lit :
              logoHoverAmount > 0.12 ? palette.hover : logoBaseColor;
            logoDigitCtx.fillText(
              String(logoDigitValues[logoCellIndex]),
              logoCellX,
              logoCellY
            );
          }
        }
      }

      if (!painted) {
        painted = true;
        hero.classList.add("ready");
        hero.classList.add("field-on");
      }
    }

    var loopFrame = 0;
    function loop(time) {
      loopFrame = requestAnimationFrame(loop);
      if (time - lastDraw < 25) return;
      lastDraw = time;
      draw(time);
    }

    function locate(event) {
      var box = host.getBoundingClientRect();
      var inside =
        event.clientX >= box.left &&
        event.clientX <= box.right &&
        event.clientY >= box.top &&
        event.clientY <= box.bottom;
      return {
        inside: inside,
        strength: strengthAt(event.clientX, event.clientY),
        x: (event.clientX - box.left) * dpr,
        y: (event.clientY - box.top) * dpr,
      };
    }

    function onPointerMove(event) {
      if (!visible) return;
      var loc = locate(event);
      // While a press is held, the glow stays muted no matter where the
      // cursor wanders; only a move after it is done wakes it back up.
      if (!holding) targetStrength = loc.inside ? loc.strength : 0;
      if (sectionEl) sectionEl.style.cursor = "";
      if (!loc.inside) return;
      pointer.x = loc.x;
      pointer.y = loc.y;
      if (reducedMotion) draw(0);
    }

    function onPointerDown(event) {
      if (!visible) return;
      var loc = locate(event);
      if (!loc.inside) return;
      pointer.x = loc.x;
      pointer.y = loc.y;
      if (onLogoAt(loc.x, loc.y)) {
        logoPending = true;
        return;
      }
      logoPending = false;
      if (reducedMotion || onControl(event.target)) return;
      targetStrength = 0;
      holding = { x: loc.x, y: loc.y, start: performance.now() };
    }

    function onPointerUp(event) {
      if (logoPending) {
        logoPending = false;
        var loc = locate(event);
        if (loc.inside && onLogoAt(loc.x, loc.y)) replayEntrance();
        return;
      }
      if (!holding) return;
      if (finePointer) {
        var loc2 = locate(event);
        targetStrength = loc2.inside ? loc2.strength : 0;
      }
      var now = performance.now();
      launch(holding.x, holding.y, chargeOf(now, holding.start), now);
      holding = null;
    }

    // Losing the pointer, or the right-click menu opening over a held
    // press, cancels the charge rather than firing it.
    function onPointerCancel() {
      holding = null;
      logoPending = false;
    }

    function recolorField() {
      palette = readPalette();
      buildRestInks();
      replayEntrance();
      draw(reducedMotion ? 0 : lastDraw);
    }
    window.__zwRedraw = recolorField;

    // Keep drawing while the hero is on screen; pause when it scrolls away.
    var drawing = false;
    function startDrawing() {
      if (drawing) return;
      drawing = true;
      if (reducedMotion) draw(0);
      else loopFrame = requestAnimationFrame(loop);
    }
    if (measure()) {
      replayEntrance();
      startDrawing();
    }
    var visibility = null;
    if ("IntersectionObserver" in window) {
      visibility = new IntersectionObserver(
        function (entries) {
          visible = entries[0].isIntersecting;
          if (reducedMotion) return;
          if (visible && loopFrame === 0) {
            loopFrame = requestAnimationFrame(loop);
          } else if (!visible && loopFrame !== 0) {
            cancelAnimationFrame(loopFrame);
            loopFrame = 0;
          }
        },
        { rootMargin: "64px" },
      );
      visibility.observe(host);
    }
    if (finePointer) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }
    if ("ResizeObserver" in window) {
      var resizeObserver = new ResizeObserver(function () {
        if (!measure()) return;
        startDrawing();
        // Repaint in the same tick as the resize. Waiting for the throttled
        // frame would leave a just-cleared buffer on screen mid-drag.
        draw(reducedMotion ? 0 : lastDraw);
      });
      resizeObserver.observe(host);
      if (slot) resizeObserver.observe(slot);
    } else {
      window.addEventListener("resize", function () {
        if (!measure()) return;
        startDrawing();
        draw(reducedMotion ? 0 : lastDraw);
      });
    }
  } else if (hero) hero.classList.add("ready");

  // Thin line under the header once the page is scrolled.
  var hd = document.querySelector(".header");
  function onScroll() {
    if (hd) hd.classList.toggle("scrolled", window.scrollY > 40);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Download button.
  document.querySelectorAll(".download-option").forEach(function (card) {
    var variants = Array.from(card.querySelectorAll(".download-variants a"));
    var button = card.querySelector(".variant-download");
    if (!button || !variants.length) return;
    function select(link) {
      variants.forEach(function (item) {
        item.classList.toggle("selected", item === link);
        item.setAttribute("aria-current", item === link ? "true" : "false");
      });
    }
    select(variants[0]);
    variants.forEach(function (link) {
      link.addEventListener("click", function (event) {
        event.preventDefault();
        select(link);
      });
    });
    button.addEventListener("click", function () {
      var selected = card.querySelector(".selected");
      if (selected) {
        var link = document.createElement("a");
        link.href = selected.href;
        link.download = "";
        link.click();
      }
    });
  });

  // Song: one play/pause button in the top bar (audio/ambient.mp3).
  var audio = document.getElementById("song-audio");
  var toggle = document.getElementById("song-btn");
  var PLAY =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4l14 8-14 8z"/></svg>';
  var PAUSE =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
  function setPlaying(on) {
    toggle.innerHTML = on ? PAUSE : PLAY;
    toggle.setAttribute("aria-label", on ? "Pause song" : "Play song");
    toggle.setAttribute("title", on ? "Pause song" : "Play song");
    document.documentElement.classList.toggle("song-playing", on);
    document.documentElement.classList.toggle("song-paused", !on);
  }
  function playbackFailed(error) {
    setPlaying(false);
    if (error && error.name === "AbortError") return;
    if (error && error.name === "NotAllowedError") {
      say("Allow audio for this site in your browser, then press Play.");
    } else {
      say("The song could not load. Press Play to try again.");
    }
  }
  audio.addEventListener("error", function () {
    playbackFailed(audio.error);
  });
  audio.addEventListener("ended", function () {
    setPlaying(false);
  });
  audio.addEventListener("pause", function () {
    setPlaying(false);
  });
  audio.addEventListener("playing", function () {
    setPlaying(true);
  });
  toggle.addEventListener("click", function () {
    if (audio.paused) {
      if (audio.error) audio.load();
      attachAnalyser();
      var p = audio.play();
      if (p && p.catch) p.catch(playbackFailed);
    } else audio.pause();
  });
  setPlaying(false);
})();
