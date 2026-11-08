import React from 'react';
import { Result, Button, Space, Typography } from 'antd';
import { ReloadOutlined, HomeOutlined } from '@ant-design/icons';

const { Paragraph, Text } = Typography;

/**
 * Robust React Error Boundary using Ant Design components.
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
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
    window.location.href = '/';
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

      const errorMessage = this.state.error?.message || 'Непредвиденное исключение во время рендеринга.';

      return (
        <div
          style={{
            padding: '32px 16px',
            minHeight: '50vh',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <Result
            status="error"
            title={this.props.title || 'Произошла непредвиденная ошибка'}
            subTitle={
              this.props.subTitle ||
              'В работе интерфейса возникла ошибка. Вы можете обновить страницу или вернуться на главную.'
            }
            extra={
              <Space wrap size="middle">
                <Button type="primary" icon={<ReloadOutlined />} onClick={this.handleReload}>
                  Перезагрузить страницу
                </Button>
                <Button icon={<HomeOutlined />} onClick={this.handleGoHome}>
                  На главную
                </Button>
                {this.props.onReset && (
                  <Button onClick={this.handleReset}>
                    Повторить попытку
                  </Button>
                )}
              </Space>
            }
          >
            <div style={{ textAlign: 'left', maxWidth: 700, margin: '0 auto' }}>
              <Paragraph>
                <Text strong style={{ fontSize: 14 }}>
                  Информация об ошибке:
                </Text>
              </Paragraph>
              <Paragraph
                code
                copyable
                style={{
                  background: 'rgba(0, 0, 0, 0.04)',
                  padding: '12px',
                  borderRadius: '6px',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontSize: 12,
                }}
              >
                {errorMessage}
              </Paragraph>
            </div>
          </Result>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
