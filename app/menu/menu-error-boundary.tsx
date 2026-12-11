/*
 * FEJLTILSTAND – vises hvis data ikke kan hentes fra Supabase
 * Hvad: en "error boundary". Kaster en komponent inde i den en fejl (fx getCatalog), vises
 * MenuErrorFallback i stedet for at hele siden går i stykker.
 * Hvorfor catchError fra next/error: det er Next.js 16's måde at lave en error boundary som en
 * almindelig komponent med en titel-prop. retry() prøver at hente data igen uden at genindlæse siden.
 * Bruges på: menu, produktside, kurv og Durum Lab.
 */
"use client";

import { catchError, type ErrorInfo } from "next/error";
import styles from "./menu.module.css";

// MenuErrorFallback: det, der vises ved en fejl.
// Første argument er de props, vi selv giver (title, fx "Menuen kunne ikke hentes").
// Andet argument kommer fra Next.js (ErrorInfo) og indeholder retry().
// "Prøv igen" kalder retry(), som tegner indholdet igen og dermed prøver at hente data på ny.
function MenuErrorFallback({ title }: { title: string }, { retry }: ErrorInfo) {
  return (
    // role="alert" gør, at skærmlæsere læser fejlen op med det samme
    <div className={styles.error} role="alert">
      <h2>{title}</h2>
      <p>Det er os, ikke dig. Tjek din forbindelse, og prøv igen om et øjeblik.</p>
      <button type="button" onClick={() => retry()}>
        Prøv igen
      </button>
    </div>
  );
}

// catchError(...) laver MenuErrorFallback om til en error boundary-komponent.
// Brug: <MenuErrorBoundary title="...">indhold der kan fejle</MenuErrorBoundary>
export default catchError(MenuErrorFallback);
