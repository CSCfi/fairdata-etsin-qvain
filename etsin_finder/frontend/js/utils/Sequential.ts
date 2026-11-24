/** Helper class for running async functions sequentially.
 *
 *  Call `run` with a function to run it after all previous `run` calls have finished.
 *  Supports multiple simultaneous queues by setting the `key` string.
 *
 *  Example:
 *  ```ts
 *  const sequential = new Sequential()
 *
 *  async function doThing(id) {
 *     // do async thing
 *  }
 *
 *  // Run functions in two sequential queues
 *  sequential.run(() => doThing(1))
 *  sequential.run(() => doThing(2))
 *  sequential.run(() => doThing(3))
 *  sequential.run(() => doThing(4), 'other')
 *  sequential.run(() => doThing(5), 'other')
 *  ```
 *
 */

class Sequential {
  #queues: Record<string, Promise<void>> = {}

  async run<T>(fn: () => Promise<T>, key = ''): Promise<T> {
    const previous = this.#queues[key] ?? Promise.resolve()

    let release!: () => void
    this.#queues[key] = new Promise<void>(resolve => {
      release = resolve
    })

    await previous

    try {
      return await fn()
    } finally {
      release()
    }
  }
}

export default Sequential
