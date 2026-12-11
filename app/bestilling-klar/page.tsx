/*
 * 08 DIN MAD ER KLAR – /bestilling-klar
 * Hvad: rammen om siden. Indholdet er i ready-order.tsx, fordi det læser bestillingen fra kurven.
 */
import type { Metadata } from "next";
import ReadyOrder from "./ready-order";

export const metadata: Metadata = { title: "Din mad er klar | Shawarma King" };

// ReadyPage: page.tsx er en server-komponent, men kan godt vise en klient-komponent (ReadyOrder).
// Filen findes, så siden kan have sin egen titel (metadata), som kun server-komponenter må sætte.
export default function ReadyPage() {
  return <ReadyOrder />;
}
