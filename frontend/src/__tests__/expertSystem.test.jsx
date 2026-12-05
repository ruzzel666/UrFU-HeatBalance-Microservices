/**
 * @vitest-environment jsdom
 */
import '@testing-library/jest-dom';
import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ExpertSystemPage from '../pages/ExpertSystem/ExpertSystemPage';
import * as expertApi from '../api/expertApi';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../api/expertApi', () => ({
  getExpertMetadata: vi.fn(),
  getExpertExample: vi.fn(),
  evaluateExpert: vi.fn(),
  createConsultation: vi.fn(),
  getConsultations: vi.fn(),
  getConsultationById: vi.fn(),
  deleteConsultation: vi.fn(),
}));

const MOCK_METADATA = {
  furnaceTypes: [
    {
      furnaceKey: 'chamber',
      title: 'Камерная печь',
      subtitle: 'Садочные периодические (профили 100–105)',
      calculationType: 2,
      calculatorRoute: '/chamber-furnace',
      energyCarriers: ['Природный газ', 'Электрообогрев'],
    },
    {
      furnaceKey: 'conveyor',
      title: 'Конвейерная печь',
      subtitle: 'Проходные непрерывные (профили 106–111)',
      calculationType: 1,
      calculatorRoute: '/conveyor-furnace',
      energyCarriers: ['Природный газ'],
    },
  ],
  questions: [
    {
      id: 6,
      nodeCode: '11',
      level: 2,
      furnaceKey: 'chamber',
      node2Filter: '11',
      questionText: 'Применяется ли рециркуляция отходящих газов?',
      options: ['Да', 'Нет'],
    },
    {
      id: 14,
      nodeCode: '51-52',
      level: 3,
      furnaceKey: 'chamber',
      node2Filter: '11',
      questionText: 'Имеется ли выносная топка смешения?',
      options: ['Да', 'Нет'],
    },
  ],
  tareAndLiningOptions: ['Тяжёлая тара/тележка + кирпичная кладка', 'Бестарная сушка (насыпью/на поду)'],
  feedstockStateOptions: ['Цеховая температура (0..25 °C)', 'Мёрзлое сырьё (< 0 °C, +Q_лед)'],
};

const MOCK_EXAMPLE = {
  inputs: {
    unitName: 'СБК-Рециркул',
    furnaceKey: 'chamber',
    energyCarrier: 'Природный газ',
    level2Answer: 'Да',
    level3Answer: 'Да',
    tareAndLining: 'Тяжёлая тара/тележка + кирпичная кладка',
    feedstockState: 'Цеховая температура (0..25 °C)',
    w1Start: 8,
    w2End: 2,
    t2Exhaust: 230,
    alpha: 1.15,
    deltaAlpha: 0.3,
    materialTempStart: 15,
  },
  result: {
    unitName: 'СБК-Рециркул',
    furnaceKey: 'chamber',
    furnaceTypeName: 'Камерная печь',
    calculationType: 2,
    calculatorRoute: '/chamber-furnace',
    resolvedProfileCode: 101,
    resolvedProfileName: 'Профиль 101: Камерная газовая с выносной топкой и рециркуляцией',
    node1Code: '10',
    node2Code: '11',
    node3Code: '52',
    level4NodeCode: '131',
    level5NodeCode: '141',
    graphRouteText: 'Узел 0 → Узел 10 → Узел 11 → Узел 52 → Профиль 101 → Узел 999',
    synthesizedIncomingEquation: 'Q_прих = Q_х.т + Q_ф.т + Q_в + Q_рец + Q_м.вх',
    synthesizedOutgoingEquation: 'Q_расх = Q1 + Q2 + Q3 + Q5топ + Q5р.п + Q6',
    efficiencyFormula: "η' = Q1' / ∑Q' * 100%",
    physicalJustification: 'Эталонная схема ТИМ УрФУ',
    verificationStatus: 'OK',
    verificationSummary: 'Соответствует технологическим нормам',
    verificationChecks: [
      { ruleCode: 'D01', nodeCode: '900', status: 'OK', message: 'Норма', observedValue: 'W1=8%, W2=2%' },
    ],
    articleMatrix: [
      { code: 'Q1', sortOrder: 6, indexLabel: 'Q1', category: 'Расход (полезн.)', nameAndPhysics: 'Полезный расход', isIncluded: true, statusLabel: 'ВКЛЮЧЕНА В РАСЧЁТ', ruleReason: 'P20' },
    ],
    inferenceTrace: [
      { step: 1, fromNode: '0', toNode: '10', title: 'Уровень 0', answerValue: 'Камерная печь', ruleCode: 'P01', justification: 'Тест' },
    ],
    catalogMatches: [
      { code: 'A04', brandName: 'СБК-Камера-Рециркул-02', furnaceTypeName: 'Камерная печь', capacityTph: 1.25, workingTempC: 425, profileCodesCsv: '|101|104|', matchStatus: 'RECOMMENDED', matchStatusLabel: 'РЕКОМЕНДОВАН (Профиль 101)', expertVerdict: 'Совпадает' },
    ],
    activeEdgeCodes: ['F01', 'F05', 'F14', 'F26'],
    explanation: {
      whyIncludedUseful: 'Включено по P20',
      whyIncludedIncoming: 'Топливо P22',
    },
    calculatorPrefill: {
      route: '/chamber-furnace',
      calculationType: 2,
      name: 'СБК-Рециркул',
      comment: 'Профиль 101',
      initialValues: { initialMoisture: 8, finalMoisture: 2, recirculateTemp: 230 },
    },
  },
};

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ExpertSystemPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('ExpertSystemPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.ResizeObserver =
      globalThis.ResizeObserver ||
      class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    window.matchMedia =
      window.matchMedia ||
      (() => ({
        matches: false,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => true,
      }));
    expertApi.getExpertMetadata.mockResolvedValue(MOCK_METADATA);
    expertApi.getExpertExample.mockResolvedValue(MOCK_EXAMPLE);
    expertApi.getConsultations.mockResolvedValue([]);
  });

  it('renders 7-step wizard, loads benchmark Profile 101, and navigates to calculator with prefill', async () => {
    renderPage();

    expect(await screen.findByText(/Шаг 1 \(Уровень 0\): Идентификация и класс сушильного агрегата/i)).toBeInTheDocument();

    const exampleBtn = screen.getByRole('button', { name: /Загрузить пример \(Профиль 101\)/i });
    fireEvent.click(exampleBtn);

    await waitFor(() => {
      expect(screen.getByText(/Профиль 101: Камерная газовая/i)).toBeInTheDocument();
    });

    // Switch to SVG Goal Tree tab and verify SVG rendered
    fireEvent.click(screen.getByText(/Дерево целей \(SVG\)/i));
    expect(await screen.findByLabelText('Дерево целей экспертной системы')).toBeInTheDocument();

    // Navigate to calculator
    const calcBtn = screen.getByRole('button', { name: /Перейти к расчёту/i });
    fireEvent.click(calcBtn);

    expect(mockNavigate).toHaveBeenCalledWith(
      '/chamber-furnace',
      expect.objectContaining({
        state: expect.objectContaining({
          initialValues: expect.objectContaining({ initialMoisture: 8, finalMoisture: 2, recirculateTemp: 230 }),
          expertProfile: expect.objectContaining({ code: 101 }),
        }),
      })
    );
  }, 15000);
});
