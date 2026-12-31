// A precondition failure names the state it found and the one action that changes
// it. `userAction` marks the failures only the user can clear.
export function precondition(message, state, recovery, { userAction = false } = {}) {
  return Object.assign(Error(message), { code: 'precondition_not_met', retryable: true, recovery, state, userAction });
}
