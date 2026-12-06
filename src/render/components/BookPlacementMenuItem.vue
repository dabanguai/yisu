<script lang="ts">
import { ArrowRight, Check } from '@element-plus/icons-vue';

export interface PlacementMenuItem {
  label: string;
  command?: string;
  selected?: boolean;
  children?: PlacementMenuItem[];
}
</script>

<script setup lang="ts">
defineProps<{ item: PlacementMenuItem; disabled: boolean }>();
defineEmits<{ select: [command: string] }>();
</script>

<template>
  <el-popover
    v-if="item.children?.length"
    placement="right-start"
    :trigger="['hover', 'focus']"
    :width="180"
    :show-after="120"
    :hide-after="180"
    :show-arrow="false"
    :teleported="false"
    :disabled="disabled"
    :popper-style="{ padding: '5px' }"
  >
    <template #reference>
      <button type="button" class="placement-item" :disabled="disabled" aria-haspopup="menu">
        <span>{{ item.label }}</span>
        <el-icon aria-hidden="true"><ArrowRight /></el-icon>
      </button>
    </template>
    <div role="menu" :aria-label="item.label">
      <BookPlacementMenuItem
        v-for="child in item.children"
        :key="child.command || child.label"
        :item="child"
        :disabled="disabled"
        @select="$emit('select', $event)"
      />
    </div>
  </el-popover>
  <button
    v-else
    type="button"
    class="placement-item"
    role="menuitemradio"
    :aria-checked="Boolean(item.selected)"
    :disabled="disabled"
    @click="$emit('select', item.command!)"
  >
    <span>{{ item.label }}</span>
    <el-icon v-if="item.selected" aria-hidden="true"><Check /></el-icon>
  </button>
</template>

<style scoped>
.placement-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  padding: 9px 14px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: var(--app-text);
  font: inherit;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}
.placement-item span {
  overflow-wrap: anywhere;
  min-width: 0;
}
.placement-item .el-icon {
  flex-shrink: 0;
}
.placement-item:hover,
.placement-item:focus-visible,
.placement-item[aria-checked='true'] {
  background: var(--app-tint);
  color: var(--app-accent);
}
.placement-item:focus-visible {
  outline: 2px solid var(--app-accent);
  outline-offset: -2px;
}
.placement-item:disabled {
  cursor: default;
  opacity: 0.5;
}
</style>
