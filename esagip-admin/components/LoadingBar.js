import styles from "./LoadingBar.module.css";

export default function LoadingBar({ active = false, label = "Loading…" }) {
  return (
    <div
      className={`${styles.track} ${active ? styles.active : ""}`.trim()}
      role={active ? "progressbar" : undefined}
      aria-label={active ? label : undefined}
      aria-hidden={active ? undefined : "true"}
    >
      <div className={styles.bar} />
    </div>
  );
}
