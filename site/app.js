// AUTTO landing motion. One orchestrated hero sequence, reveals for the rest.
// Every animation is additive: the page is complete before any of this runs.

(function () {
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- IST clock, independent of motion ---------- */
  const clock = document.getElementById("clock");
  if (clock) {
    const tick = () => {
      const now = new Date();
      const ist = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60000);
      const hh = String(ist.getHours()).padStart(2, "0");
      const mm = String(ist.getMinutes()).padStart(2, "0");
      clock.textContent = hh + ":" + mm;
    };
    tick();
    setInterval(tick, 30000);
  }

  /* ---------- dictation strap: language loop ---------- */
  const phrases = {
    Hinglish: [
      "4821 mein carburettor jam tha, clean kiya, rear brake shoe 280 rupaye",
      "mobil oil 420 nahi 390 karo",
      "report aur bill WhatsApp karo, 600 UPI aaya, baaki udhaar",
      "do spark plug 180 rupaye aur agli baar chain sprocket badalna padega"
    ],
    "हिंदी": [
      "4821 में कार्बोरेटर जाम था, साफ किया, ब्रेक शू 280 रुपये",
      "मोबिल ऑयल 420 नहीं, 390 करो",
      "रिपोर्ट और बिल व्हाट्सएप करो, 600 यूपीआई आया, बाकी उधार"
    ],
    English: [
      "4821 had a jammed carburettor, cleaned it, rear brake shoe 280 rupees",
      "make the engine oil 390, not 420",
      "send the report and bill on WhatsApp, 600 came by UPI, rest on credit"
    ]
  };

  const strap = document.querySelector(".strap");
  const strapSay = document.getElementById("strap-say");
  const strapState = document.getElementById("strap-state");
  const bars = strap ? Array.from(strap.querySelectorAll(".strap__bar span")) : [];
  let lang = "Hinglish";
  let phraseIndex = 0;
  let strapTimer = null;

  function paintBars(active) {
    if (!bars.length) return;
    bars.forEach((bar, i) => {
      const wave = Math.sin((i / bars.length) * Math.PI);
      const jitter = active ? 4 + Math.random() * 20 * (0.35 + wave) : 3;
      bar.style.height = clamp(jitter, 3, 26).toFixed(1) + "px";
    });
  }

  function restBars() {
    bars.forEach((bar) => {
      bar.style.height = "3px";
    });
  }

  function cyclePhrase() {
    if (!strapSay) return;
    const list = phrases[lang] || phrases.Hinglish;
    phraseIndex = (phraseIndex + 1) % list.length;
    strapSay.textContent = '"' + list[phraseIndex] + '"';
  }

  function pulseStrap() {
    if (!strap || REDUCED) return;
    strap.classList.add("is-hot");
    if (strapState) strapState.textContent = "listening · commits on 2.8s silence";
    let step = 0;
    const interval = setInterval(() => {
      paintBars(true);
      step += 1;
      if (step > 9) {
        clearInterval(interval);
        strap.classList.remove("is-hot");
        restBars();
        if (strapState) strapState.textContent = "armed · commits on 2.8s silence";
      }
    }, 120);
  }

  if (strap) {
    restBars();
    strapTimer = setInterval(() => {
      if (document.hidden) return;
      cyclePhrase();
      pulseStrap();
    }, 6200);
    strap.addEventListener("pointerenter", pulseStrap);
    window.addEventListener("beforeunload", () => {
      if (strapTimer) clearInterval(strapTimer);
    });
  }

  document.querySelectorAll(".toggle__opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-lang") || "Hinglish";
      lang = next;
      phraseIndex = 0;
      document.querySelectorAll(".toggle__opt").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      if (strapSay) strapSay.textContent = '"' + (phrases[lang] || phrases.Hinglish)[0] + '"';
      pulseStrap();
    });
  });


  /* ---------- copy the boot command (works without motion libs) ---------- */
  document.querySelectorAll(".cmd[data-copy]").forEach((el) => {
    const label = el.querySelector(".cmd__copy");
    el.addEventListener("click", async () => {
      const text = el.getAttribute("data-copy") || "";
      try {
        await navigator.clipboard.writeText(text);
        if (label) label.textContent = "copied";
      } catch (err) {
        if (label) label.textContent = "select + copy";
      }
      el.classList.add("is-copied");
      setTimeout(() => {
        el.classList.remove("is-copied");
        if (label) label.textContent = "copy";
      }, 1800);
    });
  });

  /* ---------- motion: one hero sequence, quiet reveals below ----------
     No animation library. The page is complete before this runs, and reduced
     motion gets the finished page with no movement at all. */
  if (REDUCED) return;

  const html = document.documentElement;
  html.classList.add("has-js");

  const heroWords = Array.from(document.querySelectorAll(".hero__title .word"));
  heroWords.forEach((word, i) => {
    word.style.transitionDelay = 80 + i * 70 + "ms";
  });

  const heroRest = Array.from(
    document.querySelectorAll(".hero .kicker, .hero__lede, .hero__cta, .strap, .hero .log")
  );
  heroRest.forEach((el, i) => {
    el.classList.add("reveal");
    el.style.transitionDelay = 240 + i * 60 + "ms";
  });

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      heroWords.forEach((word) => word.classList.add("is-in"));
      heroRest.forEach((el) => el.classList.add("is-in"));
    });
  });

  const below = Array.from(
    document.querySelectorAll(
      ".sec-title, .sec-note, .ledgerrow, .step, .proof__grid > div, .proof__cmd, .receipt-sec__shot, .receipt-sec__copy > *, .window"
    )
  ).filter((el) => !el.closest(".hero"));

  below.forEach((el) => el.classList.add("reveal"));

  if (!("IntersectionObserver" in window)) {
    below.forEach((el) => el.classList.add("is-in"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: "0px 0px -12% 0px" }
  );
  below.forEach((el) => observer.observe(el));
})();
