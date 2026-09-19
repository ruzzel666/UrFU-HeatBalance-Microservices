import DefaultTheme from 'vitepress/theme';
import { h } from 'vue';
import BackToTop from './components/BackToTop.vue';
import DocFooter from './components/DocFooter.vue';
import './custom.css';

export default {
  extends: DefaultTheme,
  Layout: () => {
    return h(DefaultTheme.Layout, null, {
      'doc-after': () => h(DocFooter),
      'layout-bottom': () => h(BackToTop)
    });
  },
  enhanceApp({ app, router, siteData }) {
    // Регистрация кастомных компонентов при необходимости
  }
};
