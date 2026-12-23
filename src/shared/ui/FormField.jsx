import styles from './FormField.module.css';

export default function FormField({ id, label, required, optional, hint, error, formatting, children }) {
  const describedBy = [hint ? `${id}-hint` : '', formatting ? `${id}-format` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={styles.field}>
      {label && (
        <label className={styles.label} htmlFor={id}>
          {label}
          {required && <span className={styles.required} aria-label="required"> *</span>}
          {optional && <span className={styles.optional}> (optional)</span>}
        </label>
      )}
      {children(describedBy)}
      {hint && <p id={`${id}-hint`} className={styles.hint}>{hint}</p>}
      {formatting && <p id={`${id}-format`} className={styles.formatting}>{formatting}</p>}
      {error && <p id={`${id}-error`} className={styles.error} role="alert">{error}</p>}
    </div>
  );
}
