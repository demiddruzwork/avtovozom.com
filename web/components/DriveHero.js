import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import SiteLogo from "./SiteLogo";
import { COMPANY, phoneHref } from "../lib/companyInfo";
import s from "../styles/drive.module.css";

const clamp = (n) => Math.min(1, Math.max(0, n));
const DriveWebGLScene = dynamic(() => import("./DriveWebGLScene"), { ssr: false });
const CHAPTERS = ["Выбор машины", "Проверка и доставка", "Получение"];

export default function DriveHero() {
  const track = useRef(null);
  const scene = useRef(null);
  const motion = useRef({ reduced: false, paused: false });
  const targetProgress = useRef(0);
  const chapterRef = useRef(0);
  const [chapter, setChapter] = useState(0);
  const [paused, setPaused] = useState(false);
  const [sceneStatus, setSceneStatus] = useState("loading");
  useEffect(() => { motion.current.paused = paused; motion.current.wake?.(); }, [paused]);

  const paintProgress = useCallback((p) => {
    const stage = scene.current;
    if (!stage) return;
    const previous = chapterRef.current;
    const current = p < (previous === 0 ? .35 : .32) ? 0 : p < (previous === 2 ? .68 : .71) ? 1 : 2;
    if (previous !== current) {
      chapterRef.current = current;
      setChapter(current);
    }
  }, []);

  useEffect(() => {
    const root = track.current;
    const stage = scene.current;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let start = 0;
    let distance = 1;
    function draw() {
      const p = clamp((window.scrollY - start) / distance);
      const reduced = mq.matches;
      motion.current.reduced = reduced;
      stage.dataset.motion = reduced || motion.current.paused ? "still" : "moving";
      targetProgress.current = reduced ? 0 : p;
      if (motion.current.paused || stage.dataset.sceneStatus === "error") paintProgress(targetProgress.current);
      motion.current.wake?.();
      stage.style.setProperty("--progress", p.toFixed(4));
      const slider = root.querySelector("input[type=range]");
      if (slider) slider.value = String(Math.round(p * 100));
    }
    function measure() {
      start = root.getBoundingClientRect().top + window.scrollY;
      distance = Math.max(1, root.offsetHeight - stage.offsetHeight);
      draw();
    }
    measure();
    window.addEventListener("scroll", draw, { passive: true });
    window.addEventListener("resize", measure);
    mq.addEventListener("change", measure);
    return () => {
      window.removeEventListener("scroll", draw);
      window.removeEventListener("resize", measure);
      mq.removeEventListener("change", measure);
    };
  }, [paintProgress]);

  useEffect(() => {
    if (sceneStatus === "error") paintProgress(targetProgress.current);
  }, [sceneStatus, paintProgress]);

  function scrub(value) {
    const el = track.current;
    const start = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      top: start + (el.offsetHeight - scene.current.offsetHeight) * value,
      behavior: "instant",
    });
  }

  return (
    <section className={s.track} ref={track} aria-label="Из Китая в ваш гараж">
      <div className={s.scene} ref={scene} data-chapter={chapter} data-scene-status={sceneStatus}>
        <DriveWebGLScene targetProgress={targetProgress} motion={motion} onProgress={paintProgress} onStatus={setSceneStatus} />
        <div className={s.shade} aria-hidden="true" />
        {sceneStatus === "loading" && <div className={s.sceneStatus} role="status">Загружаем 3D-модель…</div>}
        <header className={s.header}>
          <SiteLogo variant="light" className={s.logo} />
          <nav aria-label="Основная навигация" className={s.nav}>
            <a href="#cars">Автомобили</a><a href="#journey">Как привозим</a><a href="/customs-calculator">Калькулятор</a>
          </nav>
          <a href={`tel:${phoneHref()}`} className={s.phone}>{COMPANY.phone}</a>
          <a href="#quote" className={s.headerCta}>Подобрать авто <span aria-hidden="true">↗</span></a>
        </header>

        <div className={`${s.copy} ${s.firstCopy}`} aria-hidden={chapter !== 0} inert={chapter !== 0 ? "" : undefined}>
          <p className={s.eyebrow}><i /> ПОДБОР И ДОСТАВКА АВТОМОБИЛЕЙ</p>
          <h1>Из Китая.<br />В <span>ваш гараж.</span></h1>
          <p className={s.heroLead}>Найдём машину, проверим её до покупки<br className={s.desktopBreak} /> и посчитаем доставку до вашего города.</p>
          <div className={s.heroActions}>
            <a href="#quote" className={s.primary}>Узнать стоимость <span aria-hidden="true">↗</span></a>
            <a href="#cars" className={s.textLink}>Смотреть каталог <span aria-hidden="true">↓</span></a>
          </div>
        </div>
        <div className={`${s.copy} ${s.secondCopy}`} aria-hidden={chapter !== 1} inert={chapter !== 1 ? "" : undefined}>
          <p className={s.eyebrow}><i /> ПОКУПКА И ДОСТАВКА</p>
          <h2>Проверим.<br /><span>Привезём.</span></h2>
          <p className={s.heroLead}>До выкупа покажем фото и отчёт об осмотре.<br />Следить за доставкой можно в личном кабинете.</p>
          <a href="#journey" className={s.textLink}>Как всё устроено <span aria-hidden="true">↗</span></a>
        </div>
        <div className={`${s.copy} ${s.thirdCopy}`} aria-hidden={chapter !== 2} inert={chapter !== 2 ? "" : undefined}>
          <p className={s.eyebrow}><i /> ПЕРЕДАЧА АВТОМОБИЛЯ</p>
          <h2>Ключи<br /><span>у вас.</span></h2>
          <p className={s.heroLead}>Согласуем место встречи и передадим<br />машину вместе с документами.</p>
          <a href="#cars" className={s.primary}>Выбрать автомобиль <span aria-hidden="true">↓</span></a>
        </div>
        <div className={s.carCaption}><span className={s.captionLine} /><strong>BMW M4 Competition</strong>{sceneStatus === "ready" && <span className={s.captionSub}>↔  Потяните, чтобы повернуть</span>}</div>
        <div className={s.sceneBottom}>
          <div className={s.scrollHint}><span aria-hidden="true">↓</span> Листайте, чтобы продолжить</div>
          <div className={s.chapterControl}>
            <div className={s.chapterLabels}>{CHAPTERS.map((label, i) => <button type="button" key={label} aria-label={label} aria-current={chapter === i ? "step" : undefined} onClick={() => scrub([0, 0.52, 1][i])}><span>0{i + 1}</span><b>{label}</b></button>)}</div>
            <input type="range" aria-label="Положение интерактивной сцены" min="0" max="100" defaultValue="0" onChange={(e) => scrub(Number(e.target.value) / 100)} />
          </div>
          <button className={s.motionButton} type="button" aria-pressed={paused} onClick={() => setPaused(!paused)} aria-label={paused ? "Включить движение сцены" : "Отключить движение сцены"}>{paused ? "▷" : "Ⅱ"}</button>
        </div>
      </div>
    </section>
  );
}
