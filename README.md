# DSH Alchemy

English · [简体中文](README.zh-CN.md)

DSH Alchemy is a workbench where you and an AI can explore a question together. You might start with a passage you keep rereading, a pattern in your data, or a result that surprised you. You can compare interpretations, look for a counterexample, or try changing one thing and see what happens.

Built by Phi Media Lab on DeepSeek Harness (DSH), Alchemy gives you and the AI access to the same files and shell. You can change a line and ask the AI to rerun the command, or ask it to make the edit and rerun the command yourself. Each session has a notebook for the evidence that changed your mind and the questions still open.

## Run the workbench

With Node.js 24.9 or newer, npm and pnpm installed, run the following commands in a terminal.

```sh
git clone https://github.com/phi-media-lab/dsh-alchemy-Phi.git
cd dsh-alchemy-Phi
npm ci
npm run build
npm run setup
npm run web
```

Open the local URL printed by DSH and choose a workspace. The default Alchemy profile lives in `~/.dsh-alchemy`. Set `ALCHEMY_HOME` for both setup and launch to use a different directory. The profile links plugins from this checkout. After moving it, run setup again. [First session](docs/QUICKSTART.md)

## Where you might start

“I think the author’s claim holds only under this assumption. Can we find a passage that settles it?” Put the claim and passage side by side in the editor. Either of you can mark the phrase that supports a reading or offer a case it fails to explain.

“These two runs used the same input. Why did they disagree?” Open the files together, compare the commands in Ghostty, and try a change that would distinguish your explanations. Right-click the session and choose **Experiment review** to compare its notes with recorded terminal inputs, screens and saved text logs. Named terminal archives and clickable citations are planned.

## Guides

| I want to… | Read |
| --- | --- |
| Try a question together, or let the AI take the student role for an exercise | [First session](docs/QUICKSTART.md) |
| Understand the two panels, session isolation and what a portable installation must pass | [Workbench architecture](docs/ARCHITECTURE.md) |

The name pays tribute to Stanford CS 312, *Deep Learning Alchemy*, which asks students to test their understanding by predicting the outcomes of unfamiliar experiments. [Course website](https://deep-learning-alchemy.github.io/)
