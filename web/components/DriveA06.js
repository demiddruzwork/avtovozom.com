import { useEffect, useRef, useState } from "react";
import s from "../styles/drive.module.css";

const VIEWS = [
  { id: "front", name: "Спереди" },
  { id: "side", name: "Сбоку" },
  { id: "rear", name: "Сзади" }
];
const listing = "https://avtovozom.com/catalog/changan/qiyuan-a06/964";
const modulo = (i, length) => ((i % length) + length) % length;

function Chevron({ back = false }) {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d={back ? "M14.5 5 7.5 12l7 7" : "m9.5 5 7 7-7 7"} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

function useSwipe(step) {
  const start = useRef(null);
  return {
    onPointerDown(e) {
      if (!e.isPrimary || e.button !== 0) return;
      start.current = { x:e.clientX, y:e.clientY, id:e.pointerId };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerCancel() { start.current = null; },
    onPointerUp(e) {
      const p = start.current;
      start.current = null;
      if (!p || p.id !== e.pointerId) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (Math.abs(dx) > Math.max(25, Math.abs(dy) * 1.3)) step(dx < 0 ? 1 : -1);
    }
  };
}

function Gallery({ photos, close }) {
  const modal = useRef(null);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(null);
  const step = delta => setIndex(i => modulo(i + delta, photos.length));
  const swipe = useSwipe(step);
  useEffect(() => {
    const el = modal.current;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = before;
    };
  }, []);
  return (
    <dialog ref={modal} className={s.photoDialog} aria-label="Фотографии Changan Qiyuan A06 из каталога"
      onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}
      onKeyDown={e => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault(); step(e.key === "ArrowRight" ? 1 : -1);
        }
      }}>
      <div className={s.viewerHead}>
        <div><strong>Changan Qiyuan A06</strong><small>Фотографии из каталога</small></div>
        <button type="button" aria-label="Закрыть фотографии" onClick={close}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M5 19 19 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
        </button>
      </div>
      <div className={s.viewerImage} {...swipe}>
        {failed === photos[index]
          ? <p>Не удалось загрузить этот снимок. Попробуйте следующий.</p>
          : <img key={photos[index]} draggable={false} src={photos[index]} alt={"Changan Qiyuan A06, фото " + (index + 1)} onError={() => setFailed(photos[index])} />}
        <button type="button" aria-label="Предыдущее фото" onPointerDown={e => e.stopPropagation()} onClick={() => step(-1)}><Chevron back /></button>
        <button type="button" aria-label="Следующее фото" onPointerDown={e => e.stopPropagation()} onClick={() => step(1)}><Chevron /></button>
      </div>
      <div className={s.viewerFoot}>
        <span aria-live="polite">{index + 1} / {photos.length}</span>
        <a href={listing} target="_blank" rel="noopener noreferrer">Открыть в каталоге ↗</a>
      </div>
    </dialog>
  );
}

export default function DriveA06({ photos, chapter, motion, targetProgress, onProgress, paused }) {
  const stage = useRef(null);
  const camera = useRef(null);
  const [angle, setAngle] = useState(0);
  const [gallery, setGallery] = useState(false);
  const [ready, setReady] = useState(0);
  const lastReady = useRef(0);
  const firstReady = VIEWS.findIndex((_, i) => ready & (1 << i));
  const shown = (ready & (1 << angle)) || !ready ? angle
    : ready & (1 << lastReady.current) ? lastReady.current : firstReady;
  useEffect(() => { lastReady.current = shown; }, [shown]);

  useEffect(() => {
    // Listen before checking complete: the initial request can finish before hydration.
    const cleanups = Array.from(camera.current.querySelectorAll("img"), (img, i) => {
      let retry = 0, timer;
      const loaded = () => setReady(flags => flags | (1 << i));
      const failed = () => {
        if (timer || retry >= 3) return;
        timer = setTimeout(() => {
          timer = null;
          img.src = "/drive/a06/" + VIEWS[i].id + ".webp?retry=" + (++retry);
        }, [200, 700, 1800][retry]);
      };
      img.addEventListener("load", loaded);
      img.addEventListener("error", failed);
      if (img.complete) img.naturalWidth ? loaded() : failed();
      return () => {
        clearTimeout(timer);
        img.removeEventListener("load", loaded);
        img.removeEventListener("error", failed);
      };
    });
    return () => cleanups.forEach(cleanup => cleanup());
  }, []);
  const step = delta => setAngle(modulo(shown + delta, VIEWS.length));
  const swipe = useSwipe(step);
  useEffect(() => { if (!paused) setAngle(chapter); }, [chapter, paused]);

  useEffect(() => {
    const root = stage.current;
    const lens = camera.current;
    let progress = targetProgress.current, velocity = 0, frame = 0, previous = 0;
    let start = progress > .01 ? 1 : 0, visible = true, ended = false;
    function draw(now) {
      frame = 0;
      if (!visible || document.hidden || ended) return;
      const still = motion.current.paused || motion.current.reduced;
      const dt = previous ? Math.min((now - previous) / 1000, .08) : 1/60;
      previous = now;
      const goal = targetProgress.current;
      // Closed-form critical damping keeps momentum across separate scroll ticks.
      const gap = progress - goal, k = 14, v = velocity + gap * k, decay = Math.exp(-k * dt);
      progress = goal + (gap + v * dt) * decay;
      velocity = (velocity - v * k * dt) * decay;
      if (still || (Math.abs(progress - goal) < .0001 && Math.abs(velocity) < .002)) {
        progress = goal; velocity = 0;
      }
      start = still ? 1 : Math.min(1, start + dt / 1.6);
      if (!still) {
        // Each frame includes its own ground, tyre contact and reflections.
        const entry = Math.pow(1 - start, 4);
        const focus = Math.sin(progress * Math.PI);
        const z = 8 + 48 * focus - 42 * entry;
        lens.style.transform = "translate3d(" + (entry * 2.4 - .72 * focus) + "%,0," + z + "px)";
      }
      onProgress(progress);
      const moving = !still && (start < 1 || progress !== goal);
      if (moving) {
        if (root.dataset.settled !== "false") root.dataset.settled = "false";
        frame = requestAnimationFrame(draw);
      } else {
        root.dataset.progress = progress.toFixed(4);
        root.dataset.settled = "true";
      }
    }
    function wake() {
      if (frame || ended || document.hidden || !visible) return;
      previous = 0; frame = requestAnimationFrame(draw);
    }
    const observer = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) wake();
    });
    observer.observe(root);
    motion.current.wake = wake;
    document.addEventListener("visibilitychange", wake);
    wake();
    return () => {
      ended = true; observer.disconnect(); cancelAnimationFrame(frame);
      motion.current.wake = null;
      document.removeEventListener("visibilitychange", wake);
    };
  }, [motion, targetProgress, onProgress]);

  return <>
    <div className={s.a06Stage} ref={stage} data-view={VIEWS[shown].id}
      role="group" tabIndex={0} aria-label={"Changan Qiyuan A06. " + VIEWS[shown].name + ". Используйте стрелки для смены ракурса."}
      {...swipe} onKeyDown={e => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault(); step(e.key === "ArrowRight" ? 1 : -1);
        }
      }}>
      <div ref={camera} className={s.a06Lens}>
        {VIEWS.map(({ id, name }, i) => <img key={id} className={s.a06Shot}
          data-active={i === shown} draggable={false} alt={"Changan Qiyuan A06. " + name}
          aria-hidden={i !== shown} src={"/drive/a06/" + id + ".webp"}
          loading="eager" decoding="async" />)}
      </div>
    </div>
    <div className={s.carCaption}>
      <button type="button" aria-label="Предыдущий ракурс" onClick={() => step(-1)}><Chevron back /></button>
      <strong>Changan Qiyuan A06</strong>
      <button type="button" aria-label="Следующий ракурс" onClick={() => step(1)}><Chevron /></button>
      {photos.length ? <button type="button" className={s.galleryTrigger} onClick={() => setGallery(true)} aria-haspopup="dialog">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9.5" r="1.6"/><path d="m4 18 4-4 3 2 5-5 5 5"/>
        </svg>{photos.length} фото
      </button> : <a href={listing} className={s.galleryTrigger} target="_blank" rel="noopener noreferrer">В каталог ↗</a>}
    </div>
    {gallery && <Gallery photos={photos} close={() => setGallery(false)} />}
  </>;
}
