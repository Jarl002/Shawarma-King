/*
 * KURVEN SOM BRUGEREN SER DEN (klient-del af /kurv)
 * Hvad: varelinjer med +/−, bestik, besked til køkkenet, "Passer godt til" og "Til kassen".
 * Data: varerne kommer fra useCart() (browserens hukommelse); billeder og forslag som props fra serveren.
 * Tilstande: tom kurv viser et kort, der fører tilbage til menuen, og "Til kassen" er slået fra.
 */
"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { itemKey, useCart } from "../cart";
import type { Product } from "../menu/data";
import styles from "./cart.module.css";

// TYPE: de props, kurv/page.tsx (serveren) sender med.
// images: et opslag fra produkt-id til billede, fx { "durum-rulle": "/menu/durum.webp" }.
// Record<string, ...> = et objekt med tekst-nøgler. suggestions: retterne under "Passer godt til".
type CartViewProps = {
  images: Record<string, string | null>;
  suggestions: Product[];
};

export default function CartView({ images, suggestions }: CartViewProps) {
  // Alt fra kurven, som siden bruger til at vise og ændre den.
  const { items, total, addItem, changeQuantity, cutlery, setCutlery, note, setNote } = useCart();
  // Er beskedfeltet foldet ud? Starter lukket.
  const [writingNote, setWritingNote] = useState(false);
  // empty: true, hvis der ikke er noget i kurven. Bruges flere steder nedenfor.
  const empty = items.length === 0;

  return (
    <>
      <div className={styles.list}>
        {/* empty ? (tomt kort) : (listen af varer) */}
        {empty ? (
          // Tom tilstand: forklar og giv en vej videre i stedet for en tom side
          <Link className={`${styles.card} ${styles.emptyCard}`} href="/menu">
            <strong>Din kurv er tom</strong>
            <span>Tryk her for at vælge mad fra menuen</span>
          </Link>
        ) : (
          <ul className={styles.lines}>
            {/* Én <li> pr. vare i kurven. */}
            {items.map((item) => {
              const key = itemKey(item); // unik nøgle, så React kan holde styr på linjerne
              // Fx "Durum rulle, Kylling, Iceberg" – bruges i aria-label på +/−,
              // så en skærmlæser siger "Tilføj én Durum rulle, Kylling..." i stedet for bare "plus".
              const label = [item.name, ...item.choices].join(", ");
              // Billedet slås op ud fra produkt-id i images fra serveren.
              const image = images[item.productId];

              return (
                // data-image: et attribut, CSS bruger til at lave layoutet om, når der ikke er et billede.
                <li key={key} className={`${styles.card} ${styles.line}`} data-image={Boolean(image)}>
                  {image && (
                    <div className={styles.lineImage}>
                      <Image src={image} alt="" width={70} height={70} />
                    </div>
                  )}
                  <div className={styles.lineInfo}>
                    <h2>{item.name}</h2>
                    {/* Valgene sat sammen med " · " imellem, fx "Kylling · Iceberg · uden løg". */}
                    {item.choices.length > 0 && <p>{item.choices.join(" · ")}</p>}
                  </div>
                  {/* Linjens pris = stykpris × antal. */}
                  <strong className={styles.linePrice}>{item.unitPrice * item.quantity} kr.</strong>
                  {/* +/− for linjen. −1 / +1 sendes til changeQuantity i cart.tsx. */}
                  <Stepper
                    className={styles.lineStepper}
                    quantity={item.quantity}
                    label={label}
                    onRemove={() => changeQuantity(key, -1)}
                    onAdd={() => changeQuantity(key, 1)}
                  />
                </li>
              );
            })}
          </ul>
        )}

        {/* Bestik: en til/fra-knap. Valget gemmes i kurven og følger med bestillingen.
            !cutlery vender værdien. Teksten og ikonet (✓ eller +) skifter efter valget. */}
        <button className={`${styles.card} ${styles.option}`} type="button" aria-pressed={cutlery} onClick={() => setCutlery(!cutlery)}>
          <span className={styles.optionText}>
            <strong>Bestik</strong>
            <span>{cutlery ? "Bestik er lagt i posen" : "Intet bestik valgt"}</span>
          </span>
          <span className={styles.optionAction} aria-hidden="true">{cutlery ? "✓" : "+"}</span>
        </button>

        {/* Besked til køkkenet: feltet foldes ud ved tryk (aria-expanded) og er højst 200 tegn */}
        <div className={`${styles.card} ${styles.noteCard}`}>
          {/* Knappen åbner/lukker feltet. Teksten til højre: "Luk" hvis åben, "Ret" hvis der er en besked, ellers "Skriv". */}
          <button className={styles.option} type="button" aria-expanded={writingNote} onClick={() => setWritingNote(!writingNote)}>
            <span className={styles.optionText}>
              <strong>Besked til køkkenet</strong>
              <span className={styles.noteStatus}>{note || "Ingen besked"}</span>
            </span>
            <span className={styles.optionActionText}>{writingNote ? "Luk" : note ? "Ret" : "Skriv"}</span>
          </button>
          {/* Feltet vises kun, når det er foldet ud.
              Et "kontrolleret felt": value kommer fra kurven, og hvert tastetryk (onChange) gemmer teksten i kurven.
              autoFocus: markøren står i feltet med det samme. visuallyHidden: label kun til skærmlæsere. */}
          {writingNote && (
            <label className={styles.noteField}>
              <span className={styles.visuallyHidden}>Besked til køkkenet</span>
              <textarea
                value={note}
                maxLength={200}
                rows={3}
                placeholder="Fx ekstra stærk, ingen løg i den ene"
                onChange={(event) => setNote(event.target.value)}
                autoFocus
              />
            </label>
          )}
        </div>

        {/* "Passer godt til": vises kun, hvis serveren har sendt forslag med.
            aria-labelledby kobler sektionen til overskriften, så skærmlæsere kan navngive den. */}
        {suggestions.length > 0 && (
          <section aria-labelledby="passer-godt-til">
            <h2 id="passer-godt-til" className={styles.suggestionsTitle}>Passer godt til</h2>
            <div className={styles.suggestions}>
              {suggestions.map((product) => {
                // Ligger forslaget allerede i kurven? Så viser stepperen det rigtige antal.
                // Vi leder efter en linje med samme produkt og ingen valg (forslag har aldrig valg).
                const line = items.find((item) => item.productId === product.id && item.choices.length === 0);
                // line?.quantity ?? 0 = antallet, hvis linjen findes, ellers 0.
                const quantity = line?.quantity ?? 0;

                return (
                  <div key={product.id} className={styles.suggestion}>
                    <div className={styles.suggestionImage}>
                      {product.image && <Image src={product.image} alt="" width={312} height={152} />}
                    </div>
                    <h3>{product.name}</h3>
                    <p>{product.price} kr. / stk.</p>
                    {/* −: kun hvis linjen findes (line && ...). +: læg én i kurven uden valg. */}
                    <Stepper
                      className={styles.suggestionStepper}
                      quantity={quantity}
                      label={product.name}
                      onRemove={() => line && changeQuantity(itemKey(line), -1)}
                      onAdd={() => addItem({ productId: product.id, name: product.name, choices: [], unitPrice: product.price, quantity: 1 })}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Klæbrig bund med total. Tom kurv = "Til kassen" er en ikke-klikbar span med aria-disabled.
          aria-live: skærmlæsere får besked, når totalen ændrer sig. */}
      <div className={styles.checkout}>
        <p className={styles.total} aria-live="polite">
          <span>I alt</span>
          <strong>{total} kr.</strong>
        </p>
        <p className={styles.vat}>Priser inkl. moms</p>
        {empty ? (
          <span className={styles.checkoutButton} aria-disabled="true">Til kassen</span>
        ) : (
          <Link className={styles.checkoutButton} href="/kasse">Til kassen</Link>
        )}
      </div>
    </>
  );
}

// TYPE: de props, Stepper skal have.
// onRemove/onAdd: () => void = en funktion uden argumenter, der ikke returnerer noget.
type StepperProps = {
  className: string;
  quantity: number;
  label: string;
  onRemove: () => void;
  onAdd: () => void;
};

// Stepper: genbrugt +/− komponent til både varelinjer og forslag. aria-label siger HVAD der tælles.
// Den ved ikke selv noget om kurven: den får tallet og to funktioner udefra (props) og kalder dem ved klik.
// − er slået fra ved 0, så man ikke kan gå under 0.
function Stepper({ className, quantity, label, onRemove, onAdd }: StepperProps) {
  return (
    <div className={`${styles.stepper} ${className}`} role="group" aria-label={`Antal for ${label}`}>
      <button type="button" onClick={onRemove} disabled={quantity === 0} aria-label={`Fjern én ${label}`}>−</button>
      <output>{quantity}</output>
      <button type="button" className={styles.plus} onClick={onAdd} aria-label={`Tilføj én ${label}`}>+</button>
    </div>
  );
}
