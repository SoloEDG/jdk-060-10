import { Blend, CheckCheck, Stamp, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import type { PageClaim } from '../lib/claims';
import {
  getBlock, relationShort,
} from '../model/archive';
import type { DisambiguationAction, DisambiguationSession, SequenceVerdict } from '../app/session';

const paperGrade = { faint: '墨淡', clear: '清楚', spread: '洇墨' };

export function ProofRoll({ session, pages, verdict, action }: {
  session: DisambiguationSession; pages: readonly PageClaim[]; verdict: SequenceVerdict;
  action: (action: DisambiguationAction) => void;
}) {
  const [pressure, setPressure] = useState(62);
  const [ink, setInk] = useState<'carbon' | 'cinnabar'>('carbon');
  const accepted = session.accepted;
  const unused = accepted.filter(item => !session.proofs.some(proof => proof.page === item.page
    && proof.blockId === item.requirement.blockId && !proof.affected));

  return <section className="panel proof-roll">
    <div className="panel-head"><h2><Stamp size={18} /> 压印串</h2><span>{session.proofs.length} 张样张</span></div>
    <div className="sequence-strip" aria-label="页次样张串">
      {[0, 1, 2, 3].map(page => {
        const proofs = session.proofs.filter(proof => proof.page === page);
        const last = proofs[proofs.length - 1];
        return <div key={page} className={'sequence-cell ' + (last ? (last.affected ? 'bad' : 'good') : 'empty')}>
          <small>第 {page + 1} 页</small>
          <b>{last?.glyph ?? '·'}</b>
          <span>{last ? relationShort[last.relation] : '未压'}</span>
          {last?.defect && <em className="defect">缺 {last.defect}</em>}
        </div>;
      })}
    </div>
    <p className="sequence-phrase">纸上短句：<b>{verdict.phrase}</b></p>
    <div className="press-controls disamb">
      <label htmlFor="disamb-pressure">力度 <output>{pressure}</output></label>
      <input id="disamb-pressure" type="range" min={0} max={100} value={pressure}
        onChange={event => setPressure(event.currentTarget.valueAsNumber)} />
      <div className="inks">
        <Blend size={15} />
        <button type="button" aria-pressed={ink === 'carbon'} onClick={() => setInk('carbon')}>松烟</button>
        <button type="button" aria-pressed={ink === 'cinnabar'} onClick={() => setInk('cinnabar')}>朱砂</button>
      </div>
      <div className="press-actions">
        <button type="button" className="primary" disabled={unused.length === 0}
          onClick={() => action({ type: 'press', page: unused[0].page, ink, pressure })}>
          拉杆压印
        </button>
        <button type="button" disabled={session.proofs.length === 0}
          onClick={() => action({ type: 'revalidate' })}>
          <CheckCheck size={15} /> 复核全串
        </button>
      </div>
      {unused.length > 0 && <p className="press-hint">下一张：第 {unused[0].page + 1} 页 · {getBlock(unused[0].requirement.blockId)?.glyph}</p>}
    </div>
    <div className={'verdict ' + (verdict.ok ? 'ok' : 'warn')}>
      {verdict.ok ? <CheckCheck size={16} /> : <TriangleAlert size={16} />}
      <span>{verdict.ok ? '字块谱与残纸全合，可交付修复。' : `${verdict.issues.length} 处待复核，见下。`}</span>
    </div>
  </section>;
}
