
import sys
import json
import re

def parse_intent(text):
    text = text.lower()
    
    # Media Controls
    if re.search(r'\b(play|pause|resume)\b', text):
        return {"category": "media", "action": "play_pause", "params": {}}
    if re.search(r'\b(next track|next song)\b', text):
        return {"category": "media", "action": "next", "params": {}}
    if re.search(r'\b(previous track|previous song)\b', text):
        return {"category": "media", "action": "previous", "params": {}}
    if re.search(r'\b(volume up|increase volume)\b', text):
        return {"category": "media", "action": "volume_up", "params": {}}
    if re.search(r'\b(volume down|decrease volume)\b', text):
        return {"category": "media", "action": "volume_down", "params": {}}
    if re.search(r'\b(mute|unmute)\b', text):
        return {"category": "media", "action": "mute", "params": {}}

    # Vision Controls
    if re.search(r'\b(screenshot|capture screen)\b', text):
        return {"category": "vision", "action": "capture_screenshot", "params": {}}
    if re.search(r'\b(screen size|resolution)\b', text):
        return {"category": "vision", "action": "get_screen_size", "params": {}}

    # Desktop Controls
    type_match = re.search(r'\btype\b\s*(out|this|:)?\s*["\']?(.*?)["\']?$', text)
    if type_match and type_match.group(2):
        return {"category": "desktop", "action": "type_text", "params": {"text": type_match.group(2).strip()}}
        
    youtube_match = re.search(r'\b(search|play)\b.*on youtube for\s*["\']?(.*?)["\']?$', text)
    if youtube_match and youtube_match.group(2):
        return {"category": "desktop", "action": "search_youtube", "params": {"query": youtube_match.group(2).strip()}}
        
    # Default/Fallback
    return {"category": "unknown", "action": "none", "params": {"original_text": text}}

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No input text provided."}))
        sys.exit(1)
        
    input_text = sys.argv[1]
    intent = parse_intent(input_text)
    print(json.dumps(intent))

if __name__ == "__main__":
    main()
