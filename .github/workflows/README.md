# GitHub Actions Workflows

This directory contains GitHub Actions workflows for automating tasks in the project.

## Hourly Trigger Workflow

The `hourly-trigger.yml` workflow is configured to:

- Run every hour at the 0th minute using a cron schedule
- Send an HTTP POST request to the Firebase Cloud Function `postOnSchedule`
- Trigger the function that handles posting to social media accounts based on the schedule

### Manual Triggering

You can also manually trigger this workflow from the GitHub Actions tab in the repository.

### Troubleshooting

If the workflow fails, check the following:

1. Ensure the Firebase Function is deployed and accessible
2. Verify that the function URL is correct (region and project ID)
3. Check if the function has appropriate CORS settings to accept the request
4. Review the workflow logs for any error messages

### Modifying the Schedule

To change how often the workflow runs, modify the cron schedule in the workflow file:

```yaml
schedule:
  - cron: "0 * * * *" # Current: Every hour at minute 0
```

Cron syntax: `minute hour day-of-month month day-of-week`

Examples:

- `0 */2 * * *`: Every 2 hours
- `0 */6 * * *`: Every 6 hours
- `0 12 * * *`: Once a day at 12:00 UTC
