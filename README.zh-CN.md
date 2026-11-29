# DSH Alchemy

[English](README.md) · 简体中文

DSH Alchemy 是一个让人和 AI 一起深入探究问题的工作台。你可以带着任何感兴趣的事进来。起点可以是一段读了几遍还有疑问的话、一组看起来反常的数据，或是一个出乎意料的结果。你们可以交换解释、找个反例，也可以只改一个条件，看看会发生什么。

Phi Media Lab 基于 DeepSeek Harness（DSH）开发了这个工作台。你和 AI 共用同一份文件和同一个终端。你改一行，它可以接着运行。它改了一行，你也可以亲手复验。每个会话有一份笔记，可以记下哪条证据让你们改了主意，还有什么没想明白。

## 启动工作台

准备 Node.js 24.9 或更高版本、npm 和 pnpm，然后运行以下命令。

```sh
git clone https://github.com/phi-media-lab/dsh-alchemy-Phi.git
cd dsh-alchemy-Phi
npm ci
npm run build
npm run setup
npm run web
```

打开 DSH 在终端打印的本地网址，选择工作区。Alchemy 默认使用独立的 `~/.dsh-alchemy`。要换目录，在安装和启动时指定同一个 `ALCHEMY_HOME`。插件从当前克隆目录加载，移动目录后请再运行一次 setup。[第一次共同探究](docs/QUICKSTART.zh-CN.md)

## 可以从哪里开始

「我觉得作者这句话只在一个前提下成立，原文里找得到依据吗？」把这句话和上下文并排放进编辑器。你可以标出自己的依据，AI 也可以举一个例子，一起看看哪种解释能说得通。

「这两次运行明明用了同一份输入，结果为什么不同？」你们可以一起看文件，在 Ghostty 里对照命令，挑一个能区分两种解释的条件来改。右键会话名选择「实验复核」，可以在笔记旁核对当时发出的命令、终端画面和已保存的文本日志。命名终端归档与可点击的引用安排在后续版本。

## 阅读指南

| 我想做什么 | 从哪里开始 |
| --- | --- |
| 一起探究一个小问题，或邀请 AI 在教学练习里扮演学生 | [第一次共同探究](docs/QUICKSTART.zh-CN.md) |
| 了解双栏分工、会话隔离，以及可移植安装的验收条件 | [工作台架构](docs/ARCHITECTURE.zh-CN.md) |

项目名致敬 Stanford CS 312 的 *Deep Learning Alchemy*。这门课请学生预测陌生实验的结果，以此检验自己是否真正理解。[课程主页](https://deep-learning-alchemy.github.io/)
