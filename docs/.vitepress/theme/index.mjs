import DefaultTheme from 'vitepress/theme';
import { h } from 'vue';
import BackToTop from './components/BackToTop.vue';
import DocFooter from './components/DocFooter.vue';
import MermaidPanZoom from './components/MermaidPanZoom.vue';
import ReleaseBadge from './components/ReleaseBadge.vue';
import './custom.css';

export default {
  extends: DefaultTheme,
  Layout: () => {
    return h(DefaultTheme.Layout, null, {
      'home-hero-info-before': () => h(ReleaseBadge),
      'doc-after': () => h(DocFooter),
      'layout-bottom': () => [h(BackToTop), h(MermaidPanZoom)]
    });
  },
  enhanceApp({ app, router, siteData }) {
    // Регистрация кастомных компонентов при необходимости
  }
};
