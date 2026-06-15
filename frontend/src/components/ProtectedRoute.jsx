import { Navigate } from 'react-router-dom';

export default function ProtectedRoute({ children }) {
  const token = localStorage.getItem('auth_token');

  if (!token) {
    // Пользователь не авторизован -> перенаправляем на страницу входа
    return <Navigate to="/login" replace />;
  }

  // Авторизован -> рендерим дочерние компоненты
  return children;
}
