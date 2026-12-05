<script setup lang="ts">
import type { MenuItem } from '../config/menu';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import MenuItemBar from '../../render/layouts/MenuItemBar.vue';
import { activeBackground, appearance } from '../config/appearance';
import { menu } from '../config/menu';

const router = useRouter();
const route = useRoute();
const appearanceStyle = computed(() => ({
  'background-image': `url(${activeBackground.value.image})`,
  '--reader-opacity': appearance.readerOpacity / 100,
  '--reader-blur': `${appearance.readerBlur}px`,
}));
const currentRoute = computed(() => {
  if (route.name === 'bookshelf') return '2';
  const items = menu.flatMap((item) => [item, ...(item.children ?? [])]);
  return items.find((item) => item.route === route.path)?.index ?? '';
});

function handleMenuSelect(index: string) {
  const menuItem = findMenuItemByIndex(menu, index);
  if (menuItem && menuItem.route) {
    router.push(menuItem.route);
  }
}

function findMenuItemByIndex(menu: MenuItem[], index: string): MenuItem {
  for (const item of menu) {
    if (item.index === index) return item;
    if (item.children) {
      const foundItem = findMenuItemByIndex(item.children, index);
      if (foundItem) return foundItem;
    }
  }
  return null;
}
</script>

<template>
  <div class="common-layout" :style="appearanceStyle">
    <el-container class="layout-container">
      <el-aside class="menu-container">
        <el-scrollbar>
          <el-menu
            class="navigation-menu"
            :default-active="currentRoute"
            @select="handleMenuSelect"
          >
            <MenuItemBar v-for="item in menu" :key="item.index" :item="item" />
          </el-menu>
        </el-scrollbar>
      </el-aside>
      <el-container class="content-container">
        <el-main class="content-main" :class="{ 'reader-main': route.name === 'ReaderView' }">
          <router-view />
        </el-main>
      </el-container>
    </el-container>
  </div>
</template>

<style scoped>
.common-layout {
  --reader-surface: rgba(var(--reader-rgb), var(--reader-opacity, 0.86));
  height: 100%;
  background-color: var(--app-base);
  color: var(--app-text);
  background-position: center bottom;
  background-size: cover;
  background-repeat: no-repeat;
}

.layout-container {
  height: 100%;
  min-height: 0;
  background: var(--app-wallpaper-shade);
}

.menu-container {
  border-right: 1px solid var(--app-border);
  width: 200px;
  height: 100%;
  background: var(--app-sidebar);
}

.navigation-menu {
  --el-menu-bg-color: transparent;
  --el-menu-text-color: var(--app-muted);
  --el-menu-active-color: var(--app-accent);
  --el-menu-hover-bg-color: var(--app-hover);
  border-right: 0;
  padding: 32px 12px;
}

/* Element Plus 的标题与菜单项共享缩进，层级只由 MenuItemBar 提供。 */
.navigation-menu :deep(.el-menu-item),
.navigation-menu :deep(.el-sub-menu__title) {
  height: 48px;
  line-height: 48px;
  padding-left: calc(16px + var(--menu-indent, 0px)) !important;
  padding-right: 32px;
  margin-bottom: 8px;
  border-radius: 8px;
  font-size: 15px;
}

.navigation-menu :deep(.el-menu-item.is-active) {
  background: var(--app-tint);
  font-weight: 600;
}

.navigation-menu :deep(.el-sub-menu__icon-arrow) {
  right: 16px;
}

.content-container {
  min-width: 0;
}

.content-main {
  padding: 40px 32px;
}

.content-main.reader-main {
  display: flex;
  padding: 20px;
  overflow: hidden;
}

@media (max-width: 760px) {
  .menu-container {
    width: 176px;
  }

  .content-main {
    padding: 32px 24px;
  }
}
</style>
