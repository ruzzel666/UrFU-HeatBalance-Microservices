import * as XLSX from 'xlsx';

/**
 * Экспорт результатов экспертной консультации в многолистовую книгу Excel (.xlsx).
 */
export function exportExpertConsultationToExcel(result, inputs) {
  if (!result) return;

  const wb = XLSX.utils.book_new();

  // Лист 1: Заключение
  const summaryRows = [
    ['ЭКСПЕРТНАЯ СИСТЕМА ТЕПЛОВОГО БАЛАНСА СУШИЛЬНЫХ ПЕЧЕЙ (heatbalance.ru)'],
    [],
    ['Параметр', 'Значение'],
    ['Наименование печи / установки', result.unitName],
    ['Класс сушильного агрегата', result.furnaceTypeName],
    ['Способ нагрева / энергоноситель', inputs?.energyCarrier || ''],
    ['Аэродинамика / конструкция (Ур.2)', inputs?.level2Answer || ''],
    ['Топка / рекуперация (Ур.3)', inputs?.level3Answer || ''],
    ['Тара и кладка (Ур.4)', inputs?.tareAndLining || ''],
    ['Термическое состояние сырья (Ур.5)', inputs?.feedstockState || ''],
    ['W1нач / W2кон, %', `${inputs?.w1Start ?? ''} / ${inputs?.w2End ?? ''}`],
    ['t2 (уходящих газов), °C', inputs?.t2Exhaust ?? ''],
    ['Коэффициент избытка воздуха α', inputs?.alpha ?? ''],
    ['Доля рециркуляции Δα', inputs?.deltaAlpha ?? ''],
    ['Начальная температура сырья tм.нач, °C', inputs?.materialTempStart ?? ''],
    [],
    ['Код и наименование профиля', result.resolvedProfileName],
    ['Маршрут графа вывода', result.graphRouteText],
    ['Уравнение прихода тепла (Qприх)', result.synthesizedIncomingEquation],
    ['Уравнение расхода тепла (Qрасх)', result.synthesizedOutgoingEquation],
    ['Формула КПД η и qисп', result.efficiencyFormula],
    ['Статус верификации (Узлы 900–904)', result.verificationSummary],
    ['Физическое обоснование', result.physicalJustification],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 38 }, { wch: 90 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Заключение');

  // Лист 2: Матрица 15 статей
  const matrixRows = [
    ['№', 'Индекс ТИМ / ЭС', 'Категория', 'Наименование статьи и физический смысл', 'Статус', 'Основание (Правило БЗ)'],
    ...(result.articleMatrix || []).map((a) => [
      a.sortOrder,
      a.indexLabel,
      a.category,
      a.nameAndPhysics,
      a.statusLabel,
      a.ruleReason,
    ]),
  ];
  const wsMatrix = XLSX.utils.aoa_to_sheet(matrixRows);
  wsMatrix['!cols'] = [{ wch: 5 }, { wch: 24 }, { wch: 18 }, { wch: 58 }, { wch: 24 }, { wch: 48 }];
  XLSX.utils.book_append_sheet(wb, wsMatrix, 'Матрица 15 статей');

  // Лист 3: Журнал вывода (10 шагов)
  const traceRows = [
    ['Шаг', 'Из узла', 'В узел', 'Этап / Проверяемый признак', 'Ответ / Значение', 'Правило БЗ', 'Обоснование'],
    ...(result.inferenceTrace || []).map((t) => [
      t.step,
      t.fromNode,
      t.toNode,
      t.title,
      t.answerValue,
      t.ruleCode,
      t.justification,
    ]),
  ];
  const wsTrace = XLSX.utils.aoa_to_sheet(traceRows);
  wsTrace['!cols'] = [{ wch: 6 }, { wch: 10 }, { wch: 10 }, { wch: 44 }, { wch: 26 }, { wch: 16 }, { wch: 60 }];
  XLSX.utils.book_append_sheet(wb, wsTrace, 'Путь к вершине');

  // Лист 4: Каталог печей
  const catalogRows = [
    ['Код', 'Марка агрегата', 'Тип печи', 'Произв., т/ч', 'Раб. темп., °C', 'Энергоноситель', 'Профили', 'Статус', 'Заключение'],
    ...(result.catalogMatches || []).map((c) => [
      c.code,
      c.brandName,
      c.furnaceTypeName,
      c.capacityTph,
      c.workingTempC,
      c.energyCarrier,
      c.profileCodesCsv,
      c.matchStatusLabel,
      c.expertVerdict,
    ]),
  ];
  const wsCatalog = XLSX.utils.aoa_to_sheet(catalogRows);
  wsCatalog['!cols'] = [{ wch: 6 }, { wch: 30 }, { wch: 20 }, { wch: 12 }, { wch: 14 }, { wch: 24 }, { wch: 14 }, { wch: 26 }, { wch: 56 }];
  XLSX.utils.book_append_sheet(wb, wsCatalog, 'Каталог печей');

  const safeName = (result.unitName || `profile_${result.resolvedProfileCode}`)
    .replace(/[^a-zA-Zа-яА-Я0-9_-]+/g, '_')
    .slice(0, 40);
  XLSX.writeFile(wb, `ЭС_Профиль_${result.resolvedProfileCode}_${safeName}.xlsx`);
}
