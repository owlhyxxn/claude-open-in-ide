import type { Register } from 'claude-code'

// A markdown link in a reply: [label](target)
const LINK = /\[([^\]\n]*)\]\(([^)\s]+)\)/g
// Links that are not file paths: URLs (https:, mailto:, ...) and the app's own anchors (#terminal/..., #local_...)
const NOT_A_FILE = /^(?:[a-z][a-z0-9+.-]*:\/\/|mailto:|data:|#)/i
// "path:line:column", line and column optional
const POSITION = /^(.*?)(?::(\d+))?(?::(\d+))?$/
// A link this mod rewrote: file://<absolute path>#L<line>C<column>
const REWRITTEN = /^file:\/\/(.*?)(?:#L(\d+)(?:C(\d+))?)?$/

const EDITORS = ['code', 'cursor', 'windsurf', 'zed'] as const
type Editor = (typeof EDITORS)[number]

// The command that opens `position` ("path", "path:line" or "path:line:column") in `editor`.
// VS Code and its forks need --goto to read the line; Zed reads it from the path itself.
export const editorCommand = (editor: Editor, position: string): string[] =>
  editor === 'zed' ? ['zed', position] : [editor, '-g', position]

export const register: Register = (on, options) => {
  const editor: Editor = EDITORS.find(name => name === options.editor) ?? 'code'

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || e.props.isSummary) {
      return next(e)
    }

    const cwd = await $.session.cwd()
    const root = await $.session.root()

    // A relative path is looked up in the working directory, then the project root,
    // then each folder above the working directory.
    const resolve = async (path: string): Promise<string | undefined> => {
      if (path.startsWith('/')) {
        return (await $.fs.exists(path)) ? path : undefined
      }
      const bases = [cwd, root]
      for (let dir = cwd; dir.lastIndexOf('/') > 0; ) {
        dir = dir.slice(0, dir.lastIndexOf('/'))
        bases.push(dir)
      }
      for (const base of bases) {
        const candidate = `${base}/${path}`.replace(/\/\.\//g, '/')
        if (await $.fs.exists(candidate)) {
          return candidate
        }
      }
      return undefined
    }

    // Code blocks are left as written: only the even pieces between ``` fences are rewritten.
    const parts = e.props.text.split('```')
    const pressable: string[] = []

    for (let i = 0; i < parts.length; i += 2) {
      const piece = parts[i] ?? ''
      const replacements: [string, string][] = []

      for (const [whole, label = '', href = ''] of piece.matchAll(LINK)) {
        if (href === '' || NOT_A_FILE.test(href)) continue

        const [, rawPath = '', line, column] = POSITION.exec(href) ?? []
        let decoded: string
        try {
          decoded = decodeURI(rawPath)
        } catch {
          continue
        }
        const absolute = await resolve(decoded)
        if (absolute === undefined) continue

        const fragment = line ? `#L${line}${column ? `C${column}` : ''}` : ''
        const rewritten = `file://${encodeURI(absolute)}${fragment}`
        pressable.push(rewritten)
        replacements.push([whole, `[${label}](${rewritten})`])
      }

      let out = piece
      for (const [from, to] of replacements) {
        out = out.replace(from, to)
      }
      parts[i] = out
    }

    // No file link: the app draws the reply as usual.
    if (pressable.length === 0) {
      return next(e)
    }

    const open = async (href: string) => {
      const [, encodedPath, line, column] = REWRITTEN.exec(href) ?? []
      if (encodedPath === undefined) return
      const position = [decodeURI(encodedPath), line, column].filter(Boolean).join(':')
      try {
        const { exitCode, stderr } = await $.process.run(editorCommand(editor, position))
        if (exitCode !== 0) {
          $.ui.toast(`open-in-ide: ${editor} failed: ${stderr.trim() || `exit ${exitCode}`}`)
        }
      } catch {
        $.ui.toast(`open-in-ide: could not run \`${editor}\`. Is its command-line launcher on your PATH?`)
      }
    }

    const { Markdown } = $.ui.resolve(e)
    return (
      <Markdown
        key={`open-in-ide-${e.requestId}`}
        text={parts.join('```')}
        pressableLinks={pressable}
        onLinkPress={link => open(link.href)}
      />
    )
  })
}
