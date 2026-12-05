import {
  analyze, invalidAccepted, readPaper,
  type Accepted, type PageClaim, type Selection,
} from '../lib/claims';
export type { Accepted, PageClaim, Selection } from '../lib/claims';
import {
  getBlock, getPaper, mechanismSolution, oldPapers, requirementLabel, requirementKey as keyOf,
  type LeafFragment, type OldPaper, type RelationKind, type Requirement,
} from '../model/archive';
import type { Impression, Ink } from '../../../shared/document';
import { classifyPressure } from '../../press/lib/contact';

export type LeafProof = {
  id: number;
  page: number;
  blockId: string;
  glyph: string;
  relation: RelationKind;
  ink: Ink;
  pressure: number;
  grade: Impression['grade'];
  /** 反刻块印出的旧纸缺笔。 */
  defect: string | null;
  /** 压出此张的残片；补纸定谳时为补纸 id。 */
  origin: string;
  /** 依据被推翻后，此张受影响，须重验。 */
  affected: boolean;
};

export type Conflict = {
  page: number;
  accepted: Accepted;
  reason: string;
  viable: readonly Requirement[];
};

export type DisambiguationSession = {
  circled: Record<string, readonly string[]>;
  mounted: readonly string[];
  accepted: readonly Accepted[];
  conflicts: readonly Conflict[];
  chosen: Selection | null;
  proofs: readonly LeafProof[];
  sequence: number;
};

export type DisambiguationAction =
  | { type: 'circle'; paperId: string; tagId: string }
  | { type: 'mount'; paperId: string }
  | { type: 'choose'; selection: Selection | null }
  | { type: 'place' }
  | { type: 'press'; page: number; ink: Ink; pressure: number }
  | { type: 'release'; page: number }
  | { type: 'revalidate' }
  | { type: 'reset' };

export const seedCircled: Record<string, readonly string[]> = {
  'paper-jia': ['ev-jia-stroke', 'ev-jia-place'],
  'paper-yi': ['ev-yi-fold', 'ev-yi-place'],
  'paper-ding': ['ev-ding-cut', 'ev-ding-stroke', 'ev-ding-place'],
  'paper-wu': ['ev-wu-fold'],
};

export function resetRoom(): DisambiguationSession {
  return startRoom();
}

export function startRoom(papers: readonly OldPaper[] = oldPapers): DisambiguationSession {
  const mounted = papers.filter(paper => !paper.supplement).map(paper => paper.id);
  return {
    circled: { ...seedCircled },
    mounted, accepted: [], conflicts: [], chosen: null, proofs: [], sequence: 0,
  };
}

export function pagesOf(session: DisambiguationSession, papers: readonly OldPaper[] = oldPapers) {
  return analyze(session.circled, session.mounted, papers);
}

export function mountedPapers(session: DisambiguationSession, papers: readonly OldPaper[] = oldPapers) {
  return papers.filter(paper => session.mounted.includes(paper.id));
}

export function fragmentsOf(session: DisambiguationSession, papers: readonly OldPaper[] = oldPapers): LeafFragment[] {
  return mountedPapers(session, papers).flatMap(paper => paper.fragments);
}

export function readsOf(session: DisambiguationSession, paper: OldPaper, papers: readonly OldPaper[] = oldPapers) {
  return readPaper(paper, session.circled, fragmentsOf(session, papers));
}

export function acceptedFor(session: DisambiguationSession, page: number) {
  return session.accepted.find(item => item.page === page) ?? null;
}

export function latestFor(session: DisambiguationSession, page: number): LeafProof | null {
  const matching = session.proofs.filter(proof => proof.page === page);
  return matching[matching.length - 1] ?? null;
}

export function routeDisambiguation(
  session: DisambiguationSession, action: DisambiguationAction,
  papers: readonly OldPaper[] = oldPapers,
): DisambiguationSession {
  const pages = pagesOf(session, papers);
  switch (action.type) {
    case 'circle': {
      const paper = papers.find(item => item.id === action.paperId);
      if (!paper || !paper.tags.some(tag => tag.id === action.tagId)) return session;
      const current = session.circled[action.paperId] ?? [];
      const next = current.includes(action.tagId)
        ? current.filter(id => id !== action.tagId) : [...current, action.tagId];
      return settle({ ...session, circled: { ...session.circled, [action.paperId]: next }, chosen: null }, papers);
    }
    case 'mount': {
      const paper = papers.find(item => item.id === action.paperId);
      if (!paper || session.mounted.includes(paper.id)) return session;
      return settle({ ...session, mounted: [...session.mounted, paper.id], chosen: null }, papers);
    }
    case 'choose':
      return { ...session, chosen: action.selection };
    case 'place': {
      const choice = session.chosen;
      if (!choice) return session;
      const page = pages[choice.page];
      if (!page || !page.viable.some(item => keyOf(item) === keyOf(choice))) return session;
      if (session.accepted.some(item => item.page === choice.page)) return session;
      const claim = page.claims.find(item => keyOf(item.requirement) === keyOf(choice));
      const settledHere = page.settled && keyOf(page.settled) === keyOf(choice);
      if (!claim && !settledHere) return session;
      return {
        ...session,
        accepted: [...session.accepted, {
          page: choice.page, requirement: { kind: choice.kind, blockId: choice.blockId },
          fragmentId: claim?.fragmentId ?? null, viaSupplement: Boolean(settledHere),
        }],
        chosen: null,
      };
    }
    case 'press': {
      const accepted = acceptedFor(session, action.page);
      const page = pages[action.page];
      if (!accepted || !page || !page.viable.some(item => keyOf(item) === keyOf(accepted.requirement))) {
        return session;
      }
      const block = getBlock(accepted.requirement.blockId);
      if (!block) return session;
      const proof: LeafProof = {
        id: session.sequence + 1, page: action.page, blockId: block.id, glyph: block.glyph,
        relation: accepted.requirement.kind, ink: action.ink, pressure: action.pressure,
        grade: classifyPressure(action.pressure),
        defect: block.provenance === 'recut'
          ? (getPaper('paper-bing')?.fragments.find(fragment => fragment.mirrored)?.missingStroke ?? null)
          : null,
        origin: accepted.fragmentId ?? '补纸',
        affected: false,
      };
      return { ...session, proofs: [...session.proofs, proof], sequence: session.sequence + 1 };
    }
    case 'release': {
      const accepted = session.accepted.filter(item => item.page !== action.page);
      const proofs = session.proofs.map(proof =>
        proof.page === action.page ? { ...proof, affected: true } : proof);
      return { ...session, accepted, proofs, chosen: null,
        conflicts: session.conflicts.filter(item => item.page !== action.page) };
    }
    case 'revalidate':
      return settle(session, papers);
    case 'reset':
      return startRoom(papers);
  }
  return session;
}

/** 依据一变，逐页回看押注、已压复印与冲突的旧纸证据。 */
function settle(session: DisambiguationSession, papers: readonly OldPaper[]): DisambiguationSession {
  const pages = pagesOf(session, papers);
  const invalid = invalidAccepted(pages, session.accepted);
  const conflicts: Conflict[] = invalid.map(item => {
    const page = pages[item.page];
    const reason = page?.settled
      ? `补纸把本页改定在「${requirementLabel(page.settled)}」。`
      : page?.barren ? '本页残片依据已互斥失效。' : '相斥残片改变了本页的可行关系。';
    return { page: item.page, accepted: item, viable: page?.viable ?? [], reason };
  });
  const accepted = session.accepted.filter(item => !invalid.some(bad =>
    bad.page === item.page && keyOf(bad.requirement) === keyOf(item.requirement)));
  const proofs = session.proofs.map(proof => {
    const still = accepted.some(item => item.page === proof.page
      && keyOf(item.requirement) === keyOf({ kind: proof.relation, blockId: proof.blockId }));
    return { ...proof, affected: !still };
  });
  return { ...session, accepted, conflicts, proofs, chosen: null };
}

/** 同字块被押到两页时的占用冲突。 */
export function crossPageClashes(session: DisambiguationSession) {
  const clashes: { page: number; other: number; blockId: string }[] = [];
  session.accepted.forEach((item, index) => session.accepted.slice(index + 1).forEach(other => {
    if (item.requirement.blockId === other.requirement.blockId) {
      clashes.push({ page: item.page, other: other.page, blockId: item.requirement.blockId });
    }
  }));
  return clashes;
}

export function pageLabel(page: number) {
  return '第 ' + (page + 1) + ' 页';
}

export function blockLabel(blockId: string) {
  const block = getBlock(blockId);
  if (!block) return blockId;
  return block.signature === '完' ? block.glyph : `${block.glyph}（${block.signature}）`;
}

export function mechanism() {
  return mechanismSolution;
}

export function unresolvedPages(pages: readonly PageClaim[]) {
  return pages.filter(page => page.barren || page.viable.length > 1);
}

export function readablePapers(session: DisambiguationSession, papers: readonly OldPaper[] = oldPapers) {
  return mountedPapers(session, papers);
}

export function pageTitle(pages: readonly PageClaim[], page: number) {
  return pages[page]?.glyph ?? '';
}

export type SequenceVerdict = {
  phrase: string;
  ok: boolean;
  issues: readonly { page: number; text: string }[];
  lineage: readonly string[];
};

/** 同一句「月照门开」，因字块谱不同而得到不同验印结果。 */
export function judgeSequence(session: DisambiguationSession): SequenceVerdict {
  const pages = pagesOf(session);
  const issues: { page: number; text: string }[] = [];
  const phrase = mechanismSolution.map((_, page) => latestFor(session, page)?.glyph ?? '·').join('');

  const lineage = mechanismSolution.map((expected, page) => {
    const proof = latestFor(session, page);
    const state = pages[page];
    if (!proof) {
      issues.push({ page, text: state?.barren ? '本页依据不足，须先圈足残片证据。'
        : state?.needsSupplement ? '本页仍多解，须补入一张旧纸方能区分。' : '本页尚未压出样张。' });
      return '缺';
    }
    if (state?.barren) issues.push({ page, text: '本页依据不足，须先圈足残片证据。' });
    else if (state?.needsSupplement) issues.push({ page, text: '本页仍多解，须补入一张旧纸方能区分。' });

    if (proof.affected) issues.push({ page, text: '此张的依据已被后续补纸推翻，须重验。' });
    else if (proof.grade !== 'clear') issues.push({ page, text: proof.grade === 'faint' ? '墨迹太浅。' : '洇墨。' });
    // 依据本身未定谳时，机关不指认具体字块，免得替玩家作答。
    else if (state && state.viable.length === 1) {
      const relationOk = proof.relation === expected.kind;
      const blockOk = expected.kind === 'reuse'
        ? proof.blockId === expected.blockId : getBlock(proof.blockId)?.provenance === expected.kind;
      const uniqueBlock = !session.proofs.some(other => other.id !== proof.id && other.blockId === proof.blockId
        && other.page !== page && isLatest(session, other));
      if (!relationOk) issues.push({ page, text: `本页须${expected.kind === 'reuse' ? '沿用原字' : expected.kind === 'swap' ? '用换过的另一枚' : '照纸反刻'}。` });
      else if (!blockOk) issues.push({ page, text: '字块与旧纸证据的谱系不合。' });
      else if (!uniqueBlock) issues.push({ page, text: '同一实物字块印了两页。' });
    }
    return getBlock(proof.blockId)?.signature === '完' ? '原' : getBlock(proof.blockId)?.signature ?? '?';
  });
  const ok = issues.length === 0 && pages.every(page => page.viable.length === 1);
  return { phrase, ok, issues, lineage };
}

function isLatest(session: DisambiguationSession, proof: LeafProof) {
  return latestFor(session, proof.page)?.id === proof.id;
}

export function judgment(session: DisambiguationSession): SequenceVerdict {
  return judgeSequence(session);
}

export function supplementTargets(session: DisambiguationSession, papers: readonly OldPaper[] = oldPapers) {
  return papers.filter(paper => paper.supplement && !session.mounted.includes(paper.id));
}

export function affectedProofs(session: DisambiguationSession) {
  return session.proofs.filter(proof => proof.affected);
}

export function evidenceConflicts(session: DisambiguationSession) {
  return session.conflicts;
}

export function leafConflicts(session: DisambiguationSession, papers: readonly OldPaper[] = oldPapers) {
  return papers.filter(paper => session.mounted.includes(paper.id) && paper.fragments.length).flatMap(paper =>
    readsOf(session, paper, papers).filter(read => read.suppressed).map(read => ({
      paperId: paper.id, paperLabel: paper.label, fragmentId: read.fragmentId,
      rivalId: read.suppressed!, page: read.page,
      glyph: read.glyph,
      rivalLabel: papers.find(item => item.fragments.some(fragment => fragment.id === read.suppressed))?.label ?? '另一',
      text: `第 ${read.page + 1} 页的「${read.glyph}」与${papers.find(item => item.fragments.some(fragment => fragment.id === read.suppressed))?.label ?? '另一'}纸同字残片互斥，同页不能都算作原迹。`,
    })));
}

/** 某一字块是否已被别页押下，导致本页无法出样。 */
export function blockTaken(session: DisambiguationSession, blockId: string, page: number) {
  return session.accepted.some(item => item.requirement.blockId === blockId && item.page !== page);
}

/** 撤销某页押注（补纸后改押、或解开占块）。 */
export function releasePage(session: DisambiguationSession, page: number): DisambiguationSession {
  const accepted = session.accepted.filter(item => item.page !== page);
  const proofs = session.proofs.map(proof => proof.page === page ? { ...proof, affected: true } : proof);
  return { ...session, accepted, proofs, conflicts: session.conflicts.filter(item => item.page !== page) };
}

export function revalidateAction(): DisambiguationAction {
  return { type: 'revalidate' };
}
