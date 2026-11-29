# Explore a first question together

English · [简体中文](QUICKSTART.zh-CN.md) · [Project home](../README.md)

Why does a search find `keep` on one line and miss it inside `keeper` on another? This short session lets you and the AI try out explanations using the same file and terminal. You can bring your own question once you’ve seen how to hand an edit or a command back and forth.

Start the workbench using the installation commands on the [project home page](../README.md). In DSH Web, open a workspace, select a session and choose **Workspace Write**. Configure your model credentials in DSH so the AI can participate.

Right-click a session name and choose **DSH Alchemy → Editor + Ghostty**. In a narrow sidebar the two panels open as tabs. Widen the sidebar and choose the same action again to see them side by side. In the same submenu, **Open session file…** lets you search that session’s files by name, and **Session notes** opens its `notes.md`. For a new blank session, select it and right-click its workspace name.

The editor’s **+** creates a file. The AI can open and edit the same files through its session tools. Ghostty starts in the session directory under `.alchemy/sessions/` in your workspace, and both of you can run a command there and read its output.

Right-click a session and choose **Experiment review** to read its `notes.md` alongside the evidence. Choose an input under **Evidence**, then select the screen saved when that input was sent or when the terminal was read later. A screen can contain output from earlier commands. **Earlier records** loads older activity. For experiments you type in Ghostty, the review also lists UTF-8 `.txt` and `.log` files saved under the session’s `review/` directory (up to 1 MiB per file).

## Try two explanations

Create `sample.txt` in the editor and save these two lines.

```text
keep
skip
```

Run this command in Ghostty.

```sh
grep -n -x keep sample.txt
```

The output is `1:keep`. That observation fits two explanations. Perhaps the command finds any line containing `keep`. Perhaps the entire line has to match.

Ask the AI to change the second line to `keep` and rerun the command. Both explanations predict a second match. Now make an edit yourself: change the second line to `keeper` and save. Before either of you reruns the command, discuss which result would distinguish the explanations. Compare it with what Ghostty actually prints.

## Leave a note you can revisit

Together, write down which explanation the output supports and what in the command accounts for it. Copy the decisive input, command and output into `notes.md`. If another question comes up, leave it there too. For instance, what would happen if you removed `-x`? Either of you can try it and update the note.

To keep the exact match and its line number alongside your notes, run the following in the session directory in Ghostty, then click **Refresh** in the review panel.

```sh
mkdir -p review
(set -x; grep -nx keep sample.txt) > review/exact-match.log 2>&1
```

## Try it as a teaching exercise

If you want to lead the exercise, give the AI a role for this session:

> This time, you’re the student. Before we run the command, tell me which lines you think will match and why. After we see the output, choose a fresh input that could prove your explanation wrong.

You can also trade places. Ask the AI to suggest an input, make your own prediction, and then run the command together.
