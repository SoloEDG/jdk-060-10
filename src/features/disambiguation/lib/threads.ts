import { oldPapers, type OldPaper } from '../model/archive';
import type { DisambiguationSession } from '../app/session';

/** 馆藏与补纸按入藏先后排队；未补入的补纸排在末尾，仍可见。 */
export function threadPapers(session: DisambiguationSession): OldPaper[] {
  const ordered = oldPapers.filter(paper => session.mounted.includes(paper.id));
  const pending = oldPapers.filter(paper => !session.mounted.includes(paper.id));
  return [...ordered, ...pending];
}
