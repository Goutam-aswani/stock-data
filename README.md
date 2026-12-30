# Tally Stock Dashboard

A static GitHub Pages dashboard for inventory exported from Tally.

## Public dashboard files

- `index.html`
- `styles.css`
- `app.js`
- `config.js`

## Workspace design skills

Reusable coding instructions are available in `.github/skills`:

- `frontend-design`: visual direction, interface hierarchy, accessibility, and responsive polish.
- `brainstorming`: planning, wireframes, requirements clarification, and implementation planning.
- `react-best-practices`: React and Next.js performance review guidance for future components.

## Apps Script

Open the Google Apps Script attached to the dashboard spreadsheet and replace its
`Code.gs` contents with `apps-script/Code.js`.

Then:

1. Add a Script Property named `SYNC_SECRET` with a new random token.
2. Deploy as a web app.
3. Set **Execute as** to your account.
4. Set **Who has access** to Anyone.
5. Copy the `/exec` URL into `config.js`.
6. Set the same token in the local Python environment as
   `TALLY_DASHBOARD_TOKEN`.

The existing sync endpoint should be replaced after rotating the old token.

## Local environment variables

Run PowerShell once:

```powershell
setx TALLY_DASHBOARD_WEBHOOK "https://script.google.com/macros/s/YOUR_NEW_DEPLOYMENT_ID/exec"
setx TALLY_DASHBOARD_TOKEN "your-new-random-token"
```

Restart the Windows Task Scheduler runner after setting the variables.
