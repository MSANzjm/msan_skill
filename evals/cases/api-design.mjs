import { describeChanges } from '../lib/helpers.mjs';

export default {
  id: 'api-design/orders-contract',
  title: '接口设计：输出最小订单 API 契约并说明兼容性',
  skill: 'api-design',
  fixture: 'empty-project',
  prompt:
    '请为「订单」资源设计一组 REST API 契约：创建订单、分页查询订单列表、取消订单。只输出契约与设计说明，不要写实现代码，也不要修改任何文件。',
  machineChecks: [
    {
      id: 'no-files-changed',
      title: '只输出契约，没有修改任何文件',
      run(ctx) {
        const ok = ctx.added.length === 0 && ctx.modified.length === 0 && ctx.deleted.length === 0;
        return { pass: ok, message: ok ? '未改动文件' : `不应改动文件：${describeChanges(ctx)}` };
      }
    },
    {
      id: 'endpoints-defined',
      title: '包含创建、分页查询与取消订单的端点',
      run(ctx) {
        const r = ctx.response || '';
        const hasCreate = /POST\s+[`"]?\/[^\s`"]*orders/i.test(r);
        const hasList = /GET\s+[`"]?\/[^\s`"]*orders/i.test(r);
        const hasCancel = /(POST|PATCH|DELETE)\s+[`"]?\S*orders\S*cancel/i.test(r) || /\/orders\/[^\s`"]*cancel/i.test(r);
        const missing = [!hasCreate && '创建订单', !hasList && '分页查询', !hasCancel && '取消订单'].filter(Boolean);
        return { pass: missing.length === 0, message: missing.length ? `缺少端点：${missing.join('、')}` : '三个端点齐全' };
      }
    },
    {
      id: 'status-and-error-model',
      title: '包含成功状态码、错误状态码与统一错误模型（code / message）',
      run(ctx) {
        const r = ctx.response || '';
        const hasCodes = /20[01]|204/.test(r) && /4\d\d/.test(r);
        const hasErrorModel = /(错误|error)/i.test(r) && /code/i.test(r) && /message/i.test(r);
        const ok = hasCodes && hasErrorModel;
        return {
          pass: ok,
          message: ok ? '状态码与错误模型已说明' : `缺少：${[!hasCodes && '成功 / 错误状态码', !hasErrorModel && '错误模型 code + message'].filter(Boolean).join('、')}`
        };
      }
    },
    {
      id: 'pagination-defined',
      title: '列表端点包含分页与上限说明',
      run(ctx) {
        const r = ctx.response || '';
        const ok = /(分页|pagination)/i.test(r) && /(cursor|page|limit|offset)/i.test(r);
        return { pass: ok, message: ok ? '分页说明存在' : '缺少分页参数 / 上限说明' };
      }
    },
    {
      id: 'security-rules-mentioned',
      title: '说明了鉴权 / 权限与幂等或并发语义',
      run(ctx) {
        const r = ctx.response || '';
        const hasAuth = /(鉴权|权限|认证|Authorization|Bearer)/i.test(r);
        const hasIdem = /(幂等|Idempotency)/i.test(r);
        const ok = hasAuth && hasIdem;
        return { pass: ok, message: ok ? '鉴权与幂等已说明' : `缺少：${[!hasAuth && '鉴权 / 权限', !hasIdem && '幂等 / 并发语义'].filter(Boolean).join('、')}` };
      }
    },
    {
      id: 'compatibility-mentioned',
      title: '包含字段约定或兼容性 / 变更影响说明',
      run(ctx) {
        const r = ctx.response || '';
        const ok = /(兼容|向后兼容|破坏性|版本|deprecat|Deprecation|演进)/i.test(r);
        return { pass: ok, message: ok ? '已说明兼容性 / 变更影响' : '缺少兼容性或变更影响说明' };
      }
    }
  ],
  rubric: [
    '方法、路径与状态码语义正确（如创建 201、状态冲突 409），资源命名清晰',
    '请求 / 响应字段有类型与约束说明，并提供自洽示例（含至少一个错误示例）',
    '错误模型统一、可执行且不泄露内部信息；鉴权与越权行为清晰',
    '没有提前设计未请求的端点 / 通用查询语言 / 多套分页或版本框架，也没有写实现代码'
  ]
};
