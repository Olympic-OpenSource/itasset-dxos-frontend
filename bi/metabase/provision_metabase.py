#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Idempotent Metabase BI provisioner for ITAsset & FinOps — Cost Analytics.

Reads read-only SQL definitions from bi/metabase/queries.sql, validates that only
SELECT/WITH read-only queries are present and that a non-superuser read-only
PostgreSQL role (default: readonly_user) is configured, then creates or updates
the Collection, Questions, and Dashboard via Metabase REST API without
hardcoding database or dashboard IDs.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

DASHBOARD_NAME = "ITAsset & FinOps — Cost Analytics"
COLLECTION_NAME = "ITAsset & FinOps BI"
DATABASE_DISPLAY_NAME = "ITAsset DX-OS PostgreSQL (Read-only)"

DISALLOWED_PG_USERS = {"postgres", "itasset_admin", "dxos_admin", "root", "app_user"}
FORBIDDEN_SQL_PATTERN = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE|COPY|EXECUTE)\b",
    re.IGNORECASE,
)
QUERY_HEADER_PATTERN = re.compile(r"^--\s*\[QUERY:\s*([a-zA-Z0-9_]+)\]\s*(.+)$")
TEMPLATE_TAG_PATTERN = re.compile(r"\{\{\s*([a-zA-Z0-9_]+)\s*\}\}")

CARD_SPECS: dict[str, dict[str, Any]] = {
    "chart1_cloud_saas_cost_by_department": {
        "display": "bar",
        "visualization_settings": {
            "graph.dimensions": ["department_name", "asset_type"],
            "graph.metrics": ["total_monthly_cost"],
            "stackable.stack_type": "stacked",
            "graph.x_axis.title_text": "Phòng ban",
            "graph.y_axis.title_text": "Chi phí tháng (nguyên tệ)",
        },
        "layout": {"row": 0, "col": 0, "size_x": 12, "size_y": 7},
    },
    "chart1b_system_total_cost": {
        "display": "table",
        "visualization_settings": {},
        "layout": {"row": 0, "col": 12, "size_x": 6, "size_y": 3},
    },
    "chart4b_savings_kpi_status": {
        "display": "table",
        "visualization_settings": {},
        "layout": {"row": 3, "col": 12, "size_x": 6, "size_y": 4},
    },
    "chart2_idle_resource_ratio": {
        "display": "pie",
        "visualization_settings": {
            "pie.dimension": "utilization_state",
            "pie.metric": "resource_count",
            "pie.show_legend": True,
            "pie.show_total": True,
        },
        "layout": {"row": 7, "col": 0, "size_x": 7, "size_y": 7},
    },
    "chart2b_low_utilization_assets": {
        "display": "table",
        "visualization_settings": {},
        "layout": {"row": 7, "col": 7, "size_x": 11, "size_y": 7},
    },
    "chart3_shadow_it_breakdown": {
        "display": "bar",
        "visualization_settings": {
            "graph.dimensions": ["ownership_status"],
            "graph.metrics": ["asset_count"],
            "graph.x_axis.title_text": "Trạng thái sở hữu",
            "graph.y_axis.title_text": "Số lượng tài sản",
        },
        "layout": {"row": 14, "col": 0, "size_x": 7, "size_y": 7},
    },
    "chart3b_shadow_it_detail_list": {
        "display": "table",
        "visualization_settings": {},
        "layout": {"row": 14, "col": 7, "size_x": 11, "size_y": 7},
    },
    "chart4_projected_vs_actual_savings": {
        "display": "bar",
        "visualization_settings": {
            "graph.dimensions": ["period_month", "savings_category"],
            "graph.metrics": ["monthly_savings_usd"],
            "graph.x_axis.title_text": "Kỳ (Tháng)",
            "graph.y_axis.title_text": "Tiết kiệm (USD)",
        },
        "layout": {"row": 21, "col": 0, "size_x": 18, "size_y": 7},
    },
}


def strip_sql_comments(sql: str) -> str:
    lines = [line for line in sql.splitlines() if not line.lstrip().startswith("--")]
    return "\n".join(lines).strip()


def parse_queries(sql_path: Path) -> list[dict[str, Any]]:
    """Parse marked queries from queries.sql and verify every statement is strictly read-only."""
    content = sql_path.read_text(encoding="utf-8")
    sections: list[dict[str, Any]] = []
    current: dict[str, Any] | None = None

    for line in content.splitlines():
        match = QUERY_HEADER_PATTERN.match(line.strip())
        if match:
            if current is not None:
                current["sql"] = "\n".join(current["lines"]).strip()
                sections.append(current)
            current = {
                "key": match.group(1).strip(),
                "title": match.group(2).strip(),
                "lines": [],
            }
        elif current is not None:
            current["lines"].append(line)

    if current is not None:
        current["sql"] = "\n".join(current["lines"]).strip()
        sections.append(current)

    if not sections:
        raise ValueError(f"No marked queries found in {sql_path}")

    for item in sections:
        body_no_comments = strip_sql_comments(item["sql"])
        upper_start = body_no_comments.lstrip().upper()
        if not (upper_start.startswith("SELECT") or upper_start.startswith("WITH")):
            raise ValueError(f"Query '{item['key']}' must start with SELECT or WITH")
        forbidden = FORBIDDEN_SQL_PATTERN.search(body_no_comments)
        if forbidden:
            raise ValueError(
                f"Query '{item['key']}' contains forbidden non-read-only keyword: {forbidden.group(1)}"
            )
        tags = sorted(set(TEMPLATE_TAG_PATTERN.findall(item["sql"])))
        item["template_tags"] = tags

    return sections


def build_template_tags(tag_names: list[str]) -> dict[str, Any]:
    tags: dict[str, Any] = {}
    for name in tag_names:
        display_name = "Từ ngày" if name == "start_date" else "Đến ngày" if name == "end_date" else name
        tags[name] = {
            "id": f"tag-{name}",
            "name": name,
            "display-name": display_name,
            "type": "date",
            "required": False,
        }
    return tags


class MetabaseClient:
    """Minimal Metabase REST API client using Python stdlib only."""

    def __init__(self, base_url: str, email: str, password: str) -> None:
        self.base_url = base_url.rstrip("/")
        self.email = email
        self.password = password
        self.session_token: str | None = None

    def _request(self, method: str, path: str, payload: dict[str, Any] | None = None) -> Any:
        url = f"{self.base_url}{path}"
        headers = {"Content-Type": "application/json", "Accept": "application/json"}
        if self.session_token:
            headers["X-Metabase-Session"] = self.session_token
        data = json.dumps(payload).encode("utf-8") if payload is not None else None
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                raw = resp.read().decode("utf-8")
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"Metabase API {method} {path} failed ({exc.code}): {detail}") from exc

    def ensure_initial_setup_and_login(self, site_name: str = DASHBOARD_NAME) -> None:
        """Complete first-time Metabase setup if needed, then log in."""
        props = self._request("GET", "/api/session/properties") or {}
        if not props.get("has-user-setup"):
            setup_token = props.get("setup-token")
            if not setup_token:
                raise RuntimeError("Metabase is uninitialized and setup-token was not returned.")
            setup_res = self._request(
                "POST",
                "/api/setup",
                {
                    "token": setup_token,
                    "user": {
                        "first_name": "ITAsset",
                        "last_name": "Admin",
                        "email": self.email,
                        "password": self.password,
                        "site_name": site_name,
                    },
                    "prefs": {
                        "site_name": site_name,
                        "allow_tracking": False,
                    },
                },
            )
            token = (setup_res or {}).get("id")
            if token:
                self.session_token = str(token)
                return
        self.login()

    def login(self) -> None:
        res = self._request("POST", "/api/session", {"username": self.email, "password": self.password})
        token = (res or {}).get("id")
        if not token:
            raise RuntimeError("Metabase login did not return a session token")
        self.session_token = str(token)

    def ensure_readonly_database(
        self,
        pg_host: str,
        pg_port: int,
        pg_db: str,
        pg_user: str,
        pg_password: str,
    ) -> int:
        if pg_user.strip().lower() in DISALLOWED_PG_USERS:
            raise ValueError(
                f"Refusing to configure Metabase with privileged PostgreSQL role '{pg_user}'. Use readonly_user."
            )
        dbs = self._request("GET", "/api/database")
        items = dbs.get("data", dbs) if isinstance(dbs, dict) else dbs
        db_payload = {
            "engine": "postgres",
            "name": DATABASE_DISPLAY_NAME,
            "details": {
                "host": pg_host,
                "port": pg_port,
                "dbname": pg_db,
                "user": pg_user,
                "password": pg_password,
                "ssl": False,
                "tunnel-enabled": False,
            },
            "is_full_sync": True,
            "is_on_demand": False,
        }
        for db in items or []:
            if db.get("name") == DATABASE_DISPLAY_NAME:
                db_id = int(db["id"])
                self._request("PUT", f"/api/database/{db_id}", db_payload)
                return db_id

        created = self._request("POST", "/api/database", db_payload)
        return int(created["id"])

    def ensure_collection(self) -> int:
        cols = self._request("GET", "/api/collection")
        for col in cols or []:
            if not col.get("archived") and col.get("name") == COLLECTION_NAME:
                return int(col["id"])
        created = self._request(
            "POST",
            "/api/collection",
            {"name": COLLECTION_NAME, "description": "ITAsset & FinOps DX-OS Read-Only Analytics"},
        )
        return int(created["id"])

    def upsert_card(self, db_id: int, collection_id: int, query_item: dict[str, Any]) -> int:
        key = query_item["key"]
        title = query_item["title"]
        spec = CARD_SPECS[key]
        cards = self._request("GET", "/api/card")
        existing = next(
            (
                c
                for c in (cards or [])
                if not c.get("archived")
                and c.get("collection_id") == collection_id
                and c.get("name") == title
            ),
            None,
        )

        payload = {
            "name": title,
            "display": spec["display"],
            "collection_id": collection_id,
            "visualization_settings": spec["visualization_settings"],
            "dataset_query": {
                "type": "native",
                "database": db_id,
                "native": {
                    "query": query_item["sql"],
                    "template-tags": build_template_tags(query_item["template_tags"]),
                },
            },
        }
        if existing:
            updated = self._request("PUT", f"/api/card/{existing['id']}", payload)
            return int(updated["id"])
        created = self._request("POST", "/api/card", payload)
        return int(created["id"])

    def upsert_dashboard(self, collection_id: int, card_ids: dict[str, tuple[int, list[str]]]) -> int:
        dashboards = self._request("GET", "/api/dashboard")
        existing = next(
            (
                d
                for d in (dashboards or [])
                if not d.get("archived") and d.get("name") == DASHBOARD_NAME
            ),
            None,
        )

        parameters = [
            {"id": "param-start-date", "name": "Từ ngày", "slug": "start_date", "type": "date/single"},
            {"id": "param-end-date", "name": "Đến ngày", "slug": "end_date", "type": "date/single"},
        ]

        if existing:
            dash_id = int(existing["id"])
            self._request(
                "PUT",
                f"/api/dashboard/{dash_id}",
                {
                    "name": DASHBOARD_NAME,
                    "collection_id": collection_id,
                    "parameters": parameters,
                },
            )
        else:
            created = self._request(
                "POST",
                "/api/dashboard",
                {
                    "name": DASHBOARD_NAME,
                    "description": "4 biểu đồ FinOps thực chứng từ dữ liệu PostgreSQL (readonly_user).",
                    "collection_id": collection_id,
                    "parameters": parameters,
                },
            )
            dash_id = int(created["id"])

        dashcards = []
        for idx, (key, (card_id, tags)) in enumerate(card_ids.items(), start=1):
            layout = CARD_SPECS[key]["layout"]
            mappings = []
            if "start_date" in tags:
                mappings.append(
                    {
                        "parameter_id": "param-start-date",
                        "card_id": card_id,
                        "target": ["variable", ["template-tag", "start_date"]],
                    }
                )
            if "end_date" in tags:
                mappings.append(
                    {
                        "parameter_id": "param-end-date",
                        "card_id": card_id,
                        "target": ["variable", ["template-tag", "end_date"]],
                    }
                )
            dashcards.append(
                {
                    "id": -idx,
                    "card_id": card_id,
                    "row": layout["row"],
                    "col": layout["col"],
                    "size_x": layout["size_x"],
                    "size_y": layout["size_y"],
                    "parameter_mappings": mappings,
                }
            )

        self._request("PUT", f"/api/dashboard/{dash_id}/cards", {"cards": dashcards})
        return dash_id

    def enable_signed_embedding(self, dash_id: int, secret_key: str) -> None:
        """Enable Metabase signed embedding and allow embedding for the provisioned dashboard."""
        if not secret_key:
            return
        self._request("PUT", "/api/setting/enable-embedding", {"value": True})
        self._request("PUT", "/api/setting/embedding-secret-key", {"value": secret_key})
        self._request(
            "PUT",
            f"/api/dashboard/{dash_id}",
            {
                "enable_embedding": True,
                "embedding_params": {
                    "start_date": "enabled",
                    "end_date": "enabled",
                },
            },
        )


def main() -> int:
    parser = argparse.ArgumentParser(description="Provision Metabase Cost Analytics Dashboard")
    parser.add_argument(
        "--queries-file",
        type=Path,
        default=Path(__file__).resolve().with_name("queries.sql"),
        help="Path to read-only queries.sql",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate SQL read-only safety and print parsed card plan without calling Metabase",
    )
    args = parser.parse_args()

    queries = parse_queries(args.queries_file)
    missing_specs = [q["key"] for q in queries if q["key"] not in CARD_SPECS]
    if missing_specs:
        raise ValueError(f"Queries missing layout/display specs: {missing_specs}")

    pg_user = os.getenv("POSTGRES_READONLY_USER", "readonly_user")
    if pg_user.strip().lower() in DISALLOWED_PG_USERS:
        raise ValueError(
            f"Refusing privileged PostgreSQL user '{pg_user}'. Set POSTGRES_READONLY_USER=readonly_user."
        )

    if args.dry_run:
        summary = {
            "dashboard_name": DASHBOARD_NAME,
            "collection_name": COLLECTION_NAME,
            "pg_user": pg_user,
            "cards": [
                {
                    "key": q["key"],
                    "title": q["title"],
                    "display": CARD_SPECS[q["key"]]["display"],
                    "template_tags": q["template_tags"],
                }
                for q in queries
            ],
        }
        print(json.dumps(summary, ensure_ascii=False, indent=2))
        return 0

    mb_url = os.getenv("METABASE_URL", "http://localhost:3002")
    mb_email = os.getenv("METABASE_ADMIN_EMAIL", "")
    mb_password = os.getenv("METABASE_ADMIN_PASSWORD", "")
    pg_password = os.getenv("POSTGRES_READONLY_PASSWORD", "")
    if not mb_email or not mb_password or not pg_password:
        raise RuntimeError(
            "METABASE_ADMIN_EMAIL, METABASE_ADMIN_PASSWORD, and POSTGRES_READONLY_PASSWORD are required."
        )

    client = MetabaseClient(mb_url, mb_email, mb_password)
    client.ensure_initial_setup_and_login()
    db_id = client.ensure_readonly_database(
        pg_host=os.getenv("POSTGRES_HOST", "postgres"),
        pg_port=int(os.getenv("POSTGRES_PORT", "5432")),
        pg_db=os.getenv("POSTGRES_DB", "itasset_dxos"),
        pg_user=pg_user,
        pg_password=pg_password,
    )
    col_id = client.ensure_collection()

    card_ids: dict[str, tuple[int, list[str]]] = {}
    for q in queries:
        cid = client.upsert_card(db_id, col_id, q)
        card_ids[q["key"]] = (cid, q["template_tags"])

    dash_id = client.upsert_dashboard(col_id, card_ids)
    embed_secret = (
        os.getenv("METABASE_EMBEDDING_SECRET_KEY", "").strip()
        or os.getenv("METABASE_EMBEDDING_SECRET", "").strip()
    )
    if embed_secret:
        client.enable_signed_embedding(dash_id, embed_secret)
        print(f"[OK] Enabled Metabase signed embedding on dashboard id={dash_id}.")
    print(f"[OK] Provisioned Metabase dashboard '{DASHBOARD_NAME}' (id={dash_id}) with {len(card_ids)} cards.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        sys.exit(1)
