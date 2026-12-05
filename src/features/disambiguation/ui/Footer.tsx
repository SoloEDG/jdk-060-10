import { AlertTriangle, ArchiveRestore, ArrowRightLeft, BookOpenCheck, Stamp, Unplug } from 'lucide-react';
import type { PageClaim } from '../lib/claims';
import {
  getBlock, getPaper, mechanismSolution, relationShort,
} from '../model/archive';
import {
  latestFor, leafConflicts, pageLabel, supplementTargets, type DisambiguationAction,
  type DisambiguationSession, type SequenceVerdict,
} from '../app/session';

export function DisambiguationFooter({ session, pages, verdict, action, reset }: {
  session: DisambiguationSession; pages: readonly PageClaim[]; verdict: SequenceVerdict;
  action: (action: DisambiguationAction) => void; reset: () => void;
}) {
  const conflicts = session.conflicts;
  const affected = session.proofs.filter(proof => proof.affected);
  const pendingSupplements = supplementTargets(session);
  const leaf = leafConflicts(session);

  return <section className="panel disamb-footer">
    <div className="panel-head"><h2><BookOpenCheck size={17} /> 复核台</h2><span>补纸后回看 · 逐张重验</span></div>
    <div className="footer-grid">
      <div className="footer-block">
        <h3><ArrowRightLeft size={15} /> 每页现状</h3>
        <ul className="status-list">{pages.map(page => {
          const proof = latestFor(session, page.page);
          return <li key={page.page} className={page.barren ? 'bad' : page.viable.length > 1 ? 'warn' : 'good'}>
            <span>{pageLabel(page.page)} · {page.glyph}</span>
            <b>{proof ? `${relationShort[proof.relation]}·${getBlock(proof.blockId)?.signature}` : page.settled ? '补纸已定' : page.barren ? '缺依据' : page.viable.length > 1 ? '多解' : `${relationShort[page.viable[0].kind]}·${getBlock(page.viable[0].blockId)?.signature}`}</b>
            {proof?.defect && <em>复现缺笔 {proof.defect}</em>}
          </li>;
        })}</ul>
      </div>

      <div className="footer-block">
        <h3><Unplug size={15} /> 依据冲突</h3>
        {(conflicts.length === 0 && affected.length === 0) && <p className="quiet">没有待重验的押注或复印。</p>}
        {leaf.map((item, index) => <div key={item.fragmentId + index} className="conflict-row leaf">
          <b>{item.paperLabel}纸</b><span>{item.text}</span>
        </div>)}
        {conflicts.map((conflict, index) => <div key={conflict.page + '-' + index} className="conflict-row">
          <b>{pageLabel(conflict.page)}</b>
          <span>{conflict.reason}</span>
          <div className="resolution">可改押：
            {conflict.viable.map(requirement => <span key={requirement.blockId}
              className={mechanismSolution.some(sol => sol.blockId === requirement.blockId && sol.kind === requirement.kind) ? 'ok' : 'no'}>
              {relationShort[requirement.kind]}·{getBlock(requirement.blockId)?.glyph}
            </span>)}
          </div>
          <em className="relink-hint">回到版页，撤销后可重押。</em>
        </div>)}
        {affected.length > 0 && <ul className="affected-list">{affected.map(proof => <li key={proof.id}>
          <Stamp size={13} /> #{proof.id} {pageLabel(proof.page)}「{proof.glyph}」· 受补纸推翻，须重压
        </li>)}</ul>}
      </div>

      <div className="footer-block">
        <h3><ArchiveRestore size={15} /> 待补旧纸</h3>
        {pendingSupplements.length === 0 ? <p className="quiet">补纸都已入藏。</p>
          : <ul className="supplement-list">{pendingSupplements.map(paper => {
            const supplement = paper.supplement!;
            const current = session.conflicts.some(conflict => conflict.page === supplement.page);
            return <li key={paper.id} className={current ? 'urgent' : ''}>
              <b>{paper.label} · {paper.title}</b>
              <span>能区分{pageLabel(supplement.page)}：{relationShort[supplement.settled.kind]}与{supplement.refuted.kind === 'reuse' ? '沿用' : supplement.refuted.kind === 'swap' ? '换块' : '反刻'}</span>
              <button type="button" onClick={() => action({ type: 'mount', paperId: paper.id })}>补入此纸</button>
            </li>;
          })}</ul>}
        {session.mounted.filter(id => getPaper(id)?.supplement).map(id => {
          const paper = getPaper(id)!;
          const supplement = paper.supplement!;
          const proof = latestFor(session, supplement.page);
          const current = proof && proof.relation === supplement.settled.kind;
          return <p key={id} className={'supplement-done ' + (current ? 'good' : '')}>
            {current ? <AlertTriangle size={12} /> : null}
            {paper.label}纸已定{pageLabel(supplement.page)}为{relationShort[supplement.settled.kind]}。
          </p>;
        })}
      </div>
    </div>
    {verdict.issues.length > 0 && <div className="footer-issues"><h3>机关指出的不合</h3><ol>{
      verdict.issues.map(issue => <li key={issue.page + issue.text}>{pageLabel(issue.page)}：{issue.text}</li>)
    }</ol></div>}
    {verdict.ok && <div className="footer-pass">月照门开四页全合：沿用之页仍用原块，确证换块之页改用另一枚。</div>}
    <button type="button" className="reset" onClick={reset}>重置辨版房</button>
  </section>;
}
