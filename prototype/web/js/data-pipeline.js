/**
 * 与 Dify Code 节点 clean_standardize 逻辑一致的本地实现
 */
const DEFAULT_REGION_MAP = {
  华东区: '华东', 华东: '华东',
  华南区: '华南', 华南: '华南',
  华北区: '华北', 华北: '华北',
  华西: '华西',
};

const DEFAULT_CHANNEL_MAP = {
  经销商: '经销商', 分销: '经销商',
  电商: '电商', 线上: '电商',
  直营: '直营', 门店: '直营',
};

function detectDatasetType(headers, filename) {
  const name = filename.toLowerCase();
  if (name.includes('mapping') || name.includes('映射')) return 'mapping';
  const h = new Set(headers);
  if (h.has('raw_region') && h.has('std_region')) return 'mapping';
  if (h.has('raw_channel') && h.has('std_channel')) return 'mapping';
  return 'outbound';
}

function buildMaps(mappingRecords) {
  const regionMap = { ...DEFAULT_REGION_MAP };
  const channelMap = { ...DEFAULT_CHANNEL_MAP };
  for (const m of mappingRecords) {
    if (m.raw_region && m.std_region) regionMap[m.raw_region.trim()] = m.std_region.trim();
    if (m.raw_channel && m.std_channel) channelMap[m.raw_channel.trim()] = m.std_channel.trim();
  }
  return { regionMap, channelMap };
}

function cleanAndStandardize(allRecords, mappingRecords) {
  const { regionMap, channelMap } = buildMaps(mappingRecords || []);
  const cleaned = [];

  for (const r of allRecords) {
    const qty = parseFloat(r.qty);
    const amount = parseFloat(r.amount);
    if (isNaN(qty) || qty <= 0) continue;

    const rawRegion = String(r.region || '').trim();
    const rawChannel = String(r.channel || '').trim();

    cleaned.push({
      order_no: String(r.order_no || '').trim(),
      date: String(r.outbound_date || '').slice(0, 10),
      region: regionMap[rawRegion] || rawRegion || '其他',
      channel: channelMap[rawChannel] || rawChannel || '其他',
      sku: r.sku || '',
      qty,
      amount: Math.round(amount * 100) / 100,
      customer: r.customer || '',
    });
  }

  const byRegion = {};
  const byChannel = {};
  let totalQty = 0;
  let totalAmount = 0;
  let reportDate = new Date().toISOString().slice(0, 10);

  for (const item of cleaned) {
    totalQty += item.qty;
    totalAmount += item.amount;
    if (item.date) reportDate = item.date;

    for (const [key, bucket] of [[item.region, byRegion], [item.channel, byChannel]]) {
      if (!bucket[key]) bucket[key] = { qty: 0, amount: 0, orders: 0 };
      bucket[key].qty += item.qty;
      bucket[key].amount = Math.round((bucket[key].amount + item.amount) * 100) / 100;
      bucket[key].orders += 1;
    }
  }

  return {
    report_date: reportDate,
    record_count: cleaned.length,
    total_qty: totalQty,
    total_amount: Math.round(totalAmount * 100) / 100,
    by_region: byRegion,
    by_channel: byChannel,
    details: cleaned.slice(0, 50),
  };
}

function rowsToMarkdownTable(rows, columns) {
  if (!rows.length) return '_（无数据）_';
  const cols = columns.length ? columns : Object.keys(rows[0]);
  const header = '| ' + cols.join(' | ') + ' |';
  const sep = '| ' + cols.map(() => '---').join(' | ') + ' |';
  const body = rows.slice(0, 5).map(r =>
    '| ' + cols.map(c => String(r[c] ?? '')).join(' | ') + ' |'
  );
  return [header, sep, ...body].join('\n');
}

function buildPreviewMarkdown(datasets) {
  const lines = ['## 📂 数据预览', ''];
  let totalRows = 0;

  for (const ds of datasets) {
    totalRows += ds.row_count;
    lines.push(`### ${ds.name}（${ds.type}，${ds.row_count} 行）`);
    lines.push(`列：${ds.columns.join(', ')}`);
    lines.push('');
    lines.push(rowsToMarkdownTable(ds.preview_rows, ds.columns));
    lines.push('');
  }

  lines.push('---');
  lines.push(`**合计**：${datasets.length} 个文件，${totalRows} 行`);
  lines.push('');
  lines.push('请确认数据无误后，点击 **「确认开始清洗」**。');
  return lines.join('\n');
}

/** 原型模式：无 LLM API 时用规则生成日报骨架 */
function generatePrototypeReport(cleaned) {
  const pct = (part, total) => total ? ((part / total) * 100).toFixed(1) : '0.0';

  const regionRows = Object.entries(cleaned.by_region)
    .map(([r, v]) => `| ${r} | ${v.orders} | ${v.qty} | ${v.amount.toLocaleString()} |`)
    .join('\n');

  const channelRows = Object.entries(cleaned.by_channel)
    .map(([c, v]) => `| ${c} | ${v.orders} | ${v.qty} | ${v.amount.toLocaleString()} |`)
    .join('\n');

  const topRegion = Object.entries(cleaned.by_region)
    .sort((a, b) => b[1].amount - a[1].amount)[0];
  const topChannel = Object.entries(cleaned.by_channel)
    .sort((a, b) => b[1].amount - a[1].amount)[0];

  const insights = [];
  if (topRegion) {
    insights.push(`1. ${topRegion[0]}区域销售额最高（¥${topRegion[1].amount.toLocaleString()}），占总销售额 ${pct(topRegion[1].amount, cleaned.total_amount)}%`);
  }
  if (topChannel) {
    insights.push(`2. ${topChannel[0]}渠道贡献最大，金额 ¥${topChannel[1].amount.toLocaleString()}`);
  }
  insights.push(`3. 今日共 ${cleaned.record_count} 笔出库，总数量 ${cleaned.total_qty} 件`);

  return `## 📊 销售日报 - ${cleaned.report_date}

> 原型模式：本地规则生成。接入 Dify LLM 后将替换为自然语言洞察。

### 一、总体概览
- 出库单数：**${cleaned.record_count}** 笔
- 总数量：**${cleaned.total_qty}** 件
- 总金额：**¥${cleaned.total_amount.toLocaleString()}**

### 二、分区域表现
| 区域 | 订单数 | 数量 | 金额(元) |
|------|--------|------|----------|
${regionRows || '| - | - | - | - |'}

### 三、分渠道表现
| 渠道 | 订单数 | 数量 | 金额(元) |
|------|--------|------|----------|
${channelRows || '| - | - | - | - |'}

### 四、关键洞察
${insights.join('\n')}

### 五、行动建议
1. 跟进 ${topRegion ? topRegion[0] : '重点'} 区域大单客户补货需求
2. 保障 ${topChannel ? topChannel[0] : '主力'} 渠道热销 SKU 库存
`;
}

export { detectDatasetType, cleanAndStandardize, buildPreviewMarkdown, generatePrototypeReport, rowsToMarkdownTable };
