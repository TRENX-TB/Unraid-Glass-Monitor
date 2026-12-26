// Can a server be reached? 'online', 'connecting' or 'offline'. The dot, the words and the alerts all follow this one answer.
// Not having heard from a server yet isn't the same as it being off, and one missed answer isn't either.
export const GRACE = 45000;

export class Reach {
  constructor() {
    this.known = false; // it has answered since the app started
    this.since = Date.now(); // when the trouble began: 0 while there is none
    this.final = false; // trying again won't help, like a code that's wrong
  }
  good() {
    this.known = true;
    this.since = 0;
    this.final = false;
  }
  bad(final = false) {
    this.since ||= Date.now();
    this.final = final;
  }
  state(now = Date.now()) {
    if (!this.since) return 'online';
    if (this.final || now - this.since >= GRACE) return 'offline';
    return this.known ? 'online' : 'connecting';
  }
}
