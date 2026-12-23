import styles from './Textarea.module.css';
export default function Textarea({ invalid=false, className='', ...props }) {
  return <textarea className={`${styles.control} ${invalid ? styles.invalid : ''} ${className}`} aria-invalid={invalid || undefined} {...props}/>;
}
