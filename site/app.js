// AUTTO landing motion. One orchestrated hero sequence, reveals for the rest.
// Every animation is additive: the page is complete before any of this runs.

(function () {
  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasGsap = typeof window.gsap !== "undefined";
  const hasScrollTrigger = typeof window.ScrollTrigger !== "undefined";
  const hasLenis = typeof window.Lenis !== "undefined";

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

  /* ---------- motion ---------- */
  if (REDUCED || !hasGsap || !hasScrollTrigger) return;

  const html = document.documentElement;
  html.classList.add("has-js");

  gsap.registerPlugin(ScrollTrigger);

  let lenis = null;
  if (hasLenis) {
    lenis = new Lenis({ duration: 0.9, smoothWheel: true, wheelMultiplier: 1, touchMultiplier: 1.4 });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // hero: one authored sequence, ~1.1s, ends fully visible
  const heroWords = gsap.utils.toArray(".hero__title .word");
  const heroRest = gsap.utils.toArray(".hero__lede, .voice, .strap, .hero__cta, .kicker, .log");
  gsap
    .timeline({ defaults: { ease: "expo.out" } })
    .to(heroWords, { opacity: 1, y: 0, duration: 0.85, stagger: 0.075 }, 0.05)
    .to(heroRest, { opacity: 1, y: 0, duration: 0.7, stagger: 0.06 }, 0.28)
    .from(".window", { opacity: 0, y: 26, duration: 0.8 }, 0.5);

  // quiet reveals for everything below the hero
  document.querySelectorAll(".sec-title, .sec-note, .ledgerrow, .step, .proof__grid > div, .receipt-sec__shot, .receipt-sec__copy > *").forEach((el) => {
    if (el.closest(".hero")) return;
    gsap.fromTo(
      el,
      { opacity: 0, y: 14 },
      {
        opacity: 1,
        y: 0,
        duration: 0.6,
        ease: "power2.out",
        scrollTrigger: { trigger: el, start: "top 88%", once: true }
      }
    );
  });

  // rail: mark the section you are in
  const railLinks = gsap.utils.toArray(".rail__tool");
  railLinks.forEach((link) => {
    const id = link.getAttribute("href");
    if (!id || id === "#top" || !id.startsWith("#")) return;
    const target = document.querySelector(id);
    if (!target) return;
    ScrollTrigger.create({
      trigger: target,
      start: "top 60%",
      end: "bottom 40%",
      onToggle: (self) => link.classList.toggle("is-here", self.isActive)
    });
  });

  ScrollTrigger.refresh();

  window.addEventListener("beforeunload", () => {
    ScrollTrigger.getAll().forEach((t) => t.kill());
    if (lenis) lenis.destroy();
  });
})();
