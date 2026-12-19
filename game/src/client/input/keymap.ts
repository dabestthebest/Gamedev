export const bindings = {
  diplomacy: 'F1',
  cityStates: 'F2',
  trade: 'F4',
  quicksave: 'F5',
  quickload: 'F6',
  notificationLog: 'F7',
  victory: 'F8',
  civilopedia: 'F9',
  eras: '/',
  foundCity: 'b',
  techTree: 't',
  policies: 'c',
  yields: 'y',
  resources: 'q',
  grid: 'g',
  strategicView: '\\',
} as const;
export type Binding = keyof typeof bindings;
export const binding = (keymap: Record<string, string>, action: Binding) =>
  keymap[action] ?? bindings[action];
export function keyName(event: KeyboardEvent) {
  if (
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    ['Shift', 'Alt', 'Control', 'Meta', 'Tab', 'Escape'].includes(event.key)
  )
    return undefined;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  return (event.shiftKey && !['/', '\\'].includes(key) ? 'Shift+' : '') + key;
}
