import { Check, CheckCircle2, ChevronRight, CircleAlert, FileText, Lightbulb, ShieldCheck, Sparkles } from 'lucide-react';
import CopyButton from './CopyButton';

const severityNames = { high: '优先核对', medium: '建议优化', low: '创作提示' };

function QualityResult({ result }) {
  return <>
    <div className="quality-overview">
      <div className="score-ring" style={{ '--score': result.score }}><div><strong>{result.score}</strong><span>章节评分</span></div></div>
      <div className="quality-summary"><span className="result-kicker"><CheckCircle2 size={15} /> 检查完成</span><h3>{result.summary}</h3><div className="quality-stats"><span>{result.stats.characters} 字</span><span>{result.stats.paragraphs} 个段落</span><span>{result.stats.dialogueCount} 组对话</span></div></div>
    </div>
    <div className="strength-list">{result.strengths.map((item) => <span key={item}><Check size={13} />{item}</span>)}</div>
    <div className="result-section-title"><span>逐项建议</span><small>{result.issues.length} 条</small></div>
    <div className="issue-list">
      {result.issues.map((issue, index) => <article className={`issue-card severity-${issue.severity}`} key={issue.id}>
        <div className="issue-heading"><span className="issue-number">{String(index + 1).padStart(2, '0')}</span><div><span className="issue-meta">{issue.category} · {severityNames[issue.severity]}</span><h4>{issue.title}</h4></div></div>
        <blockquote>{issue.excerpt}</blockquote>
        <p><strong>问题分析</strong>{issue.analysis}</p>
        <div className="suggestion"><Lightbulb size={16} /><p><strong>修改建议</strong>{issue.suggestion}</p></div>
      </article>)}
    </div>
  </>;
}

function PolishResult({ result }) {
  return <>
    <div className="polished-heading"><div><span className="result-kicker"><Sparkles size={15} /> 保守润色稿</span><h3>只改表达，不改故事</h3></div><CopyButton text={result.polishedText} label="复制润色稿" /></div>
    <div className="polished-paper">{result.polishedText}</div>
    <div className="preserve-note"><ShieldCheck size={18} /><div><strong>已保留</strong><p>{result.preserved.join(' · ')}</p></div></div>
    <div className="result-section-title"><span>修改依据</span><small>{result.originalLength} → {result.polishedLength} 字</small></div>
    <p className="result-note">{result.note}</p>
    <div className="change-list">{result.changes.map((change, index) => <article key={`${change.before}-${index}`}><span className="change-index">修改 {index + 1}</span><div className="change-before">{change.before}</div><div className="change-arrow"><ChevronRight size={16} /></div><div className="change-after">{change.after}</div><p>{change.reason}</p></article>)}</div>
  </>;
}

function CharacterResult({ result }) {
  return <>
    <div className="character-overview"><div><span className="result-kicker"><CheckCircle2 size={15} /> 档案对照完成</span><h3>{result.summary}</h3><p>对照了 {result.characters.length} 位人物，共 {result.characters.reduce((sum, item) => sum + item.mentions, 0)} 次文中提及。</p></div><div className="character-score"><strong>{result.score}</strong><span>一致性参考分</span></div></div>
    <div className="character-chips">{result.characters.map((item) => <span className={item.status} key={item.name}><i />{item.name}<small>{item.mentions} 次提及</small></span>)}</div>
    <div className="result-section-title"><span>对照结果</span><small>{result.conflicts.length} 条</small></div>
    <div className="issue-list">{result.conflicts.map((conflict, index) => <article className={`issue-card severity-${conflict.severity}`} key={conflict.id}>
      <div className="issue-heading"><span className="issue-number">{String(index + 1).padStart(2, '0')}</span><div><span className="issue-meta">{conflict.character} · {severityNames[conflict.severity]}</span><h4>{conflict.title}</h4></div></div>
      <div className="evidence-grid"><div><span>人物档案</span><p>{conflict.profileEvidence}</p></div><div><span>章节原文</span><p>{conflict.chapterEvidence}</p></div></div>
      <p><strong>对照分析</strong>{conflict.analysis}</p><div className="suggestion"><Lightbulb size={16} /><p><strong>处理建议</strong>{conflict.suggestion}</p></div>
    </article>)}</div>
  </>;
}

function SynopsisResult({ result }) {
  return <>
    <div className="synopsis-intro"><span className="result-kicker"><FileText size={15} /> 已生成 3 个方向</span><h3>为同一个故事，选择不同的开场</h3><p>点击右上角即可复制；每个版本都可以继续按你的语气修改。</p></div>
    <div className="synopsis-versions">{result.versions.map((version, index) => <article className="synopsis-card" key={version.id}>
      <div className="synopsis-card-head"><span className="synopsis-index">0{index + 1}</span><div><h4>{version.style}</h4><p>{version.description}</p></div><CopyButton text={version.text} /></div>
      <div className="synopsis-text">{version.text}</div>
      <div className="synopsis-tags">{version.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
    </article>)}</div>
  </>;
}

export default function ToolResult({ record }) {
  const { result } = record;
  return <div className="tool-result">
    <div className="prototype-disclaimer"><CircleAlert size={14} /><span>原型演示：以上结果由本地规则模拟，并非真实 AI 判断。</span></div>
    {record.toolType === 'quality' && <QualityResult result={result} />}
    {record.toolType === 'polish' && <PolishResult result={result} />}
    {record.toolType === 'character' && <CharacterResult result={result} />}
    {record.toolType === 'synopsis' && <SynopsisResult result={result} />}
  </div>;
}
