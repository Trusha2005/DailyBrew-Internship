# GitHub preparation

**Name** `DailyBrew-Internship`  
**Description** AI-powered coffee assistant with token-efficient knowledge retrieval and a full-stack customer support dashboard.  
**Topics** `react`, `fastapi`, `python`, `sqlite`, `groq`, `ai-chatbot`, `information-retrieval`, `customer-support`, `internship-assignment`

The working folder did not have a Git repository at the Task 16 check. There was no branch, remote, tracked list, staged list, or history to inspect. A temporary Git directory listed 221 prospective files. The credential-pattern scan examined 212 text files and reported no matches. That scan does not verify prior Git history or replace a review of the files before publication. The CSV seeds, database initialization code, and evaluation evidence are intended to be shared. The SQLite operational database, dotenv variants, dependencies, and build output are excluded.

## Local preparation

If there is an existing checkout elsewhere, use it and inspect its branch and remote before copying these changes over. If this folder is the intended new repository, initialize it once from the project root.

```powershell
git rev-parse --show-toplevel
git init -b main
git status --short --branch --ignored
git check-ignore -- .env frontend/.env.local part-c-order-tracking/data/dailybrew.db
git add --dry-run -- .gitignore .env.example README.md AGENTS.md AI_NOTES.md requirements.txt backend frontend part-b-brew-buddy part-c-order-tracking docs ai-logs
```

Review the candidate files, the redacted transcripts, and the screenshot gallery. Review any existing Git history separately if you use an older checkout. An earlier Part B audit recorded an exposed key. Confirm it was revoked before sharing any older history or transcripts.

## After explicit approval

Create an empty GitHub repository with the intended visibility and reviewer access. Check the remote before adding it. Keep an existing remote and reconcile any existing history before a push.

```powershell
git remote -v
git branch --show-current
git add -- .gitignore .env.example README.md AGENTS.md AI_NOTES.md requirements.txt backend frontend part-b-brew-buddy part-c-order-tracking docs ai-logs
git diff --cached --name-only
git diff --cached --check
git commit -m "Prepare Daily Brew internship assignment"
# Add origin only if Git reports that no origin already exists.
git remote add origin 'https://github.com/YOUR-ACCOUNT/DailyBrew-Internship.git'
git push -u origin main
```

For an existing branch other than `main`, use the actual intended branch name. After pushing, confirm a reviewer can open the README, screenshots, evaluation evidence, and AI logs through the shared repository URL.
