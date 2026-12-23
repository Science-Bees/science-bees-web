import styles from './PageHeader.module.css';

export default function PageHeader({ eyebrow, title, titleId, titleAs: Title = 'h1', description, backLink, actions }) {
  return (
    <header className={styles.header}>
      <div className={styles.copy}>
        {backLink}
        {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
        <Title className={styles.title} id={titleId}>{title}</Title>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  );
}
