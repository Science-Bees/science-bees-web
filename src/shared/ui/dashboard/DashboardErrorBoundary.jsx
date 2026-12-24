import { Component } from 'react';
import { Alert } from '@shared/ui';
import styles from './Dashboard.module.css';

export default class DashboardErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Dashboard content failed to render.', error, errorInfo);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback) return this.props.fallback;

    return (
      <div className={styles.error}>
        <Alert tone="danger" title={this.props.title || 'Dashboard content unavailable'} role="alert">
          {this.props.message || 'This dashboard section could not be displayed. Try again later.'}
        </Alert>
      </div>
    );
  }
}
