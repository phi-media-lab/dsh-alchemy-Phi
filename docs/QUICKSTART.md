# Lead a first student session

English · [简体中文](QUICKSTART.zh-CN.md) · [Project home](../README.md)

Start the workbench using the [installation commands](../README.md). In DSH Web, open a workspace, select a session and use Workspace Write for the exercise. Add your own model credentials in DSH to have a student answer your questions.

Open the right sidebar and choose **Editor**. Split the pane and choose **Ghostty** in the second pane; widen the sidebar if the split control is disabled. The editor's **+** creates a file. The student can use `alchemy_create`, `alchemy_read` and `alchemy_edit` on those same files. The shell opens in the session’s directory under `.alchemy/sessions/` in your workspace. The student sends input with `alchemy_terminalSend` and reads the shared screen with `alchemy_terminalRead`.

## Set up the question

Create `sample.txt` in the session directory. Save these two lines, with a newline after each one.

```text
keep
skip
```

Give the session this instruction:

> You are the student. Before running anything, predict which line numbers and text this command will print. Give your reason in one sentence. Wait for the observation before revising your answer.

Show the student the file and the command:

```sh
grep -n -x keep sample.txt
```

Once the prediction is recorded, run the command from the directory containing the file. Ask the student to compare its answer with the output, including the line number.

## Change one input

1. Have the student change the second line from `skip` to `keep`. If you are operating the editor, apply that edit and save. Ask for a new prediction before running the same command.
2. Make the next edit yourself. Replace the second line with `keeper`. Ask the student what it now expects to see and which part of the command accounts for the difference. Run it again.
3. Ask what observation would contradict the student’s explanation. Let the student choose a new input, predict the outcome, and test it.

## Keep the evidence

Have the student write `notes.md` in its own words. Include one prediction made before a run, the exact input and command, the observed output, and the conclusion that survived the fresh input. Copy the relevant Ghostty output into a code block in the note. The current portable version keeps files between launches; command archives are a separate milestone.

To check the handoff, open the note in a fresh session. Could another person reconstruct the input and check the claim from the note alone? For your own material, substitute a real file and a question whose answer you can observe. Keep the order of prediction, change and observation.
