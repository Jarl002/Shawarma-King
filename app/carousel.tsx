/*
 * KARRUSEL – galleri og anmeldelser på forsiden
 * Hvad: en vandret liste, man kan swipe i, med prikker under, der viser hvor man er.
 * Sådan virker det:
 * - Selve swipet er ren CSS (overflow-x + scroll-snap i carousel.module.css) – ingen JavaScript.
 * - JavaScript bruges kun til prikkerne: onScroll regner ud, hvilket billede der er synligt,
 *   og et tryk på en prik scroller dertil.
 * - Respekterer "reduceret bevægelse": så hopper den i stedet for at glide.
 */
"use client";

import { Children, useRef, useState, type ReactNode } from "react";
import styles from "./carousel.module.css";

// TYPE: props. ? betyder valgfri (behøver ikke gives med).
type CarouselProps = {
  label: string; // navn til skærmlæsere, fx "Billeder af maden"
  itemLabel: string; // ord for ét slide, fx "Billede" → "Billede 2 af 5"
  hint?: ReactNode; // valgfri tekst under listen, fx "Swipe for more photos"
  className?: string;
  children: ReactNode; // de slides, der står inde i <Carousel>...</Carousel>
};

const gap = 12; // afstand mellem slides i px – skal passe med gap i CSS

export function Carousel({ label, itemLabel, hint, className, children }: CarouselProps) {
  // track: pegepind til <ul>, så vi kan læse og ændre dens scroll-position.
  const track = useRef<HTMLUListElement>(null);
  // active: nummeret på det slide, man ser nu (0 = det første). Styrer hvilken prik der er fyldt.
  const [active, setActive] = useState(0);
  // Children.toArray: laver children om til en almindelig liste, så vi kan tælle og map'e dem.
  const slides = Children.toArray(children);

  // Hvor langt der er fra ét slide til det næste (bredde + afstand).
  function step(element: HTMLUListElement) {
    const first = element.firstElementChild as HTMLElement | null;
    return first ? first.offsetWidth + gap : element.clientWidth;
  }

  // Find det aktive slide ud fra scroll-positionen. Sidste slide fanges særskilt, fordi man
  // ikke altid kan scrolle helt frem til det.
  // Regnestykket: scrollLeft (hvor langt man har scrollet) ÷ step (ét slides bredde) = slide-nummer.
  // Math.min/max holder tallet mellem 0 og sidste slide.
  function updateActive() {
    const element = track.current;
    if (!element) return;
    const atEnd = element.scrollLeft >= element.scrollWidth - element.clientWidth - 2;
    const index = atEnd ? slides.length - 1 : Math.round(element.scrollLeft / step(element));
    setActive(Math.min(slides.length - 1, Math.max(0, index)));
  }

  // Tryk på en prik: scroll til det slide.
  // matchMedia tjekker brugerens indstilling for reduceret bevægelse: "auto" = hop, "smooth" = glid.
  function goTo(index: number) {
    const element = track.current;
    if (!element) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollTo({ left: index * step(element), behavior: reduceMotion ? "auto" : "smooth" });
  }

  return (
    <div className={className}>
      {/* Listen, man swiper i. onScroll kalder updateActive hver gang, der scrolles.
          Hvert slide får aria-label "Billede 2 af 5", så skærmlæsere ved, hvor de er. */}
      <ul ref={track} className={styles.track} aria-label={label} onScroll={updateActive}>
        {slides.map((slide, index) => (
          <li key={index} className={styles.slide} aria-label={`${itemLabel} ${index + 1} af ${slides.length}`}>
            {slide}
          </li>
        ))}
      </ul>
      {hint}
      {/* Prikkerne: én knap pr. slide. aria-current markerer den aktive (CSS fylder den ud).
          (_, index): vi skal kun bruge nummeret, ikke selve slidet, derfor _ */}
      <div className={styles.dots}>
        {slides.map((_, index) => (
          <button
            key={index}
            type="button"
            className={styles.dot}
            aria-label={`Vis ${itemLabel.toLowerCase()} ${index + 1}`}
            aria-current={index === active ? "true" : undefined}
            onClick={() => goTo(index)}
          />
        ))}
      </div>
    </div>
  );
}
