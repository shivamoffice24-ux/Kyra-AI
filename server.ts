
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { AccessToken } from 'livekit-server-sdk';
import dotenv from 'dotenv';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // LiveKit Token Generation Endpoint
  app.get('/api/token', async (req, res) => {
    try {
      const roomName = (req.query.room as string) || 'mikasa-room';
      const participantName = (req.query.participant as string) || 'user-' + Math.floor(Math.random() * 1000);

      const apiKey = process.env.LIVEKIT_API_KEY;
      const apiSecret = process.env.LIVEKIT_API_SECRET;
      const livekitUrl = process.env.LIVEKIT_URL;

      if (!apiKey || !apiSecret || !livekitUrl) {
        return res.status(500).json({ 
          error: 'LiveKit configuration missing', 
          details: 'Please ensure LIVEKIT_API_KEY, LIVEKIT_API_SECRET, and LIVEKIT_URL are set in the environment.' 
        });
      }

      const at = new AccessToken(apiKey, apiSecret, {
        identity: participantName,
      });

      at.addGrant({
        roomJoin: true,
        room: roomName,
        canPublish: true,
        canSubscribe: true,
      });

      const token = await at.toJwt();
      res.json({ token, url: livekitUrl });
    } catch (error) {
      console.error('Error generating token:', error);
      res.status(500).json({ error: 'Failed to generate token' });
    }
  });

  // Local Agent Execution Endpoint (Integrated)
  app.post('/api/agent/execute-command', async (req, res) => {
    const { command } = req.body;

    if (!command) {
      return res.status(400).json({ status: 'error', message: 'Missing command text.' });
    }

    try {
      const pythonScriptPath = path.join(process.cwd(), 'agent', 'action_router.py');
      // Ensure we use the correct python command based on the OS
      const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
      const commandString = `${pythonCmd} "${pythonScriptPath}" "${command.replace(/"/g, '\\"')}"`;
      
      console.log(`Routing command to agent: ${command}`);
      
      const { stdout, stderr } = await execAsync(commandString, { timeout: 15000 });
      
      if (stderr && !stdout) {
        throw new Error(stderr);
      }
      
      res.json({ status: 'success', output: stdout.trim() });
    } catch (error: any) {
      console.error('Agent Execution Error:', error);
      res.status(500).json({ 
        status: 'error', 
        message: error.message || 'The local agent command failed or timed out.' 
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
