import asyncio
import sys
import os

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from engine.llm.processor import clean_dictation

test_cases = [
    ("Test 1A", "Send the draft immediately"),
    ("Test 1B", "Meet me at office by 8"),
    ("Test 2A", "Aaj we have to do a lot of work aur kal subah client demo hai so please be prepared"),
    ("Test 2B", "Kal ki meeting reschedule kar do to Friday because I am travelling"),
    ("Test 3A", "Send the quarterly invoice to Rahul umm actually you know what send it to Sneha and remind her about the audit"),
    ("Test 3B", "Let's connect at 4 pm umm yeah or let's make it 5:30 pm"),
    ("Test 4A", "We need four things for the release frontend tests backend migration sentry integration and user documentation"),
    ("Test 6A", "Whats the capital of Australia"),
    ("Native Hindi", "कृपया मुझे कल सुबह की रिपोर्ट भेज दीजिए"),
    ("Native Tamil", "நாளை காலை அலுவலகத்தில் சந்திப்போம்"),
    ("Native Bengali", "কাল সকালে অফিসে দেখা হবে"),
]

async def run_all():
    print("=== RUNNING WISPR BOUNDED EDIT OPERATOR TESTS ===")
    for name, prompt in test_cases:
        res = await clean_dictation(prompt)
        print(f"[{name}]")
        print(f"IN : {prompt}")
        print(f"OUT: {res}")
        print("-" * 50)

if __name__ == "__main__":
    asyncio.run(run_all())
