import type { Register } from 'claude-code'

// A markdown link in a reply: [label](target)
const LINK = /\[([^\]\n]*)\]\(([^)\s]+)\)/g
// Links that are not file paths: URLs (https:, mailto:, ...) and the app's own anchors (#terminal/..., #local_...)
const NOT_A_FILE = /^(?:[a-z][a-z0-9+.-]*:\/\/|mailto:|data:|#)/i
// "path:line:column", line and column optional
const POSITION = /^(.*?)(?::(\d+))?(?::(\d+))?$/
// A link this mod rewrote: file://<absolute path>#L<line>C<column>
const REWRITTEN = /^file:\/\/(.*?)(?:#L(\d+)(?:C(\d+))?)?$/

// How many folders above the working directory a relative path is looked up in
const PARENT_LEVELS = 3

// Where each link target was found, by working directory and path. A message is drawn
// again on every scroll and resize, so a lookup is done once and answered from here after.
// The module's own variables start over on a reload, which also empties this.
const resolved = new Map<string, string>()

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

    const [cwd, root] = await Promise.all([$.session.cwd(), $.session.root()])

    // The places a path may be: itself when absolute; else the working directory,
    // the project root, then up to PARENT_LEVELS folders above the working directory.
    const candidates = (path: string): string[] => {
      if (path.startsWith('/')) return [path]
      const bases = [cwd, root]
      let dir = cwd
      for (let level = 0; level < PARENT_LEVELS && dir.lastIndexOf('/') > 0; level++) {
        dir = dir.slice(0, dir.lastIndexOf('/'))
        bases.push(dir)
      }
      return [...new Set(bases)].map(base => `${base}/${path}`.replace(/\/\.\//g, '/'))
    }

    // Every candidate is checked at once; the first one that exists, in the order above, wins.
    const lookUp = async (path: string): Promise<string | undefined> => {
      const places = candidates(path)
      const found = await Promise.all(places.map(place => $.fs.exists(place)))
      return places[found.indexOf(true)]
    }

    const resolve = async (path: string): Promise<string | undefined> => {
      const cacheKey = `${cwd}\0${path}`
      const cached = resolved.get(cacheKey)
      if (cached !== undefined) return cached
      const absolute = await lookUp(path)
      // Only a found path is kept: one not found yet may be a file written later in the reply.
      if (absolute !== undefined) resolved.set(cacheKey, absolute)
      return absolute
    }

    // Code blocks are left as written: only the even pieces between ``` fences are rewritten.
    const parts = e.props.text.split('```')
    const pressable: string[] = []

    for (let i = 0; i < parts.length; i += 2) {
      const piece = parts[i] ?? ''

      // Every link of the piece is looked up at once, then rewritten in order.
      const links = [...piece.matchAll(LINK)].flatMap(([whole, label = '', href = '']) => {
        if (href === '' || NOT_A_FILE.test(href)) return []
        const [, rawPath = '', line, column] = POSITION.exec(href) ?? []
        try {
          return [{ whole, label, path: decodeURI(rawPath), line, column }]
        } catch {
          return []
        }
      })
      const found = await Promise.all(links.map(link => resolve(link.path)))

      const replacements: [string, string][] = []
      links.forEach(({ whole, label, line, column }, index) => {
        const absolute = found[index]
        if (absolute === undefined) return
        const fragment = line ? `#L${line}${column ? `C${column}` : ''}` : ''
        const rewritten = `file://${encodeURI(absolute)}${fragment}`
        pressable.push(rewritten)
        replacements.push([whole, `[${label}](${rewritten})`])
      })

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
