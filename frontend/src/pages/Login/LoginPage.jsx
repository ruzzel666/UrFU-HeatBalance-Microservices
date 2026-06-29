import { useState } from 'react';
import { Form, Input, Button, Card, Typography, message } from 'antd';
import { UserOutlined, LockOutlined, FireOutlined } from '@ant-design/icons';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import './LoginPage.css';

const { Title, Text } = Typography;

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const onFinish = async (values) => {
    setLoading(true);
    try {
      const getApiBaseUrl = () => {
        if (import.meta.env.VITE_API_BASE_URL) {
          return import.meta.env.VITE_API_BASE_URL;
        }
        return `http://${window.location.hostname}:5000/api`;
      };
      const apiBaseUrl = getApiBaseUrl();
      const tokenUrl = apiBaseUrl.replace('/api', '/connect/token');

      const params = new URLSearchParams();
      params.append('grant_type', 'password');
      params.append('username', values.username);
      params.append('password', values.password);
      params.append('client_id', 'heatbalance-web');
      params.append('scope', 'openid profile email roles datasets:read datasets:write datasets:delete runs:read runs:execute reports:generate admin conveyor:calculate chamber:calculate electric:calculate drum:calculate');

      const response = await axios.post(tokenUrl, params, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      if (response.data?.access_token) {
        localStorage.setItem('auth_token', response.data.access_token);
        localStorage.setItem('username', values.username);
        message.success('Вход выполнен успешно!');
        navigate('/');
      } else {
        message.error('Не удалось получить токен авторизации.');
      }
    } catch (error) {
      console.error('Login error:', error);
      const errorDescription = error.response?.data?.error_description || 'Неверное имя пользователя или пароль';
      message.error(`Ошибка входа: ${errorDescription}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-background" />
      <Card className="login-card" bordered={false}>
        <div className="login-header">
          <div className="login-logo">
            <FireOutlined />
          </div>
          <Title level={2} className="login-title">Вход в систему</Title>
          <Text type="secondary" className="login-subtitle">
            Вход в систему расчёта тепловых балансов
          </Text>
        </div>

        <Form
          name="login"
          initialValues={{ remember: true }}
          onFinish={onFinish}
          layout="vertical"
          size="large"
        >
          <Form.Item
            name="username"
            rules={[{ required: true, message: 'Пожалуйста, введите имя пользователя!' }]}
          >
            <Input 
              prefix={<UserOutlined className="site-form-item-icon" />} 
              placeholder="Имя пользователя или Email" 
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: 'Пожалуйста, введите пароль!' }]}
          >
            <Input.Password
              prefix={<LockOutlined className="site-form-item-icon" />}
              placeholder="Пароль"
            />
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" className="login-form-button" loading={loading} block>
              Войти
            </Button>
          </Form.Item>

          <div className="login-footer">
            <Text type="secondary">Нет аккаунта? </Text>
            <Link to="/register" className="login-link">Зарегистрироваться</Link>
          </div>
        </Form>
      </Card>
    </div>
  );
}
