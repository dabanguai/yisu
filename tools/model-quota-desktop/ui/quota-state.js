function quotaState(row, now = new Date()) {
  // 平台仅返回日期，到期当天待控制台确认，不计入有额度模型。
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (row.expires && row.expires < today) return 'expired';
  if (row.expires === today) return 'today';
  if (row.remaining === null) return 'unknown';
  if (row.remaining === 0) return 'empty';
  return 'available';
}
if (typeof module !== 'undefined') module.exports = quotaState;
