import styles from './Alert.module.css';

export default function Alert({ tone = 'info', title, children, role }) {
  return (
    <div className={`${styles.alert} ${styles[tone]}`} role={role || (tone === 'danger' ? 'alert' : 'status')}>
      <div>
        {title && <strong className={styles.title}>{title}</strong>}
        {children && <div className={styles.body}>{children}</div>}
      </div>
    </div>
  );
}
