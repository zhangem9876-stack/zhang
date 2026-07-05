# Dify Cloud 工作流搭建指引

按本指引在 **Dify Cloud** 搭建「销售出库日报原型」工作流，对应 REQ-01 ~ REQ-05。

## 节点拓扑

```
[User Input]  raw_datasets (文件列表)
      ↓
[Iteration]   遍历 raw_datasets
      ↓ (内部)
  [Document Extractor] → [Code: parse_preview]
      ↓
[Variable Aggregator]  合并 parsed_chunk
      ↓
[Code: merge_datasets]  生成 preview_markdown
      ↓
[Human Input]  WebApp 展示预览，确认/取消
      ↓ 确认
[Code: clean_standardize]
      ↓
[LLM: 自然语言洞察]
      ↓
[End]  输出 daily_report
```

---

## Step 1 — User Input

| 字段 | 配置 |
|------|------|
| 类型 | 文件列表 |
| 变量名 | `raw_datasets` |
| 标签 | 上传原始数据集（CSV） |
| 支持类型 | Document |
| 最大数量 | 10 |
| 必填 | 是 |

---

## Step 2 — Iteration + Document Extractor + Code

### Iteration

- 输入列表：`{{#user_input.raw_datasets#}}`
- 迭代变量：`current_file`

### Document Extractor（迭代内）

- 输入：`{{#iteration.current_file#}}` 或当前文件变量
- 输出：`text`

### Code: parse_preview（迭代内）

复制 `code_parse_preview.py` 内容。

| 输入变量 | 来源 |
|----------|------|
| `extracted_text` | Document Extractor.text |
| `file_name` | current_file.name |

| 输出变量 | 类型 |
|----------|------|
| `parsed_chunk` | object |

---

## Step 3 — Variable Aggregator + Code: merge_datasets

### Variable Aggregator

- 聚合 Iteration 输出的 `parsed_chunk` 数组

### Code: merge_datasets

复制 `code_merge_datasets.py` 内容。

| 输入 | 来源 |
|------|------|
| `aggregated_chunks` | Variable Aggregator.output |

| 输出 | 类型 |
|------|------|
| `parse_preview` | object |

---

## Step 4 — Human Input（人工介入）

| 配置 | 值 |
|------|-----|
| 发送方式 | WebApp |
| 超时 | 3 天 |

### 表单字段

1. **数据预览**（段落，预填，只读）
   - 值：`{{#merge_datasets.parse_preview.preview_markdown#}}`

2. **决策按钮**
   - `确认开始清洗`
   - `取消`

### 分支

- `确认开始清洗` → Code: clean_standardize
- `取消` → End（message: 用户已取消）
- `timeout` → End（message: 确认超时）

---

## Step 5 — Code: clean_standardize

复制 `code_clean_standardize.py` 内容。

| 输入 | 来源 |
|------|------|
| `all_records` | merge_datasets.parse_preview.all_records |
| `mapping_records` | merge_datasets.parse_preview.mapping_records |

| 输出 | 类型 |
|------|------|
| `cleaned_data` | object |

---

## Step 6 — LLM: 自然语言洞察

| 配置 | 值 |
|------|-----|
| 模型 | 任选已配置模型 |
| 温度 | 0.3 |

- **系统提示词**：复制 `llm_system_prompt.txt`
- **用户提示词**：复制 `llm_user_prompt.txt`

---

## Step 7 — End

| 输出变量 | 来源 |
|----------|------|
| `daily_report` | LLM.text |
| `cleaned_summary` | clean_standardize.cleaned_data |

---

## 发布与测试

1. 保存工作流 → **发布**
2. 打开 **WebApp** 链接
3. 上传 `prototype/data/` 下 3 个 CSV
4. 查看预览 → 点击「确认开始清洗」
5. 在结果区查看 Markdown 日报

### 测试数据

```
prototype/data/sales_outbound_east_20260705.csv
prototype/data/sales_outbound_south_20260705.csv
prototype/data/sales_channel_mapping.csv
```

预期：6 条出库记录，总金额 ¥102,250。

---

## 简化版（无 Iteration）

若 Dify 版本不支持 Iteration 或需快速验证：

1. User Input 改为 **单文件** 变量 `raw_csv`
2. Document Extractor → Code（合并 parse + merge 逻辑为单节点）
3. 其余节点不变

本地原型页 `prototype/web/index.html` 已支持多文件，可用于演示完整 UX。

---

## 联调 API（可选）

发布后在「访问 API」获取 Key，调用：

```bash
curl -X POST 'https://api.dify.ai/v1/workflows/run' \
  -H 'Authorization: Bearer YOUR_API_KEY' \
  -H 'Content-Type: application/json' \
  -d '{
    "inputs": {},
    "response_mode": "blocking",
    "user": "prototype-user"
  }'
```

> 文件上传需使用 `files` 字段，详见 Dify Workflow File Upload 文档。
