/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom';
import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotFoundPage from '../pages/NotFound/NotFoundPage';
import ErrorBoundary from '../components/ErrorBoundary';

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();

  if (typeof window !== 'undefined') {
    window.matchMedia =
      window.matchMedia ||
      function () {
        return {
          matches: false,
          addListener: function () {},
          removeListener: function () {},
          addEventListener: function () {},
          removeEventListener: function () {},
          dispatchEvent: function () {
            return true;
          },
        };
      };
  }
});

describe('NotFound & System Error Page Component', () => {
  it('renders default 404 mode with Hallmark engineering badges and titles', () => {
    render(
      <MemoryRouter initialEntries={['/some/unknown/route']}>
        <NotFoundPage />
      </MemoryRouter>
    );

    // Kicker and status badge
    expect(screen.getByText(/Инженерная диагностика/i)).toBeInTheDocument();
    expect(screen.getByText('HTTP 404')).toBeInTheDocument();
    expect(screen.getByText('[ERR_ROUTE_NOT_FOUND]')).toBeInTheDocument();

    // Main title
    expect(screen.getByText('Маршрут не существует или узел отключён')).toBeInTheDocument();

    // Node indicator
    expect(screen.getByText(/УЗЕЛ: \[ \/some\/unknown\/route \]/i)).toBeInTheDocument();

    // Action buttons
    expect(screen.getByRole('button', { name: /На главную панель/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Вернуться назад/i })).toBeInTheDocument();

    // Quick links
    expect(screen.getByText('Шахтная печь')).toBeInTheDocument();
    expect(screen.getByText('Конвейерная печь')).toBeInTheDocument();
    expect(screen.getByText('Электропечь')).toBeInTheDocument();
    expect(screen.getByText('Барабанное сушило')).toBeInTheDocument();
  });

  it('allows interactive switching between 404, Offline, 503, and Crash modes', () => {
    render(
      <MemoryRouter initialEntries={['/test']}>
        <NotFoundPage />
      </MemoryRouter>
    );

    // Initial 404 mode
    expect(screen.getByText('HTTP 404')).toBeInTheDocument();

    // Switch to Offline mode
    const offlineBtn = screen.getByRole('button', { name: 'Офлайн' });
    fireEvent.click(offlineBtn);

    expect(screen.getByText('OFFLINE')).toBeInTheDocument();
    expect(screen.getByText('[NET_DISCONNECTED]')).toBeInTheDocument();
    expect(screen.getByText('Обрыв связи с промышленной сетью')).toBeInTheDocument();

    // Switch to 503 Server Error mode
    const serverBtn = screen.getByRole('button', { name: '503' });
    fireEvent.click(serverBtn);

    expect(screen.getByText('HTTP 503')).toBeInTheDocument();
    expect(screen.getByText('[SRV_UNAVAILABLE]')).toBeInTheDocument();
    expect(screen.getByText('Серверный кластер временно недоступен')).toBeInTheDocument();

    // Switch to Crash mode
    const crashBtn = screen.getByRole('button', { name: 'Сбой' });
    fireEvent.click(crashBtn);

    expect(screen.getByText('ERR_CRASH')).toBeInTheDocument();
    expect(screen.getByText('[SYS_COMPONENT_FAULT]')).toBeInTheDocument();
    expect(screen.getByText('Сбой выполнения компонента интерфейса')).toBeInTheDocument();
  });

  it('renders standalone navigation header and footer when standalone prop is true', () => {
    render(
      <MemoryRouter initialEntries={['/404']}>
        <NotFoundPage standalone />
      </MemoryRouter>
    );

    expect(screen.getByText('ТеплоБаланс · Инженерный комплекс')).toBeInTheDocument();
    expect(
      screen.getByText(/Программный комплекс расчёта тепловых балансов/i)
    ).toBeInTheDocument();
  });

  it('expands telemetry and diagnostics panel on click', () => {
    render(
      <MemoryRouter initialEntries={['/chamber-furnace/missing-id']}>
        <NotFoundPage />
      </MemoryRouter>
    );

    const diagnosticsHeader = screen.getByText('Телеметрия и техническая диагностика узла');
    expect(diagnosticsHeader).toBeInTheDocument();

    // Click to toggle open
    fireEvent.click(diagnosticsHeader);

    expect(screen.getByText(/Текущий маршрут \(Path\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Шлюз микросервисов \(API\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Сетевой статус \(Browser Online\)/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Тест доступности API/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Скопировать диагностику/i })).toBeInTheDocument();
  });

  it('gracefully renders without React Router context (resilient fallback)', () => {
    // Render completely outside MemoryRouter / BrowserRouter
    render(<NotFoundPage type="503" />);

    expect(screen.getByText('HTTP 503')).toBeInTheDocument();
    expect(screen.getByText('Серверный кластер временно недоступен')).toBeInTheDocument();
  });

  it('integrates seamlessly with ErrorBoundary to catch and render component crashes', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    function BrokenComponent() {
      throw new Error('Simulation: Sensor Telemetry Buffer Overflow');
    }

    render(
      <MemoryRouter>
        <ErrorBoundary>
          <BrokenComponent />
        </ErrorBoundary>
      </MemoryRouter>
    );

    expect(screen.getByText('ERR_CRASH')).toBeInTheDocument();
    expect(screen.getByText('[SYS_COMPONENT_FAULT]')).toBeInTheDocument();
    expect(screen.getByText('Сбой выполнения компонента интерфейса')).toBeInTheDocument();

    consoleErrorSpy.mockRestore();
  });
});
