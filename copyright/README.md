# Copyright registration — AIBHA (computer software)

Material for registering AIBHA's source code as a **literary work (computer software)** with the
Copyright Office, India, under section 45 of the Copyright Act, 1957 and rule 70 of the Copyright Rules, 2013.

Everything marked **[FILL]** needs your details; everything marked **[DECIDE]** is a choice to confirm,
ideally with your project guide or the college's IPR cell.

## What's in this folder

| File | What it is | Where it goes |
|---|---|---|
| [application_draft.md](application_draft.md) | Draft answers for Form XIV, the Statement of Particulars and the Statement of Further Particulars | Typed into the e-filing form |
| [AIBHA_source_code_first_last_10_pages.pdf](AIBHA_source_code_first_last_10_pages.pdf) | First 10 and last 10 pages of the source listing (rule 70(5)) | Uploaded as the copy of the work |
| [AIBHA_source_code_full.pdf](AIBHA_source_code_full.pdf) | Full 88-page listing the extract is cut from (95 files, 6,678 lines) | Keep as your record; may be filed instead (the rule sets a minimum) |
| [software_description.md](software_description.md) | What the software is and does, and what is original | Supporting document / remarks; useful if the examiner asks |
| [noc_templates.md](noc_templates.md) | No-objection letters: from co-authors, and from the institute | Only if needed (see step 2) |
| [build_source_listing.py](build_source_listing.py) | Rebuilds both PDFs from the current code | Rerun if the code changes before filing |

## Official requirements (checked on the Copyright Office / IP India sites, 12 Dec 2026)

- **Form:** Form XIV, with the Statement of Particulars and the Statement of Further Particulars (rule 70(1)).
- **One work per application** (rule 70(2)): the whole AIBHA system is filed as one computer programme.
- **Source code:** "at least first 10 and last 10 pages of source code, or the entire source code if less than
  20 pages, with no blocked out or redacted portions" (rule 70(5)).
- **Fee:** Rs. 500 per work for a literary work, which includes software (Second Schedule, item 9(a)), payable
  online to "Registrar of Copyrights, New Delhi". The Rs. 2,000 rate is for works used in relation to goods or
  services (item 9(b)); it should not apply here, but pay whatever the portal shows.
- **Signature:** the application is signed by the applicant only — an author or an owner of rights. If the
  applicant is not the author, an original no-objection certificate from the author is required (rule 70(3)).
- **Unpublished works** need two copies of the work (rule 70(4)).
- **Notice to interested parties:** copies of the application go by registered post to anyone with an interest
  in the copyright (rule 70(9)), then a 30-day window for objections (rule 70(10)).

## Steps

1. **Settle who the authors are. [DECIDE]** Copyright belongs to whoever wrote the code. The paper names one
   author, but most commits in the repository are under the name "Aditya". List every person who wrote part of
   AIBHA as an author in [application_draft.md](application_draft.md), and nobody who didn't.
2. **Check the institute's IPR policy. [DECIDE]** Final-year projects are sometimes owned or co-owned by the
   college under its IPR policy. Ask the project guide or IPR cell at Ramrao Adik Institute of Technology:
   - if the college claims no rights: the authors apply; ask for a short no-objection letter anyway
     ([noc_templates.md](noc_templates.md), template B) — it heads off a later dispute;
   - if the college owns or co-owns it: the college applies (or co-applies) and the authors sign NOCs.
3. **Choose one applicant.** Usually the first author, with NOCs (template A) from the other authors.
4. **Rebuild the source PDFs** if the code has changed since commit `d56dd47`:
   `docker run --rm -v "$PWD":/repo -w /repo -e VERSION=$(git rev-parse --short HEAD) aibha-backend:latest python copyright/build_source_listing.py`
5. **Register and file** on the Copyright Office e-filing portal (copyright.gov.in → e-Filing), fill Form XIV
   from the draft, upload the source extract and any NOCs, pay Rs. 500.
6. **Send notices** (rule 70(9)) to anyone listed as an interested party, by registered post, and keep the receipts.
7. **Track the diary number** the portal issues. After the 30-day objection window the application is examined;
   answer any discrepancy letter through the portal.

## Not covered by this registration

- **Open-source libraries** (FastAPI, React, LightGBM, pandas, Prophet, etc.) belong to their own authors and are
  not part of the deposited code; only the project's own files in `backend/app` and `frontend/src` are listed.
- **The training dataset** (Taiwanese Bankruptcy Prediction, UCI ML Repository 572) and the FRED retail series are
  third-party data; the trained model files are not deposited.
- **The research paper** is a separate literary work; register it separately if you want, after checking the
  publisher's copyright terms.
- **The name and logo** are trade marks, not copyright; that is a separate trade mark application.

This is preparation material, not legal advice. For anything contested (ownership with the college, several
authors) a registered copyright agent or the institute's IPR cell should review it before filing.

Sources: [Copyright Rules 2013, chapter XIII (rule 70)](https://copyright.gov.in/Copyright_Rules_2013/chapter_xiii.html) ·
[Second Schedule (fees)](https://copyright.gov.in/Copyright_Rules_2013/second_schedule.html) ·
[IP India forms and fees](https://ipindia.gov.in/forms-official-fees) ·
[Form XIV](https://www.copyright.gov.in/Copyright_Rules_2013/formxiv.html) ·
[Statement of Particulars](https://copyright.gov.in/Copyright_Rules_2013/statement_of_particulars1.html) ·
[Statement of Further Particulars](https://copyright.gov.in/Copyright_Rules_2013/statement_of_further_particulars.html)
