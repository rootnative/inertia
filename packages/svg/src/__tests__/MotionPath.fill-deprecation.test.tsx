import { renderWithMotion } from '@rootnative/inertia/testing'
import { MotionPath } from '../MotionPath'

// The warning fires once per process, so this file owns the module state:
// Jest gives each test file its own registry. One test keeps the order fixed.
describe('MotionPath — the deprecated transparent fill default', () => {
  it('warns once, and only when no source gives a fill', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})

    renderWithMotion(<MotionPath d="M 0 0 L 10 10" fill="none" />)
    renderWithMotion(
      <MotionPath d="M 0 0 L 10 10" initial={{ fill: '#000000' }} />,
    )
    renderWithMotion(
      <MotionPath d="M 0 0 L 10 10" animate={{ fill: '#ffffff' }} />,
    )
    expect(warn).not.toHaveBeenCalled()

    renderWithMotion(<MotionPath d="M 0 0 L 10 10" />)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]![0]).toMatch(/deprecated.*fill="none"/)

    renderWithMotion(<MotionPath d="M 0 0 L 10 10" stroke="#000000" />)
    expect(warn).toHaveBeenCalledTimes(1)

    warn.mockRestore()
  })
})
