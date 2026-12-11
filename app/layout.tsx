/*
 * ROD-LAYOUT – rammen om ALLE sider
 * Hvad: Next.js lægger hver side ind som {children} her. Det, der står her, findes derfor på alle skærme.
 * Vigtigt at vide:
 * - Telefonrammen: de tre div'er (desktop → device → screen) viser appen i en 390×844 telefon på
 *   store skærme. På en rigtig telefon fylder appen bare skærmen. Se layout.module.css.
 * - CartProvider: kurven ligger HER, så den overlever, når man skifter side (se app/cart.tsx).
 * - metadata.robots: siden holdes ude af Google, så den ikke forveksles med den rigtige restaurant.
 */
import type { Metadata } from "next";
// globals.css: farver, skrifttype og nulstilling, der gælder hele appen. Importeres kun her.
import "./globals.css";
import { CartProvider } from "./cart";
import styles from "./layout.module.css";

// Standard-metadata for alle sider. Sider kan selv overskrive title (fx "Menu | Shawarma King Aarhus").
// robots: index:false = må ikke vises i Google, follow:false = søgemaskiner må ikke følge links herfra.
export const metadata: Metadata = {
  title: "Shawarma King Aarhus",
  description: "Studieprojekt om et digitalt købsflow.",
  robots: { index: false, follow: false },
};

// RootLayout: Next.js kalder den med children = den side, man er på (fx menu/page.tsx).
// Layoutet bliver stående, når man skifter side; kun children skiftes ud. Derfor forsvinder kurven ikke.
// lang="da": fortæller browser og skærmlæser, at teksten er dansk (rigtig udtale).
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="da">
      <body>
        {/* Telefonrammen: baggrund → telefon → skærmen der scroller */}
        <div className={styles.desktop}>
          <div className={styles.device}>
            <div className={styles.screen}>
              {/* Alle sider får adgang til den samme kurv */}
              <CartProvider>{children}</CartProvider>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
