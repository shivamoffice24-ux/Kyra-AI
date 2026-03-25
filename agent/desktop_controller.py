
import sys
import json
import pyautogui
import pywhatkit

def type_text(params):
    text = params.get('text', '')
    pyautogui.write(text, interval=0.05)
    return f"Typed: {text}"

def press_key_combination(params):
    keys = params.get('keys', [])
    if not keys:
        return "Error: No keys provided."
    
    try:
        pyautogui.hotkey(*keys)
        return f"Pressed combination: {' + '.join(keys)}"
    except Exception as e:
        return f"Error pressing combination: {e}"

def move_mouse_to(params):
    x = params.get('x')
    y = params.get('y')
    if x is None or y is None:
        return "Error: X and Y coordinates are required."
    
    pyautogui.moveTo(x, y, duration=0.5)
    return f"Moved mouse to ({x}, {y})"

def click_mouse(params):
    button = params.get('button', 'left')
    clicks = params.get('clicks', 1)
    pyautogui.click(button=button, clicks=clicks)
    return f"Clicked {button} button {clicks} time(s)."

def scroll(params):
    amount = params.get('amount', 0)
    pyautogui.scroll(amount)
    return f"Scrolled by {amount} units."

def search_youtube(params):
    query = params.get('query', '')
    if not query:
        return "Error: No search query provided."
    
    pywhatkit.playonyt(query)
    return f"Playing '{query}' on YouTube."

def main():
    if len(sys.argv) < 3:
        print("Usage: python desktop_controller.py <action> '<params_json>'")
        sys.exit(1)

    action = sys.argv[1]
    
    try:
        params = json.loads(sys.argv[2])
    except json.JSONDecodeError:
        print("Error: Invalid JSON parameters.")
        sys.exit(1)

    actions = {
        'type_text': type_text,
        'press_key_combination': press_key_combination,
        'move_mouse_to': move_mouse_to,
        'click_mouse': click_mouse,
        'scroll': scroll,
        'search_youtube': search_youtube,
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
