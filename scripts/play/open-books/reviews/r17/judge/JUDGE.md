# 17차 Claude judging guide (common to all chunks)

Input: `chunk-NN.json`, which holds 10 books. Each page has a `text` (the page text) and an `image` (an absolute png path — open it with the Read tool).
**Open every page image of every book yourself before you judge.** Do not judge from the text alone.

Write `chunk-NN.claude.json` as one JSON file (UTF-8):
```
{ "chunk": "NN", "model": "<the model id you actually are, e.g. claude-opus-5-5>", "actor": "claude-r17-cNN", "at": "2026-12-24T13:00:00.000Z",
  "items": [ {
    "bookId": "...", "pagesSha": "<copy the input value exactly>", "pages_seen": <number of page images you actually opened>,
    "title_pages": [<illustration numbers of title, credit or copyright pages with no story — e.g. [0] or [0, 12]; [] if none>],
    "text_picture": { "verdict": "pass" | "fail", "note": "<one or two Korean sentences — the basis; for a fail, the page number and the mismatch>" },
    "question": { "prompt_ko": "<one Korean question a child answers by choosing a picture>", "choices": [<illustration numbers, 2–3>], "answer": <position of the answer inside choices>,
                  "evidence": { "illustration": <= choices[answer]>, "basis": "text" | "picture", "quote": "<if basis is text, the English phrase from that page>" } },
    "usage": { "verdict": "suitable" | "unsuitable", "kind": "read", "mode": "together" | "together_to_alone", "bands": [...], "note": "<Korean basis>" },
    "premeet": [ { "word": "<each word in bundle.premeetWords>", "point_illustration": <number of a page where the word's referent is clearly visible, or null> } ],
    "names": { "final": ["<names in the page text, as written there>"], "note": "<reason for any addition or removal relative to nameCandidates/bundle.names>" }
  } ] }
```

Criteria:
- **text_picture**: Does each story page's picture match its text — the character, object and action in the text are visible in the picture, with no contradiction? Exclude title_pages. If the picture is missing or broken, or it clearly contradicts the text, the verdict is fail.
- **question**: A content question that checks the child's understanding of the story. The child answers by choosing one picture from 2–3 of the book's own pages.
  - The answer must be decided by that page's text or picture. The wrong choices must clearly not be the answer.
  - Use only story pages, never title_pages. Do not make a question that a single word in the picture gives away.
  - The Korean must be natural, with a question mark at the end. For example: 「아이가 잃어버린 공을 찾은 그림은 어느 것인가요?」.
- **usage**: Does the book suit a 1st–4th grader in Korea learning English to read with "들으며 읽기" (listening to the narration while reading)?
  - Look at content, length and difficulty. Mark unsuitable only for violence, fear, death, religious proselytizing, adult themes, or a book that is far too long.
  - bands:
    - `island` 4 → "3-4"; `island` 5 or 6 → "5-6".
    - If `adds` contains "ra_sea", also add "open".
    - Do not change this rule. Note any disagreement in the note.
  - mode: "together" by default. Use "together_to_alone" for short, repetitive books.
- **premeet**: For each word, the first story page where it is clearly visible. If it is an abstract or function word, or not visible in the picture, use null.
- **names**: Names in the page text by contract §33 — people, animals or places given proper names that are not dictionary words.
  - `nameCandidates` comes from the automatic list, so drop non-names (e.g. the first word of a sentence) and add names that are missing.

Rules:
- Do not write anything else — no DB, no other files, no commits.
- Do not call Codex or any other model.
- If you cannot fill in an item, explain why in the note and set verdict to fail or unsuitable. Never fill in a guess as if it were known.
- Final report (Korean, 3 lines): counts of pass/fail and suitable/unsuitable, and the books with problems.
