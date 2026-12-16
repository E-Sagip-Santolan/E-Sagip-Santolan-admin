import styles from "./Table.module.css";

export default function Table({ columns = [], rows = [], emptyMessage = "No records to display.", loading = false }) {
  return (
    <div className={`${styles.wrapper} ${loading ? styles.wrapperLoading : ""}`.trim()} aria-busy={loading || undefined}>
      <table className={styles.table}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className={column.stickyRight ? styles.stickyRightHeader : undefined}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? rows.map((row, rowIndex) => (
            <tr key={row.id ?? rowIndex}>
              {columns.map((column) => {
                const cellClasses = [
                  column.wrap ? styles.wrapCell : "",
                  column.nowrap ? styles.nowrapCell : "",
                  column.stickyRight ? styles.stickyRightCell : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <td key={column.key} className={cellClasses || undefined}>
                    {column.render ? column.render(row[column.key], row) : row[column.key]}
                  </td>
                );
              })}
            </tr>
          )) : (
            <tr><td className={styles.empty} colSpan={Math.max(columns.length, 1)}>{emptyMessage}</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
