<script setup lang="ts">
import type { MenuItem } from '../config/menu';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import MenuItemBar from '../../render/layouts/MenuItemBar.vue';
import { menu } from '../config/menu';

const router = useRouter();
const route = useRoute();
const currentRoute = computed(() => (route.name as string) || '');

// 可以增强 headerName 的计算逻辑
computed(() => {
  const matchedItem = menu.find((item) => item.index === currentRoute.value);
  return matchedItem ? matchedItem.title : '默认标题';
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
  <div class="common-layout">
    <el-container class="layout-container" style="height: 100vh">
      <el-aside class="menu-container">
        <el-scrollbar>
          <el-menu :default-active="currentRoute" @select="handleMenuSelect">
            <MenuItemBar v-for="item in menu" :key="item.index" :item="item" />
          </el-menu>
        </el-scrollbar>
      </el-aside>
      <el-container>
        <el-main>
          <router-view />
        </el-main>
      </el-container>
    </el-container>
  </div>
</template>

<style scoped>
.menu-container {
  border-right: 1px solid #eee;
  width: 200px;
  height: 100%;
}

/* 调整所有菜单项的左对齐 */
.el-menu-item,
.el-sub-menu__title {
  padding-left: 0 !important;
}

/* 去掉 Element Plus 默认层级缩进 */
.el-sub-menu .el-menu-item,
.el-sub-menu .el-sub-menu__title {
  padding-left: 0 !important;
}
</style>
