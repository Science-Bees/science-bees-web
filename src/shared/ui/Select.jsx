import styles from './Input.module.css';
export default function Select({ invalid=false, className='', children, ...props }) {
  return <select className={`${styles.control} ${invalid ? styles.invalid : ''} ${className}`} aria-invalid={invalid || undefined} {...props}>{children}</select>;
}
