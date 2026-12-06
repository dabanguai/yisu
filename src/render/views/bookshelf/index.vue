<script setup lang="ts">
import type { BookDisplayVo } from '../../../api/Vo/book';
import type { CategoryNode, ShelfItem } from '../../../interface/Book';
import type { PlacementMenuItem } from '../../components/BookPlacementMenuItem.vue';
import { InfoFilled, MoreFilled } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import AddBook from '../../components/AddBook.vue';
import BookCover from '../../components/BookCover.vue';
import BookPlacementMenuItem from '../../components/BookPlacementMenuItem.vue';

const route = useRoute();
const books = ref<BookDisplayVo[]>([]);
const shelves = ref<ShelfItem[]>([]);
const categories = ref<CategoryNode[]>([]);
const selectedShelf = ref('all');
const selectedCategory = ref<(string | number)[]>([]);
const managerVisible = ref(false);
const openBookMenu = ref('');
const deletingBook = ref<BookDisplayVo>();
const deleteVisible = ref(false);
const deleting = ref(false);
const deleteNotes = ref(false);
const saving = ref(false);
const busy = ref(false);
const loadError = ref('');
const addBook = ref<InstanceType<typeof AddBook>>();
const categoryProps = { checkStrictly: true };
const filteredBooks = computed(() =>
  books.value.filter(
    (book) =>
      (selectedShelf.value === 'all' || (book.shelfId || 0) === Number(selectedShelf.value)) &&
      (!selectedCategory.value.length ||
        book.category === selectedCategory.value.join('/') ||
        book.category?.startsWith(`${selectedCategory.value.join('/')}/`)),
  ),
);

async function load() {
  loadError.value = '';
  try {
    [books.value, shelves.value, categories.value] = await Promise.all([
      window.electron.book.listBookDisplay(),

      window.electron.book.listShelves(),
      window.electron.book.listBookCategory(),
    ]);
  } catch (cause) {
    loadError.value = cause instanceof Error ? cause.message : '无法加载书架';
  }
}

async function editItem(
  kind: 'shelf' | 'category',
  item?: { id: number; name: string },
  parentId?: number,
) {
  try {
    const { value } = await ElMessageBox.prompt(
      '名称',
      `${item ? '重命名' : '新建'}${kind === 'shelf' ? '书架' : '分类'}`,
      {
        inputValue: item?.name || '',
        inputValidator: (value) =>
          (Boolean(value?.trim()) && value.trim().length <= 100) || '请输入 1 至 100 个字符',
        confirmButtonText: '保存',
        cancelButtonText: '取消',

        closeOnClickModal: false,
      },
    );
    busy.value = true;
    const input = { id: item?.id, name: value, parentId };
    if (kind === 'shelf') await window.electron.book.saveShelf(input);
    else await window.electron.book.saveCategory(input);
    await load();
  } catch (cause) {
    if (cause !== 'cancel' && cause !== 'close')
      ElMessage.error(cause instanceof Error ? cause.message : '保存失败');
  } finally {
    busy.value = false;
  }
}

async function removeItem(kind: 'shelf' | 'category', id: number) {
  busy.value = true;
  try {
    if (kind === 'shelf') await window.electron.book.deleteShelf(id);
    else await window.electron.book.deleteCategory(id);
    if (kind === 'shelf' && selectedShelf.value === String(id)) selectedShelf.value = 'all';
    if (kind === 'category' && selectedCategory.value.map(String).includes(String(id)))
      selectedCategory.value = [];
    await load();
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '删除失败');
  } finally {
    busy.value = false;
  }
}

function categoryMenu(nodes: CategoryNode[], current: string, parent = ''): PlacementMenuItem[] {
  return nodes.map((node) => {
    const path = parent ? `${parent}/${node.value}` : node.value;
    return {
      label: node.label,
      command: `category:${path}`,
      selected: current === path,
      children: node.children?.length ? categoryMenu(node.children, current, path) : undefined,
    };
  });
}

function placementMenu(book: BookDisplayVo): PlacementMenuItem {
  return {
    label: '编辑归属',
    children: [
      {
        label: '书架',
        children: [{ id: 0, name: '未分配书架' }, ...shelves.value].map((shelf) => ({
          label: shelf.name,
          command: `shelf:${shelf.id}`,
          selected: (book.shelfId || 0) === shelf.id,
        })),
      },
      {
        label: '分类',
        children: [
          {
            label: '未分类',
            command: 'category:',
            selected: !book.category || book.category === '其他',
          },
          ...categoryMenu(categories.value, book.category),
        ],
      },
    ],
  };
}

function confirmDelete(book: BookDisplayVo) {
  openBookMenu.value = '';
  deletingBook.value = book;
  deleteNotes.value = false;
  deleteVisible.value = true;
}

async function removeBook() {
  deleting.value = true;
  try {
    await window.electron.book.deleteBook({
      bookId: Number(deletingBook.value!.id),
      deleteNotes: deleteNotes.value,
    });
    deleteVisible.value = false;
    books.value = books.value.filter((book) => book.id !== deletingBook.value!.id);
    ElMessage.success(deleteNotes.value ? '书籍及相关笔记已删除' : '书籍已删除，笔记已保留');
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '删除失败');
  } finally {
    deleting.value = false;
  }
}

async function savePlacement(command: string, book: BookDisplayVo) {
  saving.value = true;
  const [kind, value] = command.split(':');
  try {
    await window.electron.book.placeBook({
      bookId: Number(book.id),
      shelfId: kind === 'shelf' ? Number(value) : book.shelfId || 0,
      category: kind === 'category' ? value : book.category,
    });
    openBookMenu.value = '';
    await load();
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '保存失败');
  } finally {
    saving.value = false;
  }
}

function categoryLabel(path: string) {
  let nodes = categories.value;
  const labels: string[] = [];
  for (const id of path?.split('/') || []) {
    const node = nodes.find((item) => String(item.value) === id);
    if (!node) return path || '未分类';
    labels.push(node.label);
    nodes = node.children || [];
  }
  return labels.join(' / ') || '未分类';
}

watch(
  () => route.params.shelf_id,
  (id) => {
    selectedShelf.value = String(id || 'all');
  },
  { immediate: true },
);
onMounted(load);
</script>

<template>
  <section class="bookshelf-page">
    <header class="shelf-header">
      <div>
        <h1>书架</h1>
        <p>整理书籍，留一处安心阅读的地方</p>
      </div>
      <div>
        <el-button @click="managerVisible = true">管理书架与分类</el-button>
        <el-button type="primary" @click="addBook?.handleBookAdd()">导入书籍</el-button>
      </div>
    </header>
    <div class="shelf-filters">
      <el-select v-model="selectedShelf" aria-label="筛选书架">
        <el-option label="全部书籍" value="all" /><el-option label="未分配书架" value="0" />
        <el-option
          v-for="shelf in shelves"
          :key="shelf.id"
          :label="shelf.name"
          :value="String(shelf.id)"
        />
      </el-select>
      <el-cascader
        v-model="selectedCategory"
        :options="categories"
        :props="categoryProps"
        clearable
        placeholder="全部分类"
        aria-label="筛选分类"
      />
      <span>{{ filteredBooks.length }} 本书</span>
    </div>
    <p v-if="loadError" role="alert">
      {{ loadError }} <el-button text @click="load">重试</el-button>
    </p>
    <div v-else-if="filteredBooks.length" class="book-grid">
      <article v-for="book in filteredBooks" :key="book.id" class="shelf-book">
        <el-popover
          :visible="openBookMenu === book.id"
          trigger="click"
          placement="bottom-end"
          :width="160"
          :persistent="false"
          :popper-style="{ padding: '5px' }"
          @update:visible="openBookMenu = $event ? book.id : ''"
        >
          <template #reference>
            <button
              type="button"
              class="book-more book-more-trigger"
              :aria-label="`${book.title}的更多操作`"
              title="更多操作"
            >
              <el-icon aria-hidden="true"><MoreFilled /></el-icon>
            </button>
          </template>
          <div role="menu" :aria-label="`${book.title}的更多操作`">
            <BookPlacementMenuItem
              :item="placementMenu(book)"
              :disabled="saving"
              @select="savePlacement($event, book)"
            />
            <button
              type="button"
              role="menuitem"
              class="delete-book-action"
              :disabled="saving"
              @click="confirmDelete(book)"
            >
              删除书籍
            </button>
          </div>
        </el-popover>
        <router-link
          class="book-open"
          :to="{ name: 'ReaderView', params: { bookId: book.id } }"
          :aria-label="`阅读《${book.title}》`"
        >
          <BookCover :title="book.title" :src="book.coverImg" :author="book.authorName" />
          <strong :title="book.title">{{ book.title }}</strong>
        </router-link>
        <p v-if="book.authorName && book.authorName !== '未知作者'" class="book-author">
          {{ book.authorName }}
        </p>
        <p class="book-category">{{ categoryLabel(book.category) }}</p>
      </article>
    </div>
    <el-empty v-else description="书架里还没有书籍" />
    <AddBook ref="addBook" @imported="load" />

    <el-dialog
      v-model="deleteVisible"
      title="删除书籍"
      width="min(460px, 90vw)"
      :close-on-click-modal="false"
      :close-on-press-escape="!deleting"
      :show-close="!deleting"
    >
      <p class="delete-book-title">《{{ deletingBook?.title }}》</p>
      <p>是否同时删除所有笔记？</p>
      <el-radio-group v-model="deleteNotes" class="delete-options" :disabled="deleting">
        <el-radio :value="false">否，保留灵感小簿和划词记录</el-radio>
        <el-radio :value="true">是，同时删除本书的所有笔记</el-radio>
      </el-radio-group>
      <p class="muted">仅删除书架中的书籍，本地原书文件保留。同步删除的笔记无法恢复。</p>
      <template #footer>
        <el-button :disabled="deleting" @click="deleteVisible = false">取消</el-button>
        <el-button type="danger" :loading="deleting" @click="removeBook">确认删除</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="managerVisible" title="管理书架与分类" width="min(760px, 90vw)">
      <div class="catalog-panels">
        <section>
          <header>
            <h3>书架</h3>
            <el-button text :disabled="busy" @click="editItem('shelf')">新建书架</el-button>
          </header>
          <div v-for="shelf in shelves" :key="shelf.id" class="catalog-row">
            <div class="catalog-name">{{ shelf.name }}</div>
            <el-button text :disabled="busy" @click="editItem('shelf', shelf)">重命名</el-button>
            <el-button text :disabled="busy" @click="removeItem('shelf', shelf.id)">删除</el-button>
          </div>
          <p v-if="!shelves.length" class="catalog-empty muted">暂无书架，可新建书架整理书籍。</p>
        </section>
        <section>
          <header>
            <h3>分类</h3>
            <el-button text :disabled="busy" @click="editItem('category')">新建分类</el-button>
          </header>
          <el-tree
            :data="categories"
            node-key="value"
            empty-text="暂无分类"
            default-expand-all
            :expand-on-click-node="false"
            :props="{ label: 'label', children: 'children' }"
          >
            <template #default="{ data }">
              <div class="catalog-row category-row">
                <div class="catalog-name" :title="data.label">{{ data.label }}</div>
                <el-button
                  text
                  size="small"
                  :disabled="busy"
                  @click.stop="editItem('category', undefined, Number(data.value))"
                >
                  子分类
                </el-button>
                <el-button
                  text
                  size="small"
                  :disabled="busy"
                  @click.stop="editItem('category', { id: Number(data.value), name: data.label })"
                >
                  重命名
                </el-button>
                <el-button
                  text
                  size="small"
                  :disabled="busy"
                  @click.stop="removeItem('category', Number(data.value))"
                >
                  删除
                </el-button>
              </div>
            </template>
          </el-tree>
        </section>
      </div>
      <p class="catalog-hint">
        <el-icon aria-hidden="true"><InfoFilled /></el-icon>
        <span>删除前请移出书架内的书籍，或移除分类下的书籍归属与子分类。</span>
      </p>
    </el-dialog>
  </section>
</template>

<style scoped>
.bookshelf-page {
  max-width: 1280px;
  margin: auto;
}
.shelf-header,
.shelf-filters,
.catalog-panels header,
.catalog-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.shelf-header {
  justify-content: space-between;
  flex-wrap: wrap;
  margin-bottom: 24px;
}
h1 {
  margin: 0;
  font-size: 24px;
}
.shelf-header p,
.muted {
  color: var(--app-subtle);
  font-size: 13px;
}
.shelf-filters {
  flex-wrap: wrap;
  margin-bottom: 28px;
}
.shelf-filters .el-select,
.shelf-filters .el-cascader {
  width: 200px;
}
.shelf-filters > span {
  color: var(--app-subtle);
  font-size: 13px;
}
.book-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 28px 24px;
}
.shelf-book {
  position: relative;
  min-width: 0;
  padding: 24px 18px 18px;
  border-bottom: 1px solid var(--app-border);
}
.book-more {
  position: absolute;
  top: -4px;
  left: calc(18px + var(--book-width, 132px) - 8px);
}
.book-more-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--app-subtle);
  cursor: pointer;
}
.book-more-trigger:hover,
.book-more-trigger[aria-expanded='true'] {
  background: var(--app-tint);
  color: var(--app-accent);
}
.book-more-trigger:focus-visible,
.book-open:focus-visible {
  outline: 2px solid var(--app-accent);
  outline-offset: 3px;
}
.book-open {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 22px;
  width: 100%;
  padding: 0;
  background: none;
  border: 0;
  font: inherit;
  color: inherit;
  cursor: pointer;
  border-radius: 4px;
  text-decoration: none;
}
.book-open:hover strong,
.book-open:focus-visible strong {
  color: var(--app-accent);
}
.book-open:hover :deep(.book-cover-frame),
.book-open:focus-visible :deep(.book-cover-frame) {
  transform: translateY(-4px) rotate(-1deg);
}
.book-open strong {
  align-self: stretch;
  min-height: 3.2em;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.6;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.shelf-book > p {
  font-size: 12px;
  color: var(--app-subtle);
  margin: 6px 0 0;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.book-category {
  display: inline-block;
  padding: 2px 7px;
  border-radius: 3px;
  background: var(--app-tint);
}
.delete-book-title {
  font-weight: 600;
  overflow-wrap: anywhere;
}
.delete-options {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  margin: 8px 0;
}
.delete-options .el-radio {
  margin-right: 0;
  white-space: normal;
}
.delete-book-action {
  display: block;
  width: 100%;
  margin-top: 5px;
  padding: 9px 14px;
  border: 0;
  border-top: 1px solid var(--app-border);
  background: transparent;
  color: var(--app-danger);
  font: inherit;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}
.delete-book-action:hover,
.delete-book-action:focus-visible {
  background: var(--app-tint);
}
.delete-book-action:disabled {
  cursor: default;
  opacity: 0.5;
}
.catalog-panels {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
  gap: 16px;
}
.catalog-panels section {
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--app-border);
  border-radius: 8px;
  background: var(--app-solid);
}
.catalog-panels header {
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--app-border);
}
.catalog-panels h3 {
  margin: 0;
  font-size: 16px;
}
.catalog-empty,
.catalog-panels :deep(.el-tree__empty-block) {
  min-height: 140px;
}
.catalog-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  text-align: center;
  line-height: 1.6;
}
.catalog-hint {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 16px 0 0;
  padding: 12px;
  border-radius: 6px;
  background: var(--app-soft);
  color: var(--app-muted);
  font-size: 13px;
  line-height: 1.6;
}
.catalog-hint .el-icon {
  flex-shrink: 0;
  margin-top: 2px;
  font-size: 16px;
}
.catalog-row {
  gap: 2px;
  min-width: 0;
  padding: 4px 0;
}
.catalog-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.catalog-row .el-button + .el-button {
  margin-left: 0;
}
.category-row {
  flex: 1;
}
.catalog-panels :deep(.el-tree-node__content) {
  height: 40px;
}
@media (max-width: 800px) {
  .catalog-panels {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .book-open:hover :deep(.book-cover-frame),
  .book-open:focus-visible :deep(.book-cover-frame) {
    transform: none;
  }
}
</style>
