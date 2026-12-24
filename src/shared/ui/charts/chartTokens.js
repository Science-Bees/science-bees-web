const CHART_TOKEN_NAMES = Object.freeze({
  text: '--color-text',
  muted: '--color-text-muted',
  border: '--color-border',
  primary: '--color-primary',
  success: '--color-success-base',
  info: '--color-info-base',
  warning: '--color-warning-base',
  danger: '--color-danger-base',
});

export function getChartTokens() {
  const styles = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    Object.entries(CHART_TOKEN_NAMES).map(([name, token]) => [
      name,
      styles.getPropertyValue(token).trim(),
    ])
  );
}
