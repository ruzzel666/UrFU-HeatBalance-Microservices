<script setup>
import { useData } from 'vitepress';

const { theme, frontmatter } = useData();
</script>

<template>
  <footer v-if="theme.footer && frontmatter.footer !== false" class="custom-doc-footer">
    <div class="custom-doc-footer-divider"></div>
    <div class="custom-doc-footer-container">
      <p v-if="theme.footer.message" class="custom-doc-footer-message" v-html="theme.footer.message"></p>
      <p v-if="theme.footer.copyright" class="custom-doc-footer-copyright" v-html="theme.footer.copyright"></p>
    </div>
  </footer>
</template>

<style scoped>
.custom-doc-footer {
  margin-top: 48px;
  padding-bottom: 24px;
}

.custom-doc-footer-divider {
  height: 1px;
  background-color: var(--vp-c-divider);
  margin-bottom: 20px;
  opacity: 0.8;
}

.custom-doc-footer-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
}

.custom-doc-footer-message {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--vp-c-text-2);
}

.custom-doc-footer-copyright {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--vp-c-text-3);
  font-weight: 500;
}

@media (max-width: 640px) {
  .custom-doc-footer {
    margin-top: 32px;
    padding-bottom: 16px;
  }
}
</style>
