# REQ-02：CSV 多数据集导入

## 2.1 需求陈述

业务人员通过 **上传 CSV 文件** 导入销售出库等原始数据，支持**一次上传多个数据集**（多文件），而非 API 拉取。

## 2.2 数据对象

### 2.2.1 主数据集：销售出库

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| order_no | string | 是 | 出库单号 |
| outbound_date | date | 是 | 出库日期 YYYY-MM-DD |
| region | string | 是 | 区域（原始值，待标准化） |
| channel | string | 是 | 渠道（原始值，待标准化） |
| sku | string | 是 | 商品编码 |
| qty | number | 是 | 出库数量 |
| amount | number | 是 | 销售金额 |
| customer | string | 否 | 客户名称 |

### 2.2.2 辅助数据集：映射表（可选）

| 字段 | 说明 |
|------|------|
| raw_region → std_region | 区域名称映射 |
| raw_channel → std_channel | 渠道名称映射 |

示例文件见 `prototype/data/`：

- `sales_outbound_east_20260705.csv` — 华东出库
- `sales_outbound_south_20260705.csv` — 华南出库
- `sales_channel_mapping.csv` — 区域/渠道映射

## 2.3 Dify 实现方式

### User Input 节点配置

| 字段 | 配置 |
|------|------|
| 字段类型 | **文件列表（File List）** |
| 变量名 | `raw_datasets` |
| 标签 | 上传原始数据集（CSV，≤10 个） |
| 支持类型 | Document |
| 上传方式 | 本地 + URL |
| 最大数量 | 10 |
| 必填 | 是 |

### 文件解析链路

```
User Input (raw_datasets: file[])
    ↓
Iteration（遍历每个文件）
    ↓
Document Extractor（提取 CSV 文本）
    ↓
Code: parse_csv（解析为结构化行）
    ↓
Variable Aggregator（合并所有文件记录）
```

> **说明**：Dify Code 节点沙箱**不能**直接读文件，必须先经 Document Extractor 转为文本。

## 2.4 文件识别规则（Code 节点）

| 文件名关键词 | 数据集类型 |
|-------------|-----------|
| `mapping` / `映射` | 映射表 |
| 其他 `.csv` | 销售出库主表 |

## 2.5 验收标准

| # | 验收项 | 通过条件 |
|---|--------|----------|
| B1 | 多文件上传 | WebApp 可一次选 2+ 个 CSV |
| B2 | 解析成功 | Code 节点输出 `all_records` 数组长度 > 0 |
| B3 | 映射可选 | 仅上传出库 CSV 时仍可运行；有映射表时应用映射 |
| B4 | 错误提示 | 空文件 / 缺列时 `parse_error` 非空 |

## 2.6 与下游接口

Code 节点 `parse_preview` 输出：

```json
{
  "datasets": [
    {"name": "sales_outbound_east_20260705.csv", "type": "outbound", "row_count": 3, "preview_rows": [...]},
    {"name": "sales_channel_mapping.csv", "type": "mapping", "row_count": 5, "preview_rows": [...]}
  ],
  "preview_markdown": "## 数据预览\n...",
  "total_rows": 8
}
```

供 REQ-03 人工确认节点展示。
