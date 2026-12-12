export type Ev = { kind: 'kill' | 'reach' | 'talk' | 'buy', what: string }

const subs: ((ev: Ev) => void)[] = []
export const on = (f: (ev: Ev) => void) => subs.push(f)
export const emit = (ev: Ev) => subs.forEach(f => f(ev))
