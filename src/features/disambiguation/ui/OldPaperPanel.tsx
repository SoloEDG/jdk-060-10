import { CircleAlert, CircleSlash, Circle, FilePlus2, Layers, Scissors, FoldVertical, PenLine, Ruler } from 'lucide-react';
import {
  evidenceLabel, relationLabel, type EvidenceKind, type OldPaper,
} from '../model/archive';
import { readsOf } from '../app/session';
import type { DisambiguationAction, DisambiguationSession } from '../app/session';
import { requirementText } from '../lib/claims';
import { threadPapers } from '../lib/threads';

const kindIcon = {
  cut: Scissors, fold: FoldVertical, missingStroke: PenLine, position: Ruler,
} satisfies Record<EvidenceKind, typeof Circle>;

export function OldPaperPanel({ session, action }: {
  session: DisambiguationSession; action: (action: DisambiguationAction) => void;
}) {
  return <section className="panel old-papers">
    <div className="panel-head"><h2><Layers size={17} /> 馆藏旧纸</h2><span>圈出依据 · 比对残片</span></div>
    <div className="paper-stack">{threadPapers(session).map(paper => <PaperCard key={paper.id}
      paper={paper} session={session} action={action} />)}</div>
    <p className="note">同一残片的字形可以相同，依据不足时不得强系页次。补纸夹在旧纸之后。</p>
  </section>;
}

function PaperCard({ paper, session, action }: {
  paper: OldPaper; session: DisambiguationSession; action: (action: DisambiguationAction) => void;
}) {
  const circled = session.circled[paper.id] ?? [];
  const reads = readsOf(session, paper);
  const isSupplement = Boolean(paper.supplement);

  if (isSupplement) {
    return <article className="paper-card supplement">
      <header className="paper-head">
        <span className="paper-glyph">补</span>
        <div><strong>{paper.label} · {paper.title}</strong><small>{paper.provenance}</small></div>
        <button type="button" className="mount" disabled={session.mounted.includes(paper.id)}
          onClick={() => action({ type: 'mount', paperId: paper.id })}>
          <FilePlus2 size={15} /> {session.mounted.includes(paper.id) ? '已补入' : '补入'}
        </button>
      </header>
      <p className="paper-condition">{paper.condition}</p>
      {paper.supplement && <div className="supplement-note">
        <span>可定第 {paper.supplement.page + 1} 页</span>
        <p>{paper.supplement.note}</p>
        <small>{paper.supplement.evidence}</small>
      </div>}
    </article>;
  }

  return <article className="paper-card">
    <header className="paper-head">
      <span className="paper-glyph">{paper.label}</span>
      <div><strong>{paper.title}</strong><small>{paper.provenance}</small></div>
      <span className="tag-count">{circled.length}/{paper.tags.length}</span>
    </header>
    <p className="paper-condition">{paper.condition}</p>
    <ul className="tag-row">{paper.tags.map(tag => {
      const Icon = kindIcon[tag.kind];
      const on = circled.includes(tag.id);
      return <li key={tag.id}>
        <button type="button" className={on ? 'tag on' : 'tag'} aria-pressed={on}
          title={tag.note} onClick={() => action({ type: 'circle', paperId: paper.id, tagId: tag.id })}>
          {on ? <Circle size={15} /> : <CircleDotSlot />}
          <Icon size={14} aria-hidden="true" />{evidenceLabel[tag.kind]}
        </button>
      </li>;
    })}</ul>
    <div className="frag-list">{reads.map(read => <div key={read.fragmentId}
      className={'frag ' + (!read.readable ? 'locked' : read.suppressed ? 'contested' : 'ready')}>
      <div className="frag-head">
        <b>{read.glyph}</b>
        <span>第 {read.page + 1} 页</span>
        {read.suppressed && <em><CircleAlert size={13} /> 与另一叶互斥</em>}
        {!read.readable && <em><CircleSlash size={13} /> 缺 {read.missingTags.length} 项依据</em>}
      </div>
      <p>{read.note}</p>
      {read.requirements.length > 0 && <div className="frag-claims">
        {read.requirements.map(requirement => <span key={requirement.blockId + requirement.kind}>
          {relationLabel[requirement.kind]} · {requirementText(requirement)}
        </span>)}
      </div>}
      {!read.readable && <div className="frag-claims need">圈足 {
        read.missingTags.map(tag => evidenceLabel[paper.tags.find(item => item.id === tag)?.kind ?? 'cut']).join('、')
      } 后才能比对</div>}
    </div>)}</div>
  </article>;
}

function CircleDotSlot() {
  return <span className="dot" aria-hidden="true">·</span>;
}
