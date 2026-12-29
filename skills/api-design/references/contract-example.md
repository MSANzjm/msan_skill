# 接口契约示例（contract-example）

以「订单」资源为例，展示一份可直接用于联调的最小契约。实际项目应沿用其已有前缀、错误格式、鉴权与分页约定。

## 1. 端点概览

| 方法 | 路径 | 用途 | 权限 |
|---|---|---|---|
| POST | `/api/orders` | 创建订单 | 登录用户，只能创建自己的订单 |
| GET | `/api/orders` | 分页查询订单列表 | 登录用户，只返回自己的订单（管理员可查全部） |
| POST | `/api/orders/{id}/cancel` | 取消订单 | 订单归属用户或管理员 |

## 2. `POST /api/orders`

- 请求头：`Authorization: Bearer <token>`、`Content-Type: application/json`、可选 `Idempotency-Key: <uuid>`
- 请求体：

```json
{
  "customerId": "cus_123",
  "items": [
    { "sku": "SKU-1001", "qty": 2 },
    { "sku": "SKU-2003", "qty": 1 }
  ]
}
```

| 字段 | 类型 | 必填 | 约束 |
|---|---|---|---|
| `customerId` | string | 是 | 当前用户可操作的客户 ID |
| `items` | array | 是 | 1–50 项 |
| `items[].sku` | string | 是 | 存在的商品 SKU |
| `items[].qty` | integer | 是 | 1–999 |

- 成功响应 `201 Created`（`Location: /api/orders/ord_123`）：

```json
{
  "id": "ord_123",
  "customerId": "cus_123",
  "status": "pending",
  "items": [
    { "sku": "SKU-1001", "qty": 2, "unitPrice": 19900 },
    { "sku": "SKU-2003", "qty": 1, "unitPrice": 8900 }
  ],
  "total": 48700,
  "currency": "CNY",
  "createdAt": "2026-12-26T08:30:00Z"
}
```

（`unitPrice` / `total` 为最小货币单位：分，整数。）

- 错误响应：

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "订单项数量必须大于 0",
    "details": [{ "field": "items[0].qty", "reason": "必须为 1–999 的整数" }],
    "requestId": "req_01HZX..."
  }
}
```

| 状态码 | code | 触发条件 |
|---|---|---|
| 400 | `VALIDATION_FAILED` | 字段缺失 / 类型或范围错误 |
| 401 | `UNAUTHENTICATED` | 未登录或 Token 失效 |
| 403 | `FORBIDDEN` | 无权为该客户创建订单 |
| 409 | `IDEMPOTENCY_CONFLICT` | 同一 `Idempotency-Key` 但请求体不同 |
| 409 | `PRODUCT_UNAVAILABLE` | 商品下架或缺货（示例业务码） |

- 幂等：相同 `Idempotency-Key` 24 小时内返回第一次创建结果，不重复创建；不传则每次创建新订单。
- 实现现状（若项目尚无统一错误格式）：先按项目现有约定；上面是最小推荐结构。

## 3. `GET /api/orders`

- 查询参数：

| 参数 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `status` | string | 全部 | 枚举：`pending` / `paid` / `shipped` / `cancelled`，逗号分隔多选 |
| `createdFrom` | ISO 8601 | 无 | 包含端点 |
| `createdTo` | ISO 8601 | 无 | 不包含端点 |
| `limit` | integer | 20 | 1–100，超过 100 返回 400 |
| `cursor` | string | 无 | 上一页返回的 `nextCursor` |

- 成功响应 `200 OK`：

```json
{
  "items": [
    {
      "id": "ord_123",
      "customerId": "cus_123",
      "status": "pending",
      "total": 48700,
      "currency": "CNY",
      "createdAt": "2026-12-26T08:30:00Z"
    }
  ],
  "nextCursor": "eyJjcmVhdGVkQXQiOiIyMDI2LTEyLTI2VDA4OjMwOjAwWiIsImlkIjoib3JkXzEyMyJ9",
  "hasMore": true
}
```

- 排序固定为 `createdAt DESC, id DESC`（稳定分页）；`nextCursor` 为 `null` 表示没有更多。
- 错误：400 `INVALID_QUERY`（未知过滤字段 / 非法 limit），401 `UNAUTHENTICATED`。

## 4. `POST /api/orders/{id}/cancel`

- 请求体：无（或可选 `{ "reason": "..." }`）
- 成功响应 `200 OK`：

```json
{ "id": "ord_123", "status": "cancelled", "cancelledAt": "2026-12-26T09:00:00Z" }
```

- 错误：

| 状态码 | code | 触发条件 |
|---|---|---|
| 404 | `ORDER_NOT_FOUND` | 订单不存在或当前用户无权查看 |
| 409 | `ORDER_STATUS_INVALID` | 订单已发货 / 已完成，不能取消 |
| 403 | `FORBIDDEN` | 非订单归属用户且非管理员（若项目用 404 防枚举，按项目约定） |

- 幂等语义：订单已是 `cancelled` 时再次取消返回 `200` 与当前取消结果（或按项目约定返回 `409 ORDER_ALREADY_CANCELLED`，二选一写清并保持一致）。

## 5. 兼容性说明

- 本契约为新增端点，不修改现有接口，向后兼容。
- 未来新增响应字段必须可选且旧客户端可忽略；`status` 新增枚举值时客户端需对未知值容错（在客户端契约中说明）。
- 若后续要删除字段或修改错误码含义，需提升版本并给弃用期，不静默破坏。

## 6. 常见坏契约对照

| 坏做法 | 更好做法 |
|---|---|
| `GET /api/getOrderList?type=1&keyword=...` 字段含义靠猜 | 资源化命名 + 白名单过滤参数 + 类型 / 枚举说明 |
| 列表一次返回全量订单 | `limit` 默认值 + 最大值 + 游标 / 偏移分页 |
| 所有错误都返回 `200 { "code": 500, "msg": "系统繁忙" }` | 按 HTTP 状态码 + 稳定 `error.code` + 可读 `message` |
| 响应直接返回数据库 `SELECT *` 的行 | 只返回契约字段，敏感字段脱敏 |
| 没提权限，默认登录就可取消任何订单 | 写明认证 + 对象级权限 + 越权状态码 |
| 重复 POST 创建多张订单且不说明 | 明确幂等键或说明重复提交结果 |
| 无理由地加 `/v2` 或提前设计 `filters` 通用查询语言 | 当前需求最小字段与端点，演进时再评估 |
| 契约只有文字没有 JSON 示例 | 请求 + 成功响应 + 至少一个错误示例，字段自洽 |
