const $ = (id) => document.getElementById(id);
let platforms = [];
let editingId;
let querying = false;
const results = new Map();
try {
  const saved = JSON.parse(localStorage.getItem('quota:results') || '[]');
  for (const [id, result] of saved) {
    if (Array.isArray(result.rows) && typeof result.updatedAt === 'string')
      results.set(id, { ...result, cached: true });
  }
} catch {
  results.clear();
  localStorage.removeItem('quota:results');
}
function saveResults() {
  localStorage.setItem(
    'quota:results',
    JSON.stringify([...results].map(([id, { rows, updatedAt }]) => [id, { rows, updatedAt }])),
  );
}
const labels = {
  available: '有额度',
  expired: '已到期',
  today: '今日到期 · 待确认',
  empty: '已耗尽',
  unknown: '未知',
};
const fmt = (value) => (value === null ? '未知' : value.toLocaleString('zh-CN'));
const current = () => platforms.find((p) => p.id === $('platform').value);
const typeLabels = {
  Text: '文本',
  Vision: '视觉',
  Multimodal: '多模态',
  Audio: '音频',
  Embedding: '向量',
};
// 百炼 CLI 用“-”表示能力标签未匹配到类型，与未提供类型的记录统一归类。
const modelTypeOf = (row) => (row.type === '-' ? '' : row.type);

async function api(promise) {
  const result = await promise;
  if (result.error) throw new Error(result.error);
  return result.data;
}
function message(text, error = false) {
  $('message').textContent = text;
  $('message').classList.toggle('error', error);
}
const state = globalThis.quotaState;
function expiring(row) {
  const days = row.expires
    ? (new Date(`${row.expires}T00:00:00`) - new Date(new Date().setHours(0, 0, 0, 0))) / 86400000
    : Infinity;
  return row.remaining > 0 && days >= 0 && days <= 7;
}
function cell(tr, text) {
  const td = document.createElement('td');
  td.textContent = text;
  tr.append(td);
  return td;
}
function render() {
  const p = current();
  const result = results.get(p?.id);
  $('edit').disabled = !p || querying;
  $('refresh').disabled = !p || querying;
  $('login').hidden = p?.type !== 'bailian';
  $('login').disabled = querying;
  $('login').textContent = result ? '重新登录 / 切换账号' : '登录百炼控制台';
  $('platform').disabled = querying;
  $('add').disabled = querying;
  const rows = result?.rows || [];
  const selectedType = $('modelType').value;
  const types = [...new Set(rows.map(modelTypeOf))].sort((a, b) => a.localeCompare(b));
  $('modelType').replaceChildren(
    new Option('全部模型类型', ''),
    ...types.map(
      (type) =>
        new Option(
          typeLabels[type] ? `${typeLabels[type]}（${type}）` : type || '其他模型',
          JSON.stringify(type),
        ),
    ),
  );
  $('modelType').value = types.some((type) => JSON.stringify(type) === selectedType)
    ? selectedType
    : '';
  $('available').textContent = result ? rows.filter((r) => state(r) === 'available').length : '—';
  $('expiring').textContent = result ? rows.filter(expiring).length : '—';
  $('count').textContent = result ? rows.length : '—';
  $('updated').textContent = result
    ? `${new Date(result.updatedAt).toLocaleString('zh-CN')}${result.cached ? '（缓存）' : ''}`
    : '尚未查询';
  const search = $('search').value.trim().toLowerCase();
  const filter = $('filter').value;
  const modelType = $('modelType').value;
  const visible = rows.filter(
    (r) =>
      (!modelType || JSON.stringify(modelTypeOf(r)) === modelType) &&
      `${r.model} ${r.type}`.toLowerCase().includes(search) &&
      (filter === 'all' ||
        (filter === 'available'
          ? state(r) === 'available'
          : filter === 'expiring'
            ? expiring(r)
            : state(r) !== 'available')),
  );
  visible.sort((a, b) =>
    $('sort').value === 'model'
      ? a.model.localeCompare(b.model)
      : $('sort').value === 'remaining'
        ? (b.remaining ?? -1) - (a.remaining ?? -1)
        : (a.expires || '9999').localeCompare(b.expires || '9999'),
  );
  $('rows').replaceChildren();
  for (const r of visible) {
    const tr = document.createElement('tr');
    const model = cell(tr, r.model);
    const type = document.createElement('small');
    type.textContent = modelTypeOf(r) || '其他模型';
    model.append(type);
    const quota = cell(tr, '');
    if (r.total > 0 && r.remaining !== null) {
      const bar = document.createElement('progress');
      bar.max = r.total;
      bar.value = r.remaining;
      bar.setAttribute('aria-label', `${r.model} 剩余额度`);
      quota.append(bar);
    }
    quota.append(document.createTextNode(`${fmt(r.remaining)} / ${fmt(r.total)} ${r.unit}`));
    cell(tr, r.expires || '未知');
    const status = document.createElement('span');
    status.className = `badge ${state(r)}`;
    status.textContent = labels[state(r)];
    cell(tr, '').append(status);
    cell(tr, r.autoStop === true ? '已开启' : r.autoStop === false ? '未开启' : '未知 / 不支持');
    const copy = document.createElement('button');
    copy.textContent = '复制';
    copy.setAttribute('aria-label', `复制模型 ${r.model}`);
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(r.model);
        message(`已复制 ${r.model}`);
      } catch {
        message('复制失败，请手动选择模型名称复制', true);
      }
    };
    cell(tr, '').append(copy);
    $('rows').append(tr);
  }
  $('empty').hidden = visible.length > 0;
  $('empty').textContent = !p
    ? '添加平台后开始查询。'
    : !result
      ? '完成平台配置或控制台登录后，点击刷新额度。'
      : '当前条件下没有模型。';
}
async function load(selectedId) {
  platforms = await api(window.quota.list());
  $('platform').replaceChildren(...platforms.map((p) => new Option(p.name, p.id)));
  if (platforms.some((p) => p.id === selectedId)) $('platform').value = selectedId;
  if (current()) localStorage.setItem('quota:platform', current().id);
  else localStorage.removeItem('quota:platform');
  for (const id of results.keys()) {
    if (!platforms.some((p) => p.id === id)) results.delete(id);
  }
  saveResults();
  render();
}
function showSettings(p) {
  editingId = p?.id;
  $('name').value = p?.name || '';
  $('type').value = p?.type || 'bailian';
  $('cliPath').value = p?.cliPath || '';
  $('profile').value = p?.profile || '';
  $('region').value = p?.region || 'cn-beijing';
  $('url').value = p?.url || '';
  $('headers').value = '';
  $('headers').placeholder = p?.hasHeaders ? '已保存加密请求头；留空保留' : '{}';
  $('formError').textContent = '';
  $('remove').hidden = !p;
  changeType();
  $('settings').showModal();
}
function changeType() {
  $('bailianFields').hidden = $('type').value !== 'bailian';
  $('httpFields').hidden = $('type').value !== 'http';
  $('url').required = $('type').value === 'http';
}
$('type').onchange = changeType;
$('add').onclick = () => showSettings();
$('edit').onclick = () => showSettings(current());
$('cancel').onclick = () => $('settings').close();
$('pick').onclick = async () => {
  try {
    const file = await api(window.quota.pickCli());
    if (file) $('cliPath').value = file;
  } catch (e) {
    $('formError').textContent = e.message;
  }
};
$('form').onsubmit = async (event) => {
  event.preventDefault();
  try {
    const p = await api(
      window.quota.save({
        id: editingId,
        name: $('name').value,
        type: $('type').value,
        cliPath: $('cliPath').value,
        profile: $('profile').value,
        region: $('region').value,
        url: $('url').value,
        headers: $('headers').value,
      }),
    );
    results.delete(p.id);
    await load(p.id);
    $('settings').close();
    message('平台配置已保存，请刷新额度。');
  } catch (e) {
    $('formError').textContent = e.message;
  }
};
$('remove').onclick = async () => {
  // eslint-disable-next-line no-alert -- 删除平台配置前需要用户确认。
  if (!confirm('删除此平台配置？')) return;
  try {
    await api(window.quota.remove(editingId));
    results.delete(editingId);
    await load();
    $('settings').close();
    message('平台配置已删除。');
  } catch (e) {
    $('formError').textContent = e.message;
  }
};
$('platform').onchange = () => {
  localStorage.setItem('quota:platform', current().id);
  message('');
  render();
};
for (const id of ['search', 'modelType', 'filter', 'sort']) $(id).addEventListener('input', render);
async function refresh() {
  const p = current();
  if (!p || querying) return;
  querying = true;
  render();
  message(results.get(p.id)?.cached ? '已恢复上次查询结果，正在刷新额度…' : '正在查询额度…');
  try {
    results.set(p.id, await api(window.quota.query(p.id)));
    saveResults();
    message('额度已刷新。');
  } catch (e) {
    message(
      `${e.message}${results.has(p.id) ? '。当前仍显示上次查询结果，请留意查询时间。' : ''}`,
      true,
    );
  } finally {
    querying = false;
    render();
  }
}
$('refresh').onclick = refresh;
$('login').onclick = async () => {
  const p = current();
  if (!p || querying) return;
  querying = true;
  render();
  message('请在打开的浏览器中完成百炼控制台登录，最长等待 5 分钟…');
  let loggedIn = false;
  try {
    await api(window.quota.login(p.id));
    results.delete(p.id);
    saveResults();
    loggedIn = true;
  } catch (e) {
    message(e.message, true);
  } finally {
    querying = false;
    render();
  }
  if (loggedIn) await refresh();
};
load(localStorage.getItem('quota:platform'))
  .then(refresh)
  .catch((e) => message(e.message, true));
