import styles from './Skeleton.module.css';

export default function Skeleton({ width = '100%', height = '1rem', circle = false, className = '' }) {
  return <span className={`${styles.skeleton} ${circle ? styles.circle : ''} ${className}`} style={{ width, height }} aria-hidden="true" />;
}
