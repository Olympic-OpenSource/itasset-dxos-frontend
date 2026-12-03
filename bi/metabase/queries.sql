-- SPDX-License-Identifier: Apache-2.0
-- ITAsset & FinOps DX-OS — Metabase BI Queries (Read-only)
-- Dashboard: ITAsset & FinOps — Cost Analytics
-- Tài khoản kết nối bắt buộc: readonly_user (chỉ quyền SELECT, tuyệt đối không dùng superuser hoặc app_user).
-- Đối chiếu schema: itasset-dxos-core/postgres/01_schema.sql & 03_rls_and_roles.sql.

-- [QUERY: chart1_cloud_saas_cost_by_department] Chart 1 — Tổng chi phí Cloud/SaaS theo phòng ban
-- Hiển thị tổng chi phí theo phòng ban và loại tài sản (CLOUD_VM / SAAS_LICENSE), giữ nguyên currency gốc.
-- Không join telemetry_metrics để tránh cộng trùng monthly_cost; dùng MAX(budget_limit) tránh cộng trùng ngân sách phòng ban.
SELECT
    COALESCE(d.code, 'UNASSIGNED') AS department_code,
    COALESCE(d.name, 'Chưa phân bổ phòng ban') AS department_name,
    a.asset_type,
    COALESCE(UPPER(NULLIF(TRIM(a.currency), '')), 'USD') AS currency,
    COUNT(DISTINCT a.id) AS asset_count,
    ROUND(COALESCE(SUM(a.monthly_cost), 0)::numeric, 2) AS total_monthly_cost,
    ROUND(COALESCE(MAX(d.budget_limit), 0)::numeric, 2) AS department_budget_limit
FROM assets a
LEFT JOIN departments d ON d.id = a.department_id
WHERE a.status NOT IN ('REVOKED', 'EXPIRED')
  [[AND COALESCE(a.purchased_at, (a.created_at AT TIME ZONE 'UTC')::date) >= {{start_date}}]]
  [[AND COALESCE(a.purchased_at, (a.created_at AT TIME ZONE 'UTC')::date) <= {{end_date}}]]
GROUP BY d.code, d.name, a.asset_type, COALESCE(UPPER(NULLIF(TRIM(a.currency), '')), 'USD')
ORDER BY total_monthly_cost DESC, department_name ASC;

-- [QUERY: chart1b_system_total_cost] Chart 1B — Tổng chi phí Cloud/SaaS toàn hệ thống
-- Tách rõ theo từng currency gốc, không tự ý quy đổi tỷ giá USD/VND.
SELECT
    COALESCE(UPPER(NULLIF(TRIM(a.currency), '')), 'USD') AS currency,
    COUNT(DISTINCT a.id) AS total_active_assets,
    ROUND(COALESCE(SUM(a.monthly_cost), 0)::numeric, 2) AS system_total_monthly_cost
FROM assets a
WHERE a.status NOT IN ('REVOKED', 'EXPIRED')
  [[AND COALESCE(a.purchased_at, (a.created_at AT TIME ZONE 'UTC')::date) >= {{start_date}}]]
  [[AND COALESCE(a.purchased_at, (a.created_at AT TIME ZONE 'UTC')::date) <= {{end_date}}]]
GROUP BY COALESCE(UPPER(NULLIF(TRIM(a.currency), '')), 'USD')
ORDER BY system_total_monthly_cost DESC;

-- [QUERY: chart2_idle_resource_ratio] Chart 2 — Tỷ lệ tài nguyên nhàn rỗi (CPU < 5%)
-- Tính AVG(metric_value) của metric_name = 'cpu_utilization_percent' theo từng asset trong khoảng thời gian đã chọn.
-- Không lấy một bản ghi telemetry đơn lẻ; phân biệt rõ Nhàn rỗi (< 5%) và Đang hoạt động (>= 5%).
WITH per_asset_cpu AS (
    SELECT
        a.id AS asset_id,
        a.monthly_cost,
        a.currency,
        AVG(tm.metric_value) AS avg_cpu_pct,
        COUNT(tm.id) AS sample_count
    FROM assets a
    INNER JOIN telemetry_metrics tm ON tm.asset_id = a.id
    WHERE a.status NOT IN ('REVOKED', 'EXPIRED')
      AND tm.metric_name = 'cpu_utilization_percent'
      [[AND tm.recorded_at >= {{start_date}}]]
      [[AND tm.recorded_at < ({{end_date}}::date + INTERVAL '1 day')]]
    GROUP BY a.id, a.monthly_cost, a.currency
    HAVING COUNT(tm.id) > 0
)
SELECT
    CASE
        WHEN avg_cpu_pct < 5.0 THEN 'Nhàn rỗi (CPU < 5%)'
        ELSE 'Đang hoạt động (CPU >= 5%)'
    END AS utilization_state,
    COUNT(*) AS resource_count,
    SUM(COUNT(*)) OVER () AS total_monitored_resources,
    SUM(COUNT(*) FILTER (WHERE avg_cpu_pct < 5.0)) OVER () AS idle_resource_count,
    ROUND((COUNT(*)::numeric * 100.0) / NULLIF(SUM(COUNT(*)) OVER (), 0), 2) AS ratio_pct
FROM per_asset_cpu
GROUP BY
    CASE
        WHEN avg_cpu_pct < 5.0 THEN 'Nhàn rỗi (CPU < 5%)'
        ELSE 'Đang hoạt động (CPU >= 5%)'
    END
ORDER BY resource_count DESC;

-- [QUERY: chart2b_low_utilization_assets] Chart 2B — Danh sách tài nguyên mức sử dụng thấp (CPU < 5%)
-- Cho phép quản trị viên và FinOps kiểm tra từng tài nguyên có CPU trung bình < 5% cùng số mẫu đo và kỳ quan sát.
SELECT
    a.id AS asset_id,
    a.asset_tag,
    a.name AS asset_name,
    a.asset_type,
    a.status AS asset_status,
    COALESCE(d.name, 'Chưa phân bổ phòng ban') AS department_name,
    COALESCE(u.username, 'Chưa gán owner') AS owner_username,
    ROUND(AVG(tm.metric_value)::numeric, 2) AS avg_cpu_pct,
    COUNT(tm.id) AS sample_count,
    MIN(tm.recorded_at) AS period_start,
    MAX(tm.recorded_at) AS period_end,
    ROUND(COALESCE(a.monthly_cost, 0)::numeric, 2) AS monthly_cost,
    COALESCE(UPPER(NULLIF(TRIM(a.currency), '')), 'USD') AS currency
FROM assets a
INNER JOIN telemetry_metrics tm ON tm.asset_id = a.id
LEFT JOIN departments d ON d.id = a.department_id
LEFT JOIN users u ON u.id = a.assigned_to
WHERE a.status NOT IN ('REVOKED', 'EXPIRED')
  AND tm.metric_name = 'cpu_utilization_percent'
  [[AND tm.recorded_at >= {{start_date}}]]
  [[AND tm.recorded_at < ({{end_date}}::date + INTERVAL '1 day')]]
GROUP BY
    a.id,
    a.asset_tag,
    a.name,
    a.asset_type,
    a.status,
    d.name,
    u.username,
    a.monthly_cost,
    COALESCE(UPPER(NULLIF(TRIM(a.currency), '')), 'USD')
HAVING AVG(tm.metric_value) < 5.0
ORDER BY monthly_cost DESC, avg_cpu_pct ASC;

-- [QUERY: chart3_shadow_it_breakdown] Chart 3 — Tài sản vô chủ / Shadow IT / Offboarded (Tổng hợp)
-- Phân loại dựa hoàn toàn trên assets.status, assets.assigned_to và users.is_active (không suy luận theo tên user).
SELECT
    CASE
        WHEN a.status = 'ORPHANED' AND u.is_active = FALSE THEN 'Orphaned (Offboarded owner)'
        WHEN a.status = 'ORPHANED' THEN 'Orphaned'
        WHEN u.is_active = FALSE THEN 'Offboarded owner'
        WHEN a.assigned_to IS NULL AND a.status = 'AVAILABLE' THEN 'Unassigned (Available Pool)'
        ELSE 'Unassigned (Shadow IT)'
    END AS ownership_status,
    COALESCE(UPPER(NULLIF(TRIM(a.currency), '')), 'USD') AS currency,
    COUNT(DISTINCT a.id) AS asset_count,
    ROUND(COALESCE(SUM(a.monthly_cost), 0)::numeric, 2) AS total_monthly_cost
FROM assets a
LEFT JOIN users u ON u.id = a.assigned_to
WHERE a.status NOT IN ('REVOKED', 'EXPIRED')
  AND (
      a.status = 'ORPHANED'
      OR u.is_active = FALSE
      OR a.assigned_to IS NULL
  )
GROUP BY
    CASE
        WHEN a.status = 'ORPHANED' AND u.is_active = FALSE THEN 'Orphaned (Offboarded owner)'
        WHEN a.status = 'ORPHANED' THEN 'Orphaned'
        WHEN u.is_active = FALSE THEN 'Offboarded owner'
        WHEN a.assigned_to IS NULL AND a.status = 'AVAILABLE' THEN 'Unassigned (Available Pool)'
        ELSE 'Unassigned (Shadow IT)'
    END,
    COALESCE(UPPER(NULLIF(TRIM(a.currency), '')), 'USD')
ORDER BY total_monthly_cost DESC, asset_count DESC;

-- [QUERY: chart3b_shadow_it_detail_list] Chart 3B — Danh sách chi tiết tài sản vô chủ / Shadow IT / Offboarded
-- Mỗi tài sản xuất hiện tối đa 1 dòng để quản trị viên kiểm tra và thu hồi.
SELECT
    a.id AS asset_id,
    a.asset_tag,
    a.name AS asset_name,
    a.asset_type,
    a.status AS asset_status,
    CASE
        WHEN a.status = 'ORPHANED' AND u.is_active = FALSE THEN 'Orphaned (Offboarded owner)'
        WHEN a.status = 'ORPHANED' THEN 'Orphaned'
        WHEN u.is_active = FALSE THEN 'Offboarded owner'
        WHEN a.assigned_to IS NULL AND a.status = 'AVAILABLE' THEN 'Unassigned (Available Pool)'
        ELSE 'Unassigned (Shadow IT)'
    END AS ownership_status,
    COALESCE(u.username, 'Chưa gán owner') AS owner_username,
    u.is_active AS owner_is_active,
    COALESCE(d.name, 'Chưa phân bổ phòng ban') AS department_name,
    ROUND(COALESCE(a.monthly_cost, 0)::numeric, 2) AS monthly_cost,
    a.currency,
    a.updated_at
FROM assets a
LEFT JOIN users u ON u.id = a.assigned_to
LEFT JOIN departments d ON d.id = a.department_id
WHERE a.status NOT IN ('REVOKED', 'EXPIRED')
  AND (
      a.status = 'ORPHANED'
      OR u.is_active = FALSE
      OR a.assigned_to IS NULL
  )
ORDER BY monthly_cost DESC, a.updated_at DESC;

-- [QUERY: chart4_projected_vs_actual_savings] Chart 4 — Chi phí tiết kiệm dự kiến và thực tế theo kỳ
-- Projected Savings = finops_recommendations.status = 'OPEN' (chưa thực thi).
-- Actual Savings = finops_recommendations.status = 'EXECUTED' AND resolved_at IS NOT NULL (đã xác nhận qua Backend).
SELECT
    DATE_TRUNC('month', fr.created_at)::date AS period_month,
    'Projected Savings (OPEN)' AS savings_category,
    COALESCE(UPPER(NULLIF(TRIM(a.currency), '')), 'USD') AS currency,
    COUNT(fr.id) AS recommendation_count,
    ROUND(COALESCE(SUM(fr.estimated_monthly_savings), 0)::numeric, 2) AS monthly_savings_usd
FROM finops_recommendations fr
LEFT JOIN assets a ON a.id = fr.asset_id
WHERE fr.status = 'OPEN'
  [[AND fr.created_at >= {{start_date}}]]
  [[AND fr.created_at < ({{end_date}}::date + INTERVAL '1 day')]]
GROUP BY DATE_TRUNC('month', fr.created_at)::date, COALESCE(UPPER(NULLIF(TRIM(a.currency), '')), 'USD')

UNION ALL

SELECT
    DATE_TRUNC('month', fr.resolved_at)::date AS period_month,
    'Actual Savings (EXECUTED)' AS savings_category,
    COALESCE(UPPER(NULLIF(TRIM(a.currency), '')), 'USD') AS currency,
    COUNT(fr.id) AS recommendation_count,
    ROUND(COALESCE(SUM(fr.estimated_monthly_savings), 0)::numeric, 2) AS monthly_savings_usd
FROM finops_recommendations fr
LEFT JOIN assets a ON a.id = fr.asset_id
WHERE fr.status = 'EXECUTED'
  AND fr.resolved_at IS NOT NULL
  [[AND fr.resolved_at >= {{start_date}}]]
  [[AND fr.resolved_at < ({{end_date}}::date + INTERVAL '1 day')]]
GROUP BY DATE_TRUNC('month', fr.resolved_at)::date, COALESCE(UPPER(NULLIF(TRIM(a.currency), '')), 'USD')
ORDER BY period_month DESC, savings_category ASC;

-- [QUERY: chart4b_savings_kpi_status] Chart 4B — Tổng hợp tiết kiệm dự kiến & thực tế (Trạng thái xác nhận)
-- Nếu chưa có đề xuất nào được thực thi (executed_count = 0), actual_savings_usd trả NULL và ghi rõ trạng thái chưa có dữ liệu thực tế.
SELECT
    COUNT(*) FILTER (WHERE status = 'OPEN') AS projected_count,
    ROUND(COALESCE(SUM(estimated_monthly_savings) FILTER (WHERE status = 'OPEN'), 0)::numeric, 2) AS projected_savings_usd,
    COUNT(*) FILTER (WHERE status = 'EXECUTED' AND resolved_at IS NOT NULL) AS executed_count,
    CASE
        WHEN COUNT(*) FILTER (WHERE status = 'EXECUTED' AND resolved_at IS NOT NULL) = 0 THEN NULL
        ELSE ROUND(SUM(estimated_monthly_savings) FILTER (WHERE status = 'EXECUTED' AND resolved_at IS NOT NULL)::numeric, 2)
    END AS actual_savings_usd,
    CASE
        WHEN COUNT(*) = 0 THEN 'Chưa có dữ liệu khuyến nghị FinOps'
        WHEN COUNT(*) FILTER (WHERE status = 'EXECUTED' AND resolved_at IS NOT NULL) = 0 THEN 'Chưa có dữ liệu tiết kiệm thực tế xác nhận từ hệ thống'
        ELSE 'Đã xác nhận tiết kiệm thực tế từ hệ thống'
    END AS actual_savings_status
FROM finops_recommendations
WHERE TRUE
  [[AND COALESCE(resolved_at, created_at) >= {{start_date}}]]
  [[AND COALESCE(resolved_at, created_at) < ({{end_date}}::date + INTERVAL '1 day')]];
