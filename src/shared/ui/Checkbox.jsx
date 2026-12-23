import styles from './Checkbox.module.css';
export default function Checkbox({ label, className='', ...props }) {
  return <label className={`${styles.label} ${className}`}><input type="checkbox" className={styles.control} {...props}/><span>{label}</span></label>;
}
