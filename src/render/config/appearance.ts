import { computed, reactive, ref, watch, watchEffect } from 'vue';
import landscape from '../assets/reading-landscape.webp?inline';
import neon from '../assets/reading-neon.png';
import pixel from '../assets/reading-pixel.png';

export const backgrounds = [
  {
    id: 'landscape',
    name: '水墨远山',
    description: '淡墨、远山与留白',
    mode: 'light',
    modeLabel: '日间',
    image: landscape,
  },
  {
    id: 'neon',
    name: '霓虹夜航',
    description: '赛博都市，蓝紫霓虹',
    mode: 'dark',
    modeLabel: '夜间',
    image: neon,
  },
  {
    id: 'pixel',
    name: '像素晴日',
    description: '像素田园，可爱日常',
    mode: 'light',
    modeLabel: '暖昼',
    image: pixel,
  },
] as const;

interface Appearance {
  background: (typeof backgrounds)[number]['id'];
  readerBlur: number;
  readerOpacity: number;
}

export const defaultAppearance: Appearance = {
  background: 'landscape',
  readerBlur: 12,
  readerOpacity: 86,
};
const storageKey = 'yisu:appearance:v1';
export const appearanceError = ref('');

/** 本机存储是外部输入，恢复时只接受内置背景及滑块范围内的数值。 */
function loadAppearance(): Appearance {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (!saved || typeof saved !== 'object') return { ...defaultAppearance };
    return {
      background: backgrounds.some((item) => item.id === saved.background)
        ? saved.background
        : defaultAppearance.background,
      readerBlur:
        Number.isFinite(saved.readerBlur) && saved.readerBlur >= 0 && saved.readerBlur <= 32
          ? saved.readerBlur
          : defaultAppearance.readerBlur,
      readerOpacity:
        Number.isFinite(saved.readerOpacity) &&
        saved.readerOpacity >= 45 &&
        saved.readerOpacity <= 100
          ? saved.readerOpacity
          : defaultAppearance.readerOpacity,
    };
  } catch {
    return { ...defaultAppearance };
  }
}

export const appearance = reactive(loadAppearance());
export const activeBackground = computed(
  () => backgrounds.find((item) => item.id === appearance.background)!,
);

// 弹窗与下拉框挂载在 body 下，主题需作用于文档根节点。
watchEffect(() => {
  const root = document.documentElement;
  root.dataset.theme = activeBackground.value.id;
  root.classList.toggle('dark', activeBackground.value.mode === 'dark');
  root.style.colorScheme = activeBackground.value.mode;
});

watch(appearance, (value) => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(value));
    appearanceError.value = '';
  } catch {
    appearanceError.value = '外观已生效，但无法保存在本机，重新打开后需要再次设置。';
  }
});
