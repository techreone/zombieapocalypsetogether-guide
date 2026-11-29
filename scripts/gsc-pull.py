#!/usr/bin/env python
"""GSC 数据拉取（Windows 版，替代 gsc-pull.sh；不再依赖 bash / grep -P / date -d）

用法：
  python scripts/gsc-pull.py                    # 近 28 天
  python scripts/gsc-pull.py 2026-08-23 2026-09-21

产出（keywords/gsc-raw/，维度不同不合并）：
  by-date.json / by-query.json / by-page.json / query-page.json

凭据：C:\\Users\\Piyoko\\.config\\gsc\\client.json + token.json（不存任何密钥）
"""
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CFG = Path.home() / ".config" / "gsc"
OUT = ROOT / "keywords" / "gsc-raw"
PROXIES = [None, "http://127.0.0.1:7897", "http://127.0.0.1:7890", "http://127.0.0.1:7900"]
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/141.0 Safari/537.36"}


def build_opener(proxy):
    if proxy:
        return urllib.request.build_opener(
            urllib.request.ProxyHandler({"http": proxy, "https": proxy}))
    return urllib.request.build_opener(urllib.request.ProxyHandler({}))


def call(url, body=None, token=None, method="POST"):
    """依次尝试直连 / 各代理端口，返回 (status, json)。"""
    last = None
    headers = dict(UA)
    if token:
        headers["Authorization"] = "Bearer " + token
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        headers["Content-Type"] = "application/json"
    for proxy in PROXIES:
        try:
            req = urllib.request.Request(url, data=data, headers=headers, method=method)
            with build_opener(proxy).open(req, timeout=45) as resp:
                return resp.status, json.loads(resp.read().decode() or "{}")
        except urllib.error.HTTPError as err:
            raw = err.read().decode("utf-8", "ignore")
            try:
                return err.code, json.loads(raw)
            except json.JSONDecodeError:
                return err.code, {"error": raw[:300]}
        except Exception as err:  # noqa: BLE001
            last = err
            time.sleep(0.5)
    raise SystemExit(f"请求失败（直连与代理都不可用）: {url} → {last}")


def access_token():
    client = json.loads((CFG / "client.json").read_text(encoding="utf-8"))
    tok = json.loads((CFG / "token.json").read_text(encoding="utf-8"))
    if tok.get("access_token") and tok.get("expires_at", 0) > time.time() + 120:
        return tok["access_token"]
    status, data = call("https://oauth2.googleapis.com/token", {
        "client_id": client["client_id"],
        "client_secret": client["client_secret"],
        "refresh_token": tok["refresh_token"],
        "grant_type": "refresh_token",
    })
    if status != 200 or not data.get("access_token"):
        raise SystemExit(f"刷新 token 失败 ({status}): {data}")
    tok["access_token"] = data["access_token"]
    tok["expires_at"] = time.time() + int(data.get("expires_in", 3600))
    (CFG / "token.json").write_text(json.dumps(tok, indent=2), encoding="utf-8")
    return tok["access_token"]


def resolve_site(token):
    cfg = (ROOT / "lib" / "site-config.ts").read_text(encoding="utf-8")
    m = re.search(r"SITE_URL\s*=\s*['\"]https?://([^'\"]+)", cfg)
    if not m:
        raise SystemExit("lib/site-config.ts 里没找到 SITE_URL")
    host = m.group(1).strip("/")
    status, data = call("https://searchconsole.googleapis.com/webmasters/v3/sites", token=token, method="GET")
    if status >= 400:
        raise SystemExit(f"列属性失败 ({status}): {data}")
    props = [s["siteUrl"] for s in data.get("siteEntry", [])]
    for want in (f"sc-domain:{host}", f"https://{host}/", f"https://www.{host}/"):
        if want in props:
            return want
    raise SystemExit(f"GSC 里没有 {host} 的属性（共 {len(props)} 个）")


def main():
    if len(sys.argv) >= 3:
        start, end = sys.argv[1], sys.argv[2]
    else:
        end = (date.today() - timedelta(days=1)).isoformat()
        start = (date.today() - timedelta(days=28)).isoformat()

    token = access_token()
    site = resolve_site(token)
    OUT.mkdir(parents=True, exist_ok=True)
    print(f"GSC 拉取 {site}  {start} ~ {end}")

    quoted = urllib.parse.quote(site, safe="")
    api = f"https://searchconsole.googleapis.com/webmasters/v3/sites/{quoted}/searchAnalytics/query"
    jobs = [(["date"], 400, "by-date.json"), (["query"], 5000, "by-query.json"),
            (["page"], 2000, "by-page.json"), (["query", "page"], 25000, "query-page.json")]
    for dims, limit, name in jobs:
        status, data = call(api, {"startDate": start, "endDate": end,
                                  "dimensions": dims, "rowLimit": limit}, token=token)
        if status >= 400:
            print(f"  {name}: FAIL {status} {str(data)[:200]}")
            continue
        (OUT / name).write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        print(f"  {name}: {len(data.get('rows', []))} rows")
    print(f"输出目录: {OUT}")


if __name__ == "__main__":
    main()
