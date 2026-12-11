import styles from "./study-notice.module.css";

// Krav fra opgaven: gør det tydeligt, at det er et studieprojekt uden tilknytning til den rigtige Shawarma King.
// Bruges på forsiden; de andre skærme har den samme tekst direkte i deres topbar.
export function StudyNotice({ className }: { className?: string }) {
  return (
    <p className={className ? `${styles.notice} ${className}` : styles.notice} lang="da">
      Studieprojekt · ingen tilknytning til Shawarma King
    </p>
  );
}
