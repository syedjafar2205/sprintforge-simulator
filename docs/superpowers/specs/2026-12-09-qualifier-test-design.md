# Qualifier Test — Indian IT MNC Placement Mock Series Design

**Date:** 2026-12-09
**Route:** `/qualifier` (standalone route linked in `AppShell` sidebar under **More Company Tools**)

## Goal
Give college students a realistic timed **Qualifier Test** matching Indian IT MNC placement rounds: **10 full mock tests × 30 MCQs each (300 total unique questions)**, with **15 Aptitude & Reasoning MCQs** + **15 Coding & CS Fundamentals MCQs** per mock test.

## Architecture & Key Rules
1. **10 Company-Pattern Mock Tests (300 Questions Total):**
   - Mock 1: **All-MNC Foundation Qualifier** (*FREE* for 5-Day Starter & Pro)
   - Mock 2: **TCS NQT Pattern Qualifier** (Pro)
   - Mock 3: **Infosys & InfyTQ Pattern Qualifier** (Pro)
   - Mock 4: **Wipro NLTH Pattern Qualifier** (Pro)
   - Mock 5: **Accenture Cognitive & Tech Qualifier** (Pro)
   - Mock 6: **Cognizant GenC & GenC Next Qualifier** (Pro)
   - Mock 7: **Capgemini Pseudo-Code & Tech Qualifier** (Pro)
   - Mock 8: **Zoho & Product Logic Qualifier** (Pro)
   - Mock 9: **Full-Length Campus Mega Mock #1** (Pro)
   - Mock 10: **Full-Length Final Placement Qualifier #2** (Pro)

2. **Exact Section Structure Per Test:**
   - Questions 1–15: `aptitude` (Quantitative, Percentages, Profit & Loss, Ratio/Mixture, Time & Work, Time-Speed-Distance, Permutations/Combinations/Probability, Number Series/Blood Relations/Syllogisms, Data Interpretation).
   - Questions 16–30: `coding` (C/Java/Python Code Output & Debugging, Pseudo-Code tracing, DSA Complexity/Trees/Recursion/DP, SQL Queries & Normalization, OOPS, OS/DBMS/Computer Networks).

3. **Real Exam Experience:**
   - **45-minute countdown timer** (auto-submits if timer reaches `00:00`).
   - **Question Palette (1–30)** split into Section A (1–15 Aptitude) and Section B (16–30 Coding & CS) with Unanswered / Answered / Marked-for-Review / Current states.
   - Zero spoilers/hints during exam.
   - **Instant Scorecard & Review After Submit:** Overall score (`X/30`), Aptitude (`A/15`), Coding (`C/15`), Qualifying Cutoff (`>= 20/30 Qualified`), filterable review mode (`All | Wrong | Aptitude | Coding`) with step-by-step math/code explanations.
   - **Persistence:** Saved inside `StudentToolWorkspace.qualifierAttempts` via `/api/tools/state` (+ `localStorage` fallback).
