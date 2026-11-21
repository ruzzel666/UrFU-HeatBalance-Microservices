import React from 'react';
import NotFoundPage from '../../pages/NotFound/NotFoundPage';

/**
 * Robust React Error Boundary using industrial Hallmark error styling.
 * Catches unhandled runtime and rendering errors in child component trees,
 * preventing total application blankouts and providing recovery actions.
 */
export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    console.error('[ErrorBoundary] Uncaught component rendering error:', error, errorInfo);
  }

  handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  };

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        if (typeof this.props.fallback === 'function') {
          return this.props.fallback({
            error: this.state.error,
            errorInfo: this.state.errorInfo,
            reset: this.handleReset,
          });
        }
        return this.props.fallback;
      }

      return (
        <NotFoundPage
          type="error"
          error={this.state.error}
          errorInfo={this.state.errorInfo}
          title={this.props.title || 'Сбой выполнения компонента интерфейса'}
          subTitle={
            this.props.subTitle ||
            'В процессе работы интерфейса возникла непредвиденная ошибка. Вы можете повторить операцию, перезагрузить страницу или вернуться на главную панель.'
          }
          onRetry={this.props.onReset ? this.handleReset : this.handleReload}
          standalone={this.props.standalone ?? false}
        />
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
