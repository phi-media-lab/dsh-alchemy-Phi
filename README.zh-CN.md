# DSH Alchemy

[English](README.md) · 简体中文

DSH Alchemy 是 Phi Media Lab 在 DeepSeek Harness（DSH）里探索实验式学习的项目。每个会话扮演学生。你一次提一个问题，让学生先做预测，再一起改动一个条件，看看实际发生了什么。学生把结论写进自己的笔记，也记下哪条证据让自己改了主意。

首个可安装版本包括共享编辑器、Ghostty 和八个学生工具。人和学生可以编辑同一份文件，在同一个 shell 运行命令。每个会话从空白笔记开始。命名终端归档和可点击的输出引用安排在后续里程碑。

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

打开 DSH 在终端打印的本地网址，选择工作区。Alchemy 默认使用独立的 `~/.dsh-alchemy`。要换目录，在安装和启动时指定同一个 `ALCHEMY_HOME`。插件从当前克隆目录加载，移动目录后请再运行一次 setup。[第一次学生会话](docs/QUICKSTART.zh-CN.md)

## 一次会话怎么进行

| 在对话里 | 在工作区里 |
| --- | --- |
| 问学生哪个结果会变，为什么。 | 选定一个文件，记下初始条件。 |
| 每次运行前，请学生明确写下预测。 | 只改一个输入，运行命令，查看实际输出。 |
| 追问哪条观测支持修正后的解释。 | 换个新输入复验，把命令和关键输出与结论一起保存。 |

材料由你带入，设备按实验需要选择。共享工作台围绕文件、shell 和笔记设计。课程和面向特定学科的预览插件由各自的项目维护。

## 阅读指南

| 我想做什么 | 从哪里开始 |
| --- | --- |
| 带学生完成第一次实验，知道怎么提问、该留下什么证据 | [第一次学生会话](docs/QUICKSTART.zh-CN.md) |
| 了解双栏分工、会话隔离，以及可移植安装的验收条件 | [工作台架构](docs/ARCHITECTURE.zh-CN.md) |

项目名致敬 Stanford CS 312 的 *Deep Learning Alchemy*。这门课请学生预测陌生实验的结果，以此检验自己是否真正理解。[课程主页](https://deep-learning-alchemy.github.io/)
