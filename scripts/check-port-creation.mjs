// 使用现有 Vite 构建组件并进行静态渲染检查，无需启动服务器或新增测试依赖。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const root = fileURLToPath(new URL('../', import.meta.url));
await build({
  root,
  configFile: false,
  plugins: [react()],
  build: { ssr: 'src/editor/Properties.tsx', outDir: 'temp/port-creation-check', emptyOutDir: false },
});
const { Properties } = await import('../temp/port-creation-check/Properties.js');
const messages = JSON.parse(await readFile(new URL('../src/resources/messages.json', import.meta.url), 'utf8'));
const module = { id: 'empty', name: 'Empty', comment: '', inputs: [], outputs: [], extensions: {} };
// 此检查只验证按钮状态和提示；渲染过程中不应提交任何文档修改。
const unexpectedEdit = () => { throw new Error('静态渲染不应修改文档'); };
function render(types) {
  return renderToStaticMarkup(createElement(Properties, {
    module, types, update: unexpectedEdit, addPort: unexpectedEdit,
    removePort: unexpectedEdit, removeModule: unexpectedEdit,
  }));
}
const empty = render([]);
const valid = render([{ id: 'number', name: 'number', color: '', extensions: {} }]);
for (const direction of [messages.message055, messages.message056]) {
  const label = messages.addPortLabel.replace('{direction}', direction);
  const find = html => html.match(/<button\b[^>]*>/g).find(button => button.includes(`aria-label="${label}"`));
  assert.match(find(empty), /\bdisabled=""/, '没有类型时应禁用新增端口');
  assert.doesNotMatch(find(valid), /\bdisabled=/, '有类型时应允许新增端口');
}
assert.ok(empty.includes(messages.noTypesForPort), '缺少类型时需要说明原因');
assert.ok(!valid.includes(messages.noTypesForPort), '有类型时不应显示缺失提示');
console.log('通过：空类型文档禁用两个新增端口入口；已有类型时恢复可用。');
