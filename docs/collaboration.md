# Saving, syncing and working as a team

[Back to Ascenso](../README.md)

## Saving and syncing

Ascenso saves locally in SQLite. Use **Projects → Download backup** for a portable JSON copy. Restore it as a new project to keep your original intact.

| Platform | Local data folder |
| --- | --- |
| Windows | `%APPDATA%\app.ascenso.editor\` |
| Linux | `~/.local/share/app.ascenso.editor/` by default |

GitHub is optional. Connect through the browser, then choose a separate repository for each translation project. The bundled GitHub CLI manages authentication using your active account. If a system credential store is unavailable, the CLI may store credentials in its local configuration file.

**Private is the default.** A public project exposes the original text, translations, notes, glossary and repository history. Check what you have permission to share before making a project public. Changing it back to private cannot recall downloaded copies. Changing visibility affects the entire repository.

On another computer, connect the same account, enter the repository name, select its visibility and choose **Open GitHub backup**. Auto-sync checks the linked project on open, checks linked projects every five minutes while the editor is available, and syncs on normal exit. You can also use **Sync now**. Independent edits merge automatically. If both computers edited the same field, choose which version to keep.

### Working as a team

[![Team panel with translator names, line counts, review flags and shares of translated lines](screenshots/11-team.png)](screenshots/11-team.png)

*Sample project with two translators. Older translations without a recorded name appear under Unattributed.*

Open **Team** above **Glossary** in the sidebar. Select a translator to see their entries, or select **Unattributed** for older translations without a name. The table shows each person’s line count, entries marked for review and share of translated lines. It groups identical display names together and excludes archived entries. It reflects local project credits, so sync to see recent contributions from teammates.

1. The project owner links a repository and gives teammates write access on GitHub.
2. Each translator sets a **Translator name** under **Team**, **GitHub** or in settings, then signs in with their own account. Without a name, linked projects use the signed-in username.
3. Paste the shared repository URL or `owner/repo`, select its visibility and choose **Open GitHub backup**. Use **Sync now** before starting work and when handing off a batch.

The editor shows the last translator next to each translation. Search by name to find their lines. Notes and review flags keep the existing credit. When two people change the same translation, select the wording and credit together. Names are self-reported, visible in project backups and independent of GitHub commit authorship. Earlier translations remain unattributed until edited. Use 0.9.2 or newer on all devices.

### Translation progress on GitHub

See the [Brazilian Portuguese translation of White Knuckle](https://github.com/victor-singrax/Ascenso-White-Knuckle-pt-BR#readme) for a real example of the progress report Ascenso generates, including category breakdowns and entries flagged for review.

Ascenso writes the introduction and progress labels in the translation’s target language, independently of the editor language. All 26 language presets are supported. Unknown custom languages fall back to English. Custom category names stay as written.

When you link a translation repository, Ascenso adds a progress section to its README with a percentage badge, the project name, target language, overall completion and a table for every active category. The counts match the full catalog, including entries flagged for review. Archived entries are excluded.

Ascenso refreshes the section when it uploads changes. Click **Sync now** to add it to an already linked project or retry a failed README update. Write your own introduction, credits or installation notes outside the `ascenso:progress` markers. Ascenso preserves those edits and skips the README commit when the report is unchanged.

Each repository stores a compressed snapshot at `ascenso.json.gz`. The current compressed size limit is 50 MB (52,428,800 bytes). If offline, save locally and sync before moving to another computer.
