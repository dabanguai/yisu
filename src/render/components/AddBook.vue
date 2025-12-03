<script lang="ts" setup>
import type { FormInstance, FormRules } from 'element-plus';
import type { BookVo } from '../../api/Vo/book';
import type { AddBookRuleForm, CategoryNode } from '../../interface/Book';
import { onMounted, reactive, ref } from 'vue';
import { addBook, listBookCategory, listBookDisplay, openFileDialog } from '../api/book';

const ruleFormRef = ref<FormInstance>();
const dialogVisible = ref(false);

const ruleForm = reactive<AddBookRuleForm>({
  name: '',
  authorName: '',
  coverImg: '',
  description: '',
  category: '',
  filePath: '',
});
const fileHash = ref('');

const selectedCategory = ref<string[]>([]);
const categoryOptions = ref<CategoryNode[]>([]);
const categoryProps = {
  value: 'value',
  label: 'label',
  children: 'children',
  expandTrigger: 'hover' as const,
  multiple: false,
};

const rules: FormRules<AddBookRuleForm> = {
  name: [{ required: true, message: '请输入书名', trigger: 'blur' }],
};

function handleBookAdd() {
  dialogVisible.value = true;
}
async function selectFile() {
  const result: BookVo = await openFileDialog();
  const authorName = result.author?._ || result.author;

  // 直接赋值即可（reactive 会自动追踪变化）
  ruleForm.filePath = result.bookPath;
  ruleForm.name = result.title;
  ruleForm.authorName = authorName || '';
  ruleForm.description = result.description || '';
  ruleForm.coverImg = result.coverPath || '';
  fileHash.value = result.fileHash;
  console.log(result.bookPath);
}

async function submitForm() {
  if (!ruleFormRef.value) return;
  await ruleFormRef.value.validate((valid, fields) => {
    if (!valid) {
      console.log('表单校验失败：', fields);
    }
  });
  await addBook({ ...ruleForm, fileHash: fileHash.value });
  dialogVisible.value = false;
  await listBookDisplay();
}

function resetForm() {
  if (!ruleFormRef.value) return;
  ruleFormRef.value.resetFields();
  dialogVisible.value = false;
}

/**
 * 获取所有分类
 */
async function getCategories() {
  categoryOptions.value = await listBookCategory();
}

function handleCategoryChange(value: string[]) {
  // 处理分类选择变化
  ruleForm.category = value.join('/');
  console.log('选中的分类:', value);
}

defineExpose({
  submitForm,
  handleBookAdd,
});

onMounted(() => {
  getCategories();
});
</script>

<template>
  <el-dialog v-model="dialogVisible" title="添加书籍" @close="resetForm">
    <el-form
      ref="ruleFormRef"
      style="max-width: 600px"
      :model="ruleForm"
      :rules="rules"
      label-width="auto"
    >
      <el-form-item label="书名" prop="name" required>
        <el-input v-model="ruleForm.name" placeholder="书名" />
      </el-form-item>

      <el-form-item label="作者" prop="authorName">
        <el-input v-model="ruleForm.authorName" placeholder="作者名" />
      </el-form-item>

      <el-form-item label="书封" prop="coverImg">
        <div class="uploader">
          <img :src="ruleForm.coverImg" alt="封面" class="cover-img" />
        </div>
      </el-form-item>

      <el-form-item label="描述" prop="description">
        <el-input v-model="ruleForm.description" type="textarea" />
      </el-form-item>

      <el-form-item label="分类" prop="category">
        <div class="category-cascader">
          <el-cascader
            v-model="selectedCategory"
            :options="categoryOptions"
            :props="categoryProps"
            placeholder="请选择分类"
            clearable
            @change="handleCategoryChange"
          />
        </div>
      </el-form-item>

      <el-form-item label="内容文件" prop="content">
        <div class="uploader">
          <div class="upload-btn" @click="selectFile">选择文件</div>
          <div v-if="ruleForm.filePath" class="uploaded-file">
            已上传：<a :href="ruleForm.filePath" target="_blank">{{ ruleForm.name }}</a>
          </div>
        </div>
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="resetForm">取消</el-button>
      <el-button type="primary" @click="submitForm">提交</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.uploader {
  position: relative;
  display: inline-block;
}

.cover-img {
  width: 92px;
  height: 120px;
  object-fit: cover;
  border: 1px solid #eee;
  border-radius: 4px;
  margin-bottom: 8px;
}

.upload-btn {
  display: inline-block;
  padding: 8px 16px;
  background-color: #409eff;
  color: #fff;
  border-radius: 4px;
  cursor: pointer;
}

.upload-btn:hover {
  background-color: #66b1ff;
}

.uploaded-file {
  margin-top: 8px;
}
</style>
