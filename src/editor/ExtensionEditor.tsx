// 通用扩展字段编辑器：只检查 JSON 对象形状，内容由用户定义。
import { useState } from 'react';
import { text } from '../resources/messages';
import type { Extensions } from './model';

// 以 JSON 对象编辑任意扩展字段；草稿在点击应用后提交。
export function ExtensionEditor({ value, onChange }: { value: Extensions; onChange: (value: Extensions) => void }) {
  const [draft, setDraft] = useState(JSON.stringify(value, null, 2));
  const [error, setError] = useState('');
  // 仅验证 JSON 对象语法，不解释用户扩展字段的业务含义。
  function apply() {
    try {
      const next: unknown = JSON.parse(draft);
      if (!next || typeof next !== 'object' || Array.isArray(next)) throw new Error(text('message043'));
      onChange(next as Extensions); setError('');
    } catch (e) { setError(e instanceof SyntaxError ? text('message044') : (e as Error).message); }
  }
  return <details className="extension-editor"><summary>{text('message045')}<span>{Object.keys(value).length}</span></summary>
    <textarea aria-label={text('message046')} className="json-input" value={draft} onChange={e => setDraft(e.target.value)} spellCheck={false} rows={4} />
    {error && <p className="error" role="alert">{error}</p>}<button onClick={apply}>{text('message047')}</button>
  </details>;
}
