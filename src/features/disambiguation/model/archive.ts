import type { Ink } from '../../../shared/document';

/** 可在旧纸上圈出的四类依据。 */
export type EvidenceKind = 'cut' | 'fold' | 'missingStroke' | 'position';

export const evidenceLabel: Record<EvidenceKind, string> = {
  cut: '裁失', fold: '折损', missingStroke: '可信缺笔', position: '相对字位',
};

export const evidenceDescription: Record<EvidenceKind, string> = {
  cut: '纸边被裁去，据此判断残片离开了哪一处版心。',
  fold: '折痕压过字口，据此判断哪些笔画已不可读。',
  missingStroke: '缺笔可信为纸损而非刻误，据此分辨原刻与照纸反刻。',
  position: '残存版心与邻页的距离，据此把残片系到具体页次。',
};

/** 页次与原迹的关系。 */
export type RelationKind = 'reuse' | 'swap' | 'recut';

export const relationLabel: Record<RelationKind, string> = {
  reuse: '沿用原字', swap: '实物换块', recut: '照纸反刻',
};

export const relationShort: Record<RelationKind, string> = {
  reuse: '沿用', swap: '换块', recut: '反刻',
};

export const provenanceShort: Record<RelationKind, string> = {
  reuse: '原刻', swap: '换块', recut: '反刻',
};

export type SortBlock = {
  id: string;
  glyph: string;
  provenance: RelationKind;
  signature: string;
  note: string;
};

export type Requirement = { kind: RelationKind; blockId: string };

export type EvidenceTag = { id: string; kind: EvidenceKind; note: string };

export type LeafFragment = {
  id: string;
  paperId: string;
  glyph: string;
  /** 0 起的页次。 */
  page: number;
  requires: readonly string[];
  requirements: readonly Requirement[];
  /** 与同页另一张同字残片不能同时充作同一套全页对应。 */
  exclusiveWith?: readonly string[];
  mirrored?: boolean;
  missingStroke?: string;
  note: string;
};

export type Supplement = {
  page: number;
  settled: Requirement;
  refuted: Requirement;
  note: string;
  evidence: string;
};

export type OldPaper = {
  id: string;
  label: string;
  title: string;
  provenance: string;
  condition: string;
  tags: readonly EvidenceTag[];
  fragments: readonly LeafFragment[];
  supplement?: Supplement;
};

export const mechanismPhrase = ['月', '照', '门', '开'] as const;
export const pageCount = mechanismPhrase.length;

export const mechanismBlocks: readonly SortBlock[] = [
  { id: 'mb-yue-orig', glyph: '月', provenance: 'reuse', signature: '完', note: '卷首月字的原刻，末钩缺笔属纸损。' },
  { id: 'mb-yue-alt', glyph: '月', provenance: 'swap', signature: '完', note: '同字另一枚，卷首并无换块依据。' },
  { id: 'mb-zhao-orig', glyph: '照', provenance: 'reuse', signature: '完', note: '对页残痕原先可解释为沿用它印出。' },
  { id: 'mb-zhao-alt', glyph: '照', provenance: 'swap', signature: '补口', note: '换块时留下补口磨损，账簿可对读。' },
  { id: 'mb-men-orig', glyph: '门', provenance: 'reuse', signature: '完', note: '粘连残页的完整门字自称由它印出。' },
  { id: 'mb-men-recut', glyph: '门', provenance: 'recut', signature: '末竖', note: '照裁失下缘的镜像门字反刻，复现末竖断口。' },
  { id: 'mb-kai-orig', glyph: '开', provenance: 'reuse', signature: '完', note: '卷末开字的左半与它吻合。' },
  { id: 'mb-kai-alt', glyph: '开', provenance: 'swap', signature: '完', note: '同字另一枚，卷末没有换块依据。' },
];

export function getBlock(id: string) {
  return mechanismBlocks.find(block => block.id === id);
}

export const blocksOfGlyph = (glyph: string) => mechanismBlocks.filter(block => block.glyph === glyph);

/** 馆藏底样：上一阶段的实物谱，记着每页当时用过的字块。 */
export const sampleLineage: readonly Requirement[] = [
  { kind: 'reuse', blockId: 'mb-yue-orig' },
  { kind: 'reuse', blockId: 'mb-zhao-orig' },
  { kind: 'reuse', blockId: 'mb-men-orig' },
  { kind: 'reuse', blockId: 'mb-kai-orig' },
];

export const mechanismSolution: readonly Requirement[] = [
  { kind: 'reuse', blockId: 'mb-yue-orig' },
  { kind: 'swap', blockId: 'mb-zhao-alt' },
  { kind: 'recut', blockId: 'mb-men-recut' },
  { kind: 'reuse', blockId: 'mb-kai-orig' },
];

export const oldPapers: readonly OldPaper[] = [
  {
    id: 'paper-jia', label: '甲', title: '卷首残叶',
    provenance: '馆藏 · 卷首夹层',
    condition: '右下裁去一角，纸背透出装裱线；月字末钩只剩半截。',
    tags: [
      { id: 'ev-jia-loss', kind: 'cut', note: '裁失：断口避开字口，所缺只在纸边。' },
      { id: 'ev-jia-stroke', kind: 'missingStroke', note: '可信缺笔：月字竖钩断在版心线以内，是旧损。' },
      { id: 'ev-jia-place', kind: 'position', note: '相对字位：版心横线压在第一页，前无接叶。' },
    ],
    fragments: [{
      id: 'fr-jia-yue', paperId: 'paper-jia', glyph: '月', page: 0,
      requires: ['ev-jia-stroke', 'ev-jia-place'],
      requirements: [{ kind: 'reuse', blockId: 'mb-yue-orig' }],
      missingStroke: '竖钩下端',
      note: '字口与馆藏原刻 · 月吻合，末钩缺笔可信；本页须沿用原块。',
    }],
  },
  {
    id: 'paper-yi', label: '乙', title: '对页折角',
    provenance: '馆藏 · 与卷首对叠',
    condition: '折痕贯穿照字，右下角墨色被压糊，掩去区分换块的口沿。',
    tags: [
      { id: 'ev-yi-fold', kind: 'fold', note: '折损：照字右下被折痕压过，口沿磨损不可读。' },
      { id: 'ev-yi-place', kind: 'position', note: '相对字位：残存版心与卷首对页相合，系第二页。' },
    ],
    fragments: [{
      id: 'fr-yi-zhao', paperId: 'paper-yi', glyph: '照', page: 1,
      requires: ['ev-yi-fold', 'ev-yi-place'],
      requirements: [
        { kind: 'reuse', blockId: 'mb-zhao-orig' },
        { kind: 'swap', blockId: 'mb-zhao-alt' },
      ],
      note: '折痕未消前，沿用原刻 · 照与换块 · 照都能解释这一页。',
    }],
  },
  {
    id: 'paper-bing', label: '丙', title: '裁失下缘',
    provenance: '馆藏 · 下缘散页',
    condition: '下缘裁失，门字右竖断口整齐，字身略向左倾，呈镜像。',
    tags: [
      { id: 'ev-bing-cut', kind: 'cut', note: '裁失：下缘齐门字末竖断处被裁去。' },
      { id: 'ev-bing-stroke', kind: 'missingStroke', note: '可信缺笔：末竖断在版心以内，字身反向，疑照纸反刻。' },
      { id: 'ev-bing-place', kind: 'position', note: '相对字位：版口距与第三页相合。' },
    ],
    fragments: [{
      id: 'fr-bing-men', paperId: 'paper-bing', glyph: '门', page: 2,
      requires: ['ev-bing-stroke', 'ev-bing-place'],
      requirements: [{ kind: 'recut', blockId: 'mb-men-recut' }],
      exclusiveWith: ['fr-wu-men'], mirrored: true, missingStroke: '末竖',
      note: '镜像字身与可信缺笔同现，指向照纸反刻的门字。',
    }],
  },
  {
    id: 'paper-ding', label: '丁', title: '后裱残页',
    provenance: '馆藏 · 卷末裱纸',
    condition: '开字只剩左半，右半由装裱纸补白。',
    tags: [
      { id: 'ev-ding-cut', kind: 'cut', note: '裁失：右半被裱纸遮去，只存左半。' },
      { id: 'ev-ding-stroke', kind: 'missingStroke', note: '可信缺笔：右半缺在装裱线以内，非字块缺损。' },
      { id: 'ev-ding-place', kind: 'position', note: '相对字位：左半字位贴在卷末第四页。' },
    ],
    fragments: [{
      id: 'fr-ding-kai', paperId: 'paper-ding', glyph: '开', page: 3,
      requires: ['ev-ding-stroke', 'ev-ding-place'],
      requirements: [{ kind: 'reuse', blockId: 'mb-kai-orig' }],
      missingStroke: '右半',
      note: '左半与馆藏原刻 · 开吻合；右半不得据补白推补。',
    }],
  },
  {
    id: 'paper-wu', label: '戊', title: '粘连残页',
    provenance: '馆藏 · 与账簿粘连',
    condition: '揭下的门字完整，墨色却比丙纸新，版心距亦贴第三页。',
    tags: [
      { id: 'ev-wu-fold', kind: 'fold', note: '折损：揭纸时右下微粘，揭后完整无缺。' },
      { id: 'ev-wu-place', kind: 'position', note: '相对字位：版心距亦合第三页，与丙纸相争。' },
    ],
    fragments: [{
      id: 'fr-wu-men', paperId: 'paper-wu', glyph: '门', page: 2,
      requires: ['ev-wu-fold', 'ev-wu-place'],
      requirements: [{ kind: 'reuse', blockId: 'mb-men-orig' }],
      exclusiveWith: ['fr-bing-men'],
      note: '字形完整，自称沿用原块；但与丙纸的镜像缺笔互斥。',
    }],
  },
  {
    id: 'paper-ji', label: '己', title: '换块账簿',
    provenance: '补入 · 账簿夹层',
    condition: '窄条，不属本书页次；边款留有换块时的口沿磨损。',
    tags: [],
    fragments: [],
    supplement: {
      page: 1,
      settled: { kind: 'swap', blockId: 'mb-zhao-alt' },
      refuted: { kind: 'reuse', blockId: 'mb-zhao-orig' },
      evidence: '边款补口与换块 · 照同型',
      note: '第二页确曾换块，原刻 · 照不再成立。',
    },
  },
  {
    id: 'paper-geng', label: '庚', title: '翻刻账簿',
    provenance: '补入 · 翻刻作坊账',
    condition: '记一页反刻门的工单，附末竖断口描样。',
    tags: [],
    fragments: [],
    supplement: {
      page: 2,
      settled: { kind: 'recut', blockId: 'mb-men-recut' },
      refuted: { kind: 'reuse', blockId: 'mb-men-orig' },
      evidence: '工单描样与丙纸断口逐笔相合',
      note: '第三页用的是照丙纸反刻的门字，戊纸的完整字不能作原刻依据。',
    },
  },
];

export const getPaper = (id: string) => oldPapers.find(paper => paper.id === id);

export function getFragment(id: string) {
  for (const paper of oldPapers) {
    const fragment = paper.fragments.find(item => item.id === id);
    if (fragment) return fragment;
  }
  return undefined;
}

export function requirementKey(requirement: Requirement) {
  return requirement.kind + ':' + requirement.blockId;
}

export function requirementLabel(requirement: Requirement) {
  const block = getBlock(requirement.blockId);
  return `${relationLabel[requirement.kind]} · ${provenanceShort[requirement.kind]}${block ? '「' + block.glyph + '」' : ''}`;
}

export type LeafProof = {
  id: number;
  page: number;
  blockId: string;
  glyph: string;
  kind: RelationKind;
  ink: Ink;
  pressure: number;
  grade: 'faint' | 'clear' | 'spread';
  defect: string | null;
  origin: string;
};

/** 机制约束：字块的字形须与页相符，来源须与关系相符。 */
export function admissible(requirement: Requirement, page: number): boolean {
  const block = getBlock(requirement.blockId);
  if (!block) return false;
  return block.glyph === mechanismPhrase[page] && block.provenance === requirement.kind;
}

/** 同一实物字块不得同时印两页；字块是否已被别的页次占用。 */
export function blockUsedElsewhere(blockId: string, page: number, placed: readonly Requirement[]) {
  return placed.some((requirement, index) => index !== page && requirement.blockId === blockId);
}
