import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, Clock3, FileClock, Plus, SearchX, Trash2 } from 'lucide-react';
import { toolDefinitions } from '../data/tools';
import { api } from '../lib/api';

export function formatRecordDate(value, long = false) {
  return new Intl.DateTimeFormat('zh-CN', long ? { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' } : { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

export function recordSummary(record) {
  const result = record.result;
  if (record.toolType === 'quality') return `评分 ${result.score} · ${result.issues.length} 条修改建议`;
  if (record.toolType === 'polish') return `${result.changes.length} 处表达建议 · 保留原有情节`;
  if (record.toolType === 'character') return `对照 ${result.characters.length} 位人物 · ${result.conflicts.length} 条提示`;
  return '出版凝练 · 平台吸睛 · 悬念氛围，3 个版本';
}

export default function HistoryPage() {
  const [filter, setFilter] = useState('');
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api(`/api/history?limit=50${filter ? `&type=${filter}` : ''}`);
      setData(response);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  async function remove(id) {
    if (!window.confirm('确定删除这条创作记录吗？此操作无法撤销。')) return;
    try {
      await api(`/api/history/${id}`, { method: 'DELETE' });
      setData((current) => ({ ...current, items: current.items.filter((item) => item.id !== id), total: current.total - 1 }));
    } catch (err) {
      setError(err.message);
    }
  }

  return <div className="history-page page-enter narrow-page">
    <div className="page-title history-title"><div><span className="eyebrow">你的创作足迹</span><h1>历史记录</h1><p>每一次检查与修改，只保存在当前账号的写作空间里。</p></div><Link className="button button-primary" to="/tools/quality"><Plus size={16} /> 新建检查</Link></div>
    <div className="history-filters" role="tablist" aria-label="按工具筛选"><button className={!filter ? 'active' : ''} onClick={() => setFilter('')}>全部</button>{toolDefinitions.map((tool) => <button key={tool.type} className={filter === tool.type ? 'active' : ''} onClick={() => setFilter(tool.type)}>{tool.shortTitle}</button>)}</div>
    {error && <div className="form-error">{error}</div>}
    {loading ? <div className="page-loading"><span className="loading-spinner" /><p>正在读取创作记录…</p></div> : data.items.length ? <>
      <div className="history-count">共 {data.total} 条记录 <span>按时间倒序排列</span></div>
      <div className="history-list">{data.items.map((record) => {
        const tool = toolDefinitions.find((item) => item.type === record.toolType);
        const Icon = tool.icon;
        return <article className="history-item" key={record.id}>
          <Link to={`/history/${record.id}`} className="history-item-main"><span className={`history-icon tool-${tool.color}`}><Icon size={21} /></span><div className="history-copy"><div><span className="history-tool-name">{tool.title}</span><time><Clock3 size={12} />{formatRecordDate(record.createdAt)}</time></div><h2>{record.title}</h2><p>{recordSummary(record)}</p></div><ChevronRight size={19} /></Link>
          <button className="history-delete" aria-label={`删除${record.title}`} onClick={() => remove(record.id)}><Trash2 size={16} /></button>
        </article>;
      })}</div>
    </> : <div className="history-empty"><span>{filter ? <SearchX size={30} /> : <FileClock size={30} />}</span><h2>{filter ? '这个分类还没有记录' : '第一篇稿子，值得被认真对待'}</h2><p>{filter ? '试试其他分类，或创建一条新的创作记录。' : '从章节检查开始，墨稿会为你保留每次修改的依据。'}</p><Link className="button button-primary" to={filter ? `/tools/${filter}` : '/tools/quality'}>开始使用 <ArrowRight size={16} /></Link></div>}
  </div>;
}
