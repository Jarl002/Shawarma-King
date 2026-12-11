/*
 * DURUM LAB – KONFIGURATOREN (brugerfladen)
 * Hvad: panelet med ingredienser, knapperne "Rul og se din durum" / "Læg i kurven" og 3D-scenen.
 * Tre trin (orderStep): "edit" = vælg fyld → "review" = durummen rulles → "confirmed" = lagt i kurven.
 * Koblingen til resten af appen (det vi byggede oven på Kebab Lab):
 * 1. Start: valgene fra produktsiden læses fra adressen (parseLabParams i menu/choices.ts).
 * 2. Oversættelse: Durum Labs ingrediens-id'er (lettuce, onion …) ↔ appens navne (Iceberg, Løg …).
 * 3. "Læg i kurven": addItem() i den fælles kurv med pris og tekst fra de samme funktioner som produktsiden.
 * Valgene i selve 3D-visningen holdes i en Zustand-store (recipe.js), som 3D-scenen også læser.
 */
"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useShallow } from "zustand/react/shallow";
import { allocate, ingredients, solidIngredients, useRecipe } from "./recipe";
import { Scene } from "./scene";
import styles from "./lab.module.css";
import { useCart } from "../cart";
import { describeChoices, dishPrice, parseLabParams } from "../menu/choices";
import { proteins } from "../menu/options";

// Oversættelse: Durum Labs ingrediens-id ↔ [type, navn i appen]. Fx lettuce → Iceberg.
// Mikkels 3D-kode bruger engelske id'er; resten af appen bruger navnene fra menu/options.ts.
// "ingredient"/"sauce" fortæller, om navnet hører til grønt-listen eller sauce-listen.
const labToMenu = {
  lettuce: ["ingredient", "Iceberg"],
  tomato: ["ingredient", "Tomat"],
  onion: ["ingredient", "Løg"],
  cabbage: ["ingredient", "Rødkål"],
  sauce: ["sauce", "Cremefraiche"],
  chili: ["sauce", "Chili"],
  garlic: ["sauce", "Hvidløg"],
};
// shownInLab: de app-navne, der HAR en 3D-model (Iceberg, Tomat, Løg …).
// Object.values tager værdierne ([type, navn]); [, name] springer typen over og tager navnet. Set = hurtigt opslag.
const shownInLab = new Set(Object.values(labToMenu).map(([, name]) => name));

// Små ikoner tegnet som SVG-stier (ingen billedfiler).
const paths = {
  lab: "M12 2 21 7v10l-9 5-9-5V7z M12 7l4 2.5v5L12 17l-4-2.5v-5z M12 2v5m9 10-5-2.5M3 17l5-2.5",
  meat: "M7 5c4-3 10-2 12 1s2 6-1 9-6 7-11 5-5-6-3-9c1-1 1-4 3-6z M8 10c2 2 4 2 7-1m-8 6c2 2 5 1 7-1",
  leaf: "M5 19C1 12 7 5 20 4c0 12-6 19-14 16m-3 2 12-12M9 16v-5m3 2h5",
  tomato: "M12 7C7 3 3 8 3 13a9 8 0 0 0 18 0c0-5-4-10-9-6z m0 0V3m0 4 4-2m-4 2-4-2",
  onion: "M12 3c-1 5-8 6-8 12a8 7 0 1 0 16 0c0-6-7-7-8-12zm0 5c-1 3-4 4-4 7s2 5 4 5 4-2 4-5-3-4-4-7z",
  cabbage: "M3 13c0-5 4-9 9-9s9 4 9 9-4 7-9 7-9-2-9-7zm9 7V8m0 8C9 12 7 11 4 11m8 5c3-4 5-5 8-5",
  sauce: "M12 3c3 5 7 8 7 12a7 7 0 1 1-14 0c0-4 4-7 7-12z M8 16c0 2 1 3 3 3",
  orbit: "M20 8a8 8 0 1 0 0 8m0-12v4h-4 M12 10v4m-2-2h4",
  top: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5 M9 9h6v6H9z",
  reset: "M3 12a9 9 0 1 1 3 7M3 5v7h7",
  mouse: "M8 3h8a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm4 0v7",
  plus: "M6 12h12m-6-6v12",
  check: "m5 12 4 4 10-9",
  arrow: "M5 12h14m-6-6 6 6-6 6",
};

// Icon: tegner et af ikonerne ovenfor. <Icon name="leaf" /> slår stien op i paths.
// stroke="currentColor" = ikonet får samme farve som teksten omkring det.
function Icon({ name, size = 20 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

// Læser brugerens indstilling for "reduceret bevægelse", så 3D-animationerne kan slås fra.
// useSyncExternalStore holder værdien opdateret, hvis indstillingen ændres.
const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotion(callback) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

export default function Configurator({ product, drinks }) {
  // Valgene fra produktsiden, læst fra adressen (?protein=…&fyld=…).
  const searchParams = useSearchParams();
  // start: valgene fra adressen, oversat af parseLabParams (choices.ts).
  // useMemo: regnes kun ud igen, hvis adressen ændrer sig – ikke ved hver tegning.
  const start = useMemo(() => parseLabParams(new URLSearchParams(searchParams.toString())), [searchParams]);
  // Den fælles kurv – samme som produktsiden bruger.
  const { addItem } = useCart();
  // Læser fra Zustand-storen (recipe.js). Hver linje henter ét felt: valgte ingredienser,
  // ekstra kød, og funktionerne til at slå til/fra og rydde.
  const selected = useRecipe((state) => state.selected);
  const extraMeat = useRecipe((state) => state.extraMeat);
  const toggleExtraMeat = useRecipe((state) => state.toggleExtraMeat);
  const toggle = useRecipe((state) => state.toggle);
  const clear = useRecipe((state) => state.clear);
  // stage: pegepind til 3D-området, så vi kan scrolle op til det.
  const stage = useRef(null);
  // orderStep: hvilket af de tre trin vi er på: "edit" → "review" → "confirmed".
  const [orderStep, setOrderStep] = useState("edit");
  // reviewReady: true når rulle-animationen er færdig (så "Læg i kurven" kan trykkes).
  const [reviewReady, setReviewReady] = useState(false);
  // Afledt af orderStep: rolled = durummen er rullet (review eller confirmed). confirmed = lagt i kurven.
  const rolled = orderStep !== "edit";
  const confirmed = orderStep === "confirmed";
  // Kamera: orbit = drejer selv rundt. view = set skråt ("perspective") eller ovenfra ("top").
  const [orbit, setOrbit] = useState(false);
  const [view, setView] = useState({ mode: "perspective" });
  const isTopView = view.mode === "top";
  // reduced: true hvis brugeren har slået "reduceret bevægelse" til. Sidste argument (() => false) bruges på serveren.
  const reduced = useSyncExternalStore(subscribeMotion, () => window.matchMedia(motionQuery).matches, () => false);
  // De valgte FASTE ingredienser (ikke saucer), fx ["meat", "lettuce"]. Bruges til fordelingen i 3D.
  // useShallow: komponenten tegnes kun igen, hvis listens indhold faktisk ændrer sig.
  const selectedSolids = useRecipe(useShallow(({ selected }) =>
    solidIngredients.filter(({ id }) => selected.includes(id)).map(({ id }) => id)
  ));
  // portions: hvor meget plads hver ingrediens får i durummen (allocate i recipe.js).
  const portions = useMemo(() => allocate(selectedSolids, extraMeat), [selectedSolids, extraMeat]);

  // Ved start: sæt 3D-valgene ud fra produktsiden (eller standard-durummen, hvis siden åbnes direkte).
  // Trin: fromMenu = app-navnene (fx ["Iceberg", "Tomat"]) → labIds = 3D-id'erne (["lettuce", "tomato"])
  // ved at finde dem i labToMenu → useRecipe.setState skriver dem direkte i storen.
  // Protein bliver til "meat" i 3D (der er kun én kødmodel). [start] = kør igen, hvis adressen ændrer sig.
  useEffect(() => {
    const fromMenu = start.hasParams
      ? [...start.ingredients, ...start.sauces]
      : ["Iceberg", "Løg", "Tomat", "Rødkål", "Cremefraiche"];
    const labIds = Object.entries(labToMenu).filter(([, [, name]]) => fromMenu.includes(name)).map(([id]) => id);
    useRecipe.setState({
      selected: [...(start.protein ? ["meat"] : []), ...labIds],
      extraMeat: start.protein ? start.extraProtein : false,
    });
  }, [start]);

  // Proteinet: vælges i panelet under "Shawarma" (3D viser bare "kød").
  // Starter på proteinet fra adressen (hvis man kom fra produktsiden), ellers Kylling.
  const [protein, setProtein] = useState(start.protein ?? "Kylling");
  // Sodavanden fra adressen godtages kun, hvis den findes i menuen fra Supabase.
  const startDrink = drinks.includes(start.comboDrink) ? start.comboDrink : null;
  // "Med pommes og sodavand": til/fra og hvilken sodavand. Starter som på produktsiden, ellers fra.
  const [withCombo, setWithCombo] = useState(startDrink !== null);
  const [drinkName, setDrinkName] = useState(startDrink ?? drinks[0] ?? null);
  // comboDrink er navnet på sodavanden, når kontakten er slået til – ellers null (samme format som produktsiden).
  const comboDrink = withCombo ? drinkName : null;
  // Jalapeños og Dressing har ingen 3D-model. Valgte man dem på produktsiden, følger de med uændret.
  const keptFromMenu = [...start.ingredients, ...start.sauces].filter((name) => !shownInLab.has(name));
  // Det endelige valg i samme format som produktsiden (DishChoices i menu/choices.ts).
  // Oversættelsen den modsatte vej: 3D-id'erne i selected → app-navne via labToMenu,
  // delt op i grønt ("ingredient") og saucer ("sauce"), plus Jalapeños/Dressing fra produktsiden.
  const dish = {
    protein: selected.includes("meat") ? protein : null,
    ingredients: [
      ...Object.entries(labToMenu).filter(([id, [kind]]) => kind === "ingredient" && selected.includes(id)).map(([, [, name]]) => name),
      ...keptFromMenu.filter((name) => name === "Jalapeños"),
    ],
    sauces: [
      ...Object.entries(labToMenu).filter(([id, [kind]]) => kind === "sauce" && selected.includes(id)).map(([, [, name]]) => name),
      ...keptFromMenu.filter((name) => name === "Dressing"),
    ],
    extraProtein: selected.includes("meat") && extraMeat,
    comboDrink,
  };
  // Prisen: grundprisen fra Supabase (product.price) + tilvalg, regnet med samme funktion som produktsiden.
  const unitPrice = dishPrice(product.price, dish);
  const lineTotal = unitPrice * start.quantity;

  // "Læg i kurven": samme kurv, pris og tekst som fra produktsiden – derefter vises "i kurven"-panelet.
  function addToCart() {
    addItem({ productId: product.id, name: product.name, choices: describeChoices(dish), unitPrice, quantity: start.quantity });
    showOrderStep("confirmed");
  }

  // changeView: skift kameravinkel og stop auto-rotation.
  function changeView(mode) {
    setOrbit(false);
    setView({ mode });
  }

  // showOrderStep: skift trin. Ved "review" nulstilles reviewReady, så knappen venter på rulle-animationen.
  function showOrderStep(step) {
    setOrderStep(step);
    if (step === "review") setReviewReady(false);
    changeView("perspective");
    // Hele appen er i telefonformat, så 3D-scenen står altid over panelet – scroll op til den.
    stage.current?.scrollIntoView({ block: "start", behavior: reduced ? "instant" : "smooth" });
  }

  return (
    <main className={styles.lab}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <div className={styles.logo}><Icon name="lab" size={27} /></div>
          <div><strong>DURUM<span>LAB</span></strong><small>SHAWARMA KING</small></div>
        </div>
        <Link className={styles.back} href="/menu" aria-label="Tilbage til menuen">←</Link>
      </header>

      <div className={styles.workspace}>
        {/* 3D-OMRÅDET: Scene (scene.js) tegner durummen. Den får valgene, fordelingen og kameraet som props.
            onRollComplete={setReviewReady}: scenen siger til, når rulle-animationen er færdig. */}
        <section ref={stage} className={confirmed ? `${styles.stage} ${styles.servedStage}` : styles.stage} aria-labelledby="title">
          <div className={styles.grid} aria-hidden="true" />
          <div className={styles.canvas}>
            <Scene rolled={rolled} confirmed={confirmed} onRollComplete={setReviewReady}
              selected={selected} portions={portions} orbit={orbit} view={view} reduced={reduced} />
          </div>
          <div className={styles.intro}>
            <h1 id="title">Din durum</h1>
            <p aria-live="polite">{confirmed ? "Værsgo." : rolled
              ? "Se din rullede durum, og læg den i kurven."
              : "Vælg dit fyld, og se din durum tage form."}</p>
          </div>
          <div className={styles.stageMarks} aria-hidden="true"><i /><i /><i /><i /></div>
          <div className={styles.stageFooter}>
            <span className={styles.hint}><Icon name="mouse" size={17} /> Træk for at rotere · Rul for at zoome</span>
            <div className={styles.camera} aria-label="Kamera">
              <button type="button" aria-pressed={orbit && !reduced} disabled={reduced} onClick={() => {
                if (!orbit && isTopView) setView({ mode: "perspective" });
                setOrbit(!orbit);
              }}><Icon name="orbit" size={17} /> <span>Auto</span></button>
              <button type="button" onClick={() => changeView(isTopView ? "perspective" : "top")}>
                <Icon name="top" size={17} /> <span>{isTopView ? "Tilbage til 3D" : "Ovenfra"}</span>
              </button>
              <button type="button" aria-label="Nulstil kamera" title="Nulstil kamera"
                onClick={() => changeView("perspective")}><Icon name="reset" size={17} /></button>
            </div>
          </div>
        </section>

        {/* PANELET: confirmed ? ("i kurven"-panelet) : (ingrediens-panelet) */}
        {confirmed ? (
          <aside className={`${styles.panel} ${styles.handoff}`} aria-labelledby="order-status" role="status">
            <div className={styles.handoffMark}><Icon name="check" size={27} /></div>
            <h2 id="order-status">Din durum ligger <strong>i kurven</strong></h2>
            <p className={styles.handoffSummary}>{start.quantity} × {product.name} · {describeChoices(dish).join(" · ")}</p>
            <Link className={styles.order} href="/kurv">
              Gå til kurven <Icon name="arrow" size={19} />
            </Link>
            <button type="button" className={styles.orderSecondary} onClick={() => {
              clear();
              showOrderStep("edit");
            }}>
              Lav en ny durum <Icon name="reset" size={17} />
            </button>
          </aside>
        ) : (
          <aside className={styles.panel} data-review={rolled} aria-labelledby="ingredients-title">
            <div className={styles.panelHeader}>
              <h2 id="ingredients-title">Ingredienser</h2>
            </div>
            {/* Én knap pr. ingrediens. disabled={rolled}: man kan ikke ændre fyld, mens durummen er rullet.
                toggle(id) slår ingrediensen til/fra i storen. Under kødet står knappen "Ekstra kød".
                Fragment: samler to knapper uden ekstra HTML-element. */}
            <fieldset className={styles.ingredients} disabled={rolled} aria-label="Vælg fyld">
              {ingredients.map(({ id, name, detail, color, icon }) => {
                const active = selected.includes(id);
                return (
                  <Fragment key={id}>
                    <button type="button" aria-pressed={active} aria-label={name}
                      className={styles.ingredient} style={{ "--ingredient": color }} onClick={() => toggle(id)}>
                      <span className={styles.ingredientIcon}><Icon name={icon} size={22} /></span>
                      <span className={styles.ingredientName}><strong>{name}</strong><small>{id === "meat" ? protein : detail}</small></span>
                      <span className={styles.toggle}><Icon name={active ? "check" : "plus"} size={15} /></span>
                    </button>
                    {id === "meat" && (
                      <button type="button" aria-pressed={extraMeat} className={styles.extraMeat} onClick={toggleExtraMeat}>
                        <Icon name={extraMeat ? "check" : "plus"} size={15} /> Ekstra kød
                      </button>
                    )}
                    {/* Vælg protein: vises kun, når kødet er valgt. Én knap pr. protein fra menu/options.ts.
                        role="radiogroup"/"radio" + aria-checked: skærmlæsere hører, at kun ét kan vælges. */}
                    {id === "meat" && selected.includes("meat") && (
                      <div className={styles.proteins} role="radiogroup" aria-label="Vælg protein">
                        {proteins.map((item) => (
                          <button key={item} type="button" role="radio" aria-checked={protein === item}
                            className={styles.protein} onClick={() => setProtein(item)}>
                            {item}
                          </button>
                        ))}
                      </div>
                    )}
                  </Fragment>
                );
              })}
              {/* Pommes og sodavand: kontakt (role="switch") + valg af sodavand, når den er slået til.
                  Står inde i fieldset'et, så den også låses, mens durummen er rullet. +80 kr. via dishPrice. */}
              {drinks.length > 0 && (
                <div className={styles.combo}>
                  <button type="button" role="switch" aria-checked={withCombo} className={styles.extraMeat}
                    onClick={() => setWithCombo(!withCombo)}>
                    <Icon name={withCombo ? "check" : "plus"} size={15} /> Med pommes og sodavand · +80 kr.
                  </button>
                  {withCombo && (
                    <div className={styles.drinks} role="radiogroup" aria-label="Vælg sodavand">
                      {drinks.map((name) => (
                        <button key={name} type="button" role="radio" aria-checked={drinkName === name}
                          className={styles.protein} onClick={() => setDrinkName(name)}>
                          {name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </fieldset>
            <div className={styles.selectionFooter}>
              <span aria-live="polite">{selected.length} af {ingredients.length} valgt</span>
              {orderStep === "review" ? (
                <button type="button" onClick={() => showOrderStep("edit")}>Redigér fyld</button>
              ) : (
                <button type="button" onClick={clear} disabled={!selected.length}>Ryd fyld</button>
              )}
            </div>
            {/* Hovedknappen skifter efter trin:
                "review" → "Læg i kurven" (slået fra, indtil animationen er færdig).
                "edit"   → "Rul og se din durum" (slået fra, hvis intet fast fyld er valgt). */}
            {orderStep === "review" && (
              <button type="button" className={styles.order} disabled={!reviewReady}
                onClick={addToCart}>
                {reviewReady ? `Læg i kurven · ${lineTotal} kr.` : "Ruller din durum…"} <Icon name="check" size={19} />
              </button>
            )}
            {!rolled && (
              <button type="button" className={styles.order} disabled={!selectedSolids.length}
                onClick={() => showOrderStep("review")}>
                Rul og se din durum <Icon name="arrow" size={19} />
              </button>
            )}
          </aside>
        )}
      </div>
    </main>
  );
}
