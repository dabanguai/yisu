<script setup lang="ts">
import type { UploadProps, UploadUserFile } from 'element-plus';
import { ElMessage, ElMessageBox } from 'element-plus';
import { ref } from 'vue';

// 定义可配置的方法作为props
const props = withDefaults(
  defineProps<{
    onRemove?: (file: UploadUserFile, uploadFiles: UploadUserFile[]) => void;
    onPreview?: (uploadFile: UploadUserFile) => void;
    onExceed?: (files: File[], uploadFiles: UploadUserFile[]) => void;
    beforeRemove?: (uploadFile: UploadUserFile) => Promise<boolean>;
    uploadLocation?: string;
  }>(),
  {
    // 提供默认实现
    onRemove: (file, uploadFiles) => {
      uploadFiles.push(file);
      console.log(file, uploadFiles);
    },
    onPreview: (uploadFile: UploadUserFile) => {
      console.log(uploadFile);
    },
    onExceed: (files, uploadFiles) => {
      ElMessage.warning(
        `The limit is 1, you selected ${files.length} files this time, add up to ${
          files.length + uploadFiles.length
        } totally`,
      );
    },
    beforeRemove: (uploadFile) => {
      return ElMessageBox.confirm(`Cancel the transfer of ${uploadFile.name} ?`, {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
      }).then(
        () => true,
        () => false,
      );
    },
    uploadLocation: '',
  },
);
const emit = defineEmits<{
  (e: 'fileChange', url: string): void;
  (e: 'update:fileList', list: UploadUserFile[]): void;
}>();
const fileList = ref<UploadUserFile[]>([]);
const uploadLocation = ref();
// 使用传入的方法
const handleRemove: UploadProps['onRemove'] = (file, uploadFiles) => {
  props.onRemove(file, uploadFiles);
};

const handlePreview: UploadProps['onPreview'] = (uploadFile) => {
  props.onPreview(uploadFile);
};

const handleExceed: UploadProps['onExceed'] = (files, uploadFiles) => {
  props.onExceed(files, uploadFiles);
};

const beforeRemove: UploadProps['beforeRemove'] = (uploadFile) => {
  return props.beforeRemove(uploadFile);
};

/** 上传成功（注意：后端需返回 { url: '...' } 或者 data.url） */
function handleSuccess(response: any, file: UploadUserFile, uploadedList: UploadUserFile[]) {
  // 根据你的后端返回结构调整，这里支持常见几个字段
  const url = response?.url || response?.data?.url || response?.fileUrl || '';
  if (url) {
    // element-plus 的 file 对象支持 file.url
    file.url = url;
    // 将上传结果通知父组件（父组件会把 url 存入 form）
    emit('fileChange', url);
  } else if (file.raw) {
    // 如果后端不返回 url，临时使用本地预览
    file.url = URL.createObjectURL(file.raw);
    emit('fileChange', file.url);
  } else {
    emit('fileChange', '');
  }
  emit('update:fileList', uploadedList);
  ElMessage.success('上传成功');
}
</script>

<template>
  <el-upload
    v-model:file-list="fileList"
    :action="uploadLocation"
    class="upload-file"
    :on-preview="handlePreview"
    :on-remove="handleRemove"
    :before-remove="beforeRemove"
    :on-exceed="handleExceed"
    :on-success="handleSuccess"
    :auto-upload="true"
    :limit="1"
  >
    <template #default>
      <div class="upload-empty">
        <i class="el-icon-upload"></i>
        <div class="el-upload__text">点击上传或拖拽</div>
      </div>
    </template>
  </el-upload>
</template>

<style scoped>
.upload-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px;
}
</style>
