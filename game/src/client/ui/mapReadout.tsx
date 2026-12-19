import { useLayoutEffect, useRef } from 'preact/hooks';
import type { TileMark } from '#client/state/tileMark.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { ContentTooltip } from './contentTooltip.tsx';
import { Num } from './num.tsx';

export function renderMapMark(mark: TileMark, layer: 'label' | 'yields') {
  if (layer === 'yields')
    return Object.entries(mark.yields ?? {})
      .filter(([, amount]) => amount.total)
      .map(([kind, amount], index) => (
        <tspan key={kind}>
          {index > 0 && ' '}
          <Num value={amount.total} unit={amount.unit} />
          {kind[0]}
        </tspan>
      ));
  if (mark.adjacency)
    return (
      <>
        +<Num value={mark.adjacency.total} unit={mark.adjacency.unit} /> ▦
      </>
    );
  if (mark.ownerNumber !== undefined)
    return (
      <>
        <Num value={mark.ownerNumber} />
        {mark.tradingPost && ' ◆'}
      </>
    );
  return mark.label;
}

export function MapReadout({
  tile,
  mark,
  rules,
  open,
  focus = true,
}: {
  tile: number;
  mark: TileMark;
  rules: Ruleset;
  open(id: string): void;
  focus?: boolean;
}) {
  const preview = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (focus) preview.current?.focus({ preventScroll: true });
  }, [focus]);
  return (
    <p ref={preview} tabIndex={-1} class="map-readout" aria-label="Tile preview">
      Tile <Num value={tile} />
      {mark.content && (
        <>
          {' '}
          · <ContentTooltip rules={rules} id={mark.content} open={open} />
        </>
      )}
      {mark.pin?.content && (
        <>
          {' '}
          · Pin: <ContentTooltip rules={rules} id={mark.pin.content} open={open} />
        </>
      )}
      {mark.adjacency && (
        <>
          {' '}
          · <Num label="Adjacency" value={mark.adjacency} openSource={open} />
        </>
      )}
      {mark.founding ? (
        <>
          {' '}
          · <Num label="Site value" value={mark.founding.score} openSource={open} />
          {' · Water housing: '}
          <Num value={mark.founding.housing} />
          {' · Known claims: '}
          <Num value={mark.founding.claimed} />
        </>
      ) : (
        !mark.content && mark.title && <> · {mark.title}</>
      )}
      {Object.entries(mark.yields ?? {})
        .filter(([, n]) => n.total)
        .map(([kind, n]) => (
          <span key={kind}>
            {' '}
            · <Num label={kind} value={n} openSource={open} />
          </span>
        ))}
    </p>
  );
}
