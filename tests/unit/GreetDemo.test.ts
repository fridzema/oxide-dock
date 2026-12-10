import { invoke } from '@tauri-apps/api/core'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import GreetDemo from '../../src/components/GreetDemo.vue'

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}))

async function greet(name: string) {
  const wrapper = mount(GreetDemo)
  await wrapper.find('[data-testid="greet-input"]').setValue(name)
  await wrapper.find('form').trigger('submit')
  await flushPromises()
  return wrapper
}

describe('GreetDemo', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset()
  })

  it('renders title and description', () => {
    const wrapper = mount(GreetDemo)
    expect(wrapper.text()).toContain('Rust Bridge')
    expect(wrapper.text()).toContain('Call a typed Rust command')
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })

  it('calls greet_checked with the typed name and shows the reply', async () => {
    vi.mocked(invoke).mockResolvedValue("Hello, Ada! You've been greeted from Rust!")
    const wrapper = await greet('Ada')

    expect(invoke).toHaveBeenCalledWith('greet_checked', { name: 'Ada' })
    const status = wrapper.find('[data-testid="greet-result"]')
    expect(status.text()).toBe("Hello, Ada! You've been greeted from Rust!")
    expect(status.classes()).toContain('text-green-500')
  })

  it('shows the message of a structured AppError', async () => {
    vi.mocked(invoke).mockRejectedValue({ code: 'VALIDATION', message: 'Name cannot be empty' })
    const wrapper = await greet('')

    const status = wrapper.find('[data-testid="greet-result"]')
    expect(status.text()).toBe('Name cannot be empty')
    expect(status.classes()).toContain('text-red-500')
  })
})
