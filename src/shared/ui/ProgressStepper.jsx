import styles from './ProgressStepper.module.css';
export default function ProgressStepper({ steps=[], current=0 }) {
  return <ol className={styles.steps} aria-label="Progress">{steps.map((step,index)=>{const state=index<current?'complete':index===current?'current':'upcoming';return <li key={step} className={`${styles.step} ${styles[state]}`} aria-current={state==='current'?'step':undefined}><span className={styles.marker}>{index<current?'✓':index+1}</span><span>{step}</span></li>;})}</ol>;
}
