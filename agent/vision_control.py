
import sys
import json
import pyautogui
from datetime import datetime
import os

def get_screen_size(params):
    """Gets the screen resolution."""
    width, height = pyautogui.size()
    return json.dumps({"width": width, "height": height})

def capture_screenshot(params):
    """Captures a screenshot and saves it."""
    # Ensure a directory exists to save screenshots
    save_dir = params.get('path', 'screenshots')
    if not os.path.exists(save_dir):
        os.makedirs(save_dir)

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"screenshot_{timestamp}.png"
    filepath = os.path.join(save_dir, filename)
    
    try:
        screenshot = pyautogui.screenshot()
        screenshot.save(filepath)
        return f"Screenshot saved to {filepath}"
    except Exception as e:
        return f"Error capturing screenshot: {e}"

def main():
    """Main function to parse command-line arguments and execute the action."""
    if len(sys.argv) < 2:
        print("Usage: python vision_control.py <action> '<params_json>'")
        sys.exit(1)

    action = sys.argv[1]
    try:
        # Params might not always be provided, so default to an empty dict
        params = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}
    except json.JSONDecodeError:
        print("Error: Invalid JSON parameters.")
        sys.exit(1)

    actions = {
        'get_screen_size': get_screen_size,
        'capture_screenshot': capture_screenshot,
    }

    if action in actions:
        try:
            result = actions[action](params)
            print(result)
        except Exception as e:
            print(f"Error executing action '{action}': {e}")
            sys.exit(1)
    else:
        print(f"Error: Unknown action '{action}'")
        sys.exit(1)

if __name__ == "__main__":
    main()
