import { Card, EmptyState, StatusBadge } from '@shared/ui';
import styles from './Dashboard.module.css';

function isInternalHref(href) {
  return typeof href === 'string' && href.startsWith('/') && !href.startsWith('//');
}

export default function ChecklistPanel({
  title,
  description,
  items = [],
}) {
  const completedCount = items.filter((item) => item.complete).length;
  const subtitle = `${completedCount} of ${items.length} complete`;
  const cardSubtitle = description ? `${subtitle} · ${description}` : subtitle;

  return (
    <Card as="section" title={title} subtitle={cardSubtitle}>
      {items.length === 0 ? (
        <EmptyState
          title="No readiness checks yet"
          description="Compliance and readiness tasks will appear here when configured."
        />
      ) : (
        <ul className={styles.checklist} aria-label={`${title}: ${subtitle}`}>
          {items.map((item) => (
            <li className={styles.checklistItem} key={item.id || item.label}>
              <div className={styles.checklistCopy}>
                {isInternalHref(item.href)
                  ? <a className={styles.checklistLink} href={item.href}>{item.label}</a>
                  : <strong>{item.label}</strong>}
                {item.description && <p>{item.description}</p>}
              </div>
              <StatusBadge status={item.complete ? 'success' : 'warning'}>
                {item.complete ? 'Complete' : 'Pending'}
              </StatusBadge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
