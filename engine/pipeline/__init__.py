"""
Cuboidal Decoupled Voice Pipeline Architecture.
Stage 1: cleaner.py (Deterministic Disfluency & Filler Cleaner)
Stage 2: context.py (Targeted Context & Vocabulary Matcher)
Stage 3: processor.py in engine/llm (Specialized Formatting Micro-LLM)
Stage 4: macros.py (Deterministic Macro & Snippet Assembly)
"""
