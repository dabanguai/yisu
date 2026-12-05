<script lang="ts" setup>
import type { FormInstance, FormRules } from 'element-plus';
import type { BookVo } from '../../api/Vo/book';
import type { AddBookRuleForm, CategoryNode } from '../../interface/Book';
import { ElMessage } from 'element-plus';
import { nextTick, reactive, ref } from 'vue';
import { addBook, listBookCategory, openFileDialog } from '../api/book';

const emit = defineEmits<{ imported: [] }>();
const submitting = ref(false);
const shelves = ref<{ id: number; name: string }[]>([]);
const shelfId = ref(0);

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

async function handleBookAdd() {
  await getCategories();
  dialogVisible.value = true;
}
async function prepareBook(result: BookVo) {
  Object.assign(ruleForm, {
    filePath: result.bookPath,
    name: result.title,

    authorName: result.author || '',
    description: result.description || '',
    coverImg: result.coverPath || '',

    category: '',
  });
  fileHash.value = result.fileHash;
  selectedCategory.value = [];
  await getCategories();
  dialogVisible.value = true;
  await nextTick();
  ruleFormRef.value?.clearValidate();
}
async function selectFile() {
  try {
    const result: BookVo = await openFileDialog();
    if (result) await prepareBook(result);
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '无法解析书籍');
  }
}

async function submitForm() {
  if (!ruleFormRef.value) return;
  if (!(await ruleFormRef.value.validate().catch(() => false))) return;
  if (!ruleForm.filePath) {
    ElMessage.info('请选择内容文件');
    return;
  }
  submitting.value = true;
  try {
    await addBook({ ...ruleForm, shelfId: shelfId.value, fileHash: fileHash.value });
    dialogVisible.value = false;
    emit('imported');
    ElMessage.success('书籍导入成功');
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '导入失败，请重试');
  } finally {
    submitting.value = false;
  }
}

function resetForm() {
  Object.assign(ruleForm, {
    name: '',
    authorName: '',
    coverImg: '',
    description: '',
    category: '',
    filePath: '',
  });
  selectedCategory.value = [];
  shelfId.value = 0;
  fileHash.value = '';
  ruleFormRef.value?.clearValidate();
  dialogVisible.value = false;
}

/**
 * 获取所有分类
 */
async function getCategories() {
  try {
    [categoryOptions.value, shelves.value] = await Promise.all([
      listBookCategory(),

      window.electron.book.listShelves(),
    ]);
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '无法加载书架和分类');
  }
}

function handleCategoryChange(value: string[] | null) {
  // 处理分类选择变化
  ruleForm.category = (value || []).join('/');
}

defineExpose({
  submitForm,
  handleBookAdd,
  prepareBook,
});
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    title="添加书籍"
    :close-on-click-modal="!submitting"
    :close-on-press-escape="!submitting"
    :show-close="!submitting"
    @closed="resetForm"
  >
    <el-form
      ref="ruleFormRef"
      style="max-width: 600px"
      :model="ruleForm"
      :rules="rules"
      :disabled="submitting"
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
          <img v-if="ruleForm.coverImg" :src="ruleForm.coverImg" alt="封面" class="cover-img" />
          <span v-else>暂无封面</span>
        </div>
      </el-form-item>

      <el-form-item label="描述" prop="description">
        <el-input v-model="ruleForm.description" type="textarea" />
      </el-form-item>

      <el-form-item label="书架">
        <el-select v-model="shelfId" aria-label="导入书架">
          <el-option label="未分配" :value="0" />
          <el-option
            v-for="shelf in shelves"
            :key="shelf.id"
            :label="shelf.name"
            :value="shelf.id"
          />
        </el-select>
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
      <el-button :disabled="submitting" @click="dialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submitForm">提交</el-button>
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
  border: 1px solid var(--app-border);
  border-radius: 4px;
  margin-bottom: 8px;
}

.upload-btn {
  display: inline-block;
  padding: 8px 16px;
  background-color: var(--app-accent);
  color: var(--app-on-accent);
  border-radius: 4px;
  cursor: pointer;
}

.upload-btn:hover {
  background-color: var(--app-accent-hover);
}

.uploaded-file {
  margin-top: 8px;
}
</style>
