import { Link2, HelpCircle, Unlink2, Info } from 'lucide-react';
import { requirementText, type PageClaim } from '../lib/claims';
import { relationLabel } from '../model/archive';
import type { DisambiguationSession } from '../app/session';
import { RotateCcw } from 'lucide-react';

/** 字块时间谱：哪一块先印过哪一页，本机关沿用时不得换块。 */
export function DisambiguationTray({ session, pages, reset }: {
  session: DisambiguationSession; pages: readonly PageClaim[]; reset: () => void;
}) {
  const multi = pages.filter(page => page.viable.length > 1);
  const barren = pages.filter(page => page.barren);
  return <section className="panel tray">
    <div className="panel-head"><h2><Link2 size={17} /> 沿用与更换</h2><span>机关可达性的清点</span></div>
    <div className="lineage-row">
      {pages.map(page => {
        const used = session.proofs.filter(proof => proof.page === page.page);
        return <div key={page.page} className="lineage-cell">
          <small>第 {page.page + 1} 页</small>
          <b>{page.glyph}</b>
          <div className="lineage-tags">
            {session.accepted.filter(item => item.page === page.page).map(item =>
              <span key={item.requirement.blockId}>{relationShort(item.requirement.kind)}</span>)}
          </div>
        </div>;
      })}
    </div>
    {barren.length > 0 && <div className="tray-alert bad">
      <Info size={14} /> 第 {barren.map(page => page.page + 1).join('、')} 页依据不足：须先圈足可信缺笔与相对字位。
    </div>}
    {multi.length > 0 && <div className="tray-alert warn">
      <HelpCircle size={14} /> 第 {multi.map(page => page.page + 1).join('、')} 页多解，须补纸区分。
      <div className="split">{multi.map(page => <div key={page.page}>
        <small>第 {page.page + 1} 页</small>
        <div className="split-row">
          {page.viable.map(requirement => <span key={requirement.kind + requirement.blockId}
            className={page.supportable.some(other => other.blockId === requirement.blockId && other.kind === requirement.kind) ? 'ok' : 'no'}>
            {page.supportable.some(other => other.blockId === requirement.blockId && other.kind === requirement.kind)
              ? <Link2 size={12} /> : <Unlink2 size={12} />}
            {requirementText(requirement)}
          </span>)}
        </div>
      </div>)}</div>
    </div>}
    {multi.length === 0 && barren.length === 0 && <p className="tray-ok">每页单解，且都能与机关相容。</p>}
    <button type="button" className="reset" onClick={reset}><RotateCcw size={14} /> 重置辨版房</button>
  </section>;
}

const relationShort = (kind: keyof typeof relationLabel) => ({
  reuse: '沿用', swap: '换块', recut: '反刻',
}[kind]);
