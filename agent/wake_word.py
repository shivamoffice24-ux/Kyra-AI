
import speech_recognition as sr
import subprocess
import pyttsx3
import os
import sys
import time

# --- CONFIGURATION ---
WAKE_WORD = "hey mikasa"
ACTION_ROUTER_SCRIPT = "action_router.py"
PYTHON_EXECUTABLE = sys.executable # Or "python" depending on your system

# --- INITIALIZATION ---
try:
    engine = pyttsx3.init()
except Exception as e:
    print(f"Error initializing TTS engine: {e}")
    print("Please ensure you have a TTS engine like eSpeak, SAPI5, or NSSpeechSynthesizer installed.")
    sys.exit(1)

recognizer = sr.Recognizer()
microphone = sr.Microphone()

# Adjust recognizer sensitivity
recognizer.energy_threshold = 4000
recognizer.dynamic_energy_threshold = True

def speak(text):
    """Converts text to speech."""
    print(f"Mikasa says: {text}")
    try:
        engine.say(text)
        engine.runAndWait()
    except Exception as e:
        print(f"Error during speech: {e}")

def listen_for_command():
    """Listens for a single command after the wake word is detected."""
    with microphone as source:
        recognizer.adjust_for_ambient_noise(source, duration=0.5)
        print("Listening for command...")
        try:
            audio = recognizer.listen(source, timeout=5, phrase_time_limit=10)
            command = recognizer.recognize_google(audio)
            print(f"You said: {command}")
            return command.lower()
        except sr.WaitTimeoutError:
            print("Listening timed out.")
            return None
        except sr.UnknownValueError:
            speak("Sorry, I didn't catch that.")
            return None
        except sr.RequestError as e:
            speak("Could not connect to the speech service.")
            print(f"Speech Recognition error; {e}")
            return None

def execute_command(command):
    """Executes the command using the action_router.py script."""
    try:
        agent_dir = os.path.dirname(os.path.abspath(__file__))
        script_path = os.path.join(agent_dir, ACTION_ROUTER_SCRIPT)

        if not os.path.exists(script_path):
            return f"Error: Action router script not found at {script_path}"

        result = subprocess.run(
            [PYTHON_EXECUTABLE, script_path, command],
            capture_output=True, text=True, check=True, encoding='utf-8'
        )
        return result.stdout.strip()
    except subprocess.CalledProcessError as e:
        error_message = e.stderr.strip()
        print(f"Error from action router: {error_message}")
        return f"I encountered an error trying to do that. The agent said: {error_message}"
    except FileNotFoundError:
        return f"Error: '{PYTHON_EXECUTABLE}' not found. Please check your Python installation and PATH."
    except Exception as e:
        return f"An unexpected error occurred: {e}"

def main_loop():
    """The main loop that listens for the wake word."""
    with microphone as source:
        recognizer.adjust_for_ambient_noise(source, duration=1)

    print("Wake word listener started. Say 'Hey Mikasa' to activate.")
    
    while True:
        try:
            with microphone as source:
                audio = recognizer.listen(source)
            
            text = recognizer.recognize_google(audio).lower()
            
            if WAKE_WORD in text:
                print("Wake word detected!")
                speak("Yes?")
                command = listen_for_command()
                if command:
                    response = execute_command(command)
                    if response:
                        speak(response)
                    else:
                        speak("I've processed that for you.")
                # After command attempt, go back to listening for wake word
                print("Returning to wake word listening mode.")

        except sr.UnknownValueError:
            # This is expected when there's silence or unrecognizable noise
            continue
        except sr.RequestError as e:
            print(f"Could not request results from speech service; {e}")
            # Potentially wait before retrying to avoid spamming requests
            time.sleep(5)
        except Exception as e:
            print(f"An unexpected error occurred in the main loop: {e}")


if __name__ == "__main__":
    main_loop()
