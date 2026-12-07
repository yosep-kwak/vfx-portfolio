(() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));

  // ---------- 아래 목차: 지금 보는 구간에 밑줄 ----------
  const dock = document.querySelector("[data-dock]");
  const navSecs = [...document.querySelectorAll("[data-nav]")];
  const links = navSecs.map((sec) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = `#${sec.id}`;
    a.textContent = sec.dataset.nav;
    li.appendChild(a);
    dock.appendChild(li);
    return a;
  });
  let curNav = -2;
  function updateDock() {
    const mid = window.innerHeight * 0.45;
    let idx = -1;
    navSecs.forEach((s, i) => { if (s.getBoundingClientRect().top <= mid) idx = i; });
    if (idx === curNav) return;
    curNav = idx;
    links.forEach((a, i) => {
      const on = i === idx;
      a.classList.toggle("is-on", on);
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
    if (idx >= 0 && dock.scrollWidth > dock.clientWidth) {
      const a = links[idx];
      dock.scrollTo({ left: a.offsetLeft - (dock.clientWidth - a.offsetWidth) / 2, behavior: reduce ? "auto" : "smooth" });
    }
  }
  window.addEventListener("scroll", updateDock, { passive: true });
  window.addEventListener("resize", () => { curNav = -2; updateDock(); });
  updateDock();

  // ---------- 영상: 화면에 보일 때만 불러와 재생 ----------
  const vids = document.querySelectorAll("video[data-src]");
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting) {
        if (!v.src) v.src = v.dataset.src;
        if (!reduce) v.play().catch(() => {});
      } else if (!v.paused) v.pause();
    }
  }, { rootMargin: "200px 0px" });
  vids.forEach((v) => io.observe(v));

  // 소리 켜기 / 끄기 (누를 때만 소리가 난다). 하나를 켜면 다른 영상 소리는 끈다.
  const soundBtns = [...document.querySelectorAll("[data-sound]")];
  const setSound = (btn, on) => {
    const v = btn.parentElement.querySelector("video");
    if (!v.src) v.src = v.dataset.src;
    v.muted = !on;
    if (on) { v.currentTime = 0; v.play().catch(() => {}); }
    btn.setAttribute("aria-pressed", String(on));
    btn.textContent = on ? "소리 끄기" : "소리 켜기";
  };
  soundBtns.forEach((btn) => btn.addEventListener("click", () => {
    const on = btn.getAttribute("aria-pressed") !== "true";
    if (on) soundBtns.forEach((o) => { if (o !== btn && o.getAttribute("aria-pressed") === "true") setSound(o, false); });
    setSound(btn, on);
  }));

  // VFX Studio 기능 둘러보기: 화면 가운데에 온 설명에 맞춰 오른쪽 영상이 바뀐다 (넓은 화면)
  document.querySelectorAll("[data-tour]").forEach((tour) => {
    const steps = [...tour.querySelectorAll("[data-tour-step]")];
    const vids = [...tour.querySelectorAll("[data-tour-src]")];
    const stage = tour.querySelector(".tour__stage");
    let cur = -1;
    const pauseAll = () => vids.forEach((v) => { if (!v.paused) v.pause(); });
    const update = () => {
      if (getComputedStyle(stage).display === "none") return; // 좁은 화면은 설명마다 영상이 붙어 있다
      const r = tour.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) { pauseAll(); cur = -1; return; }
      const mid = window.innerHeight * 0.5;
      let best = 0, bestD = Infinity;
      steps.forEach((st, i) => {
        const b = st.getBoundingClientRect();
        const d = Math.abs(b.top + b.height / 2 - mid);
        if (d < bestD) { bestD = d; best = i; }
      });
      if (best === cur) return;
      cur = best;
      steps.forEach((st, i) => st.classList.toggle("is-on", i === best));
      vids.forEach((v, i) => {
        const on = i === best;
        v.classList.toggle("is-on", on);
        if (on) {
          if (!v.getAttribute("src")) v.src = v.dataset.tourSrc;
          v.currentTime = 0;
          if (!reduce) v.play().catch(() => {});
        } else if (!v.paused) v.pause();
      });
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", () => { cur = -1; update(); });
    update();
  });

  // 돔 수정 과정: 고정된 구간을 지나는 동안 버전이 차례로 바뀐다. 목록을 눌러도 바뀐다.
  document.querySelectorAll("[data-rev]").forEach((pin) => {
    const imgs = [...pin.querySelectorAll("[data-rev-img]")];
    const items = [...pin.querySelectorAll("[data-rev-item]")];
    let cur = -1;
    const show = (i) => {
      if (i === cur) return;
      cur = i;
      imgs.forEach((im, k) => im.classList.toggle("is-on", k === i));
      items.forEach((li, k) => li.classList.toggle("is-on", k === i));
    };
    items.forEach((li, k) => {
      li.tabIndex = 0;
      li.addEventListener("click", () => show(k));
      li.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(k); } });
    });
    const onScroll = () => {
      const r = pin.getBoundingClientRect();
      const range = r.height - window.innerHeight;
      if (range <= 0) return; // 고정이 없는 화면(움직임 줄이기)에서는 목록으로만 바꾼다
      const p = clamp01(-r.top / range);
      show(Math.min(imgs.length - 1, Math.floor(p * imgs.length)));
    };
    show(0);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  });

  if (reduce || !window.gsap) return;
  gsap.registerPlugin(ScrollTrigger);

  // 첫 화면: 스크롤하면 영상이 안쪽으로 물러나며 어두워진다
  gsap.timeline({ scrollTrigger: { trigger: "#intro", start: "top top", end: "bottom bottom", scrub: 0.6 } })
    .to(".hero__text", { y: -60, opacity: 0, ease: "none", duration: 0.5 }, 0)
    .to(".hero__frame", { scale: 0.86, borderRadius: 10, filter: "brightness(0.55)", ease: "none", duration: 1 }, 0);

  // 그림이 들어올 때 아래에서 위로 열린다 (스크롤에 묶인 한 가지 움직임)
  gsap.utils.toArray(".shot").forEach((el) => {
    gsap.fromTo(el, { clipPath: "inset(18% 0% 0% 0% round 6px)" }, {
      clipPath: "inset(0% 0% 0% 0% round 6px)", ease: "none",
      scrollTrigger: { trigger: el, start: "top 95%", end: "top 55%", scrub: true },
    });
  });
})();
