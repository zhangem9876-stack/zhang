# 销售出库日报 — Dify 入门原型

基于 Dify Cloud 的销售出库日报原型：**CSV 多文件导入 → 手工预览确认 → 清洗标准化 → LLM 洞察 → 日报查看**。

## 快速开始

### 1. 阅读需求分析（按步骤）

| 文档 | 内容 |
|------|------|
| [docs/REQ-01-dify-cloud.md](docs/REQ-01-dify-cloud.md) | Dify 云端部署 |
| [docs/REQ-02-csv-import.md](docs/REQ-02-csv-import.md) | CSV 多数据集导入 |
| [docs/REQ-03-manual-confirm.md](docs/REQ-03-manual-confirm.md) | 手工查看 & 确认门控 |
| [docs/REQ-04-ai-insights.md](docs/REQ-04-ai-insights.md) | Code → LLM 洞察 |
| [docs/REQ-05-report-ui.md](docs/REQ-05-report-ui.md) | 日报界面查看 |

### 2. 本地 Web 原型（可交互演示）

```bash
cd prototype
python3 -m http.server 8080
```

浏览器打开 http://localhost:8080/web/

流程：上传 CSV（或点「加载示例数据」）→ 预览 → 确认清洗 → 查看日报

### 3. Dify Cloud 工作流

按 [prototype/dify/WORKFLOW-SETUP.md](prototype/dify/WORKFLOW-SETUP.md) 在 cloud.dify.ai 搭建节点，代码与提示词见 `prototype/dify/`。

### 4. 示例数据

```
prototype/data/sales_outbound_east_20260705.csv   # 华东出库
prototype/data/sales_outbound_south_20260705.csv  # 华南出库
prototype/data/sales_channel_mapping.csv          # 区域/渠道映射
```

## 目录结构

```
docs/REQ-*.md              # 逐步需求分析
prototype/
  data/                    # 示例 CSV
  dify/                    # Dify 节点代码 & 搭建指引
  web/                     # 可交互 Web 原型
```

## 与 Dify 的对应关系

| 原型步骤 | Dify 节点 |
|----------|-----------|
| 上传 CSV | User Input (file-list) |
| 解析预览 | Iteration + Document Extractor + Code |
| 手工确认 | Human Input (WebApp) |
| 清洗标准化 | Code: clean_standardize |
| 自然语言洞察 | LLM |
| 日报查看 | End / WebApp 输出 |
