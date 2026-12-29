# Dawnstitch

**A private daily planner and habit tracker for Android.** Plan time, track routines and review your progress in airplane mode. Every feature is free. No account, subscription, advertising or analytics service.

[Android builds](https://github.com/Anuragmaurya-code/Dawnstitch/actions/workflows/android.yml) · [Privacy](docs/PRIVACY.md) · [Report an issue](https://github.com/Anuragmaurya-code/Dawnstitch/issues) · [Contribute](CONTRIBUTING.md)

<p align="center"><img src="docs/home.png" width="31%" alt="Habits and daily progress"> <img src="docs/consecutive.png" width="31%" alt="Day plan and checklist"> <img src="docs/task.png" width="31%" alt="Task timeline"></p>

## Try the preview

[Download Dawnstitch 0.6.0 for Android](https://github.com/Anuragmaurya-code/Dawnstitch/releases/download/v0.6.0-preview/Dawnstitch-0.6.0-preview.apk) · [Release notes and checksum](https://github.com/Anuragmaurya-code/Dawnstitch/releases/tag/v0.6.0-preview)

**Moving from 0.5.0 or earlier** — In the old app, go to Settings → Export backup (.json). Confirm the file exists outside the app before uninstalling. Install the new APK, then use the backup button in the header → Restore backup. Re-add widgets from your launcher. Re-enable device lock and select custom sounds on this phone.

Android 9 or later with a current Android System WebView. This is a development preview. Back up locally before updating or uninstalling. Each automatic build uses a temporary development signing key. A different build may require uninstalling the previous copy first. Uninstalling deletes app data.

1. From **Habits**, use **+** to build or quit a habit, measure a target or set a weekly goal. Use **Tasks** for checklists and **Plan** for time blocks and notes.
2. Tap a checkmark to log today. Tap a coloured square in **Tick** or a day in **Weekly** to log or undo an earlier date. An entry before the start date leaves the scheduled start intact. For a measurable goal, **+** adds your chosen amount. The pencil lets you correct the total.
3. Tap a habit name to edit history, journal or mark a rest day. Use **Settings → Manage and reorder habits** to find routines outside today's schedule.
4. Open **Plan** to fill a gap, copy tasks to multiple dates, share the day or import a local calendar file.
5. In **Tasks → Timeline**, use the circle beside an earlier task to complete it. Tap **Completed** under its date to reopen it. Use the date in the header to jump to an older day.
6. Use **Settings → Export backup** to save a JSON copy. CSV exports are for analysis. Restore uses JSON and replaces current data after confirmation.

## Plan a week or a year

Open **Tasks → Planner**. Use the horizontal list tabs to switch projects and **+ New list** to create one. The period menu starts on **Day**. The three-dot menu contains sorting, starred tasks, history and import.

- **Day** shows tasks scheduled for the selected date and undated inbox tasks. Choose **Across all dates** to review a list across plans.
- **Week**, **Month**, **Quarter** and **Year** are separate reference lists. Use the arrows to move between periods. Tap **+** and choose any date inside the period. To put a reference task on your calendar, open it and select **Schedule**. This moves the task and keeps its details.
- **Tasks → Pending** shows unfinished occurrences across all lists, including overdue, undated, reference and upcoming tasks. Repeating tasks show unresolved history and their next open date. Tap the red overdue count in Plan or the agenda widget to open Pending.
- **Settings → Pin unfinished weekly plans every day** keeps a quiet ongoing notification for the current week's reference tasks. Allow notifications. It refreshes on changes and day rollover, opens the weekly plan and clears when the list is finished. Older unfinished tasks remain in Pending.
- Use **More options** for repeat schedules, reminders, a colour wheel and subtasks.
- Tap a task title in Plan, Tasks or a widget for details. Tap its circle to complete it. Open Completed to undo. **Won’t do** skips one occurrence and keeps it separate from completed work. Reopen it from Planner.
- Use **Reschedule** on an occurrence to move it to another day. Editing the main recurring item changes its series.
- Choose a colour from the circular picker or enter RGB or HEX. An AMOLED theme is available in Settings.

<p align="center"><img src="docs/planner.png" width="31%" alt="Weekly reference plan"> <img src="docs/wheel.png" width="31%" alt="Circular colour picker"> <img src="docs/Dashboard.png" width="31%" alt="Daily dashboard widget"></p>

### Daily dashboard

Add **Dawnstitch · Daily dashboard** to your home screen. Tap the date to choose the task list, show or hide sections and move sections up. Each instance has its own settings. A task list filter applies to tasks. Habits remain visible across lists.

- Red rows are undated or overdue. They remain open until completed or skipped. Reference items stay separate.
- The top fraction counts today's tasks and habits plus undated tasks. Habit bars show weekly check-ins or today's measured progress.
- Tap a circle to check in or the title to view details. Tap **Completed** to expand finished items for this week. Use **+** to add a task.

### Bring your data over

1. Export a Dawnstitch JSON backup and keep it outside the app. For Google exports, extract your Calendar and Tasks files from the archive on your device.
2. Open **Settings → Import Calendar or Tasks**. Choose a Calendar ICS file or a Tasks JSON export. **Restore backup** is only for replacing the entire Dawnstitch database with a Dawnstitch backup.
3. Check the preview, counts and warnings. Import one file at a time. Compare a recurring event, a completed task, a description and your next reminder with the originals. Keep the source until you have checked the migration.

The importer reads VEVENT, VTODO and task-list JSON. Calendar events become tasks. It keeps descriptions, links and locations supplied in ICS, and preserves task notes and completion data when available. Child tasks are also listed as parent checklist entries. The checklist and separate child records can be changed independently. Re-importing a known ID skips it. This is a one-time copy with no Google sign-in or ongoing sync.

Basic daily, weekly, monthly and yearly repeats, weekly weekday groups, exclusions and same-day relative alarms are supported. Complex recurrence rules can be skipped. Multi-day events use their first day. Time-zone conversions use the local time at the start of a series. Review daylight-saving changes, monthly end dates, reminder offsets and any export-specific fields. Each file and the resulting local database must fit within 16 MiB.

### Set up persistent alarms

1. In Settings, allow reminders, check the alarm channel and grant precise alarm access if Android offers it. On HyperOS check Background autostart and app battery restrictions. Check your alarm volume.
2. Open a task or habit, enable Persistent alarm and choose a time. Set a snooze interval from 1 to 1,440 minutes and 0 to 20 automatic retries. Additional alarm-sound times use the same controls.
3. Try a low-stakes reminder with your screen locked. Snooze postpones the alert. Complete logs that occurrence. Dismiss ends this alert without completing the task. App lock hides personal details and disables completion until you unlock the app. Notes have no completion action.
4. Check **Reminder history** for the last 60 actions or posting attempts. A posting record cannot confirm that a sound was heard.

The app schedules alarms with Android and rechecks them after reboot, clock changes and app launches. A ring lasts about one minute. Quiet controls are requested between rings. Recent missed alerts can be recovered within two hours. Permissions, force-stop, power saving and device audio settings can still affect delivery. Keep an independent backup alarm for time-critical reminders.

Optional daily backups are private to this installation. Save preferences to enable them. The most recent save for each day occupies one of seven rotating slots. Disabling backups removes those copies. Uninstalling removes all internal copies, so export a file before switching builds.


### Habit editor

<p align="center"><img src="docs/categories.png" width="40%" alt="Category selector and schedule"> <img src="docs/reminders.png" width="40%" alt="Reminder times and save controls"></p>

Choose a category or type a custom name. Use the arrow beside the field to show or hide suggestions. Pick a reminder time and tap **Add time** for each additional reminder. Saving also includes the last selected time.

### Analytics

<p align="center"><img src="docs/analytics.png" width="320" alt="Analytics with habit switcher, streaks and completion trend"></p>

Tap the chart in the header. Use the arrows to switch habits, or tap the habit name to choose from your list. Compare 7, 30 or 90 days and scroll down for weekday rates, the activity grid and streak history.

### Scrollable agenda

<p align="center"><img src="docs/Scrollable.png" width="200" alt="Scrollable agenda with daily groups, pending tasks and timed blocks"></p>

Long-press your home screen and choose **Widgets → Dawnstitch → Scrollable agenda**. You can also request it from Settings → Home screen widgets. Resize it to two columns and swipe vertically through the next 30 days, including today. Days without entries are omitted. The top date stays on today.

- Tap **+** to create a task or the top date to open today's plan.
- Tap a date heading to see that day. Tap a title for the task or habit details.
- Tap today's circle to complete or undo a task or habit. For measured goals, **+** adds one step. Future rows open for review.
- Tap **pending tasks** to review unfinished task occurrences across all dates. Edit a habit and turn off **Show in calendar widget** to hide only that habit from the agenda.
- Colours follow your Dawnstitch items. All-day entries come first, followed by timed blocks. No account or Google Calendar connection is needed.

### Task list widget

Choose **Dawnstitch → Task list**. Tap the heading to choose a list for this widget. Each copy has its own selection. Use **+** to add to that list. Completed and skipped items leave the widget.

### Check-ins from the launcher

<p align="center"><img src="docs/History160.png" width="44%" alt="Habit history with square cells"></p>
<p align="center"><img src="docs/Habits340.png" width="44%" alt="All habits and weekly check-ins"> <img src="docs/Progress110.png" width="44%" alt="Measured progress with step controls"></p>

Swipe vertically to move between habits. Resize the widget to display more rows at once.

- **All habits** shows scheduled habits. Tap the large circle to check in today or tap one of the seven day tiles to update that date.
- **Habit progress** shows a measured goal. Use plus and minus to change today's amount by your chosen step. Day tiles add one step to that day.
- **Habit card** displays a 21-week activity grid and today's action.

Tap the habit name for details. Enabling device lock hides content and disables launcher check-ins.

## What's inside

| Area | Features |
| --- | --- |
| Habits | Daily and weekday schedules, weekly and monthly repeats, quantities, custom units, categories, colours, emoji, rest days, notes, archive and restore |
| Planner | Date picker, timed blocks, overlap hints, free time, day copying, local .ics import and sharing |
| Tasks | Lists, search, recurrence, overdue items, checklists that complete and reopen the parent |
| Insights | Calendar, activity grid, journal, current and longest streak, streak history, 7/30/90-day trends, weekday and month summaries |
| Reminders | Local alerts, alarm sound channel, daily planning, weekly review, timed task lead time and reboot rescheduling |
| Home screen | Daily dashboard, Scrollable agenda, All habits, Habit progress and Habit card. Use the right-hand button to log progress. Tap the page counter to cycle. On a compact card, tap the name to cycle. Habit progress requires a measured goal. |
| Preferences | AMOLED, midnight, forest, paper and system themes, accent colours, typefaces, first weekday, start tab, haptics, confetti and local audio |
| Privacy | Device credential gate, app-private storage, offline backups, no Internet permission |

### How progress works

A missed scheduled day breaks a daily streak, including gaps between backfilled check-ins before the original start date. Today stays open until midnight. Rest days and unscheduled days are excluded. A weekly goal counts distinct completed days, and its streak counts weeks. Changing the schedule, week start or target recalculates statistics from the stored logs.

### Preview limits

- Navigation and dates support English, Hindi, German and Spanish. The other copy is English. Fonts and emoji depend on the device.
- Reminders use Android notification channels. Allow notifications and, if needed, precise alarm scheduling. Battery restrictions and Doze can delay alerts. Alarm sounds are notifications with an alarm channel.
- Settings, logs and routines are saved as a local JSON snapshot with a 16 MiB safety limit. Backups are unencrypted. Audio file access and device lock stay on the original device.
- Physical-device checks, accessibility testing, manufacturer-specific reminder reliability and stable signing remain release work. See the [test checklist](docs/TESTING.md).

## Build from source

On Linux, use JDK 17, Android SDK Platform 35, Build Tools 35.0.0, zip and Node.js 20 or later. Set ANDROID_HOME to the SDK directory. Install the SDK packages once. The app build then works offline.

```sh
"$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" "platforms;android-35" "build-tools;35.0.0"
node --test tests/*.test.js
bash build.sh
"$ANDROID_HOME/platform-tools/adb" install -r out/Dawnstitch.apk
```

The script runs AAPT2, javac, D8, zipalign and apksigner directly. By default it creates a local development keystore in the ignored out directory. For a distribution build use a private single-key keystore with matching store and key passwords. Set SIGNING_STORE to its path and supply STORE_PASSWORD through a protected environment. Never commit either.

For browser interaction tests, install Python Playwright and Google Chrome and run `python tests/ui.py`. The Java shell supplies notifications, widgets, app lock, file selection and persistent storage. The bundled HTML, CSS and JavaScript render in a network-blocked WebView. The browser test harness uses localStorage as a substitute for the Android bridge.

## License

[GNU General Public License v3.0 only](LICENSE).
