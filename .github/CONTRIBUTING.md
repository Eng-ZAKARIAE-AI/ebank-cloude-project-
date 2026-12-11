# Team Git & Deployment Workflow

1. **Branch from updated `main`:** Always run `git checkout main && git pull origin main`, then create `feature/<task-name>` or `fix/<bug-name>`.
2. **Open a Pull Request:** Push your commits to your branch and open a PR targeting `main` (direct pushes to `main` are blocked by `protect-main`).
3. **Pass CI (`validate`):** Wait for the `validate` status check to turn green and fix any test or Docker build errors on your branch.
4. **Scrum Master Review & Auto-Deploy:** Request a review from `@Eng-ZAKARIAE-AI`. Once approved and merged into `main`, GitHub Actions automatically deploys to Azure (`rg-ebank-francecentral`).