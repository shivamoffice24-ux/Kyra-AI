const express = require('express');
const { exec } = require('child_process');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 4000;

// More explicit CORS configuration to prevent "Failed to fetch" errors.
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type'],
}));
app.options('*', cors()); // Handle pre-flight requests

app.use(express.json());

const runOSCommand = (commandParts) => {
  return new Promise((resolve, reject) => {
    // Escaping is handled by passing arguments to execFile or spawn in production.
    // For this context, ensuring the command is quoted is a basic safeguard.
    const [cmd, ...args] = commandParts;
    const commandString = `${cmd} ${args.map(arg => `"${arg}"`).join(' ')}`;
    
    // Added a 15-second timeout to prevent hangs from python scripts
    exec(commandString, { timeout: 15000 }, (error, stdout, stderr) => {
      if (error) {
        if (error.signal === 'SIGTERM' || error.killed) {
            console.error('Exec Error: Command timed out.');
            reject('The local agent command timed out after 15 seconds. It might be stuck waiting for permissions.');
        } else {
            console.error(`Exec Error: ${stderr || error.message}`);
            reject(stderr || error.message);
        }
      } else {
        resolve(stdout);
      }
    });
  });
};


app.post('/execute-command', async (req, res) => {
  const { command } = req.body;

  if (!command) {
    return res.status(400).json({ status: 'error', message: 'Missing command text.' });
  }

  try {
    const pythonScriptPath = path.join(__dirname, 'action_router.py');
    const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
    const commandParts = [pythonCmd, pythonScriptPath, command];
    
    console.log(`Routing command to agent: ${command}`);
    const result = await runOSCommand(commandParts);
    
    res.json({ status: 'success', output: result.trim() });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.toString() });
  }
});


app.listen(PORT, () => {
  console.log(`🚀 Mikasa Neural Bridge active on http://localhost:${PORT}`);
});