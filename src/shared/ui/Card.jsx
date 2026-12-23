import styles from './Card.module.css';

export default function Card({ title, subtitle, actions, footer, variant = 'default', className = '', children, as: Element = 'section', ...props }) {
  return (
    <Element className={`${styles.card} ${styles[variant]} ${className}`} {...props}>
      {(title || subtitle || actions) && (
        <header className={styles.header}>
          <div>
            {title && <h2 className={styles.title}>{title}</h2>}
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          </div>
          {actions && <div className={styles.actions}>{actions}</div>}
        </header>
      )}
      <div className={styles.body}>{children}</div>
      {footer && <footer className={styles.footer}>{footer}</footer>}
    </Element>
  );
}
