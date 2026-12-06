<script setup lang="ts">
import { ref, watch } from 'vue';

const props = defineProps<{ title: string; src?: string; author?: string }>();
const failed = ref(false);
watch(
  () => props.src,
  () => {
    failed.value = false;
  },
);
</script>

<template>
  <div class="book-cover-frame" aria-hidden="true">
    <div class="book-cover-face">
      <img
        v-if="src && !failed"
        :src="src"
        alt=""
        referrerpolicy="no-referrer"
        @error="failed = true"
      />
      <div v-else class="book-cover-placeholder">
        <span class="cover-rule" />
        <span class="cover-title">{{ title }}</span>
        <span class="cover-author">{{ author && author !== '未知作者' ? author : '' }}</span>
        <span class="cover-ornament">✦</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.book-cover-frame {
  position: relative;
  width: var(--book-width, 132px);
  aspect-ratio: 2 / 3;
  flex-shrink: 0;
  isolation: isolate;
  transition: transform 180ms ease-out;
}
.book-cover-frame::before {
  content: '';
  position: absolute;
  inset: 4px -4px 2px 6px;
  z-index: -1;
  border-radius: 2px 5px 5px 2px;
  background: repeating-linear-gradient(to right, #e9e3d5 0 1px, #faf7ef 1px 2px);
  border: 1px solid #d9d2c4;
  box-shadow:
    4px 9px 12px #18291f24,
    1px 2px 3px #18291f1a;
}
.book-cover-face {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: 2px 5px 5px 2px;
  background: var(--app-cover);
  box-shadow: inset 0 0 0 1px #0000000c;
}
.book-cover-face::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(90deg, #0000002b, #ffffff18 3%, #0000000d 5%, transparent 9%);
  border-radius: inherit;
}
.book-cover-face img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.book-cover-placeholder {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  height: 100%;
  box-sizing: border-box;
  padding: 22px 17px 15px 23px;
  color: var(--app-cover-text);
  background: linear-gradient(135deg, #ffffff20, transparent 60%);
}
.cover-rule {
  width: 24px;
  border-top: 2px solid currentColor;
  opacity: 0.6;
  margin-bottom: 16px;
}
.cover-title {
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
  font-family: 'Noto Serif SC', 'Songti SC', SimSun, Georgia, serif;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.4;
}
.cover-author {
  margin-top: 12px;
  font-size: 10px;
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}
.cover-ornament {
  margin-top: auto;
  padding-top: 8px;
  font-size: 10px;
  opacity: 0.65;
}
@media (prefers-reduced-motion: reduce) {
  .book-cover-frame {
    transition: none;
  }
}
</style>
