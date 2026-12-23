import styles from './StatusBadge.module.css';

export default function StatusBadge({ status = 'neutral', children, icon }) {
  return (
    <span className={`${styles.badge} ${styles[status] || styles.neutral}`}>
      {icon && <span aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}
