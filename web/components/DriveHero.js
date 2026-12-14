import { useEffect, useRef, useState } from "react";
import SiteLogo from "./SiteLogo";
import { COMPANY, phoneHref } from "../lib/companyInfo";
import s from "../styles/drive.module.css";

const clamp = (n) => Math.min(1, Math.max(0, n));
const ease = (n) => n * n * (3 - 2 * n);
const CHAPTERS = ["Выбираете вы", "Остальное берём на себя", "Встречайте свою машину"];

export default function DriveHero() {
  const track = useRef(null);
  const scene = useRef(null);
  const motion = useRef({ reduced: false });
  const [chapter, setChapter] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const root = track.current;
    const stage = scene.current;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let start = 0;
    let distance = 1;
    function draw() {
      frame = 0;
      const p = clamp((window.scrollY - start) / distance);
      const reduced = mq.matches || paused;
      motion.current.reduced = reduced;
      stage.dataset.motion = reduced ? "still" : "moving";
      if (!paused || mq.matches) stage.style.setProperty("--approach", mq.matches ? "0" : ease(p).toFixed(4));
      stage.style.setProperty("--progress", p.toFixed(4));
      const current = p < 0.34 ? 0 : p < 0.72 ? 1 : 2;
      stage.dataset.chapter = String(current);
      setChapter(current);
      const slider = root.querySelector("input[type=range]");
      if (slider && document.activeElement !== slider) slider.value = String(Math.round(p * 100));
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(draw); }
    function measure() {
      start = root.getBoundingClientRect().top + window.scrollY;
      distance = Math.max(1, root.offsetHeight - window.innerHeight);
      schedule();
    }
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure);
    mq.addEventListener("change", measure);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", measure);
      mq.removeEventListener("change", measure);
    };
  }, [paused]);

  function scrub(value, smooth = false) {
    const el = track.current;
    const start = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      top: start + (el.offsetHeight - window.innerHeight) * value,
      behavior: smooth && !motion.current.reduced ? "smooth" : "auto",
    });
  }
  function parallax(e) {
    if (motion.current.reduced || e.pointerType !== "mouse") return;
    scene.current.style.setProperty("--mx", `${((e.clientX / window.innerWidth - 0.5) * 14).toFixed(1)}px`);
    scene.current.style.setProperty("--my", `${((e.clientY / window.innerHeight - 0.5) * 7).toFixed(1)}px`);
  }
  function resetParallax() {
    scene.current.style.setProperty("--mx", "0px");
    scene.current.style.setProperty("--my", "0px");
  }

  return (
    <section className={s.track} ref={track} aria-label="Из Китая в ваш гараж">
      <div className={s.scene} ref={scene} data-chapter="0" onPointerMove={parallax} onPointerLeave={resetParallax}>
        <div className={s.environment} aria-hidden="true" />
        <div className={s.shade} aria-hidden="true" />
        <header className={s.header}>
          <SiteLogo variant="light" className={s.logo} />
          <nav aria-label="Основная навигация" className={s.nav}>
            <a href="#cars">Автомобили</a><a href="#journey">Как привозим</a><a href="/customs-calculator">Калькулятор</a>
          </nav>
          <a href={`tel:${phoneHref()}`} className={s.phone}>{COMPANY.phone}</a>
          <a href="#quote" className={s.headerCta}>Подобрать авто <span aria-hidden="true">↗</span></a>
        </header>

        <div className={s.heroTopline}><span>НАПРЯМУЮ ОТ ДИЛЕРОВ КИТАЯ</span><span className={s.toplineRight}>ПОДБОР · ПРОВЕРКА · ДОСТАВКА</span></div>
        <div className={`${s.copy} ${s.firstCopy}`} aria-hidden={chapter !== 0} inert={chapter !== 0 ? "" : undefined}>
          <p className={s.eyebrow}><i /> АВТОМОБИЛИ ИЗ КИТАЯ</p>
          <h1>Из Китая.<br />В <span>ваш гараж.</span></h1>
          <p className={s.heroLead}>Та самая машина. С понятной стоимостью<br className={s.desktopBreak} /> и поддержкой на всём пути.</p>
          <div className={s.heroActions}>
            <a href="#quote" className={s.primary}>Рассчитать мою машину <span aria-hidden="true">↗</span></a>
            <a href="#cars" className={s.textLink}>Смотреть каталог <span aria-hidden="true">↓</span></a>
          </div>
        </div>
        <div className={`${s.copy} ${s.secondCopy}`} aria-hidden={chapter !== 1} inert={chapter !== 1 ? "" : undefined}>
          <p className={s.eyebrow}>ВЫ ВЫБИРАЕТЕ МАШИНУ. МЫ ВЕДЁМ СДЕЛКУ.</p>
          <h2>Проверим.<br /><span>Привезём.</span></h2>
          <p className={s.heroLead}>Проверка до выкупа. Согласованная смета.<br />Документы и статусы в личном кабинете.</p>
          <a href="#journey" className={s.textLink}>Как всё устроено <span aria-hidden="true">↗</span></a>
        </div>
        <div className={`${s.copy} ${s.thirdCopy}`} aria-hidden={chapter !== 2} inert={chapter !== 2 ? "" : undefined}>
          <p className={s.eyebrow}>СЛЕДУЮЩАЯ ОСТАНОВКА: ВАШ ГАРАЖ</p>
          <h2>Начнём<br />с <span>вашей машины.</span></h2>
          <p className={s.heroLead}>Сравните варианты из каталога.<br />Или расскажите, какую ищете.</p>
          <a href="#cars" className={s.primary}>Выбрать автомобиль <span aria-hidden="true">↓</span></a>
        </div>
        <div className={s.carPosition}>
          <img src="/drive/zeekr-007.webp" width="1800" height="900" fetchpriority="high" alt="Визуализация серебристого ZEEKR 007" className={s.heroCar} draggable="false" />
        </div>
        <div className={s.carCaption}><span className={s.captionLine} /><span>В КАДРЕ</span><strong>ZEEKR 007</strong><span className={s.captionSub}>Электрический. Выразительный. Ваш?</span></div>
        <div className={s.sceneBottom}>
          <div className={s.scrollHint}><span aria-hidden="true">↓</span> Листайте. Машина уже в пути.</div>
          <div className={s.chapterControl}>
            <div className={s.chapterLabels}>{CHAPTERS.map((label, i) => <button type="button" key={label} aria-current={chapter === i ? "step" : undefined} onClick={() => scrub([0, 0.52, 1][i], true)}><span>0{i + 1}</span><b>{label}</b></button>)}</div>
            <input type="range" aria-label="Положение интерактивной сцены" min="0" max="100" defaultValue="0" onChange={(e) => scrub(Number(e.target.value) / 100)} />
          </div>
          <button className={s.motionButton} type="button" aria-pressed={paused} onClick={() => { setPaused(!paused); resetParallax(); }} aria-label={paused ? "Включить движение сцены" : "Отключить движение сцены"}>{paused ? "▷" : "Ⅱ"}</button>
        </div>
      </div>
    </section>
  );
}
