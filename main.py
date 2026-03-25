
import subprocess
import sys
import os
import threading
import time

# --- CONFIGURATION ---
# Assumes main.py is in the root and 'agent' is a subdirectory
AGENT_DIR = "agent"
SERVER_SCRIPT = os.path.join(AGENT_DIR, "server.js")

def print_banner():
    """Prints a cool startup banner."""
    banner = """
    ██   ██ ██    ██ ██████   █████╗ 
    ██  ██  ██    ██ ██   ██ ██   ██ 
    █████   ██    ██ ██████  ███████ 
    ██  ██  ██    ██ ██      ██   ██ 
    ██   ██  ██████  ██      ██   ██ 
                                   
    Initializing Mikasa Local Agent...
    """
    print(banner)

def stream_output(pipe, prefix):
    """Reads and prints output from a subprocess's stream."""
    try:
        for line in iter(pipe.readline, ''):
            print(f"[{prefix}] {line.strip()}", flush=True)
    finally:
        pipe.close()

def run_agent():
    """Starts and manages the Node.js server for local command execution."""
    
    # Check if script exists
    if not os.path.exists(SERVER_SCRIPT):
        print(f"FATAL: Node.js server script not found at '{SERVER_SCRIPT}'")
        sys.exit(1)

    server_process = None
    
    try:
        # Start Node.js server
        print(f"🚀 Starting Neural Bridge (server.js)...")
        # Use 'cmd /c node' on Windows, just 'node' on Unix-like systems
        node_command = ['cmd', '/c', 'node', SERVER_SCRIPT] if sys.platform == "win32" else ['node', SERVER_SCRIPT]
        server_process = subprocess.Popen(
            node_command,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding='utf-8',
            errors='replace'
        )

        # Create threads to handle output streams
        server_stdout_thread = threading.Thread(target=stream_output, args=(server_process.stdout, "SERVER-STDOUT"))
        server_stderr_thread = threading.Thread(target=stream_output, args=(server_process.stderr, "SERVER-STDERR"))

        threads = [server_stdout_thread, server_stderr_thread]

        for t in threads:
            t.daemon = True
            t.start()

        print("\n✅ Mikasa Local Agent is now fully operational.")
        print("   - The web UI can now connect to this agent for local computer control.")
        print(f"   - Neural Bridge is listening on http://localhost:4000")
        print("   - Voice activation is managed through the web UI's 'Always Listening' setting.")
        print("\nPress Ctrl+C to shut down the agent.")

        # Keep the main thread alive by waiting for the subprocess to complete
        server_process.wait()

    except KeyboardInterrupt:
        print("\n🛑 SIGINT received. Shutting down agent...")
    except Exception as e:
        print(f"\nAn unexpected error occurred: {e}")
    finally:
        if server_process and server_process.poll() is None:
            print(f"   - Terminating process: {server_process.args} (PID: {server_process.pid})")
            server_process.terminate()
            try:
                # Wait for the process to terminate gracefully
                server_process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                print(f"   - Process {server_process.pid} did not terminate, killing.")
                server_process.kill()

        print("Mikasa Local Agent has been deactivated. Goodbye.")

if __name__ == "__main__":
    print_banner()
    run_agent()
