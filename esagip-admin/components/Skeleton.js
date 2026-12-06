import styles from "./Skeleton.module.css";

export function TableSkeleton({ rows = 5, columns = 6 }) {
  return (
    <div className={styles.tableWrap} role="status" aria-label="Loading table data">
      <div className={styles.tableHeader}>
        {Array.from({ length: columns }, (_, i) => (
          <span key={i} className={`${styles.bone} ${styles.headerBone}`} />
        ))}
      </div>
      <div className={styles.tableBody}>
        {Array.from({ length: rows }, (_, rowIdx) => (
          <div key={rowIdx} className={styles.tableRow}>
            {Array.from({ length: columns }, (_, colIdx) => (
              <span
                key={colIdx}
                className={`${styles.bone} ${
                  colIdx === 0 ? styles.primaryBone : colIdx === columns - 1 ? styles.actionBone : styles.cellBone
                }`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function OperationCardSkeleton({ count = 3 }) {
  return (
    <div className={styles.cardList} role="status" aria-label="Loading operations">
      {Array.from({ length: count }, (_, idx) => (
        <div key={idx} className={styles.opCard}>
          <div className={styles.opTop}>
            <div className={styles.opLeft}>
              <div className={styles.badgeRow}>
                <span className={`${styles.bone} ${styles.pillBone}`} />
                <span className={`${styles.bone} ${styles.pillBoneShort}`} />
              </div>
              <span className={`${styles.bone} ${styles.titleBone}`} />
              <span className={`${styles.bone} ${styles.descBone}`} />
            </div>
            <div className={styles.slotBox}>
              <span className={`${styles.bone} ${styles.slotTextBone}`} />
              <span className={`${styles.bone} ${styles.progressBone}`} />
            </div>
          </div>
          <div className={styles.metaRow}>
            <span className={`${styles.bone} ${styles.metaBone}`} />
            <span className={`${styles.bone} ${styles.metaBoneWide}`} />
          </div>
          <div className={styles.bottomRow}>
            <div className={styles.badgeRow}>
              <span className={`${styles.bone} ${styles.pillBone}`} />
              <span className={`${styles.bone} ${styles.pillBone}`} />
            </div>
            <div className={styles.badgeRow}>
              <span className={`${styles.bone} ${styles.btnBone}`} />
              <span className={`${styles.bone} ${styles.btnBone}`} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
