/*
 * KASSE-FORMULAREN (05 Til kassen)
 * Hvad: afhentning, tidspunkt, navn og telefon, prisoversigt og "Bestil".
 * Vigtigt at vide:
 * - Bestillingen er simuleret: navn og telefon sendes ingen steder hen og gemmes ikke.
 *   "required" gør bare, at formularen opfører sig som en rigtig kasse.
 * - Afhentningstiderne regnes ud fra det rigtige klokkeslæt, ikke de faste tider fra Figma.
 * - Beløb regnes i øre (heltal), fordi kommatal i JavaScript kan give afrundingsfejl (0,1 + 0,2 ≠ 0,3).
 */

// "use client" betyder, at komponenten kører i browseren. Det skal den, fordi den
// bruger useState (valgt tidspunkt), useCart (kurven) og reagerer på klik på "Bestil".
"use client";

// Link: Next.js' udgave af <a>. Skifter side uden at genindlæse hele appen.
import Link from "next/link";
// useRouter: giver os router.push(), så vi kan skifte side fra kode (efter "Bestil").
import { useRouter } from "next/navigation";
// useState: Reacts måde at huske en værdi, der kan ændre sig (her: valgt afhentningstid).
import { useState } from "react";
// useCart: vores egen hook fra app/cart.tsx, der giver adgang til den fælles kurv.
import { useCart } from "../cart";
// styles: klassenavnene fra checkout.module.css. De gælder kun i denne fil (CSS Modules).
import styles from "./checkout.module.css";

// En liste (array) med de faste gebyrer. Hvert gebyr er et objekt med navn og beløb.
// Beløbene står i øre: 500 øre = 5 kr., 1035 øre = 10,35 kr.
// Listen bruges to steder: til at lægge gebyrerne sammen og til at vise dem i prisoversigten.
const fees = [
  { name: "Bærepose", amountInOre: 500 },
  { name: "Servicegebyr", amountInOre: 1035 },
];

// Intl.NumberFormat er indbygget i JavaScript og formaterer tal som penge.
// "da-DK" = dansk format (komma som decimaltegn), "DKK" = danske kroner,
// "narrowSymbol" = skriv "kr." i stedet for "DKK". Fx 12535 øre → "125,35 kr."
// Den laves én gang her uden for komponenten, så den ikke bygges forfra ved hver tegning.
const currency = new Intl.NumberFormat("da-DK", {
  style: "currency",
  currency: "DKK",
  currencyDisplay: "narrowSymbol",
});

// price(): tager et beløb i øre, dividerer med 100 for at få kroner,
// og formaterer det med currency. price(1035) → "10,35 kr."
function price(amountInOre: number) {
  return currency.format(amountInOre / 100);
}

// clock(): laver et Date-objekt om til teksten "TT:MM".
// getHours()/getMinutes() giver tal som 9 og 5. String(...) gør dem til tekst,
// og padStart(2, "0") sætter et 0 foran, hvis der kun er ét ciffer: 9:5 → "09:05".
function clock(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

// pickupSlots(): regner de tre afhentningstider ud fra "nu".
// "Hurtigst" er ca. 15 minutter fra nu; de to næste valg er hele kvarterer mindst
// 10 minutter senere (samme mønster som i Figma: 22:50, 23:00, 23:15).
// Tid regnes i millisekunder: 60_000 ms = 1 minut (understregen er bare for læsbarhed).
function pickupSlots(now: Date) {
  // fastest: nu + 15 minutter.
  const fastest = new Date(now.getTime() + 15 * 60_000);
  // next: starter 10 minutter efter "hurtigst"...
  const next = new Date(fastest.getTime() + 10 * 60_000);
  // ...nulstiller sekunder og millisekunder...
  next.setSeconds(0, 0);
  // ...og runder minutterne op til nærmeste kvarter (Math.ceil = rund op): 52 → 60, 07 → 15.
  next.setMinutes(Math.ceil(next.getMinutes() / 15) * 15);
  // later: et kvarter efter next.
  const later = new Date(next.getTime() + 15 * 60_000);
  // minutesUntil(): hvor mange minutter er der fra nu til et tidspunkt? Bruges til ventetiden.
  const minutesUntil = (date: Date) => Math.round((date.getTime() - now.getTime()) / 60_000);

  // Returnerer en liste med tre valg. label = teksten på knappen,
  // minutes = hvor mange minutter til maden er klar (sendes videre til ventetidssiden).
  return [
    { label: `Hurtigst · ca. ${clock(fastest)}`, minutes: 15 },
    { label: clock(next), minutes: minutesUntil(next) },
    { label: clock(later), minutes: minutesUntil(later) },
  ];
}

// Selve komponenten. "export default" betyder, at kasse/page.tsx kan importere og vise den.
export default function CheckoutForm() {
  // Henter det, vi skal bruge, ud af kurven (destructuring: tager felterne ud af objektet):
  // items = varerne, count = antal varer, total = varepris i kr., cutlery/note = fra kurvsiden,
  // placeOrder = funktionen, der gemmer bestillingen og tømmer kurven.
  const { items, count, total, cutlery, note, placeOrder } = useCart();
  // router bruges til at skifte til /ventetid, når man trykker "Bestil".
  const router = useRouter();
  // Tidspunktet låses, når siden åbner, så tiderne ikke hopper rundt, mens man udfylder.
  // useState(() => new Date()) kører kun første gang; der er ingen setter, så det ændres aldrig.
  const [now] = useState(() => new Date());
  // De tre afhentningstider ud fra det låste "nu".
  const slots = pickupSlots(now);
  // minutes = det valgte tidspunkt (i minutter). Starter på det første valg, "Hurtigst".
  // setMinutes kaldes, når man vælger en anden radioknap.
  const [minutes, setMinutes] = useState(slots[0].minutes);

  // Tom tilstand: er kurven tom, viser vi et kort tilbage til menuen i stedet for formularen.
  // "return" her stopper funktionen, så resten nedenunder ikke vises.
  if (items.length === 0) {
    return (
      <Link className={styles.emptyCard} href="/menu">
        <strong>Din kurv er tom</strong>
        <span>Tryk her for at vælge mad fra menuen</span>
      </Link>
    );
  }

  // Den samlede pris i øre:
  // total * 100 = varerne i øre (kurvens priser er i hele kroner, derfor × 100).
  // fees.reduce(...) lægger gebyrerne sammen: starter på 0 og lægger hvert gebyr til → 1535.
  // Regn i hele øre, så gebyret på 10,35 kr. kan lægges præcist til varebeløbet.
  const totalInOre = total * 100 + fees.reduce((sum, fee) => sum + fee.amountInOre, 0);

  // Alt herfra er JSX: HTML-lignende kode, som React laver om til rigtig HTML.
  // {} inde i JSX betyder "indsæt en JavaScript-værdi her".
  return (
    // <form>: når man trykker på en knap med type="submit", kører onSubmit.
    // Browseren tjekker først "required"-felterne, så man ikke kan bestille uden navn og telefon.
    <form
      className={styles.form}
      onSubmit={(event) => {
        // preventDefault(): stopper browserens normale opførsel (at genindlæse siden
        // og sende formularen til en server). Vi vil selv bestemme, hvad der sker.
        event.preventDefault();
        placeOrder("Afhentning", minutes, totalInOre); // gem bestillingen og tøm kurven (cart.tsx)
        router.push("/ventetid"); // skift side uden at genindlæse, så kurvens state bevares
      }}
    >
      {/* Vælgeren øverst: Afhentning/Levering.
          Levering findes ikke endnu, så den vises som "snart" og kan ikke vælges.
          role="group" + aria-label: fortæller skærmlæsere, at de to hører sammen og hvad de handler om.
          aria-current: den valgte. aria-disabled: kan ikke vælges. */}
      <div className={styles.segment} role="group" aria-label="Hvordan vil du have din mad?">
        <span className={styles.segmentActive} aria-current="true">Afhentning</span>
        <span className={styles.segmentSoon} aria-disabled="true">Levering · snart</span>
      </div>

      {/* Tidspunkt: fieldset + legend samler radioknapperne under ét spørgsmål,
          så en skærmlæser læser "Hvornår henter du?" op sammen med hvert valg. */}
      <fieldset className={styles.group}>
        <legend>Hvornår henter du?</legend>
        <div className={styles.times}>
          {/* slots.map(): laver én radioknap for hvert af de tre tidspunkter.
              key: React skal bruge en unik nøgle for hvert element i en liste.
              checked: knappen er valgt, hvis dens minutter er lig det valgte (minutes).
              onChange: når man vælger knappen, gemmes dens minutter med setMinutes. */}
          {slots.map((slot) => (
            <label key={slot.label} className={styles.time}>
              <input type="radio" name="pickupTime" checked={minutes === slot.minutes} onChange={() => setMinutes(slot.minutes)} />
              <span>{slot.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* Navn og telefon. <label> rundt om feltet kobler teksten til feltet (klik på teksten = fokus i feltet).
          autoComplete: telefonen kan udfylde navn/nummer automatisk.
          type="tel": viser tal-tastaturet på mobil. required: skal udfyldes før man kan bestille. */}
      <fieldset className={styles.group}>
        <legend>Hvem henter?</legend>
        <div className={styles.fields}>
          <label className={styles.field}>
            <span>Navn</span>
            <input name="name" autoComplete="name" placeholder="Skriv dit navn" required />
          </label>
          <label className={styles.field}>
            <span>Telefon</span>
            <input name="phone" type="tel" autoComplete="tel" placeholder="Skriv dit telefonnummer" required />
          </label>
        </div>
        <p className={styles.small}>Vi kontakter dig kun, hvis der er noget med din bestilling.</p>
      </fieldset>

      {/* Prisoversigten.
          dl/dt/dd: en beskrivelsesliste – den semantisk rigtige måde at vise "navn: beløb".
          dt = navnet (fx "Bærepose"), dd = beløbet. */}
      <dl className={styles.summary} aria-label="Prisoversigt">
        {/* Første linje: antal varer (link tilbage til kurven) og varernes pris.
            count === 1 ? "vare" : "varer" = hvis 1, skriv "vare", ellers "varer". */}
        <div>
          <dt><Link href="/kurv">{count} {count === 1 ? "vare" : "varer"}</Link></dt>
          <dd>{price(total * 100)}</dd>
        </div>
        {/* En linje for hvert gebyr i listen øverst i filen. */}
        {fees.map((fee) => (
          <div key={fee.name}>
            <dt>{fee.name}</dt>
            <dd>{price(fee.amountInOre)}</dd>
          </div>
        ))}
        {/* Sidste linje: den samlede pris. */}
        <div className={styles.total}>
          <dt>I alt</dt>
          <dd>{price(totalInOre)}</dd>
        </div>
      </dl>

      {/* Viser bestik og besked, som man valgte på kurvsiden.
          cutlery ? A : B = hvis bestik er valgt, vis A, ellers B.
          note || "Ingen besked" = vis beskeden, eller "Ingen besked" hvis den er tom. */}
      <div className={styles.extras}>
        <p>{cutlery ? "Bestik er lagt i posen" : "Intet bestik valgt"}</p>
        <p>
          <Link href="/kurv">Besked: {note || "Ingen besked"}</Link>
        </p>
      </div>

      {/* "Bestil"-knappen. type="submit" betyder, at et klik sender formularen,
          dvs. kører onSubmit øverst i <form>. Prisen står på selve knappen. */}
      <div className={styles.actions}>
        <button className={styles.order} type="submit">
          <span>Bestil</span>
          <span>{price(totalInOre)}</span>
        </button>
      </div>
    </form>
  );
}
