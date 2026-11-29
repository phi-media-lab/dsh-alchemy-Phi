# Workbench architecture

English · [简体中文](ARCHITECTURE.zh-CN.md) · [Project home](../README.md)

The portable workbench has three packages. The host package owns session files, revisions and student tools. The editor and Ghostty each register an independent DSH panel. The diagram also shows the planned command archive and note links as dashed arrows.

## Two panels and one conversation

```mermaid
flowchart LR
    H[Person] --> E[Editor]
    E <--> F[Session files]
    S[Student session] <--> F
    H --> G[Ghostty]
    G <--> T[Shared shell]
    S <--> T
    T -.-> A[Command archive]
    N[Student note] -.->|cites output lines| A
```

The conversation is where the student predicts and revises. The editor panel is for files. The person edits through the UI, the model edits through session tools, and both see the saved changes. Concurrent edits to the same revision should leave the draft recoverable. The Ghostty panel connects both participants to the same shell and working directory. Each session currently owns one shared terminal. Its starting directory is session-specific. DSH applies the session’s shell permissions across the workspace.

In the prototype, an archived experiment has a readable UTF-8 transcript and an index of commands. Notes can identify a command, the version of its output and a range of lines. That distinction matters when further commands append more text. In the prototype, per-command indexing uses zsh hooks; other shells need their own verification.

## What belongs where

| Owner | Responsibility |
| --- | --- |
| Portable workbench | DSH profile setup, session file tools, editor, terminal, archives, note references and the general learning workflow. |
| Workspace owner | Materials, exercises, code, data, notes and any specialized viewers. A plain directory is the simplest starting point. |
| Execution target owner | Shell, local or SSH environment, connection settings and any device-specific tools. |

## Portability checks

The prototype integrates with DSH `0.2.2-rc.1`. Its shared terminal uses that version’s input queue and screen buffer. A clean installation is the first compatibility test.

1. Build and install the public components in a fresh DSH home. Open an empty workspace located separately from the plugin installation.
2. Edit the same file from both sides. Run a command in a named terminal, reconnect, cite a line of output in a note and reopen the citation after closing the terminal.
3. Open unrelated material in a second session. Verify that edits and archives remain scoped to the session that created them.
4. Repeat a small experiment locally and on a user-configured SSH host. Record which host ran it and which shell supports command-level citations.

Verified on macOS arm64 with Node.js 25.9 and DSH 0.2.2-rc.1: clean npm installation, both panels, a shared file edited from both sides, and a real shared PTY. The student-side check invoked the registered tools directly. Named archives, clickable citations, Linux and remote SSH runs are pending.
