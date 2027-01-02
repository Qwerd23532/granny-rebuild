import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ITEM_INFO, ItemKind } from '../game/config';
import { ITEM_GUIDE, SECRET_GUIDE, TRAP_GUIDE, ESCAPE_GUIDE } from '../game/codex';
import { ItemIcon } from './Icons';

interface Props { part: 1|2; onClose:()=>void }

export default function Codex({part,onClose}:Props) {
  const [tab,setTab]=useState<'items'|'secrets'|'traps'|'escapes'>('items');
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState<'all'|'1'|'2'>('all');
  useEffect(()=>{ const h=(e:KeyboardEvent)=>{if(e.code==='Escape'){e.preventDefault();onClose();}}; window.addEventListener('keydown',h); return()=>window.removeEventListener('keydown',h);},[onClose]);
  const items=useMemo(()=> (Object.keys(ITEM_INFO) as ItemKind[]).filter((k)=>{
    const g=ITEM_GUIDE[k]; const p=filter==='all'||g.part==='Обе'||g.part===filter;
    const q=query.trim().toLowerCase(); return p&&(!q||`${ITEM_INFO[k].name} ${g.where} ${g.use}`.toLowerCase().includes(q));
  }).sort((a,b)=>{const q=query.trim().toLowerCase(); if(!q)return 0; const an=ITEM_INFO[a].name.toLowerCase().includes(q)?0:1; const bn=ITEM_INFO[b].name.toLowerCase().includes(q)?0:1; return an-bn;}),[query,filter]);
  const secrets=SECRET_GUIDE.filter((s)=>(filter==='all'||s.part==='Обе'||s.part===filter)&&`${s.name} ${s.where} ${s.how}`.toLowerCase().includes(query.toLowerCase()));
  const traps=TRAP_GUIDE.filter((s)=>`${s.name} ${s.where} ${s.how}`.toLowerCase().includes(query.toLowerCase()));
  const escapes=ESCAPE_GUIDE.filter((s)=>(filter==='all'||s.part==='Обе'||s.part===filter)&&`${s.name} ${s.where} ${s.items} ${s.how}`.toLowerCase().includes(query.toLowerCase()));
  const tabs=[['items','Предметы',items.length],['secrets','Секреты',secrets.length],['traps','Ловушки',traps.length],['escapes','Побеги',escapes.length]] as const;
  return createPortal(
    <div className="codex-backdrop" onClick={onClose}>
      <section className="codex-panel" role="dialog" aria-modal="true" aria-label="Справочник игры" onClick={(e)=>e.stopPropagation()}>
        <header className="codex-head">
          <div><span className="codex-kicker">GRANNY REBUILD · ЧАСТЬ {part}</span><h2>Полевой справочник</h2><p>Все предметы, секретные комнаты, ловушки и побеги — без догадок.</p></div>
          <button type="button" className="codex-close" onClick={onClose} aria-label="Закрыть справочник">×</button>
        </header>
        <div className="codex-tools">
          <input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Поиск: ножницы, склеп, ракетница…" aria-label="Поиск по справочнику" />
          <select value={filter} onChange={(e)=>setFilter(e.target.value as typeof filter)} aria-label="Фильтр части"><option value="all">Обе части</option><option value="1">Часть 1</option><option value="2">Часть 2</option></select>
        </div>
        <nav className="codex-tabs" aria-label="Разделы справочника">{tabs.map(([id,label,n])=><button key={id} type="button" onClick={()=>setTab(id)} className={tab===id?'active':''}>{label}<span>{n}</span></button>)}</nav>
        <div className="codex-body">
          {tab==='items' && <div className="codex-grid">{items.map((k)=>{const d=ITEM_GUIDE[k];return <article className="codex-card" key={k}><div className="codex-card-head"><span className="codex-item-icon"><ItemIcon kind={k} size={34}/></span><div><h3>{ITEM_INFO[k].name}</h3><span className="codex-tag">{d.part==='Обе'?'Обе части':`Часть ${d.part}`}</span></div></div><p>{d.use}</p><small><b>Где искать:</b> {d.where}</small></article>;})}</div>}
          {tab==='secrets' && <div className="codex-list">{secrets.map((s)=><article key={s.name}><h3>{s.name} <span>Часть {s.part}</span></h3><b>{s.where}</b><p>{s.how}</p></article>)}</div>}
          {tab==='traps' && <div className="codex-list">{traps.map((s)=><article key={s.name}><h3>{s.name}</h3><b>{s.where}</b><p>{s.how}</p></article>)}</div>}
          {tab==='escapes' && <div className="codex-list">{escapes.map((s)=><article key={s.name}><h3>{s.name} <span>Часть {s.part}</span></h3><b>{s.where}</b><p><b>Предметы:</b> {s.items}</p><p>{s.how}</p></article>)}</div>}
          {(tab==='items'?items.length:tab==='secrets'?secrets.length:tab==='traps'?traps.length:escapes.length)===0 && <div className="codex-empty"><h3>Ничего не найдено</h3><p>Попробуй «ножницы», «склеп», «крыша» или «ракетница».</p></div>}
        </div>
        <footer className="codex-footer"><span>ЛКМ — применить предмет · ПКМ / R — использовать в руке</span><button type="button" onClick={onClose}>Закрыть (Esc)</button></footer>
      </section>
    </div>,document.body,
  );
}
