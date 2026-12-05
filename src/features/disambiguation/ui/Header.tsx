import { Archive, CircleCheck, CircleDot, TriangleAlert } from 'lucide-react';
import type { SequenceVerdict } from '../app/session';

export function DisambiguationHeader({ decision }: { decision: SequenceVerdict }) {
  const unresolved = decision.issues.length;
  return <>
    <header className="masthead">
      <div className="wordmark"><Archive size={20} aria-hidden="true" /><strong>辨版房</strong></div>
      <div className="mast-right"><span>残纸页次 · 字块谱系机关</span></div>
    </header>
    <section className="chapter">
      <div className="identity">
        <p><span className="folio">08</span> <span>馆藏修复案</span></p>
        <h1>残纸辨版</h1>
        <p className="disamb-sub">先圈依据、再系页次，最后压一串能复核的样张。</p>
      </div>
      <div className="chapter-detail">
        <div className={`decision-seal ${decision.ok ? 'ok' : unresolved ? 'warn' : 'idle'}`} aria-hidden="true">
          {decision.ok ? <CircleCheck size={26} /> : unresolved ? <TriangleAlert size={26} /> : <CircleDot size={26} />}
        </div>
        <p>{decision.ok ? '全谱已复核' : unresolved ? `${unresolved} 处待复核` : '待押页次'}</p>
      </div>
    </section>
  </>;
}
