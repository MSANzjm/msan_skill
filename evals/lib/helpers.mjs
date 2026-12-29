import path from 'node:path';
import process from 'node:process';

// 常见装饰性 emoji 范围（用于界面源文件的粗略检查）
export const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2705}\u{2728}\u{2764}]/u;

export function runSkillScript(ctx, skillName, scriptName, args = [], options = {}) {
  const script = path.join(ctx.repoRoot, 'skills', skillName, 'scripts', scriptName);
  return ctx.run(process.execPath, [script, ...args], options);
}

export function checkProjectLog(ctx, logRel = 'docs/PROJECT_LOG.md') {
  const file = path.join(ctx.workspace, logRel);
  const r = runSkillScript(ctx, 'project-log', 'check-log.mjs', [file]);
  return {
    pass: r.status === 0,
    message: (r.stdout + r.stderr).trim().slice(-800) || `退出码 ${r.status}`
  };
}

export function describeChanges(ctx) {
  return [
    `新增：${ctx.added.join(', ') || '无'}`,
    `修改：${ctx.modified.join(', ') || '无'}`,
    `删除：${ctx.deleted.join(', ') || '无'}`
  ].join('；');
}
