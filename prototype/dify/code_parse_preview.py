"""
Dify Code 节点：parse_preview
位置：Document Extractor → 本节点
输入：extracted_text (str), file_name (str) — 迭代内单文件
输出：parsed_chunk (object)

说明：在 Iteration 内对每个文件执行；外层需 Variable Aggregator 合并。
若不用 Iteration，可将多文件 extracted 文本拼接后一次传入 parse_preview_batch。
"""
import csv
import io
import json


OUTBOUND_COLUMNS = {"order_no", "outbound_date", "region", "channel", "sku", "qty", "amount"}
MAPPING_COLUMNS = {"raw_region", "std_region", "raw_channel", "std_channel"}


def _detect_type(headers: set, filename: str) -> str:
    name = filename.lower()
    if "mapping" in name or "映射" in name:
        return "mapping"
    if headers >= {"raw_region", "std_region"} or headers >= {"raw_channel", "std_channel"}:
        return "mapping"
    return "outbound"


def _parse_csv_text(text: str, filename: str) -> dict:
    reader = csv.DictReader(io.StringIO(text.strip()))
    headers = set(reader.fieldnames or [])
    dtype = _detect_type(headers, filename)
    rows = [dict(r) for r in reader]
    return {
        "name": filename,
        "type": dtype,
        "row_count": len(rows),
        "columns": list(reader.fieldnames or []),
        "preview_rows": rows[:5],
        "all_rows": rows,
    }


def main(extracted_text: str, file_name: str) -> dict:
    if not extracted_text or not extracted_text.strip():
        return {"parsed_chunk": {"error": f"{file_name}: 空文件", "all_rows": []}}
    chunk = _parse_csv_text(extracted_text, file_name or "unknown.csv")
    return {"parsed_chunk": chunk}
