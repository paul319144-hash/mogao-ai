import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clock3, FileInput, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { getTool } from '../data/tools';
import ToolResult from '../components/ToolResult';
import { formatRecordDate } from './HistoryPage';

export default function HistoryDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api(`/api/history/${id}`).then((data) => setRecord(data.record)).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [id]);

  async function remove() {
    if (!window.confirm('确定删除这条创作记录吗？此操作无法撤销。')) return;
    try {
      await api(`/api/history/${id}`, { method: 'DELETE' });
      navigate('/history');
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <div className="page-loading"><span className="loading-spinner" /><p>正在展开记录…</p></div>;
  if (error || !record) return <div className="history-empty"><h2>无法打开这条记录</h2><p>{error || '记录不存在'}</p><Link className="button button-secondary" to="/history"><ArrowLeft size={16} /> 返回历史记录</Link></div>;
  const tool = getTool(record.toolType);
  const Icon = tool.icon;
  return <div className="history-detail-page page-enter">
    <div className="detail-top"><Link to="/history"><ArrowLeft size={16} /> 返回历史记录</Link><button onClick={remove}><Trash2 size={15} /> 删除记录</button></div>
    <header className="detail-header"><span className={`history-icon tool-${tool.color}`}><Icon size={23} /></span><div><span className="eyebrow">{tool.title}</span><h1>{record.title}</h1><p><Clock3 size={13} /> {formatRecordDate(record.createdAt, true)} · 已自动保存</p></div><Link className="button button-secondary" to={`/tools/${record.toolType}`} state={{ draft: record.input }}>在此基础上再修改 <ArrowRight size={15} /></Link></header>
    <div className="detail-layout">
      <aside className="original-input"><div className="panel-heading"><div><FileInput size={16} /><h2>本次提交</h2></div></div>{Object.entries(record.input).filter(([key]) => key !== 'chapterTitle').map(([key, value]) => <div className="input-snapshot" key={key}><span>{{ content: '原文内容', profile: '人物档案', bookTitle: '作品书名', genre: '作品题材' }[key] || key}</span><p>{value}</p></div>)}</aside>
      <section className="result-panel detail-result"><ToolResult record={record} /></section>
    </div>
  </div>;
}
