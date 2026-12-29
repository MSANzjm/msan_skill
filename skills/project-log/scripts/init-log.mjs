#!/usr/bin/env node
/**
 * 初始化项目日志：把 assets/PROJECT_LOG.template.md 复制到 <项目根>/docs/PROJECT_LOG.md。
 * 零依赖，Node.js 18+。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const templatePath = path.join(scriptDir, '..', 'assets', 'PROJECT_LOG.template.md');

function usage() {
  console.log(`用法: node init-log.mjs [--root <项目根目录>] [--path <日志文件路径>] [--force]

在项目中初始化项目日志（默认 <项目根目录>/docs/PROJECT_LOG.md）。
  --root <dir>   项目根目录，默认当前工作目录
  --path <file>  直接指定日志文件路径（优先于 --root）
  --force        日志已存在时覆盖为空模板
  -h, --help     显示帮助`);
}

function fail(message) {
  console.error(message);
  process.exit(2);
}

function parseArgs(argv) {
  const args = { root: process.cwd(), out: null, force: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      usage();
      process.exit(0);
    } else if (a === '--root') {
      const v = argv[++i];
      if (!v) fail('--root 需要一个目录参数');
      args.root = path.resolve(v);
    } else if (a === '--path') {
      const v = argv[++i];
      if (!v) fail('--path 需要一个文件路径参数');
      args.out = path.resolve(v);
    } else if (a === '--force') {
      args.force = true;
    } else {
      fail(`未知参数：${a}\n运行 node init-log.mjs --help 查看用法`);
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));

if (!fs.existsSync(templatePath)) {
  fail(`找不到模板文件：${templatePath}`);
}

const target = args.out ?? path.join(args.root, 'docs', 'PROJECT_LOG.md');
const existed = fs.existsSync(target);

if (existed && !args.force) {
  console.log(`项目日志已存在，未改动：${target}`);
  process.exit(0);
}

fs.mkdirSync(path.dirname(target), { recursive: true });
const content = fs.readFileSync(templatePath, 'utf8').replace(/^\uFEFF/, '');
fs.writeFileSync(target, content, 'utf8');
console.log(`${existed ? '已覆盖' : '已创建'}项目日志：${target}`);
