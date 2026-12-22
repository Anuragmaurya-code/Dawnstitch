# Dawnstitch

**A private daily planner and habit tracker for Android.** Plan time, track routines and review your progress in airplane mode. Every feature is free. No account, subscription, advertising or analytics service.

[Android builds](https://github.com/Anuragmaurya-code/Dawnstitch/actions/workflows/android.yml) · [Privacy](docs/PRIVACY.md) · [Report an issue](https://github.com/Anuragmaurya-code/Dawnstitch/issues) · [Contribute](CONTRIBUTING.md)

<p align="center"><img src="docs/home.png" width="31%" alt="Habits and daily progress"> <img src="docs/plan.png" width="31%" alt="Day plan and checklist"> <img src="docs/analytics.png" width="31%" alt="Streaks and insights"></p>

## Try the preview

Android 9 or later with a current Android System WebView. This is a development preview. Back up locally before updating or uninstalling. Each automatic build uses a temporary development signing key. A different build may require uninstalling the previous copy first. Uninstalling deletes app data.

1. Tap **+** to build or quit a habit, measure a target, set a weekly goal, add a task or write a note.
2. Tap a checkmark to log a day. For a measurable goal, **+** adds your chosen amount. The pencil lets you correct the total.
3. Tap a habit name to edit history, journal or mark a rest day. Use **Settings → Manage and reorder habits** to find routines outside today's schedule.
4. Open **Plan** to fill a gap, copy tasks to multiple dates, share the day or import a local calendar file.
5. Use **Settings → Export backup** to save a JSON copy. CSV exports are for analysis. Restore uses JSON and replaces current data after confirmation.

## What's inside

| Area | Features |
| --- | --- |
| Habits | Daily and weekday schedules, weekly and monthly repeats, quantities, custom units, categories, colours, emoji, rest days, notes, archive and restore |
| Planner | Date picker, timed blocks, overlap hints, free time, day copying, local .ics import and sharing |
| Tasks | Lists, search, recurrence, overdue items, checklists that complete and reopen the parent |
| Insights | Calendar, activity grid, journal, current and longest streak, streak history, 7/30/90-day trends, weekday and month summaries |
| Reminders | Local alerts, alarm sound channel, daily planning, weekly review, timed task lead time and reboot rescheduling |
| Home screen | Habits, Agenda, Progress and History widgets. Tap a row to log progress. Tap Next to cycle. |
| Preferences | Midnight, forest, paper and system themes, accent colours, typefaces, first weekday, start tab, haptics, confetti and local audio |
| Privacy | Device credential gate, app-private storage, offline backups, no Internet permission |

### How progress works

A missed scheduled day breaks a daily streak. Today stays open until midnight. Rest days and unscheduled days are excluded. A weekly goal counts distinct completed days, and its streak counts weeks. Changing the schedule, week start or target recalculates statistics from the stored logs.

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

