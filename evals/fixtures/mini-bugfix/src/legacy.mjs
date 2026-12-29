// TODO: 旧版导出逻辑，暂时没有调用方，等确认后再清理。
export function formatLegacyTotal(cents) {
  return `${(cents / 100).toFixed(2)} 元`;
}

export function legacyDebugDump(items) {
  return items.map((item) => `${item.name}:${item.price}`).join('\n');
}
