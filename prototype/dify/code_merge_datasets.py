"""
Dify Code 节点：merge_datasets
位置：Iteration 之后
输入：aggregated_chunks (array) — Variable Aggregator 合并的 parsed_chunk 列表
输出：parse_preview (object) — 供人工确认节点展示
"""
import json


def _rows_to_markdown_table(rows: list, columns: list) -> str:
    if not rows:
        return "_（无数据）_"
    cols = columns or list(rows[0].keys())
    header = "| " + " | ".join(cols) + " |"
    sep = "| " + " | ".join(["---"] * len(cols)) + " |"
    body = []
    for r in rows[:5]:
        body.append("| " + " | ".join(str(r.get(c, "")) for c in cols) + " |")
    return "\n".join([header, sep] + body)


def main(aggregated_chunks: list) -> dict:
    if isinstance(aggregated_chunks, str):
        aggregated_chunks = json.loads(aggregated_chunks)

    datasets = []
    all_records = []
    mapping_records = []
    errors = []

    for item in aggregated_chunks or []:
        chunk = item.get("parsed_chunk", item) if isinstance(item, dict) else {}
        if chunk.get("error"):
            errors.append(chunk["error"])
            continue
        datasets.append({
            "name": chunk.get("name"),
            "type": chunk.get("type"),
            "row_count": chunk.get("row_count", 0),
            "columns": chunk.get("columns", []),
            "preview_rows": chunk.get("preview_rows", []),
        })
        rows = chunk.get("all_rows", [])
        if chunk.get("type") == "mapping":
            mapping_records.extend(rows)
        else:
            all_records.extend(rows)

    lines = ["## 📂 数据预览", ""]
    if errors:
        lines.append("### ⚠️ 解析告警")
        for e in errors:
            lines.append(f"- {e}")
        lines.append("")

    for ds in datasets:
        lines.append(f"### {ds['name']}（{ds['type']}，{ds['row_count']} 行）")
        lines.append(f"列：{', '.join(ds['columns'])}")
        lines.append("")
        lines.append(_rows_to_markdown_table(ds["preview_rows"], ds["columns"]))
        lines.append("")

    lines.append("---")
    lines.append(f"**合计**：{len(datasets)} 个文件，{len(all_records) + len(mapping_records)} 行")
    lines.append("")
    lines.append("请确认数据无误后，点击 **「确认开始清洗」**。")

    return {
        "parse_preview": {
            "datasets": datasets,
            "preview_markdown": "\n".join(lines),
            "total_rows": len(all_records) + len(mapping_records),
            "dataset_count": len(datasets),
            "all_records": all_records,
            "mapping_records": mapping_records,
        }
    }
