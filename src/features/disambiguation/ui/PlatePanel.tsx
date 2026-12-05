import { Circle, HelpCircle, Link2, Unlink, Wrench } from 'lucide-react';
import { blockCaption, type PageClaim, type Selection } from '../lib/claims';
import {
  getBlock, relationLabel, relationShort,
} from '../model/archive';
import { blockTaken, type Accepted, type DisambiguationSession } from '../app/session';

const pageNames = ['月', '照', '门', '开'];

export function PlatePanel({ session, pages, focus, setFocus, chosen, accepted, choose, place, release }: {
  session: DisambiguationSession; pages: readonly PageClaim[]; focus: number;
  setFocus: (page: number) => void;
  chosen: Selection | null; accepted: readonly Accepted[];
  choose: (selection: Selection | null) => void; place: () => void; release: (page: number) => void;
}) {
  const page = pages[focus];
  const locked = accepted.find(item => item.page === focus);
  return <section className="panel matrix disamb-matrix">
    <div className="panel-head"><h2><Wrench size={18} /> 页次字块谱</h2><span>页次 ← 证据 ← 字块</span></div>
    <div className="page-strip">{pages.map((state, page) => {
      const taken = accepted.find(item => item.page === page);
      return <button key={state.page} type="button" aria-pressed={focus === page}
        className={'page-tab ' + (taken ? 'taken ' : '') + (state.barren || state.ambiguous ? 'open' : 'clear')}
        onClick={() => { setFocus(page); choose(null); }}>
        <span className="page-tab-glyph">{pageNames[page]}</span>
        <small>{page + 1}</small>
        {taken ? <em>{relationShort[taken.requirement.kind]}</em> : <em className="none">待押</em>}
      </button>;
    })}</div>
    {page && <PageLedger page={page} locked={locked} chosen={chosen} choose={choose} place={place}
      release={() => release(focus)} blockTaken={(blockId) => blockTaken(session, blockId, focus)} />}
    <p className="note">同一短句可以因字块谱不同而得到不同验印结果：已换过块的页次不能再用旧块。</p>
  </section>;
}

function PageLedger({ page, locked, chosen, choose, place, release, blockTaken }: {
  page: PageClaim; locked: Accepted | undefined; chosen: Selection | null;
  choose: (selection: Selection | null) => void; place: () => void; release: () => void;
  blockTaken: (blockId: string) => boolean;
}) {
  const status = page.settled ? '补纸定谳'
    : page.barren ? '依据不足'
      : page.viable.length > 1 ? `多解 ${page.viable.length}`
        : '单解已定';
  return <div className="ledger">
    <div className="ledger-head">
      <b>第 {page.page + 1} 页 · {page.glyph}</b>
      <span className={'ledger-status ' + (page.barren ? 'bad' : page.viable.length === 1 ? 'good' : 'warn')}>{status}</span>
    </div>
    {page.barren && <p className="ledger-hint">本页残片尚未圈足依据，或与相斥字叶争位；先回旧纸补圈。</p>}
    {page.viable.length > 0 && <ul className="claim-list">{
      page.viable.map(requirement => {
        const block = getBlock(requirement.blockId);
        const isChosen = chosen?.page === page.page && chosen.kind === requirement.kind
          && chosen.blockId === requirement.blockId;
        const taken = locked && locked.requirement.kind === requirement.kind
          && locked.requirement.blockId === requirement.blockId;
        const solvable = page.supportable.some(other => other.blockId === requirement.blockId
          && other.kind === requirement.kind);
        const occupied = Boolean(locked)
          ? locked?.requirement.blockId !== requirement.blockId
          : blockTaken(requirement.blockId);
        return <li key={requirement.blockId + requirement.kind}>
          <button type="button" aria-pressed={Boolean(isChosen)}
            className={'claim ' + (isChosen ? 'chosen ' : '') + (taken ? 'settled ' : '') + (solvable ? '' : 'nodisc')}
            onClick={() => choose(isChosen ? null : { page: page.page, kind: requirement.kind, blockId: requirement.blockId })}>
            <span className="claim-relation">{relationLabel[requirement.kind]}</span>
            <b>{block?.glyph}</b>
            <small>{blockCaption(requirement.blockId)}</small>
            {solvable ? <Link2 size={14} aria-label="能支持机关" /> : <Unlink size={14} aria-label="与机关不相容" />}
          </button>
          {!solvable && <span className="claim-warn">此解无法支持机关，须另补旧纸区分。</span>}
          {occupied && <span className="claim-warn">此字块已押在别页，同一实物不得印两页。</span>}
          {taken && <span className="claim-lock">已押此解</span>}
        </li>;
      })
    }</ul>}
    {page.viable.length > 0 && <div className="ledger-actions">
      {locked ? <button type="button" className="primary" onClick={release}>撤销本页押注</button>
        : <button type="button" className="primary" disabled={!chosen || !canPlaceIn(page, chosen)}
          onClick={place}>押下此页</button>}
      {page.viable.length > 1 && <span className="ledger-warn"><HelpCircle size={14} /> 需补纸方能区分</span>}
    </div>}
    {page.clashes.length > 0 && <p className="ledger-clash"><Circle size={13} /> 相斥：{page.clashes.join(' 与 ')}</p>}
  </div>;
}

function canPlaceIn(page: PageClaim, chosen: Selection) {
  return page.viable.some(requirement => requirement.kind === chosen.kind && requirement.blockId === chosen.blockId);
}

