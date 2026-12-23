import { useEffect } from 'react';
import styles from './Toast.module.css';

const TONE_CLASSES = {
  success: styles.success,
  error: styles.danger,
  danger: styles.danger,
  info: styles.info,
};

export default function Toast({
  message,
  tone = 'info',
  duration = 5000,
  onDismiss,
}) {
  useEffect(() => {
    if (!message || !onDismiss || duration <= 0) return undefined;
    const timeoutId = window.setTimeout(onDismiss, duration);
    return () => window.clearTimeout(timeoutId);
  }, [duration, message, onDismiss]);

  if (!message) return null;

  const isError = tone === 'error' || tone === 'danger';
  return (
    <div
      className={`${styles.toast} ${TONE_CLASSES[tone] || styles.info}`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
    >
      <span className={styles.message}>{message}</span>
      {onDismiss && (
        <button
          type="button"
          className={styles.dismiss}
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
