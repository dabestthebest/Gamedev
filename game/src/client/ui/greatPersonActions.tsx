/** @jsxImportSource preact */
import { useState } from 'preact/hooks';
import type { Ruleset } from '#data/ruleset.ts';
import type { Command, greatPeopleDashboard, validateCommand } from '#rules/api.ts';
import { ActionButton } from './actionButton.tsx';
import { contentLabel } from './economyChoices.ts';
import { empireDescription, empireName } from './empireContent.ts';
import { Num } from './num.tsx';

type Dashboard = ReturnType<typeof greatPeopleDashboard>;
type Price = Dashboard['rows'][number]['offers'][number]['faith'];

function siteLabel(site: unknown) {
  if (!site || typeof site !== 'object' || !('kind' in site)) return undefined;
  switch (site.kind) {
    case 'anywhere':
      return 'Anywhere';
    case 'ownCity':
      return 'district' in site && typeof site.district === 'string'
        ? `Own city with ${empireName(site.district)}`
        : 'Own city';
    case 'coastalCity':
      return 'Coastal city or city with a Harbor';
    case 'wonderSite':
      return 'Own city with a wonder under construction';
    case 'greatWorkSlot':
      return 'Own city with an open Great Work slot';
  }
}

function PatronageBreakdown({ currency, price }: { currency: string; price: Price }) {
  return (
    <li>
      <strong>{contentLabel(currency)}:</strong> base {price.base} + {price.missing} missing points
      × {price.perPoint}
      {price.pct !== 0 && ` (${price.pct > 0 ? '+' : ''}${price.pct}% modifier)`}
      {' = '}
      <Num value={price.total} unit="T10" />
    </li>
  );
}

export function GreatPersonActions({
  view,
  rules,
  cityName,
  civName,
  civ,
  validate,
  submit,
  unavailable,
}: {
  view(): Dashboard;
  rules: Ruleset;
  cityName(id: number): string;
  civName(id: number): string;
  civ: number;
  validate(command: Command): ReturnType<typeof validateCommand>;
  submit(command: Command, message: string): void;
  unavailable: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState(false);
  const dashboard = open ? view() : undefined;
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Great People</summary>
      {dashboard && (
        <div role="group" aria-label="Great People views">
          <button type="button" aria-pressed={!history} onClick={() => setHistory(false)}>
            Offers
          </button>
          <button type="button" aria-pressed={history} onClick={() => setHistory(true)}>
            Recruited
          </button>
        </div>
      )}
      {dashboard && history && (
        <section aria-label="Recruited Great People">
          {dashboard.history.length ? (
            <table>
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Civilization</th>
                  <th>Turn</th>
                  <th>City</th>
                </tr>
              </thead>
              <tbody>
                {dashboard.history.map(({ person, civ: owner, turn, city }) => (
                  <tr key={person}>
                    <th scope="row">{empireName(person)}</th>
                    <td>
                      {owner === civ
                        ? 'You'
                        : owner === null
                          ? 'Unknown civilization'
                          : civName(owner)}
                    </td>
                    <td>{turn}</td>
                    <td>
                      {city?.name ??
                        (city?.key === 'CITY_NAME_GENERIC' ? 'Colony' : city?.key) ??
                        '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>No Great People recruited yet.</p>
          )}
        </section>
      )}
      {!history &&
        dashboard?.rows.map(
          ({ cls, banked, perTurn, cityPoints, civPoints, closed, rivals, offers }) => (
            <section key={cls}>
              <h3>{contentLabel(cls)}</h3>
              <p>
                Banked: <Num value={banked} unit="T10" /> · Per turn:{' '}
                <Num value={perTurn} unit="T10" />
              </p>
              {closed && <p>Class closed for you. Points become Faith.</p>}
              {(cityPoints.length > 0 || civPoints.length > 0) && (
                <details>
                  <summary>Point sources</summary>
                  <ul>
                    {cityPoints.map(({ city, breakdown }) => (
                      <li key={city}>
                        {cityName(city)}: <Num value={breakdown} />
                      </li>
                    ))}
                    {civPoints.map(({ amount, source }, index) => (
                      <li key={index}>
                        {empireName(source.id)}: <Num value={amount} unit="T10" />
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {rivals.length > 0 && (
                <ul aria-label="Known rivals">
                  {rivals.map(({ civ: rival, points }) => (
                    <li key={rival}>
                      {civName(rival)}: <Num value={points} unit="T10" /> points
                    </li>
                  ))}
                </ul>
              )}
              {offers.map(({ person, cost, auto, turns, priority, gold, faith }) => {
                const name = empireName(person);
                const record = rules.records[person];
                const site = siteLabel(record?.site);
                return (
                  <section key={person} aria-label={name}>
                    <h4>{name}</h4>
                    <p>
                      {typeof record?.era === 'string' && empireName(record.era)}
                      {site && ` · ${site}`}
                    </p>
                    <p>{empireDescription(person)}</p>
                    {cost && <p>Cost: {cost.total} points</p>}
                    {!closed && turns !== null && (
                      <p>
                        {turns === 0
                          ? 'Enough points to recruit'
                          : `${turns} turns to afford at current rate`}
                      </p>
                    )}
                    {auto && <p>Eligible for automatic recruitment at turn end unless you pass.</p>}
                    {priority.length > 0 && (
                      <p>Recruitment priority: {priority.map(civName).join(', ')}</p>
                    )}
                    {cost && (
                      <details>
                        <summary>Cost and patronage breakdown</summary>
                        <ul>
                          <li>
                            Base{cost.era && ` (${empireName(cost.era)})`}: {cost.base} points
                          </li>
                          {cost.ahead > 0 && (
                            <li>
                              Era surcharge ({cost.ahead} ahead): +{cost.total - cost.base} points
                            </li>
                          )}
                          <PatronageBreakdown currency="gold" price={gold} />
                          <PatronageBreakdown currency="faith" price={faith} />
                        </ul>
                      </details>
                    )}
                    <ActionButton
                      action={{ type: 'RecruitGreatPerson', civ, person }}
                      validate={validate}
                      unavailable={unavailable}
                      dispatch={(command) => submit(command, `${name} recruited.`)}
                    >
                      Recruit
                    </ActionButton>{' '}
                    <ActionButton
                      action={{ type: 'PassGreatPerson', civ, person }}
                      validate={validate}
                      unavailable={unavailable}
                      dispatch={(command) => submit(command, `Passed on ${name}.`)}
                    >
                      Pass
                    </ActionButton>{' '}
                    {(['gold', 'faith'] as const).map((currency) => (
                      <ActionButton
                        key={currency}
                        action={{ type: 'PatronizeGreatPerson', civ, person, currency }}
                        validate={validate}
                        unavailable={unavailable}
                        dispatch={(command) => submit(command, `${name} patronized.`)}
                      >
                        Patronize:{' '}
                        <Num value={(currency === 'gold' ? gold : faith).total} unit="T10" />{' '}
                        {contentLabel(currency)}
                      </ActionButton>
                    ))}
                  </section>
                );
              })}
            </section>
          ),
        )}
    </details>
  );
}
