/*
 * 07 NOTIFIKATION – en simuleret låseskærm med push-besked
 * Hvad: dækker skærmen og viser "Din bestilling er klar ved disken". Tryk på beskeden → 08.
 * Tilgængelighed:
 * - role="dialog" + aria-modal: skærmlæsere ved, at det er et lag oven på siden.
 * - Fokus flyttes til beskeden, når den vises (useEffect + useRef), så tastatur-brugere står rigtigt.
 * - Esc eller tryk udenfor lukker den.
 * - Animationen (glider ned) er slået fra ved "reduceret bevægelse" i lock-screen.module.css.
 */
"use client";

import Image from "next/image";
import Link from "next/link";
// useRef: en "pegepind" til et rigtigt HTML-element, så vi kan kalde .focus() på det.
import { useEffect, useRef } from "react";
import styles from "./lock-screen.module.css";

// TYPE: props fra order-status.tsx.
type LockScreenProps = {
  now: number; // klokken nu (ms), vises som det store ur
  orderNumber: number;
  pickupBy: string; // "hent inden"-tid som tekst, fx "23:20"
  onClose: () => void; // funktionen, der lukker låseskærmen
};

// Danske navne på ugedag og måned, fx "torsdag" og "december".
const weekday = new Intl.DateTimeFormat("da-DK", { weekday: "long" });
const month = new Intl.DateTimeFormat("da-DK", { month: "long" });

// clock(): formaterer et tidspunkt som "HH:MM". Bruges også på ventetiden og "Din mad er klar".
// "export" gør, at andre filer kan importere den. padStart sætter 0 foran: 9 → "09".
export function clock(time: number) {
  const date = new Date(time);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export default function LockScreen({ now, orderNumber, pickupBy, onClose }: LockScreenProps) {
  // notification peger på linket med beskeden (sættes med ref={notification} nedenfor).
  const notification = useRef<HTMLAnchorElement>(null);
  const date = new Date(now);

  // Når låseskærmen vises: flyt fokus til beskeden, og lyt efter Esc. Oprydning fjerner lytteren igen.
  // addEventListener("keydown", ...) kører onKey ved hvert tastetryk; er det Escape, lukkes skærmen.
  // [onClose] = kør igen, hvis onClose skifter (derfor er den lavet med useCallback i order-status).
  useEffect(() => {
    notification.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={styles.lock} role="dialog" aria-modal="true" aria-label="Notifikation: din bestilling er klar">
      {/* Baggrundsbilledet (som en telefons låseskærm). Pynt, så alt="". */}
      <Image className={styles.background} src="/lockscreen.webp" alt="" fill sizes="460px" />
      {/* Usynlig knap bag beskeden, der fylder hele skærmen: tryk udenfor = luk */}
      <button className={styles.dismiss} type="button" onClick={onClose} aria-label="Luk og gå tilbage til ventetiden" />

      {/* Ur og dato som på en låseskærm. aria-hidden: pynt, skærmlæsere springer over. */}
      <p className={styles.time} aria-hidden="true">{clock(now)}</p>
      <p className={styles.date} aria-hidden="true">
        {weekday.format(date)} {date.getDate()}. {month.format(date)}
      </p>

      {/* Selve notifikationen: et link til /bestilling-klar. ref={notification} kobler den til useRef ovenfor. */}
      <Link ref={notification} className={styles.notification} href="/bestilling-klar">
        <span className={styles.icon} aria-hidden="true">SK</span>
        <span className={styles.app}>Shawarma King</span>
        <span className={styles.when}>nu</span>
        <strong className={styles.title}>Din bestilling er klar ved disken</strong>
        <span className={styles.details}>Vis #{orderNumber} · Immervad 1E · hent inden {pickupBy}</span>
      </Link>
    </div>
  );
}
