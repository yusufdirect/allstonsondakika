import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

export function hiddenPrompt(prompt, input = process.stdin, output = process.stdout) {
  if (!input.isTTY || !output.isTTY) throw new Error('Use an interactive terminal to enter the password privately.');
  // Discard readline's echo and history, including text pasted into the terminal.
  const muted = new Writable({ write(_chunk, _encoding, callback) { callback(); } });
  const rl = createInterface({ input, output: muted, terminal: true, historySize: 0 });
  output.write(prompt);
  return new Promise((resolve, reject) => {
    let finished = false;
    const cancel = () => {
      if (!finished) {
        finished = true;
        reject(new Error('Password reset cancelled.'));
      }
      rl.close();
    };
    rl.once('SIGINT', cancel);
    rl.once('close', () => {
      output.write('\n');
      if (!finished) cancel();
      muted.end();
    });
    rl.question('', (answer) => {
      finished = true;
      rl.close();
      resolve(answer);
    });
  });
}
