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

// Durum Lab ingredient ids ↔ the names used on the product page and in the cart.
const labToMenu = {
  lettuce: ["ingredient", "Iceberg"],
  tomato: ["ingredient", "Tomat"],
  onion: ["ingredient", "Løg"],
  cabbage: ["ingredient", "Rødkål"],
  sauce: ["sauce", "Cremefraiche"],
  chili: ["sauce", "Chili"],
  garlic: ["sauce", "Hvidløg"],
};
const shownInLab = new Set(Object.values(labToMenu).map(([, name]) => name));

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

function Icon({ name, size = 20 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotion(callback) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

export default function Configurator({ product, drinks }) {
  const searchParams = useSearchParams();
  const start = useMemo(() => parseLabParams(new URLSearchParams(searchParams.toString())), [searchParams]);
  const { addItem } = useCart();
  const selected = useRecipe((state) => state.selected);
  const extraMeat = useRecipe((state) => state.extraMeat);
  const toggleExtraMeat = useRecipe((state) => state.toggleExtraMeat);
  const toggle = useRecipe((state) => state.toggle);
  const clear = useRecipe((state) => state.clear);
  const stage = useRef(null);
  const [orderStep, setOrderStep] = useState("edit");
  const [reviewReady, setReviewReady] = useState(false);
  const rolled = orderStep !== "edit";
  const confirmed = orderStep === "confirmed";
  const [orbit, setOrbit] = useState(false);
  const [view, setView] = useState({ mode: "perspective" });
  const isTopView = view.mode === "top";
  const reduced = useSyncExternalStore(subscribeMotion, () => window.matchMedia(motionQuery).matches, () => false);
  const selectedSolids = useRecipe(useShallow(({ selected }) =>
    solidIngredients.filter(({ id }) => selected.includes(id)).map(({ id }) => id)
  ));
  const portions = useMemo(() => allocate(selectedSolids, extraMeat), [selectedSolids, extraMeat]);

  // Start from the choices made on the product page (or the standard durum when opened directly).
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

  const protein = start.protein ?? "Kylling";
  const comboDrink = drinks.includes(start.comboDrink) ? start.comboDrink : null;
  // Jalapeños and Dressing have no 3D model; they are kept as chosen on the product page.
  const keptFromMenu = [...start.ingredients, ...start.sauces].filter((name) => !shownInLab.has(name));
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
  const unitPrice = dishPrice(product.price, dish);
  const lineTotal = unitPrice * start.quantity;

  function addToCart() {
    addItem({ productId: product.id, name: product.name, choices: describeChoices(dish), unitPrice, quantity: start.quantity });
    showOrderStep("confirmed");
  }

  function changeView(mode) {
    setOrbit(false);
    setView({ mode });
  }

  function showOrderStep(step) {
    setOrderStep(step);
    if (step === "review") setReviewReady(false);
    changeView("perspective");
    // The whole app is phone-sized, so the 3D stage is always above the panel.
    stage.current?.scrollIntoView({ block: "start", behavior: reduced ? "instant" : "smooth" });
  }

  return (
    <main className={styles.lab}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <div className={styles.logo}><Icon name="lab" size={27} /></div>
          <div><strong>DURUM<span>LAB</span></strong><small>SHAWARMA KING</small></div>
        </div>
        <Link className={styles.back} href="/menu/durum-rulle" aria-label="Tilbage til Durum rulle">←</Link>
      </header>

      <div className={styles.workspace}>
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
                  </Fragment>
                );
              })}
            </fieldset>
            <div className={styles.selectionFooter}>
              <span aria-live="polite">{selected.length} af {ingredients.length} valgt</span>
              {orderStep === "review" ? (
                <button type="button" onClick={() => showOrderStep("edit")}>Redigér fyld</button>
              ) : (
                <button type="button" onClick={clear} disabled={!selected.length}>Ryd fyld</button>
              )}
            </div>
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
