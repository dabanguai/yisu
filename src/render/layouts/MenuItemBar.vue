<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  item: any;
  level?: number;
}>();
const level = computed(() => props.level ?? 1);
</script>

<template>
  <!-- 有子菜单 -->
  <el-sub-menu v-if="item.children && item.children.length" :index="item.index">
    <template #title>
      <div class="menu-title" :style="{ paddingLeft: `${(level - 1) * 20}px` }">
        <el-icon v-if="item.icon">
          <component :is="item.icon" />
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
  <el-menu-item v-else :index="item.index">
    <div class="menu-title" :style="{ paddingLeft: `${level * 20}px` }">
      <el-icon v-if="item.icon">
        <component :is="item.icon" />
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
  gap: 6px;
  box-sizing: border-box;
}

/* 保持点击区域风格一致 */
.el-sub-menu__title {
  height: 48px;
}
</style>
