import styles from "./Button.module.css";

export default function Button({
  children,
  variant = "primary",
  size = "medium",
  className = "",
  leadingIcon,
  loading = false,
  disabled = false,
  ...props
}) {
  const isDisabled = Boolean(disabled || loading);
  const classes = [
    styles.button,
    styles[variant],
    styles[size],
    loading ? styles.loading : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      className={classes}
      type="button"
      disabled={isDisabled}
      aria-busy={loading ? "true" : undefined}
      {...props}
    >
      {loading ? (
        <span className={styles.spinner} aria-hidden="true" />
      ) : (
        leadingIcon && <span className={styles.leadingIcon}>{leadingIcon}</span>
      )}
      {children}
    </button>
  );
}
