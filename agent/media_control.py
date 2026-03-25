
import sys
import pyautogui

# A dictionary mapping actions to pyautogui media keys
ACTION_MAP = {
    'play_pause': 'playpause',
    'next': 'nexttrack',
    'previous': 'prevtrack',
    'volume_up': 'volumeup',
    'volume_down': 'volumedown',
    'mute': 'volumemute'
}

def control_media(action):
    """
    Executes a media control action by simulating a key press.
    """
    if action in ACTION_MAP:
        key_to_press = ACTION_MAP[action]
        try:
            pyautogui.press(key_to_press)
            return f"Successfully executed action: {action}"
        except Exception as e:
            return f"Error pressing key for action '{action}': {e}"
    else:
        return f"Error: Unknown media action '{action}'"

def main():
    """
    Main function to parse command-line arguments and execute the action.
    """
    if len(sys.argv) != 2:
        print("Usage: python media_control.py <action>")
        sys.exit(1)

    action = sys.argv[1]
    
    # List of allowed actions
    allowed_actions = list(ACTION_MAP.keys())
    if action not in allowed_actions:
        print(f"Error: Invalid action '{action}'. Allowed actions are: {', '.join(allowed_actions)}")
        sys.exit(1)
        
    result = control_media(action)
    print(result)

if __name__ == "__main__":
    main()
