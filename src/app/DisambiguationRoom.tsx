import { useReducer, useState } from 'react';
import {
  DisambiguationHeader, PlatePanel, OldPaperPanel, ProofRoll, DisambiguationFooter, DisambiguationTray,
  startRoom, routeDisambiguation, pagesOf, judgment,
} from '../features/disambiguation';
import type { DisambiguationAction, DisambiguationSession, Selection } from '../features/disambiguation';

export function DisambiguationRoom() {
  const [session, dispatch] = useReducer(
    (state: DisambiguationSession, action: DisambiguationAction) => routeDisambiguation(state, action),
    undefined, startRoom);
  const [focus, setFocus] = useState(0);
  const pages = pagesOf(session);
  const verdict = judgment(session);

  function act(action: DisambiguationAction) { dispatch(action); }

  function onChoose(selection: Selection | null) {
    setFocus(selection?.page ?? focus);
    act({ type: 'choose', selection });
  }

  return <main className="workshop disfant">
    <DisambiguationHeader decision={verdict} />
    <div className="workbench disfant">
      <aside className="column">
        <OldPaperPanel session={session} action={act} />
      </aside>
      <div className="column central">
        <PlatePanel session={session} pages={pages} focus={focus} setFocus={setFocus}
          chosen={session.chosen} accepted={session.accepted} choose={onChoose}
          place={() => act({ type: 'place' })} release={(page: number) => act({ type: 'release', page })} />
        <DisambiguationTray session={session} pages={pages} reset={() => dispatch({ type: 'reset' })} />
      </div>
      <div className="column side">
        <ProofRoll session={session} pages={pages} verdict={verdict} action={act} />
      </div>
    </div>
    <DisambiguationFooter session={session} pages={pages} verdict={verdict} action={act}
      reset={() => dispatch({ type: 'reset' })} />
  </main>;
}

