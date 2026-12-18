# open-in-ide

[한국어](README.ko.md)

A Claude Code plugin for the desktop app. When Claude links a file in a reply, such as `[lib.rs:10](src/lib.rs:10)`, a click opens it in your own editor at that line, instead of the app's file pane.

If the project is already open in your editor, the existing window comes to the front and jumps to the line.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install open-in-ide --marketplace owlhyxxn/claude-open-in-ide
```

Answer `y` to add the marketplace, then pick a scope (user scope makes it work in every session). Choose your editor on the options screen.

From a shell:

```bash
claude plugin install open-in-ide --marketplace owlhyxxn/claude-open-in-ide
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `owlhyxxn/claude-open-in-ide`, then **Add plugin**.

## Requirements

- The Claude Code desktop app (the plugin only changes how the desktop app draws replies; the terminal is left alone).
- Your editor's command-line launcher on your `PATH`:

| Editor | Command | How to install the launcher |
|---|---|---|
| VS Code | `code` | Command Palette → *Shell Command: Install 'code' command in PATH* |
| Cursor | `cursor` | Command Palette → *Shell Command: Install 'cursor' command in PATH* |
| Windsurf | `windsurf` | Command Palette → *Shell Command: Install 'windsurf' command in PATH* |
| Zed | `zed` | Zed menu → *Install CLI* |

## Options

| Option | Values | Default |
|---|---|---|
| `editor` | `code`, `cursor`, `windsurf`, `zed` | `code` |

Change it later in `/config`, under the plugin's options.

## How it works

- When the desktop app draws one of Claude's replies, the plugin finds markdown links whose target is a file path (`path`, `path:line` or `path:line:column`).
- It resolves each relative path against the session's working directory, then the project root, then the folders above the working directory. Links to files that do not exist are left alone.
- Each found link is rewritten to an absolute `file://` link, and a click on it runs the editor's launcher: `code -g path:line:column` (also `cursor` and `windsurf`), or `zed path:line:column`.
- Replies without file links, web links, the app's own links, and text inside code blocks are drawn by the app as usual.

## Limits

- A reply that holds a file link is drawn by the plugin instead of the app, so it may look slightly different.
- Only links Claude writes as markdown links are handled; a bare path in plain text is not.

## Development

```bash
claude plugin validate .
claude plugin test .
```

To try a local copy, start Claude Code with `claude --plugin-dir <this folder>`.

## License

MIT
