import { useState } from 'react';
import { Form, Input, Button, Card, Typography, message } from 'antd';
import { UserOutlined, MailOutlined, LockOutlined, FireOutlined } from '@ant-design/icons';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import './RegisterPage.css';

const { Title, Text } = Typography;

export default function RegisterPage() {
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
      const registerUrl = `${apiBaseUrl}/auth/register`;

      const response = await axios.post(registerUrl, {
        username: values.username,
        email: values.email,
        password: values.password
      });

      if (response.status === 200) {
        message.success('Регистрация завершена успешно! Пожалуйста, войдите в систему.');
        navigate('/login');
      }
    } catch (error) {
      console.error('Registration error:', error);
      const errorMsg = error.response?.data?.error || 'Не удалось зарегистрироваться';
      message.error(`Ошибка регистрации: ${errorMsg}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-container">
      <div className="register-background" />
      <Card className="register-card" bordered={false}>
        <div className="register-header">
          <div className="register-logo">
            <FireOutlined />
          </div>
          <Title level={2} className="register-title">Регистрация</Title>
          <Text type="secondary" className="register-subtitle">
            Создайте аккаунт для расчета тепловых балансов
          </Text>
        </div>

        <Form
          name="register"
          onFinish={onFinish}
          layout="vertical"
          size="large"
        >
          <Form.Item
            name="username"
            rules={[
              { required: true, message: 'Пожалуйста, введите имя пользователя!' },
              { min: 3, message: 'Имя пользователя должно состоять минимум из 3 символов!' }
            ]}
          >
            <Input 
              prefix={<UserOutlined />} 
              placeholder="Имя пользователя" 
            />
          </Form.Item>

          <Form.Item
            name="email"
            rules={[
              { type: 'email', message: 'Введите корректный E-mail!' }
            ]}
          >
            <Input 
              prefix={<MailOutlined />} 
              placeholder="E-mail (необязательно)" 
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[
              { required: true, message: 'Пожалуйста, введите пароль!' },
              { min: 6, message: 'Пароль должен быть не менее 6 символов!' }
            ]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="Пароль"
            />
          </Form.Item>

          <Form.Item
            name="confirm"
            dependencies={['password']}
            hasFeedback
            rules={[
              { required: true, message: 'Пожалуйста, подтвердите ваш пароль!' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Пароли не совпадают!'));
                },
              }),
            ]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="Подтвердите пароль"
            />
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" className="register-form-button" loading={loading} block>
              Зарегистрироваться
            </Button>
          </Form.Item>

          <div className="register-footer">
            <Text type="secondary">Уже есть аккаунт? </Text>
            <Link to="/login" className="register-link">Войти</Link>
          </div>
        </Form>
      </Card>
    </div>
  );
}
