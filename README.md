# DSH Alchemy

English · [简体中文](README.zh-CN.md)

DSH Alchemy is Phi Media Lab’s project for learning through experiments in DeepSeek Harness (DSH). Each session plays the student. You ask one question, the student commits to a prediction, and together you change one thing and look at what actually happened. The session keeps its own notes, including the evidence that changed its mind.

The first installable version includes the shared editor, Ghostty and eight student tools for working on the same files and shell. Each session starts with a blank notebook. Named terminal archives and clickable output citations are planned for a later milestone.

## Run the workbench

Use Node.js 24.9 or newer, npm and pnpm. From a terminal:

```sh
git clone https://github.com/phi-media-lab/dsh-alchemy-Phi.git
cd dsh-alchemy-Phi
npm ci
npm run build
npm run setup
npm run web
```

Open the local URL printed by DSH and choose a workspace. The default Alchemy profile lives in `~/.dsh-alchemy`; set `ALCHEMY_HOME` for both setup and launch to use a different directory. The profile links plugins from this checkout. After moving it, run setup again. [First session](docs/QUICKSTART.md)

## How a session works

| In the conversation | In the workspace |
| --- | --- |
| Ask what will change and why. | Pick a file and record the starting conditions. |
| Have the student state a prediction before each run. | Change one input, run the command and inspect its output. |
| Ask which observation supports a revised explanation. | Try a fresh input and save the command and relevant output alongside the conclusion. |

Bring your own material and use a machine that can run your experiment. The shared workbench is designed around files, a shell and notes. Courses and subject-specific viewers belong in their own projects.

## Guides

| I want to… | Read |
| --- | --- |
| Lead a first session, including what to ask and what counts as evidence | [First session](docs/QUICKSTART.md) |
| Understand the two panels, session isolation and what a portable installation must pass | [Workbench architecture](docs/ARCHITECTURE.md) |

The name pays tribute to Stanford CS 312, *Deep Learning Alchemy*, which asks students to test their understanding by predicting the outcomes of unfamiliar experiments. [Course website](https://deep-learning-alchemy.github.io/)
