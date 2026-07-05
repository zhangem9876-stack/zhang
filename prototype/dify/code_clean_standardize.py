"""
Dify Code 节点：clean_standardize
位置：人工介入 [确认] 分支之后
输入：all_records (array), mapping_records (array) — 来自 parse_preview
输出：cleaned_data (object)
"""
import json
from datetime import datetime


DEFAULT_REGION_MAP = {
    "华东区": "华东", "华东": "华东",
    "华南区": "华南", "华南": "华南",
    "华北区": "华北", "华北": "华北",
    "华西": "华西",
}
DEFAULT_CHANNEL_MAP = {
    "经销商": "经销商", "分销": "经销商",
    "电商": "电商", "线上": "电商",
    "直营": "直营", "门店": "直营",
}


def _build_maps(mapping_records: list) -> tuple[dict, dict]:
    region_map = dict(DEFAULT_REGION_MAP)
    channel_map = dict(DEFAULT_CHANNEL_MAP)
    for m in mapping_records or []:
        if m.get("raw_region") and m.get("std_region"):
            region_map[str(m["raw_region"]).strip()] = str(m["std_region"]).strip()
        if m.get("raw_channel") and m.get("std_channel"):
            channel_map[str(m["raw_channel"]).strip()] = str(m["std_channel"]).strip()
    return region_map, channel_map


def main(all_records: list, mapping_records: list = None) -> dict:
    if isinstance(all_records, str):
        all_records = json.loads(all_records)
    if isinstance(mapping_records, str):
        mapping_records = json.loads(mapping_records)

    region_map, channel_map = _build_maps(mapping_records or [])

    cleaned = []
    for r in all_records or []:
        try:
            qty = float(r.get("qty", 0) or 0)
            amount = float(r.get("amount", 0) or 0)
        except (TypeError, ValueError):
            continue
        if qty <= 0:
            continue

        raw_region = str(r.get("region", "")).strip()
        raw_channel = str(r.get("channel", "")).strip()
        date_str = str(r.get("outbound_date", ""))[:10]

        cleaned.append({
            "order_no": str(r.get("order_no", "")).strip(),
            "date": date_str,
            "region": region_map.get(raw_region, raw_region or "其他"),
            "channel": channel_map.get(raw_channel, raw_channel or "其他"),
            "sku": r.get("sku", ""),
            "qty": qty,
            "amount": round(amount, 2),
            "customer": r.get("customer", ""),
        })

    by_region = {}
    by_channel = {}
    total_qty = 0.0
    total_amount = 0.0
    report_date = datetime.now().strftime("%Y-%m-%d")

    for item in cleaned:
        total_qty += item["qty"]
        total_amount += item["amount"]
        if item["date"]:
            report_date = item["date"]

        for key, bucket in [(item["region"], by_region), (item["channel"], by_channel)]:
            bucket.setdefault(key, {"qty": 0.0, "amount": 0.0, "orders": 0})
            bucket[key]["qty"] += item["qty"]
            bucket[key]["amount"] = round(bucket[key]["amount"] + item["amount"], 2)
            bucket[key]["orders"] += 1

    for bucket in (by_region, by_channel):
        for k in bucket:
            bucket[k]["qty"] = int(bucket[k]["qty"]) if bucket[k]["qty"] == int(bucket[k]["qty"]) else bucket[k]["qty"]

    return {
        "cleaned_data": {
            "report_date": report_date,
            "record_count": len(cleaned),
            "total_qty": int(total_qty) if total_qty == int(total_qty) else total_qty,
            "total_amount": round(total_amount, 2),
            "by_region": by_region,
            "by_channel": by_channel,
            "details": cleaned[:50],
        }
    }
