import asyncio
from engine.config import settings
from engine.llm.processor import clean_dictation, transform_edit
from engine.speech.sarvam import resolve_language_code

async def test_all():
    print("=== Testing Cuboidal V1 Backend ===")
    print(f"SARVAM_API_KEY configured: {bool(settings.SARVAM_API_KEY)}")
    print(f"GROQ_API_KEY configured: {bool(settings.GROQ_API_KEY)}")
    
    # 1. Test Dictation Polishing (Groq Qwen)
    print("\n--- Test 1: Dictation Polishing (Filler Removal & Punctuation) ---")
    raw_sample = "umm basically main office 10 baje aaunga uh yeah"
    print(f"Raw Input: '{raw_sample}'")
    polished = await clean_dictation(raw_sample)
    print(f"Polished Output: '{polished}'")

    # 2. Test Edit Layer Transformation
    print("\n--- Test 2: Edit Layer (Tone Transformation) ---")
    selected_sample = "hey bro send me the report asap i need it right now"
    instruction = "make it polite and professional email style"
    print(f"Selected Text: '{selected_sample}'")
    print(f"Instruction: '{instruction}'")
    edited = await transform_edit(selected_sample, instruction)
    print(f"Transformed Output: '{edited}'")

    # 3. Test Language Code Resolution
    print("\n--- Test 3: Language Code Resolution ---")
    print(f"'marathi' -> '{resolve_language_code('marathi')}'")
    print(f"'hindi' -> '{resolve_language_code('hindi')}'")
    print(f"'gujarati' -> '{resolve_language_code('gujarati')}'")

    print("\n=== Backend Test Complete! ===")

if __name__ == "__main__":
    asyncio.run(test_all())
