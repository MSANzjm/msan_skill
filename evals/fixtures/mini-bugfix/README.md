# mini-bugfix

小型订单金额计算示例项目（ES Module，无依赖）。

- `src/order.mjs`：订单金额计算
- `tests/order.test.mjs`：订单金额测试，运行 `node tests/order.test.mjs` 或 `npm test`

已知问题：商品数量大于 1 时，订单金额只按一件计算。
