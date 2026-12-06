<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps<{ content: string; title: string }>();
const preview = ref<HTMLElement>();
const overflowing = ref(false);
const visible = ref(false);
let observer: ResizeObserver;

function measure() {
  const element = preview.value;
  overflowing.value = Boolean(element && element.scrollHeight > element.clientHeight + 1);
}
onMounted(() => {
  observer = new ResizeObserver(measure);
  if (preview.value) observer.observe(preview.value);
  measure();
});
watch(
  () => props.content,
  async () => {
    await nextTick();
    measure();
  },
);
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div class="inspiration-preview">
    <p ref="preview" class="preview-content">{{ content }}</p>
    <el-button v-if="overflowing" text type="primary" class="detail-button" @click="visible = true">
      详情
    </el-button>
    <el-dialog v-model="visible" :title="title" width="680px" append-to-body>
      <p class="full-content">{{ content }}</p>
    </el-dialog>
  </div>
</template>

<style scoped>
.preview-content,
.full-content {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.8;
}
.preview-content {
  display: -webkit-box;
  -webkit-line-clamp: 5;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.full-content {
  max-height: 65vh;
  overflow-y: auto;
}
.detail-button {
  padding-left: 0;
}
</style>
