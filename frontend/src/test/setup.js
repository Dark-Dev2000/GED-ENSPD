import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

// IntersectionObserver n’existe pas dans jsdom : polyfill minimal
class IntersectionObserverSimulation {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
}
globalThis.IntersectionObserver = globalThis.IntersectionObserver || IntersectionObserverSimulation

afterEach(() => {
  cleanup()
  localStorage.clear()
})
