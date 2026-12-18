# open-in-ide

[English](README.md)

Claude Code 데스크톱 앱용 플러그인입니다. Claude가 답변에 `[lib.rs:10](src/lib.rs:10)`처럼 파일 링크를 쓰면, 클릭했을 때 앱의 파일 창 대신 내 에디터에서 그 파일의 해당 줄을 엽니다.

에디터에 그 프로젝트가 이미 열려 있으면 새 창을 띄우지 않고 열려 있는 창으로 넘어가 해당 줄로 이동합니다.

## 설치

Claude Code 터미널 세션의 프롬프트에서:

```
/plugin install open-in-ide --marketplace owlhyxxn/claude-open-in-ide
```

마켓플레이스를 추가할지 물으면 `y`, 이어서 설치 범위를 고릅니다. user 범위를 고르면 모든 세션에서 동작합니다. 옵션 화면에서 사용할 에디터를 고릅니다.

셸에서:

```bash
claude plugin install open-in-ide --marketplace owlhyxxn/claude-open-in-ide
```

`/plugin`이 동작하지 않는 데스크톱 앱에서는: 프롬프트 입력창 옆 **+** → **Plugins** → **Add marketplace**에 `owlhyxxn/claude-open-in-ide` 입력 → **Add plugin**.

## 필요한 것

- Claude Code 데스크톱 앱. 이 플러그인은 데스크톱 앱이 답변을 그리는 방식만 바꾸고, 터미널에서는 아무것도 하지 않습니다.
- 에디터의 명령줄 실행기가 `PATH`에 있어야 합니다.

| 에디터 | 명령 | 실행기 설치 방법 |
|---|---|---|
| VS Code | `code` | 명령 팔레트 → *Shell Command: Install 'code' command in PATH* |
| Cursor | `cursor` | 명령 팔레트 → *Shell Command: Install 'cursor' command in PATH* |
| Windsurf | `windsurf` | 명령 팔레트 → *Shell Command: Install 'windsurf' command in PATH* |
| Zed | `zed` | Zed 메뉴 → *Install CLI* |

## 옵션

| 옵션 | 값 | 기본값 |
|---|---|---|
| `editor` | `code`, `cursor`, `windsurf`, `zed` | `code` |

설치 후에는 `/config`의 플러그인 옵션에서 바꿀 수 있습니다.

## 동작 방식

- 데스크톱 앱이 Claude의 답변을 그릴 때, 대상이 파일 경로(`경로`, `경로:줄`, `경로:줄:열`)인 마크다운 링크를 찾습니다.
- 상대 경로는 세션의 작업 폴더 → 프로젝트 루트 → 작업 폴더의 상위 폴더 순서로 찾습니다. 실제로 없는 파일을 가리키는 링크는 건드리지 않습니다.
- 찾은 링크는 절대 경로 `file://` 링크로 바꾸고, 클릭하면 에디터 실행기를 실행합니다. `code -g 경로:줄:열`(`cursor`, `windsurf`도 같음) 또는 `zed 경로:줄:열`입니다.
- 파일 링크가 없는 답변, 웹 링크, 앱 자체 링크, 코드 블록 안의 텍스트는 앱이 원래대로 그립니다.

## 제한

- 파일 링크가 있는 답변은 앱 대신 플러그인이 그리므로, 모양이 조금 다를 수 있습니다.
- Claude가 마크다운 링크로 쓴 경우만 처리합니다. 본문에 그냥 적힌 경로는 처리하지 않습니다.

## 개발

```bash
claude plugin validate .
claude plugin test .
```

로컬 사본으로 시험하려면 `claude --plugin-dir <이 폴더>`로 Claude Code를 시작합니다.

## 라이선스

MIT
