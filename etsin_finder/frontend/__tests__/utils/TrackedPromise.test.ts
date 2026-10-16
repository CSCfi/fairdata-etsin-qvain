import { track } from '@/utils/TrackedPromise'

describe('TrackedPromise', () => {
  it('stores fulfilled value', async () => {
    const tracked = track(Promise.resolve(123))
    expect(tracked.state).toEqual({ status: 'pending' })
    await tracked.promise
    expect(tracked.state).toEqual({ status: 'fulfilled', value: 123 })
  })

  it('stores rejection error', async () => {
    let error
    const tracked = track(Promise.reject('some error'))
    expect(tracked.state).toEqual({ status: 'pending' })
    try {
      await tracked.promise
    } catch (e) {
      error = e
    }
    expect(error).toBe('some error')
    expect(tracked.state).toEqual({ status: 'rejected', error: 'some error' })
  })
})
