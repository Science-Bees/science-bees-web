import { useEffect, useRef } from 'react';
import styles from './Modal.module.css';
export default function Modal({
  open = false,
  title,
  onClose,
  children,
  footer,
  labelledBy = 'modal-title',
  describedBy,
}) {
  const dialogRef=useRef(null);
  useEffect(()=>{if(!open)return;const previous=document.activeElement;const onKey=(event)=>{if(event.key==='Escape')onClose?.();};document.addEventListener('keydown',onKey);dialogRef.current?.focus();return()=>{document.removeEventListener('keydown',onKey);previous?.focus?.();};},[open,onClose]);
  if(!open)return null;
  return <div className={styles.backdrop} role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)onClose?.();}}><div ref={dialogRef} className={styles.modal} role="dialog" aria-modal="true" aria-labelledby={labelledBy} aria-describedby={describedBy} tabIndex="-1"><header className={styles.header}><h2 id={labelledBy}>{title}</h2></header><div className={styles.body}>{children}</div>{footer&&<footer className={styles.footer}>{footer}</footer>}</div></div>;
}
