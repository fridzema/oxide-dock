import { describe, expect, it, vi } from 'vitest'
import {
  GENERATED,
  LOCKFILES,
  matchesPath,
  newestTag,
  pickBase,
  plainVersion,
} from '../../scripts/template-update'

describe('newestTag', () => {
  it('picks the highest release by number, not by text', () => {
    expect(newestTag(['oxidedock-v0.9.3', 'oxidedock-v0.10.0', 'oxidedock-v0.9.12'])).toBe(
      'oxidedock-v0.10.0',
    )
  })

  it('ignores prereleases and tags from other schemes', () => {
    expect(newestTag(['v9.9.9', 'oxidedock-v2.0.0-rc.1', 'oxidedock-v1.2.3', ''])).toBe(
      'oxidedock-v1.2.3',
    )
  })

  it('returns undefined when there are no releases', () => {
    expect(newestTag(['v0.1.0', 'main'])).toBeUndefined()
  })
})

describe('plainVersion', () => {
  it('strips prerelease and build suffixes, which bootstrap rejects', () => {
    expect(plainVersion('1.4.0-beta.2+build.7')).toBe('1.4.0')
  })

  it('rejects a version that is not semver', () => {
    expect(() => plainVersion('latest')).toThrow('not a semver version')
  })
})

describe('matchesPath', () => {
  it('matches exact paths and whole folders, nothing in between', () => {
    expect(matchesPath('bun.lock', LOCKFILES)).toBe(true)
    expect(matchesPath('src/shared/bindings/AppInfo.ts', GENERATED)).toBe(true)
    expect(matchesPath('src/shared/bindingsExtra.ts', GENERATED)).toBe(false)
    expect(matchesPath('website/bun.lock', LOCKFILES)).toBe(false)
  })
})

describe('pickBase', () => {
  it('uses the first strategy that finds a base and never runs the later ones', () => {
    const later = vi.fn(() => 'c3')
    const base = pickBase([
      ['--from', () => undefined],
      ['recorded commit', () => 'b2'],
      ['shared history', later],
    ])

    expect(base).toEqual({ sha: 'b2', source: 'recorded commit' })
    expect(later).not.toHaveBeenCalled()
  })

  it('returns undefined when no strategy finds one', () => {
    expect(pickBase([['--from', () => undefined]])).toBeUndefined()
  })
})
