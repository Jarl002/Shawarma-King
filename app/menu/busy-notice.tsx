/*
 * 09 TRAVLT / PAUSE
 * Hvad: vises i stedet for menuen og kassen, når restauranten har sat bestilling på pause.
 * Hvordan den slås til: kolonnen "paused" i tabellen restaurant_status i Supabase sættes til true.
 * Det tjekkes af isOrderingPaused() i data.ts, som menu/page.tsx og kasse/page.tsx kalder.
 * Designvalg: vi viser ingen ventetid, vi ikke kender ("Vi viser ingen tid, vi ikke kender."),
 * og "Forudbestil" er gråtonet, fordi funktionen ikke findes endnu.
 */
import Image from "next/image";
import Link from "next/link";
import styles from "./busy.module.css";

// BusyNotice: kun visning, ingen state og ingen klik. Derfor er det en server-komponent (ingen "use client").
export default function BusyNotice() {
  return (
    <div className={styles.busy}>
      {/* Billede øverst. alt="" fordi det er pynt. */}
      <Image className={styles.hero} src="/travlt-hero.webp" alt="" width={700} height={280} sizes="(max-width: 460px) calc(100vw - 40px), 420px" />
      <h1 className={styles.title}>
        Vi har travlt
        <br />
        ved grillen
      </h1>
      <p className={styles.text}>
        Lige nu tager vi ikke imod nye bestillinger.
        <br />
        Du kan forudbestille til senere.
      </p>
      {/* Statusboksen. role="status": skærmlæsere læser den op som en besked. "!" er pynt (aria-hidden). */}
      <div className={styles.paused} role="status">
        <span className={styles.icon} aria-hidden="true">!</span>
        <span>
          <strong>Bestilling sat på pause</strong>
          <span>Vi viser ingen tid, vi ikke kender.</span>
        </span>
      </div>
      {/* disabled + aria-describedby: skærmlæsere hører også, HVORFOR knappen ikke virker */}
      <button className={styles.primary} type="button" disabled aria-describedby="forudbestil-snart">
        Forudbestil til senere
      </button>
      <p id="forudbestil-snart" className={styles.soon}>Forudbestilling kommer snart.</p>
      <Link className={styles.secondary} href="/">Til forsiden</Link>
    </div>
  );
}
