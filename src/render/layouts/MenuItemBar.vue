<script setup lang="ts">
import type { MenuItem } from '../config/menu';
import { EditPen, House, Message, Reading, Search, Setting } from '@element-plus/icons-vue';
import { computed } from 'vue';

const props = defineProps<{
  item: MenuItem;
  level?: number;
}>();
const level = computed(() => props.level ?? 1);
const menuIcons = { Home: House, Reading, Search, EditPen, Setting, Message };
const icon = computed(() => menuIcons[props.item.icon as keyof typeof menuIcons]);
const indentStyle = computed(() => ({ '--menu-indent': `${(level.value - 1) * 20}px` }));
</script>

<template>
  <!-- 有子菜单 -->
  <el-sub-menu
    v-if="item.children && item.children.length"
    :index="item.index"
    :style="indentStyle"
  >
    <template #title>
      <div class="menu-title">
        <el-icon class="menu-icon" aria-hidden="true">
          <component :is="icon" v-if="icon" />
        </el-icon>
        <span>{{ item.title }}</span>
      </div>
    </template>

    <!-- 递归渲染子级 -->
    <MenuItemBar
      v-for="child in item.children"
      :key="child.index"
      :item="child"
      :level="level + 1"
    />
  </el-sub-menu>

  <!-- 无子菜单 -->
  <el-menu-item v-else :index="item.index" :style="indentStyle">
    <div class="menu-title">
      <el-icon class="menu-icon" aria-hidden="true">
        <component :is="icon" v-if="icon" />
      </el-icon>
      <span>{{ item.title }}</span>
    </div>
  </el-menu-item>
</template>

<style scoped>
.menu-title {
  display: flex;
  align-items: center;
  height: 48px;
  gap: 12px;
  box-sizing: border-box;
}

.menu-title .menu-icon {
  flex: 0 0 20px;
  width: 20px;
  margin-right: 0;
  font-size: 18px;
}
</style>
