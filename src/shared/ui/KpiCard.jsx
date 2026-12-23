import styles from './KpiCard.module.css';
import Skeleton from './Skeleton.jsx';

export default function KpiCard({ label, value, delta, status = 'neutral', loading = false }) {
  return (
    <article className={styles.card}>
      <p className={styles.label}>{label}</p>
      {loading ? <Skeleton width="8rem" height="2rem" /> : <p className={styles.value}>{value}</p>}
      {delta && <p className={`${styles.delta} ${styles[status]}`}>{delta}</p>}
    </article>
  );
}
