import Head from "next/head";
import { useEffect, useRef, useState } from "react";
import DriveHero from "../../components/DriveHero";
import DriveQuoteForm from "../../components/DriveQuoteForm";
import HomeCarCard from "../../components/HomeCarCard";
import SiteLogo from "../../components/SiteLogo";
import { COMPANY, phoneHref } from "../../lib/companyInfo";
import { getServerApiBase, serverFetch } from "../../lib/serverApiUrl";
import { listingCarHref } from "../../lib/carRoutes";
import s from "../../styles/drive.module.css";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const FILTERS = [{ name: "Свежие поступления", query: "" }, { name: "До 3 млн ₽", query: "rub_to=3000000" }, { name: "Новые автомобили", query: "is_new=true" }];
const STEPS = [
  ["Выбор и расчёт", "Сравним подходящие варианты. Посчитаем автомобиль, доставку и оформление до вашего города."],
  ["Проверка и договор", "Покажем фото, видео и доступные отчёты. Согласуем автомобиль, смету и условия до выкупа."],
  ["Доставка и оформление", "Организуем перевозку, таможенное оформление и ЭПТС. Статусы и документы доступны в кабинете."],
  ["Ключи у вас", "Передадим автомобиль и документы. В личном кабинете останется история вашей покупки."],
];

export default function DrivePreview({ photos = [], initialCars = [], total = 0, catalogAvailable = false }) {
  const [cars, setCars] = useState(initialCars);
  const [filter, setFilter] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(catalogAvailable ? "" : "Не удалось загрузить автомобили. Попробуйте ещё раз или откройте каталог.");
  const request = useRef(null);
  const [step, setStep] = useState(0);
  useEffect(() => {
    chooseFilter(0);
    return () => request.current?.abort();
  }, []);
  async function chooseFilter(index) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setFilter(index); setLoading(true); setError("");
    const timeout = setTimeout(() => controller.abort("timeout"), 15000);
    try {
      const r = await fetch(`${API}/cars?limit=4&sort=date_desc&photo_limit=3&${FILTERS[index].query}`, { signal: controller.signal });
      if (!r.ok) throw new Error();
      const data = await r.json();
      if (!Array.isArray(data.items)) throw new Error();
      setCars(data.items);
    } catch {
      if (!controller.signal.aborted || controller.signal.reason === "timeout") { setCars([]); setError("Каталог сейчас не отвечает. Попробуйте ещё раз или оставьте заявку на подбор."); }
    } finally { clearTimeout(timeout); if (request.current === controller) setLoading(false); }
  }
  return (
    <>
      <Head><title>Из Китая в ваш гараж | Автовозом</title><link rel="preload" href="/drive/a06/front.webp" as="image" /><meta name="robots" content="noindex, nofollow" /><meta name="description" content="Каталог автомобилей из Китая, подбор и доставка. Рассмотрите автомобиль и подготовьте запрос на расчёт." /></Head>
      <main className={s.page}>
        <a href="#cars" className={s.skip}>Перейти к автомобилям</a>
        <DriveHero photos={photos} />
        <section className={s.serviceStrip} aria-label="Что входит в сопровождение"><p><b>Вы выбираете.</b> Мы привозим.</p><span>Проверка до покупки</span><span>Смета до выкупа</span><span>Сделка в личном кабинете</span></section>
        <section className={s.catalog} id="cars" aria-labelledby="cars-heading">
          <div className={s.sectionHead}><div><p className={s.sectionEyebrow}>НЕ ТОЛЬКО НА КАРТИНКЕ</p><h2 id="cars-heading">Найдём <span>вашу.</span></h2></div><div className={s.catalogAside}>{total > 0 ? <p>{total.toLocaleString("ru-RU")} автомобилей в каталоге</p> : null}<a href="/catalog" className={s.darkLink}>Открыть весь каталог <span aria-hidden="true">↗</span></a></div></div>
          <div className={s.catalogFilters} aria-label="Подборки автомобилей">{FILTERS.map((f, i) => <button key={f.name} onClick={() => chooseFilter(i)} aria-pressed={filter === i}>{f.name}</button>)}</div>
          <div className={`${s.catalogGrid} ${loading ? s.isLoading : ""}`} aria-busy={loading}>{cars.map((car) => <HomeCarCard key={car.id} car={car} variant="desktop" hrefOverride={`https://avtovozom.com${listingCarHref(car)}`} />)}</div>
          <div role="status" className={s.catalogStatus}>{loading ? "Обновляем подборку…" : error || (!cars.length ? "В этой подборке пока нет автомобилей. Подберём другие по вашему запросу." : "")}{error ? <button onClick={() => chooseFilter(filter)}>Повторить загрузку</button> : null}</div>
          <p className={s.catalogNote}>Цены и фотографии из каталога AVTOVOZOM. Стоимость до другого города рассчитаем отдельно.</p>
        </section>
        <section id="journey" className={s.journey} aria-labelledby="journey-heading">
          <div className={s.journeyIntro}><p className={s.sectionEyebrow}>ОТ ПЕРВОГО «НРАВИТСЯ» ДО ПЕРВЫХ КИЛОМЕТРОВ</p><h2 id="journey-heading">Весь путь.<br /><span>Перед глазами.</span></h2><p>Покупка за границей не должна быть<br className={s.desktopBreak} /> покупкой вслепую.</p><a href="/profile" className={s.darkLink}>Личный кабинет <span aria-hidden="true">↗</span></a></div>
          <div className={s.steps}>{STEPS.map(([title, text], i) => <div key={title} className={s.step} data-open={step === i}><h3><button aria-expanded={step === i} aria-controls={`drive-step-${i}`} onClick={() => setStep(step === i ? -1 : i)}><span className={s.stepNumber}>0{i + 1}</span><span>{title}</span><span className={s.stepToggle} aria-hidden="true">{step === i ? "−" : "+"}</span></button></h3><div id={`drive-step-${i}`} hidden={step !== i}><p>{text}</p></div></div>)}</div>
        </section>
        <div className={s.quoteWrap}><DriveQuoteForm /></div>
        <footer className={s.footer}><div><SiteLogo /><p>Из Китая. В ваш гараж.</p></div><nav aria-label="Информация"><a href="/catalog">Каталог</a><a href="/faq">Вопросы и ответы</a><a href="/contacts">Контакты</a></nav><div><a href={`tel:${phoneHref()}`}>{COMPANY.phone}</a><a href={COMPANY.telegramUrl} target="_blank" rel="noopener noreferrer">Наш Telegram ↗</a></div><div className={s.footerLegal}><span>© {new Date().getFullYear()} Автовозом</span><a href="/privacy">Политика обработки данных</a><a href="/terms">Пользовательское соглашение</a><a href="/drive/a06/credits.txt">Визуализация Changan Qiyuan A06</a></div></footer>
      </main>
    </>
  );
}
DrivePreview.immersivePreview = true;

async function loadA06Photos() {
  try {
    const response = await serverFetch(`${getServerApiBase()}/cars/964`, { timeoutMs: 6000 });
    if (!response.ok) return [];
    const car = await response.json();
    if (car.brand !== "Changan" || car.model !== "Qiyuan A06") return [];
    return car.photos.filter(p => /^\/media\/cars\/964\/[\w.-]+$/.test(p.storage_url))
      .sort((a, b) => a.sort_order - b.sort_order)
      .map(p => "https://api.avtovozom.com" + p.storage_url);
  } catch { return []; }
}

export async function getStaticProps() {
  const photos = loadA06Photos();
  try {
    const response = await serverFetch(`${getServerApiBase()}/cars?limit=4&sort=date_desc&photo_limit=3`, { timeoutMs: 6000 });
    if (!response.ok) throw new Error();
    const data = await response.json();
    return { props: { photos: await photos, initialCars: Array.isArray(data.items) ? data.items : [], total: Number(data.total) || 0, catalogAvailable: true } };
  } catch { return { props: { photos: await photos, initialCars: [], total: 0, catalogAvailable: false } }; }
}
