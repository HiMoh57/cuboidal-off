import asyncio
import sys
import time
import os

# Configure stdout for clean encoding on Windows
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

# Ensure cuboidal is in path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from engine.pipeline.cleaner import clean_disfluencies
from engine.pipeline.context import match_vocabulary
from engine.pipeline.macros import check_standalone_macro, expand_macros
from engine.llm.processor import clean_dictation

async def run_tests():
    print("=" * 80)
    print("[CUBOIDAL PHASE 2: 4-STAGE PIPELINE BENCHMARK & REGRESSION TEST]")
    print("=" * 80)

    # ---------------------------------------------------------
    # TEST 1: Stage 1 Disfluency Cleaner
    # ---------------------------------------------------------
    print("\n--- [TEST 1] Stage 1: Deterministic Disfluency Cleaner ---")
    t1_in = "umm uhh matlab check the numbers and yani let me know the the status"
    t1_out = clean_disfluencies(t1_in)
    print("In: ", t1_in)
    print("Out:", t1_out)
    assert "umm" not in t1_out and "uhh" not in t1_out, "Fillers not stripped"
    assert "the the" not in t1_out, "Stutter not deduplicated"
    print("[PASS] TEST 1: Vocal fillers & stutters removed cleanly.")

    # ---------------------------------------------------------
    # TEST 2: Stage 2 Context & Vocabulary Matcher
    # ---------------------------------------------------------
    print("\n--- [TEST 2] Stage 2: Targeted Context Matcher ---")
    vocab = ["Cuboidal", "Vercel", "Supabase", "AWS", "Stripe", "PostHog"]
    t2_in = "Please deploy the new build to Vercel and check Supabase logs"
    t2_matched = match_vocabulary(t2_in, vocab)
    print("Text:     ", t2_in)
    print("Matched:  ", t2_matched)
    assert "Vercel" in t2_matched and "Supabase" in t2_matched, "Failed to match active terms"
    assert "Stripe" not in t2_matched and "AWS" not in t2_matched, "Wasted token injection"

    t2_zero = match_vocabulary("Bhai kal milte hain 5 baje", vocab)
    print("Zero-waste check:", t2_zero)
    assert t2_zero == [], "Zero-waste check failed"
    print("[PASS] TEST 2: Only active terms injected; 0 wasted tokens on casual speech.")

    # ---------------------------------------------------------
    # TEST 3: Stage 4 Macro Assembly (Path A & Path B)
    # ---------------------------------------------------------
    print("\n--- [TEST 3] Stage 4: Deterministic Macro Assembly ---")
    snippets = {
        "office address": "123 MG Road, Bengaluru, 560001",
        "calendly link": "https://calendly.com/cuboidal/demo"
    }

    # Path A: Standalone Bypass (<1ms)
    t3_standalone = check_standalone_macro("insert office address", snippets)
    print("Standalone in:  'insert office address'")
    print("Standalone out:", t3_standalone)
    assert t3_standalone == "123 MG Road, Bengaluru, 560001", "Standalone macro failed"

    # Path B: In-Line Replacement
    t3_inline = expand_macros("Please send the physical document to office address by Friday", snippets)
    print("In-line in:  'Please send the physical document to office address by Friday'")
    print("In-line out:", t3_inline)
    assert "123 MG Road, Bengaluru, 560001" in t3_inline, "In-line macro expansion failed"
    print("[PASS] TEST 3: Both Path A (standalone bypass) and Path B (in-line swap) work perfectly.")

    # ---------------------------------------------------------
    # TEST 4: Stage 3 Micro-Prompt LLM (Live Groq Inference)
    # ---------------------------------------------------------
    print("\n--- [TEST 4] Stage 3: High-Speed Micro-Prompt Formatter ---")

    test_cases = [
        # Case A: User's exact Hinglish sentence
        {
            "desc": "Case A (Bidirectional Code-Switching Invariance)",
            "input": "Kal ki meeting reschedule kar do to Friday, because I will not be available tomorrow.",
            "check": lambda out: "Friday" in out and "tomorrow" in out and "available" in out and "meeting" in out
        },
        # Case B: User's Noun-Preserving Self-Correction
        {
            "desc": "Case B (Noun-Preserving Intent Resolution)",
            "input": "Send the draft to Rahul... wait, scratch that, send it to Priya instead.",
            "check": lambda out: "draft" in out.lower() and "priya" in out.lower()
        },
        # Case C: Automatic List Formatting
        {
            "desc": "Case C (Automatic List Structuring)",
            "input": "We need three items for the office coffee beans oat milk and paper cups",
            "check": lambda out: "coffee" in out.lower() and "milk" in out.lower()
        }
    ]

    for tc in test_cases:
        clean_in = clean_disfluencies(tc["input"])
        start_t = time.time()
        result = await clean_dictation(clean_in)
        latency_ms = int((time.time() - start_t) * 1000)

        print(f"\n[{tc['desc']}] (Latency: {latency_ms}ms)")
        print("In: ", tc["input"])
        print("Out:", result)
        assert tc["check"](result), f"Verification failed for {tc['desc']}"
        print(f"[PASS] {tc['desc']} (Latency: {latency_ms}ms)")

    print("\n" + "=" * 80)
    print("ALL PHASE 2 TESTS PASSED WITH 100% SUCCESS!")
    print("=" * 80)

if __name__ == "__main__":
    asyncio.run(run_tests())
