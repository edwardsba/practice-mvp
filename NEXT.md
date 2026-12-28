Status: READY
Round: Inbox check
Branch: test/inbox-check
Report: docs/cursor-reports/inbox-check.md

# Inbox check

This is a test of the handover, not a build. It should take a minute or two.

1. Note the time now. Run `git fetch origin`.
2. Create the branch `test/inbox-check` from commit `8178125aadfc4b5e02060ed7fc9981853a257e69`.
3. Add one file, `docs/cursor-reports/inbox-check.md`, containing only:
   - the time you started and the time you are about to push, both in UTC
   - the commit on `cursor-inbox` that you read this from
   - the model you are running as, if you can tell
   - anything in these instructions or your setup that got in the way
4. Commit that one file and push it to `test/inbox-check`. Then finish.

Change no other file. Don't install packages or run the tests. Don't open a pull request. Don't touch `main`, `cursor-inbox` or `test/da2-date-picker`. No migrations and no database access.
