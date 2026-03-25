
import sys
import json
import subprocess
import os

def run_command(command_parts):
    """Executes a command and returns its stdout."""
    try:
        result = subprocess.run(command_parts, capture_output=True, text=True, check=True, encoding='utf-8')
        return result.stdout.strip()
    except subprocess.CalledProcessError as e:
        return f"Error: {e.stderr.strip()}"
    except FileNotFoundError:
        return "Error: Python interpreter or script not found."

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No command provided to router."}))
        sys.exit(1)

    command_text = sys.argv[1]
    
    agent_dir = os.path.dirname(os.path.abspath(__file__))

    # 1. Get intent from intent_brain
    intent_brain_path = os.path.join(agent_dir, 'intent_brain.py')
    intent_json_str = run_command([sys.executable, intent_brain_path, command_text])
    
    try:
        intent = json.loads(intent_json_str)
    except json.JSONDecodeError:
        print(f"Error: Could not parse intent JSON: {intent_json_str}")
        sys.exit(1)

    category = intent.get('category')
    action = intent.get('action')
    params = intent.get('params', {})
    
    if category == 'unknown':
        print(f"Could not determine an action for: '{command_text}'")
        sys.exit(0)

    # 2. Route to the correct controller script
    script_map = {
        'media': 'media_control.py',
        'vision': 'vision_control.py',
        'desktop': 'desktop_controller.py'
    }

    target_script = script_map.get(category)
    if not target_script:
        print(f"Error: No controller script found for category '{category}'")
        sys.exit(1)
        
    target_script_path = os.path.join(agent_dir, target_script)
    
    # 3. Execute the target script
    if category == 'media':
        # media_control.py takes action as a single argument
        script_result = run_command([sys.executable, target_script_path, action])
    else:
        # desktop and vision controllers take action and a JSON params string
        params_json_str = json.dumps(params)
        script_result = run_command([sys.executable, target_script_path, action, params_json_str])
        
    print(script_result)


if __name__ == "__main__":
    main()
