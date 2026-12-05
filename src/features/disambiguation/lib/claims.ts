import {
  admissible, getBlock, getPaper, mechanismSolution, oldPapers, requirementKey,
  type LeafFragment, type OldPaper, type RelationKind, type Requirement,
} from '../model/archive';

/** 一张可读残片在某页提出的字块关系。 */
export type FragmentClaim = {
  fragmentId: string;
  paperId: string;
  glyph: string;
  page: number;
  requirement: Requirement;
  note: string;
};

/** 玩家为某页押下的关系。 */
export type Selection = { page: number; kind: RelationKind; blockId: string };

export type PaperRead = {
  fragmentId: string;
  glyph: string;
  page: number;
  readable: boolean;
  missingTags: readonly string[];
  /** 同页另一叶可读后，此叶与之互斥，暂不能充作依据。 */
  suppressed: string | null;
  note: string;
  requirements: readonly Requirement[];
};

export type PageClaim = {
  page: number;
  glyph: string;
  claims: readonly FragmentClaim[];
  /** 本页一切站得住的关系。 */
  viable: readonly Requirement[];
  ambiguous: boolean;
  /** 多解时，能支持机关的关系。 */
  supportable: readonly Requirement[];
  /** 多解时互相排斥、须补一张旧纸才分得开的关系。 */
  conflicting: readonly Requirement[];
  /** 相斥的两叶。 */
  clashes: readonly string[];
  /** 补纸定谳后的真关系。 */
  settled: Requirement | null;
  barren: boolean;
  /** 是否仍需补纸。 */
  needsSupplement: boolean;
  supplementId: string | null;
};

export type Accepted = {
  page: number;
  requirement: Requirement;
  fragmentId: string | null;
  viaSupplement: boolean;
};

export const pageGlyphs = mechanismSolution.map(requirement => getBlock(requirement.blockId)?.glyph ?? '');

/** 甲、乙、丙、丁为馆藏；戊为馆藏残页；己、庚为补纸。 */
export function validRequirement(requirement: Requirement, page: number) {
  return admissible(requirement, page);
}

export const initialMounted = ['paper-jia', 'paper-yi', 'paper-bing', 'paper-ding', 'paper-wu'] as const;
export const supplementIds = oldPapers.filter(paper => paper.supplement).map(paper => paper.id);

export function activeFragments(mounted: readonly string[], papers: readonly OldPaper[] = oldPapers): LeafFragment[] {
  return papers.filter(paper => mounted.includes(paper.id)).flatMap(paper => paper.fragments);
}

export function supplementsOf(mounted: readonly string[], papers: readonly OldPaper[] = oldPapers) {
  return papers.filter(paper => mounted.includes(paper.id) && paper.supplement)
    .map(paper => ({ paperId: paper.id, supplement: paper.supplement! }));
}

/** 圈足依据才可读；同页相斥的叶若同时可读，则并列成两解，须补纸。 */
export function readPaper(
  paper: OldPaper, circled: Record<string, readonly string[]>, active: readonly LeafFragment[],
): PaperRead[] {
  const readable = active.filter(fragment =>
    fragment.requires.every(tag => (circled[fragment.paperId] ?? []).includes(tag))).map(fragment => fragment.id);

  return paper.fragments.map(fragment => {
    const missingTags = fragment.requires.filter(tag => !(circled[paper.id] ?? []).includes(tag));
    const ok = missingTags.length === 0;
    const contested = ok
      ? (fragment.exclusiveWith ?? []).find(id => readable.includes(id)) ?? null
      : null;
    return {
      fragmentId: fragment.id, glyph: fragment.glyph, page: fragment.page,
      readable: ok, missingTags, suppressed: contested, note: fragment.note,
      requirements: ok ? fragment.requirements : [] as readonly Requirement[],
    };
  });
}

export function analyze(
  circled: Record<string, readonly string[]>, mounted: readonly string[],
  papers: readonly OldPaper[] = oldPapers,
): PageClaim[] {
  const supplements = supplementsOf(mounted, papers);
  const byPage = new Map(supplements.map(item => [item.supplement.page, item]));
  const active = activeFragments(mounted, papers);
  const claims: FragmentClaim[] = [];

  for (const paper of papers) {
    if (!mounted.includes(paper.id)) continue;
    for (const read of readPaper(paper, circled, active)) {
      for (const requirement of read.requirements) {
        claims.push({
          fragmentId: read.fragmentId, paperId: paper.id, glyph: read.glyph,
          page: read.page, requirement, note: read.note,
        });
      }
    }
  }

  const perPage = mechanismSolution.map((_, page) => {
    const pageClaims = claims.filter(claim => claim.page === page && claim.glyph === pageGlyphs[page]);
    return unique(pageClaims.map(claim => claim.requirement));
  });

  // 哪些关系能拼成一套不自相冲突的全页对应。
  const assignments = mechanismAssignments(perPage, papers, mounted);
  const supportableAll = assignments.flatMap(assignment => assignment)
    .filter((requirement, index, all) => all.findIndex(other =>
      requirementKey(other) === requirementKey(requirement)) === index);

  return mechanismSolution.map((solution, page) => {
    const glyph = pageGlyphs[page];
    const supplement = byPage.get(page);
    const pageClaims = claims.filter(claim => claim.page === page && claim.glyph === glyph);

    let viable = unique(pageClaims.map(claim => claim.requirement));
    let settled: Requirement | null = null;
    let clashes: string[] = [];

    if (supplement) {
      settled = supplement.supplement.settled;
      viable = [settled];
    } else {
      const contested = pageClaims.filter(claim =>
        (fragmentOf(claims, claim.fragmentId)?.exclusiveWith ?? [])
          .some(id => pageClaims.some(other => other.fragmentId === id)));
      if (contested.length > 1) {
        clashes = [...new Set(contested.map(claim => claim.fragmentId))];
      }
    }

    const supportable = viable.filter(requirement =>
      supportableAll.some(other => requirementKey(other) === requirementKey(requirement)));
    const conflicting = viable.filter(requirement =>
      !supportable.some(other => requirementKey(other) === requirementKey(requirement)));

    return {
      page, glyph, claims: pageClaims, viable,
      ambiguous: viable.length > 1,
      supportable,
      conflicting: viable.length > 1 ? viable : conflicting,
      clashes, settled,
      barren: viable.length === 0,
      needsSupplement: viable.length > 1,
      supplementId: supplement?.paperId ?? null,
    };
  });
}

/** 枚举每页可能的关系，保留字形、来源相符且不重复用块的全页组合。 */
function mechanismAssignments(
  perPage: readonly (readonly Requirement[])[], papers: readonly OldPaper[], mounted: readonly string[],
): Requirement[][] {
  const supplements = supplementsOf(mounted, papers);
  const byPage = new Map(supplements.map(item => [item.supplement.page, item]));
  const options = perPage.map((items, page) =>
    byPage.has(page) ? [byPage.get(page)!.supplement.settled] : items);
  const assignments: Requirement[][] = [];
  const walk = (page: number, picked: Requirement[]) => {
    if (page === options.length) { assignments.push(picked); return; }
    for (const requirement of options[page]) {
      if (picked.some(item => item.blockId === requirement.blockId)) continue;
      walk(page + 1, [...picked, requirement]);
    }
  };
  walk(0, []);
  return assignments.filter(assignment => assignment.length === options.length
    && assignment.every((requirement, page) => admissible(requirement, page)));
}

function fragmentOf(claims: readonly FragmentClaim[], fragmentId: string): LeafFragment | undefined {
  for (const paper of oldPapers) {
    if (!claims.some(claim => claim.paperId === paper.id)) continue;
    const fragment = paper.fragments.find(item => item.id === fragmentId);
    if (fragment) return fragment;
  }
  return undefined;
}

function unique(requirements: readonly Requirement[]) {
  return requirements.filter((requirement, index, all) =>
    all.findIndex(other => requirementKey(other) === requirementKey(requirement)) === index);
}

export function selectionValid(page: PageClaim, requirement: Requirement) {
  return page.viable.some(other => requirementKey(other) === requirementKey(requirement));
}

export function invalidAccepted(pages: readonly PageClaim[], accepted: readonly Accepted[]) {
  return accepted.filter(item => {
    const page = pages[item.page];
    return !page || !selectionValid(page, item.requirement);
  });
}

export function requirementText(requirement: Requirement) {
  const block = getBlock(requirement.blockId);
  const relation = ({ reuse: '沿用原字', swap: '实物换块', recut: '照纸反刻' } as const)[requirement.kind];
  return `${relation}「${block?.glyph ?? '?'}」`;
}

export function blockCaption(blockId: string) {
  const block = getBlock(blockId);
  if (!block) return blockId;
  return `${block.glyph} · ${({ reuse: '原刻', swap: '换块', recut: '反刻' } as const)[block.provenance]}`;
}

export function supplementById(id: string) {
  return getPaper(id)?.supplement ?? null;
}

export function solutionReached(pages: readonly PageClaim[], mounted: readonly string[]) {
  return supplementIds.every(id => mounted.includes(id))
    && pages.every((page, index) => page.viable.length === 1
      && requirementKey(page.viable[0]) === requirementKey(mechanismSolution[index]));
}

export function glyphOf(page: number) {
  return pageGlyphs[page];
}

export function pairClashLabels(pair: readonly string[]) {
  return pair.map(id => {
    for (const paper of oldPapers) {
      const fragment = paper.fragments.find(item => item.id === id);
      if (fragment) return `${paper.label}纸·${fragment.glyph}`;
    }
    return id;
  }).join(' 与 ');
}
