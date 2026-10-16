import { actionBound, computed, observable } from 'mobx'

type PromiseState<T> =
  | { status: 'pending' }
  | { status: 'fulfilled'; value: T }
  | { status: 'rejected'; error: unknown }

/**  Wrapper for Promise that keeps track of its status and value or error.
 *
 * To access the status, use `trackedPromise.status` getter.
 *
 * The modified Promise is stored in `promise` property and can be
 * used like `await trackedPromise.promise`.
 *
 * @example
 * ```ts
 * function Component() {
 *   // Assumes trackedPromise = tracked(somePromise)
 *   const { someStore: { trackedPromise } } = useStores()
 *
 *   if (trackedPromise.state.status === 'pending') {
 *     return <Spinner />
 *   }
 *
 *   if (trackedPromise.state.status === 'rejected') {
 *     return <div>Fail: {trackedPromise.state.error.toString()}</div>
 *   }
 *
 *   return <div>Success: {trackedPromise.state.value.toString()}</div>
 * }
 *
 * export default observer(Component)
 * ```
 */
export class TrackedPromise<T> {
  readonly promise: Promise<T>

  @observable accessor #state: PromiseState<T> = { status: 'pending' }

  @actionBound setState(state: PromiseState<T>) {
    this.#state = state
  }

  constructor(promise: Promise<T>) {
    this.promise = this.attachHandlers(promise) // NOSONAR
  }

  attachHandlers(promise: Promise<T>): Promise<T> {
    return promise.then(
      value => {
        this.setState({ status: 'fulfilled', value })
        return value
      },
      error => {
        this.setState({ status: 'rejected', error })
        throw error
      }
    )
  }

  @computed get state(): PromiseState<T> {
    return this.#state
  }
}

// Helper that creates a new TrackedPromise for a promise.
export const track = <T>(promise: Promise<T>): TrackedPromise<T> => new TrackedPromise<T>(promise)
