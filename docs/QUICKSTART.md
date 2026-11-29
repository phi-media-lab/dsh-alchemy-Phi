# Lead a first student session

English · [简体中文](QUICKSTART.zh-CN.md) · [Project home](../README.md)

Start a fresh DSH session in an empty directory you can write to. This walkthrough uses a text editor, a shell with `grep`, and two short text files you create there. It works with your current tools while the portable plugins are being packaged. If you run a command yourself, paste its actual output into the conversation so the student can reason from the same observation.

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

Have the student write `notes.md` in its own words. Include one prediction made before a run, the exact input and command, the observed output, and the conclusion that survived the fresh input. In a plain shell, copy the relevant output into a code block. In the original workbench, a named experiment terminal also lets you cite output lines directly.

To check the handoff, open the note in a fresh session. Could another person reconstruct the input and check the claim from the note alone? For your own material, substitute a real file and a question whose answer you can observe. Keep the order of prediction, change and observation.
