# Dawnstitch

**A private daily planner and habit tracker for Android.** Plan time, track routines and review your progress in airplane mode. Every feature is free. No account, subscription, advertising or analytics service.

[Android builds](https://github.com/Anuragmaurya-code/Dawnstitch/actions/workflows/android.yml) · [Privacy](docs/PRIVACY.md) · [Report an issue](https://github.com/Anuragmaurya-code/Dawnstitch/issues) · [Contribute](CONTRIBUTING.md)

<p align="center"><img src="docs/home.png" width="31%" alt="Habits and daily progress"> <img src="docs/consecutive.png" width="31%" alt="Day plan and checklist"> <img src="docs/task.png" width="31%" alt="Task timeline"></p>

## Try the preview

[Download Dawnstitch 0.4.1 for Android](https://github.com/Anuragmaurya-code/Dawnstitch/releases/download/v0.4.1-preview/Dawnstitch-0.4.1-preview.apk) · [Release notes and checksum](https://github.com/Anuragmaurya-code/Dawnstitch/releases/tag/v0.4.1-preview)

**Moving from 0.4.0 or earlier** — In the old app, go to Settings → Export backup (.json). Confirm the file exists outside the app before uninstalling. Install the new APK, then use the backup button in the header → Restore backup. Re-add widgets from your launcher. Re-enable device lock and select custom sounds on this phone.

Android 9 or later with a current Android System WebView. This is a development preview. Back up locally before updating or uninstalling. Each automatic build uses a temporary development signing key. A different build may require uninstalling the previous copy first. Uninstalling deletes app data.

1. From **Habits**, use **+** to build or quit a habit, measure a target or set a weekly goal. Use **Tasks** for checklists and **Plan** for time blocks and notes.
2. Tap a checkmark to log today. Tap a coloured square in **Tick** or a day in **Weekly** to log or undo an earlier date. An entry before the start date leaves the scheduled start intact. For a measurable goal, **+** adds your chosen amount. The pencil lets you correct the total.
3. Tap a habit name to edit history, journal or mark a rest day. Use **Settings → Manage and reorder habits** to find routines outside today's schedule.
4. Open **Plan** to fill a gap, copy tasks to multiple dates, share the day or import a local calendar file.
5. In **Tasks → Timeline**, use the circle beside an earlier task to complete it. Tap **Completed** under its date to reopen it. Use the date in the header to jump to an older day.
6. Use **Settings → Export backup** to save a JSON copy. CSV exports are for analysis. Restore uses JSON and replaces current data after confirmation.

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
- Tap **pending tasks** to review unfinished task occurrences from the previous 30 days.
- Colours follow your Dawnstitch items. All-day entries come first, followed by timed blocks. No account or Google Calendar connection is needed.

### Check-ins from the launcher

<p align="center"><img src="docs/History160.png" width="44%" alt="Habit history with square cells"></p>
<p align="center"><img src="docs/Habits165.png" width="44%" alt="All habits and weekly check-ins"> <img src="docs/Progress110.png" width="44%" alt="Measured progress with step controls"></p>

These Android emulator captures show the full widget panel. Rows share the available height. Long-press and resize to free launcher cells. In very short layouts the widget keeps the check-in control and hides the day strip or chart. Your launcher controls grid sizes and outer margins.

- **All habits** shows scheduled habits. Tap the large circle to check in today or tap one of the seven day tiles to update that date.
- **Habit progress** shows a measured goal. Use plus and minus to change today's amount by your chosen step. Day tiles add one step to that day.
- **Habit card** displays a 21-week activity grid and today's action.

If there is more than one page, tap the page counter. On compact widgets, tap the habit name to cycle. Enabling device lock hides content and disables launcher check-ins.

## What's inside

| Area | Features |
| --- | --- |
| Habits | Daily and weekday schedules, weekly and monthly repeats, quantities, custom units, categories, colours, emoji, rest days, notes, archive and restore |
| Planner | Date picker, timed blocks, overlap hints, free time, day copying, local .ics import and sharing |
| Tasks | Lists, search, recurrence, overdue items, checklists that complete and reopen the parent |
| Insights | Calendar, activity grid, journal, current and longest streak, streak history, 7/30/90-day trends, weekday and month summaries |
| Reminders | Local alerts, alarm sound channel, daily planning, weekly review, timed task lead time and reboot rescheduling |
| Home screen | Scrollable agenda, All habits, Habit progress and Habit card. Use the right-hand button to log progress. Tap the page counter to cycle. On a compact card, tap the name to cycle. Habit progress requires a measured goal. |
| Preferences | Midnight, forest, paper and system themes, accent colours, typefaces, first weekday, start tab, haptics, confetti and local audio |
| Privacy | Device credential gate, app-private storage, offline backups, no Internet permission |

### How progress works

A missed scheduled day breaks a daily streak, including gaps between backfilled check-ins before the original start date. Today stays open until midnight. Rest days and unscheduled days are excluded. A weekly goal counts distinct completed days, and its streak counts weeks. Changing the schedule, week start or target recalculates statistics from the stored logs.

### Preview limits

- The calendar importer reads single events, or the first occurrence of a series. UTC is converted to local time. Other times are interpreted in the local time zone. No ongoing calendar sync.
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

