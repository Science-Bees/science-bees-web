import { Alert, Card, StatusBadge } from '@shared/ui';
import { formatZar } from '@shared/config';
import styles from './Dashboard.module.css';

const TONE_CLASSES = {
  gold: styles.toneGold,
  green: styles.toneGreen,
  purple: styles.tonePurple,
};

function defaultFormat(value) {
  return formatZar(value);
}

export default function TargetProgressCard({
  title,
  description,
  current,
  target,
  formatValue = defaultFormat,
  tone = 'purple',
  thresholds = [],
}) {
  if (!Number.isFinite(current) || !Number.isFinite(target) || current < 0 || target <= 0) {
    return (
      <Alert tone="danger" title="Target progress is unavailable" role="alert">
        This target requires a non-negative current value and a positive target.
      </Alert>
    );
  }

  const percentage = Math.min(100, Math.round((current / target) * 100));
  const toneClass = TONE_CLASSES[tone] || TONE_CLASSES.purple;
  const badgeStatus = percentage >= 100 ? 'success' : 'neutral';

  return (
    <Card as="section" title={title} subtitle={description}>
      <div className={styles.targetMetrics}>
        <span className={styles.targetValue}>{formatValue(current)}</span>
        <span className={`${styles.targetBadge} ${toneClass}`}>
          {percentage}% of target
        </span>
      </div>
      <div
        className={styles.progressTrack}
        role="progressbar"
        aria-label={`${title} progress`}
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={Math.min(current, target)}
        aria-valuetext={`${formatValue(current)} of ${formatValue(target)}, ${percentage}%`}
      >
        <span
          className={`${styles.progressFill} ${toneClass}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <p className={styles.targetCaption}>
        {formatValue(current)} of {formatValue(target)} target
      </p>
      {thresholds.length > 0 && (
        <div className={styles.thresholds} aria-label="Target thresholds">
          {thresholds.map((threshold) => {
            const reached = current >= threshold.value;
            return (
              <div
                className={`${styles.threshold} ${reached ? styles.thresholdReached : ''}`}
                key={`${threshold.value}-${threshold.label}`}
              >
                <span>{threshold.label}</span>
                <StatusBadge status={reached ? badgeStatus : 'warning'}>
                  {reached ? 'Reached' : 'Not reached'}
                </StatusBadge>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
