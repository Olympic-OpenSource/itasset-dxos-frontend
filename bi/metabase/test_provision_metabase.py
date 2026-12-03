#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Unit tests for Metabase BI SQL queries and read-only provisioner."""

from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import provision_metabase as pm  # noqa: E402

QUERIES_PATH = Path(__file__).resolve().with_name("queries.sql")


class TestMetabaseProvisioner(unittest.TestCase):
    def test_all_required_queries_parse_and_are_readonly(self) -> None:
        queries = pm.parse_queries(QUERIES_PATH)
        keys = [q["key"] for q in queries]
        expected_keys = [
            "chart1_cloud_saas_cost_by_department",
            "chart1b_system_total_cost",
            "chart2_idle_resource_ratio",
            "chart2b_low_utilization_assets",
            "chart3_shadow_it_breakdown",
            "chart3b_shadow_it_detail_list",
            "chart4_projected_vs_actual_savings",
            "chart4b_savings_kpi_status",
        ]
        self.assertEqual(keys, expected_keys)
        for q in queries:
            self.assertIn(q["key"], pm.CARD_SPECS)

    def test_chart2_uses_actual_telemetry_schema_columns(self) -> None:
        queries = {q["key"]: q["sql"] for q in pm.parse_queries(QUERIES_PATH)}
        for key in ("chart2_idle_resource_ratio", "chart2b_low_utilization_assets"):
            sql = queries[key]
            self.assertIn("cpu_utilization_percent", sql)
            self.assertIn("metric_value", sql)
            self.assertIn("< 5.0", sql)
            self.assertNotIn("cpu_avg_pct", sql)

    def test_rejects_non_select_or_dml_queries(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            bad_sql = Path(tmp) / "bad.sql"
            bad_sql.write_text(
                "-- [QUERY: bad_q] Bad\nDELETE FROM assets;\n",
                encoding="utf-8",
            )
            with self.assertRaises(ValueError):
                pm.parse_queries(bad_sql)

    def test_disallows_privileged_postgres_roles(self) -> None:
        self.assertIn("postgres", pm.DISALLOWED_PG_USERS)
        self.assertIn("itasset_admin", pm.DISALLOWED_PG_USERS)
        self.assertIn("app_user", pm.DISALLOWED_PG_USERS)
        self.assertNotIn("readonly_user", pm.DISALLOWED_PG_USERS)


if __name__ == "__main__":
    unittest.main()
