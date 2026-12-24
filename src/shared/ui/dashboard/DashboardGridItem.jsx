import styles from './Dashboard.module.css';

const VALID_SPANS = [2, 3, 4, 6, 8, 9, 12];

export default function DashboardGridItem({
  span = 12,
  as: Element = 'section',
  className = '',
  children,
  ...props
}) {
  if (!VALID_SPANS.includes(span)) {
    throw new RangeError(`Unsupported dashboard grid span: ${span}.`);
  }

  return (
    <Element
      className={`${styles.gridItem} ${styles[`span${span}`]} ${className}`}
      {...props}
    >
      {children}
    </Element>
  );
}
