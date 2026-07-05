import {
  detectDatasetType,
  cleanAndStandardize,
  buildPreviewMarkdown,
  generatePrototypeReport,
  rowsToMarkdownTable,
} from './data-pipeline.js';

const state = {
  datasets: [],
  allRecords: [],
  mappingRecords: [],
  cleaned: null,
  reportMarkdown: '',
};

const panels = {
  upload: document.getElementById('panel-upload'),
  preview: document.getElementById('panel-preview'),
  confirm: document.getElementById('panel-confirm'),
  report: document.getElementById('panel-report'),
};

const steps = document.querySelectorAll('.step');

function setStep(n) {
  steps.forEach(el => {
    const s = Number(el.dataset.step);
    el.classList.toggle('active', s === n);
    el.classList.toggle('done', s < n);
  });
}

function showPanel(name) {
  Object.values(panels).forEach(p => p.classList.add('hidden'));
  panels[name].classList.remove('hidden');
}

function parseCSVFile(file) {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => resolve({ file, rows: results.data, columns: results.meta.fields || [] }),
      error: reject,
    });
  });
}

async function handleFiles(fileList) {
  const files = Array.from(fileList).filter(f => f.name.toLowerCase().endsWith('.csv'));
  if (!files.length) return;

  state.datasets = [];
  state.allRecords = [];
  state.mappingRecords = [];

  for (const file of files) {
    const { rows, columns } = await parseCSVFile(file);
    const dtype = detectDatasetType(columns, file.name);
    const ds = {
      name: file.name,
      type: dtype,
      row_count: rows.length,
      columns,
      preview_rows: rows.slice(0, 5),
      all_rows: rows,
    };
    state.datasets.push(ds);
    if (dtype === 'mapping') {
      state.mappingRecords.push(...rows);
    } else {
      state.allRecords.push(...rows);
    }
  }

  renderFileList();
  document.getElementById('btn-to-preview').disabled = state.datasets.length === 0;
}

function renderFileList() {
  const ul = document.getElementById('file-list');
  ul.innerHTML = state.datasets.map(ds => `
    <li>
      <span>${ds.name}</span>
      <span>
        <span class="badge badge-${ds.type === 'mapping' ? 'mapping' : 'outbound'}">${ds.type}</span>
        ${ds.row_count} 行
      </span>
    </li>
  `).join('');
}

function renderPreview() {
  const el = document.getElementById('preview-content');
  let html = '';

  for (const ds of state.datasets) {
    html += `<h3>${ds.name} <span class="badge badge-${ds.type === 'mapping' ? 'mapping' : 'outbound'}">${ds.type}</span> (${ds.row_count} 行)</h3>`;
    html += `<p style="color:var(--muted);font-size:0.85rem">列：${ds.columns.join(', ')}</p>`;
    html += marked.parse(rowsToMarkdownTable(ds.preview_rows, ds.columns));
  }

  const total = state.allRecords.length + state.mappingRecords.length;
  html += `<hr><p><strong>合计</strong>：${state.datasets.length} 个文件，${total} 行</p>`;
  el.innerHTML = html;
}

function renderConfirmSummary() {
  const total = state.allRecords.length + state.mappingRecords.length;
  document.getElementById('confirm-summary').innerHTML = `
    <div class="summary-card"><div class="value">${state.datasets.length}</div><div class="label">数据集</div></div>
    <div class="summary-card"><div class="value">${state.allRecords.length}</div><div class="label">出库记录</div></div>
    <div class="summary-card"><div class="value">${state.mappingRecords.length}</div><div class="label">映射规则</div></div>
    <div class="summary-card"><div class="value">${total}</div><div class="label">总行数</div></div>
  `;
}

function renderReport() {
  const c = state.cleaned;
  document.getElementById('report-summary').innerHTML = `
    <div class="summary-card"><div class="value">${c.record_count}</div><div class="label">出库单数</div></div>
    <div class="summary-card"><div class="value">${c.total_qty}</div><div class="label">总数量</div></div>
    <div class="summary-card"><div class="value">¥${c.total_amount.toLocaleString()}</div><div class="label">总金额</div></div>
    <div class="summary-card"><div class="value">${c.report_date}</div><div class="label">报告日期</div></div>
  `;
  document.getElementById('report-content').innerHTML = marked.parse(state.reportMarkdown);
}

function runCleaning() {
  state.cleaned = cleanAndStandardize(state.allRecords, state.mappingRecords);
  state.reportMarkdown = generatePrototypeReport(state.cleaned);
}

// Events
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');

dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  handleFiles(e.dataTransfer.files);
});
fileInput.addEventListener('change', e => handleFiles(e.target.files));

document.getElementById('btn-to-preview').addEventListener('click', () => {
  renderPreview();
  setStep(2);
  showPanel('preview');
});

document.getElementById('btn-back-upload').addEventListener('click', () => {
  setStep(1);
  showPanel('upload');
});

document.getElementById('btn-to-confirm').addEventListener('click', () => {
  renderConfirmSummary();
  setStep(3);
  showPanel('confirm');
});

document.getElementById('btn-cancel').addEventListener('click', () => {
  alert('已取消。数据未清洗。');
  setStep(1);
  showPanel('upload');
});

document.getElementById('btn-confirm-clean').addEventListener('click', () => {
  runCleaning();
  renderReport();
  setStep(4);
  showPanel('report');
});

document.getElementById('btn-download-md').addEventListener('click', () => {
  const blob = new Blob([state.reportMarkdown], { type: 'text/markdown' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `销售日报_${state.cleaned.report_date}.md`;
  a.click();
});

document.getElementById('btn-restart').addEventListener('click', () => {
  state.datasets = [];
  state.allRecords = [];
  state.mappingRecords = [];
  state.cleaned = null;
  document.getElementById('file-list').innerHTML = '';
  document.getElementById('btn-to-preview').disabled = true;
  fileInput.value = '';
  setStep(1);
  showPanel('upload');
});

document.getElementById('btn-load-samples').addEventListener('click', async () => {
  const samplePaths = [
    'data/sales_outbound_east_20260705.csv',
    'data/sales_outbound_south_20260705.csv',
    'data/sales_channel_mapping.csv',
  ];
  try {
    const files = await Promise.all(samplePaths.map(async (path) => {
      const res = await fetch(path);
      const blob = await res.blob();
      const name = path.split('/').pop();
      return new File([blob], name, { type: 'text/csv' });
    }));
    await handleFiles(files);
  } catch (err) {
    alert('加载示例失败。请手动上传 prototype/data/ 下的 CSV 文件，或通过本地 HTTP 服务打开本页面。');
    console.error(err);
  }
});
