import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

const ROOT = '/work/project'
const FILES = new Set([`${ROOT}/src/lib.rs`, `${ROOT}/README.md`])

const REPLY = (text: string) =>
  ({
    plugin: 'open-in-ide',
    surface: 'desktop',
    component: 'AssistantMessage',
    requestId: 'msg-1',
    props: { text, isFirstOfReply: true },
  }) as const

// Stands in for the engine: a fixed project folder, two files in it, and a recorder for commands.
const stubHost = (on: On) => {
  const runs: string[][] = []
  on('session.cwd', () => ({ value: ROOT }))
  on('session.root', () => ({ value: ROOT }))
  on('fs.exists', (_, e) => ({ value: FILES.has(e.path) }))
  on('process.run', (_, e) => {
    runs.push([...e.argv])
    return {
      value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
    }
  })
  // Stands in for the app's own drawing of a reply, beneath the plugin.
  on('ui.render', { component: 'AssistantMessage' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{`drawn by the app: ${e.props.text}`}</Text>
  })
  return runs
}

test('a file link opens in VS Code at its line by default', async ($, on) => {
  const runs = stubHost(on)
  const ui = await $.ui.mount(REPLY('See [lib.rs:10](src/lib.rs:10).'))

  const markdown = await ui.find({ type: 'Markdown' })
  expect(markdown?.key).toBe('open-in-ide-msg-1')

  await ui.press({ key: 'open-in-ide-msg-1', link: { href: `file://${ROOT}/src/lib.rs#L10` } })
  expect(runs).toEqual([['code', '-g', `${ROOT}/src/lib.rs:10`]])
  await ui.unmount()
})

test('the editor option picks the command', { options: { editor: 'zed' } }, async ($, on) => {
  const runs = stubHost(on)
  const ui = await $.ui.mount(REPLY('Open [README](README.md).'))

  await ui.press({ key: 'open-in-ide-msg-1', link: { href: `file://${ROOT}/README.md` } })
  expect(runs).toEqual([['zed', `${ROOT}/README.md`]])
  await ui.unmount()
})

test('a reply without file links is drawn by the app', async ($, on) => {
  stubHost(on)
  const ui = await $.ui.mount(
    REPLY('See [the docs](https://example.com), [missing](nope.rs) and\n```\n[lib](src/lib.rs)\n```'),
  )

  // On failure, the whole drawn tree is printed.
  expect(JSON.stringify(await ui.drawn())).toContain('drawn by the app')
  expect(await ui.find({ type: 'Markdown' })).toBeUndefined()
  await ui.unmount()
})

test('other surfaces are left alone', async ($, on) => {
  stubHost(on)
  const ui = await $.ui.mount({ ...REPLY('See [lib.rs](src/lib.rs).'), surface: 'terminal' })

  // On failure, the whole drawn tree is printed.
  expect(JSON.stringify(await ui.drawn())).toContain('drawn by the app')
  expect(await ui.find({ type: 'Markdown' })).toBeUndefined()
  await ui.unmount()
})
