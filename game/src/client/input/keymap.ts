export const bindings = {
  endTurn: 'Enter',
  forceEnd: 'Shift+Enter',
  nextUnit: '.',
  previousUnit: ',',
  cycleSelection: 'Tab',
  reverseSelection: 'Shift+Tab',
  back: 'Escape',
  undoMove: 'Ctrl+z',
  diplomacy: 'F1',
  cityStates: 'F2',
  reports: 'F3',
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
  religion: 'l',
  greatPeople: 'o',
  hideInterface: 'Shift+h',
  lens1: '1',
  lens2: '2',
  lens3: '3',
  lens4: '4',
  lens5: '5',
  lens6: '6',
  lens7: '7',
  lens8: '8',
  clearLens: '0',
  yields: 'y',
  resources: 'q',
  grid: 'g',
  strategicView: '\\',
  centreCapital: 'Home',
  centreSelection: 'End',
  panUp: 'ArrowUp',
  panDown: 'ArrowDown',
  panLeft: 'ArrowLeft',
  panRight: 'ArrowRight',
  panNorth: 'w',
  panSouth: 's',
  panWest: 'a',
  panEast: 'd',
  zoomIn: '=',
  zoomOut: '-',
  cursor: 'k',
  previousCity: '[',
  nextCity: ']',
  move: 'm',
  attack: 'r',
  pillage: 'p',
  fortify: 'f',
  alert: 'v',
  heal: 'h',
  explore: 'e',
  upgrade: 'u',
  promote: 'Shift+u',
  skip: 'Space',
  clearOrder: 'Backspace',
  disband: 'Delete',
} as const;
export const lensBindings = [
  'clearLens',
  'lens1',
  'lens2',
  'lens3',
  'lens4',
  'lens5',
  'lens6',
  'lens7',
  'lens8',
] as const;
export type Binding = keyof typeof bindings;
export const binding = (keymap: Record<string, string>, action: Binding) =>
  keymap[action] ?? bindings[action];
export function cameraAction(keymap: Record<string, string>, event: KeyboardEvent) {
  const key = keyName(event);
  const actions = {
    panUp: 'up',
    panNorth: 'up',
    panDown: 'down',
    panSouth: 'down',
    panLeft: 'left',
    panWest: 'left',
    panRight: 'right',
    panEast: 'right',
    zoomIn: 'zoomIn',
    zoomOut: 'zoomOut',
  } as const;
  const found = (Object.keys(actions) as (keyof typeof actions)[]).find(
    (action) => binding(keymap, action) === key,
  );
  return found && actions[found];
}
export function keyName(event: KeyboardEvent) {
  if (event.altKey || event.metaKey || ['Shift', 'Alt', 'Control', 'Meta'].includes(event.key))
    return undefined;
  const key =
    event.key === ' '
      ? 'Space'
      : event.key.toLowerCase().length === 1
        ? event.key.toLowerCase()
        : event.key;
  return (
    (event.ctrlKey ? 'Ctrl+' : '') +
    (event.shiftKey && !['/', '\\'].includes(key) ? 'Shift+' : '') +
    key
  );
}
