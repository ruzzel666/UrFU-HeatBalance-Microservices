import { defineConfig } from 'vitepress';
import { withMermaid } from 'vitepress-plugin-mermaid';
import markdownItKatex from 'markdown-it-katex';
import katex from 'katex';

export default withMermaid(
  defineConfig({
    lang: 'ru-RU',
    title: 'UrFU HeatBalance',
    titleTemplate: ':title | UrFU HeatBalance',
    description: 'Техническая документация микросервисной платформы теплотехнических расчётов и промышленного мониторинга',
    cleanUrls: true,
    lastUpdated: false,
    head: [
      ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
      ['link', { rel: 'stylesheet', href: 'https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/katex.min.css' }],
      ['meta', { name: 'theme-color', content: '#e8590c' }]
    ],
    markdown: {
      config: (md) => {
        md.use(markdownItKatex);

        // Используем актуальную версию KaTeX с поддержкой кириллицы и отключением строгого режима
        md.renderer.rules.math_inline = (tokens, idx) => {
          try {
            return katex.renderToString(tokens[idx].content, {
              displayMode: false,
              throwOnError: false,
              strict: false,
            });
          } catch {
            return tokens[idx].content;
          }
        };

        md.renderer.rules.math_block = (tokens, idx) => {
          try {
            return `<div class="katex-display-wrapper">${katex.renderToString(tokens[idx].content, {
              displayMode: true,
              throwOnError: false,
              strict: false,
            })}</div>\n`;
          } catch {
            return tokens[idx].content;
          }
        };
      }
    },
    themeConfig: {
      logo: '/favicon.svg',
      siteTitle: 'UrFU HeatBalance',
      search: {
        provider: 'local',
        options: {
          locales: {
            root: {
              translations: {
                button: {
                  buttonText: 'Поиск',
                  buttonAriaLabel: 'Поиск по документации'
                },
                modal: {
                  noResultsText: 'Ничего не найдено по запросу',
                  resetButtonTitle: 'Сбросить поиск',
                  footer: {
                    selectText: 'Выбрать',
                    navigateText: 'Навигация',
                    closeText: 'Закрыть'
                  }
                }
              }
            }
          }
        }
      },
      nav: [
        { text: 'Главная', link: '/' },
        { text: 'Введение', link: '/intro/' },
        { text: 'Архитектура', link: '/architecture/' },
        { text: 'Методики расчёта', link: '/models/' },
        { text: 'Промышленный IoT', link: '/iot/' },
        { text: 'Аналитика', link: '/analytics/' },
        { text: 'REST API', link: '/api/' },
        { text: 'DevOps', link: '/devops/' },
        { text: 'Changelog', link: '/changelog' },
        { text: 'Платформа', link: 'https://heatbalance.ru' }
      ],
      sidebar: [
        {
          text: 'Общие сведения',
          collapsed: false,
          items: [
            { text: 'Введение и назначение', link: '/intro/' },
            { text: 'История изменений (Changelog)', link: '/changelog' },
            { text: 'Архитектура системы', link: '/architecture/' },
            { text: 'Спецификация микросервисов', link: '/architecture/microservices' },
            { text: 'Событийная шина и кэширование', link: '/architecture/event-bus' }
          ]
        },
        {
          text: 'Теплотехнические расчёты',
          collapsed: false,
          items: [
            { text: 'Теоретические основы', link: '/models/' },
            { text: 'Камерная сушильная печь', link: '/models/chamber' },
            { text: 'Конвейерная сушильная печь', link: '/models/conveyor' },
            { text: 'Электрическая сушильная печь', link: '/models/electric' },
            { text: 'Сушильный барабан', link: '/models/drum' }
          ]
        },
        {
          text: 'Промышленный IoT',
          collapsed: false,
          items: [
            { text: 'Концепция и архитектура шлюза', link: '/iot/' },
            { text: 'Номенклатура 15 типов датчиков', link: '/iot/sensors' },
            { text: 'Интерактивная 2D/3D визуализация', link: '/iot/visualization' },
            { text: 'Группировка и слияние телеметрии', link: '/iot/groups' },
            { text: 'Протоколы интеграции оборудования', link: '/iot/integration' }
          ]
        },
        {
          text: 'Предиктивная аналитика',
          collapsed: false,
          items: [
            { text: 'Математический аппарат анализа', link: '/analytics/' },
            { text: 'Детекция аномалий (Z-Score)', link: '/analytics/anomalies' },
            { text: 'Прогнозирование деградации (МНК)', link: '/analytics/degradation' },
            { text: 'Оптимизация технологических карт', link: '/analytics/optimization' }
          ]
        },
        {
          text: 'Интерфейсы API и данные',
          collapsed: false,
          items: [
            { text: 'Обзор и аутентификация', link: '/api/' },
            { text: 'Эндпоинты расчётных движков', link: '/api/calculations' },
            { text: 'Эндпоинты датасетов и истории', link: '/api/datasets' },
            { text: 'Эндпоинты телеметрии и аналитики', link: '/api/iot-analytics' },
            { text: 'Схемы реляционных баз данных', link: '/database/' }
          ]
        },
        {
          text: 'Эксплуатация и развёртывание',
          collapsed: false,
          items: [
            { text: 'Обзор контура эксплуатации', link: '/devops/' },
            { text: 'Руководство пользователя', link: '/guides/user' },
            { text: 'Руководство администратора', link: '/guides/admin' },
            { text: 'Развёртывание в Docker Compose', link: '/devops/deployment' },
            { text: 'Конфигурация Nginx и SSL', link: '/devops/nginx' },
            { text: 'CI/CD автоматизация (Jenkins)', link: '/devops/cicd' }
          ]
        },
        {
          text: 'Разработка и сопровождение',
          collapsed: false,
          items: [
            { text: 'Локальное окружение и сборка', link: '/development/' },
            { text: 'Модульное тестирование', link: '/development/testing' },
            { text: 'Регламент добавления модулей', link: '/development/extending' }
          ]
        }
      ],
      docFooter: {
        prev: 'Предыдущая страница',
        next: 'Следующая страница'
      },
      footer: {
        message: 'Разработано в рамках проекта моделирования тепловых балансов и промышленного мониторинга',
        copyright: '© 2026 Уральский федеральный университет (УрФУ). Все права защищены.'
      },
      outline: {
        level: [2, 3],
        label: 'Содержание страницы'
      },
      returnToTopLabel: 'Наверх',
      sidebarMenuLabel: 'Меню',
      darkModeSwitchLabel: 'Тема оформления',
      lightModeSwitchTitle: 'Переключить на светлую тему',
      darkModeSwitchTitle: 'Переключить на тёмную тему'
    }
  })
);
