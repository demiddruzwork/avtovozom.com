import { useRef, useState } from "react";
import PdConsentFields from "./PdConsentCheckbox";
import { processingConsentFields } from "../lib/pdConsent";
import { formatRuPhoneMask, normalizeRuPhoneDigits, phoneDigitsToApi } from "../lib/ruPhoneMask";
import { getRememberedPromoCode } from "../lib/promo";
import { useSiteMode } from "../lib/siteMode";
import s from "../styles/drive.module.css";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
export default function DriveQuoteForm() {
  const [model, setModel] = useState("");
  const [budget, setBudget] = useState("До 3 млн ₽");
  const [city, setCity] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("7");
  const [consent, setConsent] = useState(false);
  const [terms, setTerms] = useState(false);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const errorBox = useRef(null);
  const inFlight = useRef(false);
  const { reviewMode, reviewKnown } = useSiteMode();
  function fail(text) { setError(text); requestAnimationFrame(() => errorBox.current?.focus()); }
  async function submit(e) {
    e.preventDefault();
    if (inFlight.current) return;
    setError("");
    if (!name.trim()) return fail("Как к вам обращаться? Укажите имя.");
    if (phone.length !== 11) return fail("Укажите телефон полностью: +7 и ещё 10 цифр.");
    if (!city.trim()) return fail("Укажите город доставки, чтобы мы учли весь маршрут.");
    if (!consent || !terms) return fail("Подтвердите согласие на обработку данных и пользовательское соглашение.");
    if (!reviewKnown || reviewMode) return fail("Сейчас приём заявок на сайте недоступен. Можно связаться с нами по телефону в шапке.");
    inFlight.current = true;
    setStatus("sending");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    const promo = getRememberedPromoCode();
    try {
      const res = await fetch(`${API}/requests/freeform-lead`, {
        method: "POST", signal: controller.signal, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: name.trim(), phone: phoneDigitsToApi(phone), email: `${phone}@contact.avtovozom.local`,
          comment: `Подбор автомобиля. Модель: ${model.trim() || "нужна помощь с выбором"}. Бюджет: ${budget}. Город доставки: ${city.trim()}. Источник: интерактивная главная DD-HOME.`,
          ...processingConsentFields(), ...(promo ? { promo_code: promo } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Не получилось отправить заявку. Попробуйте ещё раз или позвоните нам.");
      setMessage(data.message || "Заявка отправлена. Мы свяжемся с вами и обсудим варианты.");
      setStatus("sent");
    } catch (err) {
      setStatus("idle");
      fail(err.name === "AbortError" ? "Сервер не ответил вовремя. Позвоните нам, чтобы уточнить, получили ли мы заявку, прежде чем отправлять повторно." : err.message || "Нет связи с сервером. Проверьте подключение.");
    } finally { clearTimeout(timeout); inFlight.current = false; }
  }
  return (
    <section id="quote" className={s.quote} aria-labelledby="quote-heading">
      <div className={s.quoteIntro}>
        <p className={s.sectionEyebrow}>ДАВАЙТЕ НАЧНЁМ С ВАШИХ ПОЖЕЛАНИЙ</p>
        <h2 id="quote-heading">А какую машину<br />хочется <span>вам?</span></h2>
        <p>Марку уже выбрали? Отлично.<br />Ещё присматриваетесь? Поможем сравнить.</p>
        <ul><li>Подберём варианты под ваш бюджет</li><li>Проверим автомобиль до решения о выкупе</li><li>Посчитаем расходы до вашего города</li></ul>
        <p className={s.quoteFootnote}>Итоговую смету согласуем до покупки.<br />Оставить заявку можно без регистрации.</p>
      </div>
      <div className={s.quotePanel}>
        {status === "sent" ? <div className={s.success} role="status"><span>✓</span><h3>Первый шаг сделан.</h3><p>{message}</p><a href="/catalog">Пока можно посмотреть каталог ↗</a></div> : <form onSubmit={submit} noValidate className={s.quoteForm}>
          <div className={s.formHeading}><span>ВАША БУДУЩАЯ МАШИНА</span><span>01 / ЗНАКОМСТВО</span></div>
          <label>Что будем искать?<input value={model} onChange={(e) => setModel(e.target.value)} placeholder="Например, BMW 320Li или Changan UNI-Z" maxLength={160} /></label>
          <fieldset><legend>Бюджет вместе с доставкой</legend><div className={s.budgetOptions}>{["До 2 млн ₽", "До 3 млн ₽", "До 5 млн ₽", "Обсудим"].map((b) => <button key={b} type="button" aria-pressed={budget === b} onClick={() => setBudget(b)}>{b}</button>)}</div></fieldset>
          <div className={s.formRow}><label>Ваше имя<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={100} placeholder="Как к вам обращаться" /></label><label>Город доставки<input value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" required maxLength={100} placeholder="Например, Москва" /></label></div>
          <label>Телефон для связи<input type="tel" inputMode="tel" autoComplete="tel" value={formatRuPhoneMask(phone)} onChange={(e) => setPhone(normalizeRuPhoneDigits(e.target.value))} required placeholder="+7 (999) 123-45-67" /></label>
          {error ? <p className={s.formError} role="alert" tabIndex={-1} ref={errorBox}>{error}</p> : null}
          <div className={s.consent}><PdConsentFields pdConsent={consent} onPdConsent={setConsent} termsAccepted={terms} onTermsAccepted={setTerms} idPrefix="drive-quote" /></div>
          <button type="submit" className={s.primary} disabled={status === "sending"}>{status === "sending" ? "Отправляем заявку…" : "Получить подборку и расчёт"}<span aria-hidden="true">↗</span></button>
          <p className={s.formNote}>Это заявка на подбор. Оплачивать автомобиль сейчас не нужно.</p>
        </form>}
      </div>
    </section>
  );
}
