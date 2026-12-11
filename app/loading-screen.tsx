import Image from "next/image";
import styles from "./loading.module.css";

/*
 * 10 LOADING – skærmen der vises, mens en side hentes
 * Med en label (fx "Indlæser menuen") vises teksten ved prikkerne; uden label vises kun prikkerne,
 * og skærmlæsere hører "Indlæser…" (visuallyHidden = skjult for øjet, men ikke for skærmlæseren).
 * Designvalg: den vises KUN, når en side faktisk tager tid. Vi tvinger den aldrig frem for brandets skyld.
 * role="status": skærmlæsere får besked om, at noget er i gang. Prikkerne står stille ved "reduceret bevægelse".
 */
export default function LoadingScreen({ label }: { label?: string }) {
  return (
    <div className={styles.screen}>
      <p className={styles.notice}>
        <span>Studieprojekt</span> · ingen tilknytning til Shawarma King
      </p>
      <main className={styles.content} role="status">
        <p className={styles.brand}>Shawarma King</p>
        <div className={styles.center}>
          <Image className={styles.animation} src="/kebab-original-transparent.gif" alt="" width={280} height={280} unoptimized />
          <h1>God smag er på vej</h1>
          <p className={styles.loading}>
            <span className={styles.dots} aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            {label ?? <span className={styles.visuallyHidden}>Indlæser…</span>}
          </p>
        </div>
        <span className={styles.city}>Aarhus</span>
      </main>
    </div>
  );
}
